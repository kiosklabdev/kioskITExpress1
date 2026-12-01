/**
 * Service Client API ITSM & Automatisation CMDB
 * - Centralise les appels REST (GET/POST/PUT/PATCH) avec timeout AbortController unifié
 * - Gère la simulation réaliste hors-réseau pour les tests au comptoir IT
 * - Bascule automatiquement les requêtes en échec dans IndexedDB ("À re-synchroniser")
 */

import { Ticket, CmdbImpactConfig } from '../types/kiosk';
import {
  ItsmConfig,
  ApiLogEntry,
  OfflineQueueItem,
  ItsmUserLookupResult,
  TemplateItsmRouting,
} from '../types/itsm';
import {
  INITIAL_ITSM_CONFIG,
  INITIAL_API_LOGS,
  INITIAL_OFFLINE_QUEUE,
  DEFAULT_CMDB_FIELD_MAPPINGS,
} from '../data/itsmDefaults';
import { buildItsmPayload } from './itsmMapping';
import { storageService } from '../services/storageService';
import { sanitizeAssetTag, sanitizeBadgeCode } from './security';

const STORAGE_KEY_CONFIG = 'kiosk_itsm_config';
const STORAGE_KEY_LOGS = 'kiosk_itsm_logs';
const STORAGE_KEY_QUEUE = 'kiosk_itsm_offline_queue';
const HTTP_TIMEOUT_MS = 8000;

type QueueListener = (queue: OfflineQueueItem[]) => void;
type LogListener = (logs: ApiLogEntry[]) => void;
type ErrorNoticeListener = (notice: { message: string; ticketCode?: string }) => void;

interface HttpRequestOutcome {
  ok: boolean;
  status: number;
  statusText: string;
  durationMs: number;
  data: any;
  errorMsg?: string;
}

/**
 * Construit une URL REST normalisée sans double slash ni slash manquant.
 */
export function buildEndpointUrl(baseUrl: string, endpoint: string): { fullUrl: string; cleanEndpoint: string } {
  const cleanBase = (baseUrl || '').replace(/\/+$/, '');
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return {
    fullUrl: `${cleanBase}${cleanEndpoint}`,
    cleanEndpoint,
  };
}

class ItsmClientService {
  private queueListeners: Set<QueueListener> = new Set();
  private logListeners: Set<LogListener> = new Set();
  private errorListeners: Set<ErrorNoticeListener> = new Set();

  constructor() {
    // Reprise automatique de la file hors-ligne dès le retour de la connectivité navigateur
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        const config = this.getConfig();
        if (config.enabled && config.autoSyncOfflineQueue && this.getQueue().length > 0) {
          this.syncOfflineQueue(config).catch(() => {});
        }
      });
    }
  }

  /**
   * Charge la configuration ITSM/CMDB depuis le stockage local avec valeurs par défaut sécurisées.
   */
  public getConfig(): ItsmConfig {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_CONFIG);
      if (stored) {
        const parsed = JSON.parse(stored);
        return {
          ...INITIAL_ITSM_CONFIG,
          ...parsed,
          endpoints: { ...INITIAL_ITSM_CONFIG.endpoints, ...(parsed.endpoints || {}) },
          cmdbFieldMappings: parsed.cmdbFieldMappings || DEFAULT_CMDB_FIELD_MAPPINGS,
        };
      }
    } catch {
      // Retour sécurisé sur la configuration initiale
    }
    return INITIAL_ITSM_CONFIG;
  }

  /**
   * Sauvegarde la configuration ITSM/CMDB dans LocalStorage et IndexedDB.
   */
  public saveConfig(config: ItsmConfig): void {
    try {
      localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify(config));
      storageService.saveKeyValue(STORAGE_KEY_CONFIG, config);
    } catch (e) {
      console.error('[ItsmClient] Échec de sauvegarde de la configuration ITSM:', e);
    }
  }

  /**
   * Récupère l'historique des appels REST API (jusqu'à 150 entrées).
   */
  public getLogs(): ApiLogEntry[] {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_LOGS);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch {
      // fallback
    }
    return INITIAL_API_LOGS;
  }

  /**
   * Enregistre une nouvelle trace d'appel HTTP (succès ou erreur) dans le journal d'audit.
   */
  public addLog(entry: Omit<ApiLogEntry, 'id' | 'timestamp'>): ApiLogEntry {
    const fullEntry: ApiLogEntry = {
      ...entry,
      id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      timestamp: Date.now(),
    };

    const updated = [fullEntry, ...this.getLogs()].slice(0, 150);
    try {
      localStorage.setItem(STORAGE_KEY_LOGS, JSON.stringify(updated));
    } catch (e) {
      console.warn('[ItsmClient] Quota atteint lors de la sauvegarde des logs:', e);
    }

    this.notifyLogs(updated);
    return fullEntry;
  }

  public clearLogs(): void {
    try {
      localStorage.setItem(STORAGE_KEY_LOGS, JSON.stringify([]));
    } catch {
      // ignore
    }
    this.notifyLogs([]);
  }

  /**
   * Récupère la file d'attente hors-ligne des actions marquées "À re-synchroniser".
   */
  public getQueue(): OfflineQueueItem[] {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_QUEUE);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch {
      // fallback
    }
    return INITIAL_OFFLINE_QUEUE;
  }

  private persistQueue(updated: OfflineQueueItem[]): void {
    try {
      localStorage.setItem(STORAGE_KEY_QUEUE, JSON.stringify(updated));
      storageService.saveOfflineQueue(updated);
    } catch (e) {
      console.error('[ItsmClient] Erreur sauvegarde file hors-ligne:', e);
    }
    this.notifyQueue(updated);
  }

  /**
   * Ajoute une requête ITSM ou CMDB échouée dans la file locale (IndexedDB + LocalStorage)
   * avec le statut "À re-synchroniser" sans jamais bloquer le technicien au guichet.
   */
  public addToQueue(item: Omit<OfflineQueueItem, 'id' | 'timestamp' | 'retryCount'>): void {
    const fullItem: OfflineQueueItem = {
      ...item,
      id: `queue-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      timestamp: Date.now(),
      retryCount: 0,
    };

    this.persistQueue([...this.getQueue(), fullItem]);
    this.notifyError({
      message: `Action ${item.ticketCode} marquée « À re-synchroniser » et sauvegardée dans IndexedDB.`,
      ticketCode: item.ticketCode,
    });
  }

  public removeFromQueue(id: string): void {
    this.persistQueue(this.getQueue().filter((q) => q.id !== id));
  }

  public clearQueue(): void {
    try {
      localStorage.removeItem(STORAGE_KEY_QUEUE);
      storageService.saveOfflineQueue([]);
    } catch {
      // ignore
    }
    this.notifyQueue([]);
  }

  public onQueueChange(listener: QueueListener): () => void {
    this.queueListeners.add(listener);
    return () => this.queueListeners.delete(listener);
  }

  public onLogsChange(listener: LogListener): () => void {
    this.logListeners.add(listener);
    return () => this.logListeners.delete(listener);
  }

  public onErrorNotice(listener: ErrorNoticeListener): () => void {
    this.errorListeners.add(listener);
    return () => this.errorListeners.delete(listener);
  }

  private notifyQueue(queue: OfflineQueueItem[]) {
    this.queueListeners.forEach((l) => l(queue));
  }

  private notifyLogs(logs: ApiLogEntry[]) {
    this.logListeners.forEach((l) => l(logs));
  }

  private notifyError(notice: { message: string; ticketCode?: string }) {
    this.errorListeners.forEach((l) => l(notice));
  }

  private buildHeaders(config: ItsmConfig): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };

    switch (config.authType) {
      case 'bearer':
        if (config.bearerToken) {
          headers['Authorization'] = `Bearer ${config.bearerToken.trim()}`;
        }
        break;
      case 'apiKey':
        if (config.apiKeyHeader && config.apiKeyValue) {
          headers[config.apiKeyHeader.trim()] = config.apiKeyValue.trim();
        }
        break;
      case 'basic':
        if (config.basicUsername) {
          const authString = btoa(`${config.basicUsername}:${config.basicPassword || ''}`);
          headers['Authorization'] = `Basic ${authString}`;
        }
        break;
      case 'oauth2':
        if (config.oauthToken) {
          headers['Authorization'] = `Bearer ${config.oauthToken.trim()}`;
        }
        break;
    }

    if (Array.isArray(config.customHeaders)) {
      config.customHeaders.forEach((ch) => {
        if (ch.key.trim()) {
          headers[ch.key.trim()] = ch.value;
        }
      });
    }

    return headers;
  }

  /**
   * Exécuteur HTTP REST centralisé (DRY) :
   * gère uniformément AbortController (timeout 8s), parsing JSON/texte et journalisation.
   */
  private async executeHttpJson(params: {
    method: 'GET' | 'POST' | 'PUT' | 'PATCH';
    fullUrl: string;
    headers: Record<string, string>;
    body?: any;
    source: ApiLogEntry['source'];
    timeoutErrorHint?: string;
  }): Promise<HttpRequestOutcome> {
    const { method, fullUrl, headers, body, source, timeoutErrorHint } = params;
    const startTime = performance.now();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), HTTP_TIMEOUT_MS);

    try {
      const res = await fetch(fullUrl, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });

      const durationMs = Math.round(performance.now() - startTime);
      let resData: any = null;
      try {
        resData = await res.json();
      } catch {
        resData = await res.text().catch(() => null);
      }

      const ok = res.ok;
      const errorMsg = ok ? undefined : `Erreur HTTP ${res.status} (${res.statusText})`;

      this.addLog({
        method,
        url: fullUrl,
        requestHeaders: headers,
        requestBody: body,
        status: res.status,
        statusText: res.statusText,
        responseHeaders: Object.fromEntries(res.headers.entries()),
        responseBody: resData,
        durationMs,
        isSimulation: false,
        isError: !ok,
        source,
      });

      return {
        ok,
        status: res.status,
        statusText: res.statusText,
        durationMs,
        data: resData,
        errorMsg,
      };
    } catch (err: any) {
      const durationMs = Math.round(performance.now() - startTime);
      const errorMsg =
        err?.name === 'AbortError'
          ? `Délai d’attente dépassé (Timeout > ${HTTP_TIMEOUT_MS / 1000}s)`
          : err?.message || 'Échec de connexion réseau ou blocage CORS';

      this.addLog({
        method,
        url: fullUrl,
        requestHeaders: headers,
        requestBody: body,
        status: 0,
        statusText: errorMsg,
        responseBody: timeoutErrorHint
          ? { error: errorMsg, hint: timeoutErrorHint }
          : { error: errorMsg },
        durationMs,
        isSimulation: false,
        isError: true,
        source,
      });

      return {
        ok: false,
        status: 0,
        statusText: errorMsg,
        durationMs,
        data: null,
        errorMsg,
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  // ============================================================
  // PING & HEALTH CHECK
  // ============================================================
  public async testPing(customConfig?: ItsmConfig): Promise<{
    ok: boolean;
    status: number;
    durationMs: number;
    message: string;
    data?: any;
  }> {
    const config = customConfig || this.getConfig();
    const startTime = performance.now();
    const { fullUrl } = buildEndpointUrl(config.baseUrl, config.endpoints.ping || '/ping');
    const headers = this.buildHeaders(config);

    if (config.simulationMode) {
      await new Promise((r) => setTimeout(r, 65));
      const durationMs = Math.round(performance.now() - startTime);
      const simulatedResponse = {
        status: 'healthy',
        provider: config.provider,
        serverTime: new Date().toISOString(),
        version:
          config.provider === 'servicenow'
            ? 'Utah-Patch4'
            : config.provider === 'bmcremedy'
            ? 'BMC Helix ITSM 22.1 (Action Request System 21.05)'
            : config.provider === 'glpi'
            ? 'GLPI 10.0.12'
            : 'JSM Cloud v3',
        authenticatedAs: config.authType === 'basic' ? config.basicUsername : 'API_App_Kiosk_DeskIT',
        pingLatencyMs: durationMs,
      };

      this.addLog({
        method: 'GET',
        url: fullUrl,
        requestHeaders: headers,
        status: 200,
        statusText: 'OK (Simulation Active)',
        responseHeaders: { 'content-type': 'application/json', 'x-simulated': 'true' },
        responseBody: simulatedResponse,
        durationMs,
        isSimulation: true,
        isError: false,
        source: 'ping',
      });

      return {
        ok: true,
        status: 200,
        durationMs,
        message: `Connexion réussie avec ${config.provider.toUpperCase()} (${durationMs}ms - Réponse HTTP 200)`,
        data: simulatedResponse,
      };
    }

    const outcome = await this.executeHttpJson({
      method: 'GET',
      fullUrl,
      headers,
      source: 'ping',
      timeoutErrorHint: 'Activez le "Mode Simulation" si vous testez depuis un navigateur sans proxy CORS.',
    });

    return {
      ok: outcome.ok,
      status: outcome.status,
      durationMs: outcome.durationMs,
      message: outcome.ok
        ? `Ping API réussi (${outcome.durationMs}ms - HTTP ${outcome.status})`
        : `Échec du Ping API : ${outcome.errorMsg}`,
      data: outcome.data,
    };
  }

  // ============================================================
  // TICKET CREATION (POST)
  // ============================================================
  public async createTicket(
    ticket: Ticket,
    templateRouting?: TemplateItsmRouting,
    customConfig?: ItsmConfig
  ): Promise<{ ok: boolean; itsmTicketId?: string; offlineQueued?: boolean; error?: string }> {
    const config = customConfig || this.getConfig();
    if (!config.enabled) {
      return { ok: true, itsmTicketId: ticket.code };
    }

    const payload = buildItsmPayload(ticket, templateRouting, config);
    const { fullUrl, cleanEndpoint } = buildEndpointUrl(
      config.baseUrl,
      config.endpoints.createTicket || '/tickets'
    );
    const headers = this.buildHeaders(config);
    const startTime = performance.now();

    if (config.simulationMode) {
      await new Promise((r) => setTimeout(r, 110));
      const durationMs = Math.round(performance.now() - startTime);
      const generatedItsmId =
        config.provider === 'servicenow'
          ? `INC${Math.floor(100000 + Math.random() * 900000)}`
          : config.provider === 'bmcremedy'
          ? `INC0000${Math.floor(100000 + Math.random() * 900000)}`
          : config.provider === 'glpi'
          ? `${Math.floor(1000 + Math.random() * 9000)}`
          : `JSM-${Math.floor(100 + Math.random() * 900)}`;

      const responseBody = {
        result: {
          sys_id: `sys_${Date.now()}`,
          number: generatedItsmId,
          state: ticket.status === 'Résolu' ? 'Resolved' : 'In Progress',
          message: 'Ticket créé et synchronisé avec succès dans l’ITSM',
          assigned_group: 'Support Kiosque Frontline',
          created_at: new Date().toISOString(),
        },
      };

      this.addLog({
        method: 'POST',
        url: fullUrl,
        requestHeaders: headers,
        requestBody: payload,
        status: 201,
        statusText: 'Created (Simulation)',
        responseHeaders: { 'content-type': 'application/json', 'x-simulated': 'true' },
        responseBody,
        durationMs,
        isSimulation: true,
        isError: false,
        source: 'ticket_creation',
      });

      return { ok: true, itsmTicketId: generatedItsmId };
    }

    const outcome = await this.executeHttpJson({
      method: 'POST',
      fullUrl,
      headers,
      body: payload,
      source: 'ticket_creation',
    });

    if (outcome.ok) {
      const itsmId =
        outcome.data?.result?.number ||
        outcome.data?.number ||
        outcome.data?.id ||
        outcome.data?.key ||
        ticket.code;
      return { ok: true, itsmTicketId: String(itsmId) };
    }

    this.addToQueue({
      action: 'create_ticket',
      ticketId: ticket.id,
      ticketCode: ticket.code,
      ticketTitle: ticket.title,
      endpoint: cleanEndpoint,
      method: 'POST',
      payload,
      lastError: outcome.errorMsg,
    });

    return { ok: false, offlineQueued: true, error: outcome.errorMsg };
  }

  // ============================================================
  // TICKET RESOLUTION / UPDATE (PUT)
  // ============================================================
  public async resolveTicket(
    ticket: Ticket,
    customConfig?: ItsmConfig
  ): Promise<{ ok: boolean; offlineQueued?: boolean; error?: string }> {
    const config = customConfig || this.getConfig();
    if (!config.enabled) return { ok: true };

    const payload = {
      state: 'Resolved',
      status: 'Résolu',
      close_notes: ticket.resolutionNote || 'Clôturé avec succès au guichet',
      resolved_at: new Date().toISOString(),
      technician: ticket.technicianName,
    };

    const rawEndpoint = (config.endpoints.resolveTicket || '/tickets/:id').replace(':id', ticket.code);
    const { fullUrl, cleanEndpoint } = buildEndpointUrl(config.baseUrl, rawEndpoint);
    const headers = this.buildHeaders(config);
    const startTime = performance.now();

    if (config.simulationMode) {
      await new Promise((r) => setTimeout(r, 90));
      const durationMs = Math.round(performance.now() - startTime);
      this.addLog({
        method: 'PUT',
        url: fullUrl,
        requestHeaders: headers,
        requestBody: payload,
        status: 200,
        statusText: 'OK (Simulation)',
        responseBody: { message: `Ticket ${ticket.code} mis à jour et clôturé avec succès` },
        durationMs,
        isSimulation: true,
        isError: false,
        source: 'ticket_resolution',
      });
      return { ok: true };
    }

    const outcome = await this.executeHttpJson({
      method: 'PUT',
      fullUrl,
      headers,
      body: payload,
      source: 'ticket_resolution',
    });

    if (outcome.ok) {
      return { ok: true };
    }

    this.addToQueue({
      action: 'resolve_ticket',
      ticketId: ticket.id,
      ticketCode: ticket.code,
      ticketTitle: ticket.title,
      endpoint: cleanEndpoint,
      method: 'PUT',
      payload,
      lastError: outcome.errorMsg,
    });

    return { ok: false, offlineQueued: true, error: outcome.errorMsg };
  }

  // ============================================================
  // INBOUND GET: USER CMDB ASSETS & 3 RECENT TICKETS
  // ============================================================
  public async fetchUserDataFromItsm(
    badgeOrEmail: string,
    userId: string,
    customConfig?: ItsmConfig
  ): Promise<ItsmUserLookupResult> {
    const config = customConfig || this.getConfig();
    const cleanBadge = sanitizeBadgeCode(badgeOrEmail) || userId;
    const startTime = performance.now();

    if (config.simulationMode || !config.enabled) {
      await new Promise((r) => setTimeout(r, 80));
      const durationMs = Math.round(performance.now() - startTime);

      const mockRecentTickets = [
        {
          id: 'itsm-tkt-1',
          number: 'INC0089201',
          title: 'Perte de connexion VPN Cisco AnyConnect en télétravail',
          status: 'En cours (Niveau 2)',
          createdDate: 'Hier à 16:40',
          urgency: 'Moyenne',
        },
        {
          id: 'itsm-tkt-2',
          number: 'INC0088910',
          title: 'Demande d’accès au dossier partagé Finance_Q4',
          status: 'En attente validation N+1',
          createdDate: '12 Oct 2026',
          urgency: 'Basse',
        },
        {
          id: 'itsm-tkt-3',
          number: 'INC0087452',
          title: 'Écran clignotant sur dock station USB-C',
          status: 'Résolu (au guichet)',
          createdDate: '28 Sep 2026',
          urgency: 'Normal',
        },
      ];

      const { fullUrl } = buildEndpointUrl(
        config.baseUrl,
        `${config.endpoints.getUserTickets}?user=${encodeURIComponent(userId)}&badge=${encodeURIComponent(cleanBadge)}`
      );

      this.addLog({
        method: 'GET',
        url: fullUrl,
        requestHeaders: this.buildHeaders(config),
        status: 200,
        statusText: 'OK (CMDB & Tickets Simulé)',
        responseBody: {
          cmdb_ci_count: 3,
          recent_tickets: mockRecentTickets,
        },
        durationMs,
        isSimulation: true,
        isError: false,
        source: 'badge_scan',
      });

      return {
        source: 'itsm_api',
        cmdbAssets: [],
        recentTickets: mockRecentTickets,
        itsmUserId: userId,
      };
    }

    const endpoint = config.endpoints.getUserTickets.replace(':userId', encodeURIComponent(userId));
    const { fullUrl } = buildEndpointUrl(config.baseUrl, endpoint);
    const outcome = await this.executeHttpJson({
      method: 'GET',
      fullUrl,
      headers: this.buildHeaders(config),
      source: 'badge_scan',
    });

    if (outcome.ok && outcome.data) {
      const rawTickets = Array.isArray(outcome.data?.result)
        ? outcome.data.result
        : Array.isArray(outcome.data)
        ? outcome.data
        : [];
      const parsedTickets = rawTickets.slice(0, 3).map((item: any, idx: number) => ({
        id: item.sys_id || item.id || `rec-${idx}`,
        number: item.number || item.key || item.name || `INC-${idx + 1}`,
        title: item.short_description || item.title || item.summary || 'Incident en cours',
        status: item.state || item.status || 'Actif',
        createdDate: item.sys_created_on || item.created || 'Récemment',
      }));

      return {
        source: 'itsm_api',
        cmdbAssets: [],
        recentTickets: parsedTickets,
        itsmUserId: userId,
      };
    }

    return {
      source: 'local_fallback',
      cmdbAssets: [],
      recentTickets: [],
    };
  }

  // ============================================================
  // RE-SYNC OFFLINE QUEUE
  // ============================================================
  public async syncOfflineQueue(
    customConfig?: ItsmConfig,
    onProgress?: (current: number, total: number) => void
  ): Promise<{ successCount: number; failedCount: number; errors: string[] }> {
    const config = customConfig || this.getConfig();
    const queue = this.getQueue();
    if (queue.length === 0) {
      return { successCount: 0, failedCount: 0, errors: [] };
    }

    let successCount = 0;
    let failedCount = 0;
    const errors: string[] = [];
    const remainingQueue: OfflineQueueItem[] = [];

    for (let i = 0; i < queue.length; i++) {
      const item = queue[i];
      onProgress?.(i + 1, queue.length);

      const { fullUrl } = buildEndpointUrl(config.baseUrl, item.endpoint);
      const headers = this.buildHeaders(config);

      if (config.simulationMode) {
        await new Promise((r) => setTimeout(r, 80));
        successCount++;
        this.addLog({
          method: item.method,
          url: fullUrl,
          requestHeaders: headers,
          requestBody: item.payload,
          status: 200,
          statusText: 'Synchronisé (Rejeu File Réussi)',
          durationMs: 45,
          isSimulation: true,
          isError: false,
          source: 'offline_sync',
        });
        continue;
      }

      const outcome = await this.executeHttpJson({
        method: item.method,
        fullUrl,
        headers,
        body: item.payload,
        source: 'offline_sync',
      });

      if (outcome.ok) {
        successCount++;
      } else {
        failedCount++;
        const errText = outcome.errorMsg || `HTTP ${outcome.status}`;
        errors.push(`${item.ticketCode}: ${errText}`);
        remainingQueue.push({
          ...item,
          retryCount: item.retryCount + 1,
          lastError: errText,
        });
      }
    }

    this.persistQueue(remainingQueue);
    return { successCount, failedCount, errors };
  }

  // ============================================================
  // CMDB & INVENTORY AUTOMATION
  // ============================================================

  /**
   * Construit la charge utile JSON pour la mise à jour d'un actif CMDB selon le mappage configuré.
   */
  public buildCmdbPayload(
    data: {
      assetTag: string;
      serialNumber?: string;
      status: string;
      ownerId?: string | null;
      ownerEmail?: string | null;
      ownerName?: string | null;
      model?: string;
    },
    customConfig?: ItsmConfig
  ): Record<string, any> {
    const config = customConfig || this.getConfig();
    const mappings = config.cmdbFieldMappings || DEFAULT_CMDB_FIELD_MAPPINGS;
    const payload: Record<string, any> = {};
    const cleanTag = sanitizeAssetTag(data.assetTag);

    mappings.forEach((rule) => {
      if (!rule.isActive) return;
      let rawVal: any;

      switch (rule.cmdbField) {
        case 'assetTag':
          rawVal = cleanTag;
          break;
        case 'serialNumber':
          rawVal = data.serialNumber ? sanitizeAssetTag(data.serialNumber) : `SN-${cleanTag}`;
          break;
        case 'status':
          rawVal = data.status;
          break;
        case 'ownerId':
          rawVal = data.ownerId !== undefined ? data.ownerId : null;
          break;
        case 'ownerEmail':
          rawVal = data.ownerEmail !== undefined ? data.ownerEmail : null;
          break;
        case 'ownerName':
          rawVal = data.ownerName !== undefined ? data.ownerName : null;
          break;
        case 'model':
          rawVal = data.model || 'Équipement DeskIT';
          break;
        case 'lastUpdated':
          rawVal = new Date().toISOString();
          break;
      }

      if (rawVal !== undefined) {
        if (typeof rawVal === 'string') {
          if (rule.transformer === 'uppercase') rawVal = rawVal.toUpperCase();
          if (rule.transformer === 'lowercase') rawVal = rawVal.toLowerCase();
        }
        payload[rule.apiField] = rawVal;
      }
    });

    return payload;
  }

  /**
   * Exécute la requête PATCH vers la CMDB et bascule automatiquement en file locale IndexedDB
   * ("À re-synchroniser") en cas de coupure réseau ou d'échec API sans bloquer le guichet.
   */
  public async updateCmdbAsset(
    rawAssetTag: string,
    updates: {
      serialNumber?: string;
      status: string;
      ownerId?: string | null;
      ownerEmail?: string | null;
      ownerName?: string | null;
      model?: string;
      ticketCode?: string;
    },
    customConfig?: ItsmConfig
  ): Promise<{ ok: boolean; status: number; durationMs: number; message: string; data?: any; error?: string }> {
    const assetTag = sanitizeAssetTag(rawAssetTag);
    const config = customConfig || this.getConfig();
    const startTime = performance.now();
    const rawEndpoint = (config.endpoints.updateAsset || '/table/alm_asset/:id').replace(
      ':id',
      encodeURIComponent(assetTag)
    );
    const { fullUrl, cleanEndpoint } = buildEndpointUrl(config.baseUrl, rawEndpoint);
    const headers = this.buildHeaders(config);
    const payload = this.buildCmdbPayload({ assetTag, ...updates }, config);

    if (config.simulationMode) {
      await new Promise((r) => setTimeout(r, 70));
      const durationMs = Math.round(performance.now() - startTime);

      if (assetTag.startsWith('ERR') || assetTag === 'NOT_FOUND' || assetTag.startsWith('OFFLINE')) {
        const errorMsg = `Matériel ${assetTag} non synchronisé dans la CMDB (404 / À re-synchroniser)`;
        this.addLog({
          method: 'PATCH',
          url: fullUrl,
          requestHeaders: headers,
          requestBody: payload,
          status: 404,
          statusText: 'Not Found / Queued (CMDB Asset)',
          responseBody: { error: errorMsg, assetTag, queuedInIndexedDB: true },
          durationMs,
          isSimulation: true,
          isError: true,
          source: 'cmdb_update',
        });

        this.addToQueue({
          action: 'update_cmdb',
          ticketId: updates.ticketCode || `asset-${assetTag}`,
          ticketCode: updates.ticketCode || `CMDB-${assetTag}`,
          ticketTitle: `À re-synchroniser CMDB : ${assetTag} ➔ ${updates.status}`,
          endpoint: cleanEndpoint,
          method: 'PATCH',
          payload,
          lastError: errorMsg,
        });

        return { ok: false, status: 404, durationMs, message: errorMsg, error: errorMsg };
      }

      const responseBody = {
        result: {
          asset_tag: assetTag,
          install_status: updates.status,
          assigned_to: updates.ownerId || null,
          assigned_to_name: updates.ownerName || null,
          updated_at: new Date().toISOString(),
          cmdb_message: `Statut CMDB mis à jour : ${updates.status} (${
            updates.ownerId ? `Assigné à ${updates.ownerName}` : 'Désassigné / En stock'
          })`,
        },
      };

      this.addLog({
        method: 'PATCH',
        url: fullUrl,
        requestHeaders: headers,
        requestBody: payload,
        status: 200,
        statusText: 'OK (CMDB Asset Synchronisé)',
        responseHeaders: { 'content-type': 'application/json', 'x-cmdb-updated': 'true' },
        responseBody,
        durationMs,
        isSimulation: true,
        isError: false,
        source: 'cmdb_update',
      });

      return {
        ok: true,
        status: 200,
        durationMs,
        message: `CMDB mise à jour : ${assetTag} ➔ ${updates.status}`,
        data: responseBody,
      };
    }

    const outcome = await this.executeHttpJson({
      method: 'PATCH',
      fullUrl,
      headers,
      body: payload,
      source: 'cmdb_update',
    });

    if (outcome.ok) {
      return {
        ok: true,
        status: outcome.status,
        durationMs: outcome.durationMs,
        message: `CMDB mise à jour : ${assetTag} ➔ ${updates.status}`,
        data: outcome.data,
      };
    }

    this.addToQueue({
      action: 'update_cmdb',
      ticketId: updates.ticketCode || `asset-${assetTag}`,
      ticketCode: updates.ticketCode || `ASSET-${assetTag}`,
      ticketTitle: `Mise à jour CMDB ${assetTag} (${updates.status})`,
      endpoint: cleanEndpoint,
      method: 'PATCH',
      payload,
      lastError: outcome.errorMsg,
    });

    return {
      ok: false,
      status: outcome.status,
      durationMs: outcome.durationMs,
      message: outcome.errorMsg || 'Erreur CMDB',
      error: outcome.errorMsg,
    };
  }

  /**
   * Exécute l'impact CMDB complet d'un ticket (déploiement nouveau matériel + restitution ancien).
   */
  public async executeCmdbTicketImpact(
    params: {
      ticketCode: string;
      user: { id: string; firstName: string; lastName: string; email: string };
      impact: CmdbImpactConfig;
      newAssetTag?: string;
      oldAssetTag?: string;
    },
    customConfig?: ItsmConfig
  ): Promise<{
    success: boolean;
    syncStatus: 'synced' | 'needs_review' | 'error';
    message: string;
    newAssetResult?: any;
    oldAssetResult?: any;
  }> {
    const { ticketCode, user, impact, newAssetTag, oldAssetTag } = params;
    if (impact.action === 'none') {
      return { success: true, syncStatus: 'synced', message: 'Aucun impact CMDB configuré' };
    }

    const config = customConfig || this.getConfig();
    let hasError = false;
    let errorMessage = '';
    let newAssetResult: any = null;
    let oldAssetResult: any = null;

    if ((impact.action === 'assign' || impact.action === 'exchange') && newAssetTag) {
      newAssetResult = await this.updateCmdbAsset(
        newAssetTag,
        {
          status: impact.newAssetTargetStatus || 'Déployé',
          ownerId: user.id,
          ownerEmail: user.email,
          ownerName: `${user.firstName} ${user.lastName}`,
          ticketCode,
        },
        config
      );
      if (!newAssetResult.ok) {
        hasError = true;
        errorMessage = newAssetResult.error || `Erreur CMDB sur nouveau matériel (${newAssetTag})`;
      }
    }

    if ((impact.action === 'return' || impact.action === 'exchange') && oldAssetTag) {
      oldAssetResult = await this.updateCmdbAsset(
        oldAssetTag,
        {
          status: impact.oldAssetTargetStatus || 'En stock',
          ownerId: null,
          ownerEmail: null,
          ownerName: null,
          ticketCode,
        },
        config
      );
      if (!oldAssetResult.ok) {
        hasError = true;
        errorMessage =
          (errorMessage ? `${errorMessage} ; ` : '') +
          (oldAssetResult.error || `Erreur CMDB sur ancien matériel (${oldAssetTag})`);
      }
    }

    if (hasError) {
      return {
        success: false,
        syncStatus: 'needs_review',
        message: errorMessage,
        newAssetResult,
        oldAssetResult,
      };
    }

    return {
      success: true,
      syncStatus: 'synced',
      message: 'CMDB mise à jour avec succès',
      newAssetResult,
      oldAssetResult,
    };
  }
}

export const itsmService = new ItsmClientService();
