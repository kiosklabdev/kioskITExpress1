import React, { useState, useEffect, useMemo } from 'react';
import {
  BarChart3,
  Activity,
  TrendingUp,
  Clock,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Sparkles,
  Zap,
  Wifi,
  WifiOff,
  Layers,
  ArrowRight,
  Database,
  Trash2,
  AlertCircle,
  Plus,
} from 'lucide-react';
import { itsmService } from '../utils/itsmClient';
import { ApiLogEntry, OfflineQueueItem } from '../types/itsm';
import { soundEffects } from '../utils/audio';
import { PROVIDER_PRESETS } from '../data/itsmDefaults';

interface ApiStatsViewProps {
  onNavigateSubTab?: (tab: 'stats' | 'connection' | 'mapping' | 'templates' | 'inbound' | 'logs_queue') => void;
  onNavigateToItsmSettings?: () => void;
}

export const ApiStatsView: React.FC<ApiStatsViewProps> = ({
  onNavigateSubTab,
  onNavigateToItsmSettings,
}) => {
  const [logs, setLogs] = useState<ApiLogEntry[]>(() => itsmService.getLogs());
  const [queue, setQueue] = useState<OfflineQueueItem[]>(() => itsmService.getQueue());
  const config = useMemo(() => itsmService.getConfig(), []);

  const [isSyncing, setIsSyncing] = useState(false);
  const [syncProgress, setSyncProgress] = useState<{ current: number; total: number } | null>(null);
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);

  const [isPinging, setIsPinging] = useState(false);
  const [pingFeedback, setPingFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const [isSimulatingTraffic, setIsSimulatingTraffic] = useState(false);
  const [selectedBarIndex, setSelectedBarIndex] = useState<number | null>(null);
  const [timeRange, setTimeRange] = useState<'all' | '1h' | '24h'>('all');
  const [confirmClearLogs, setConfirmClearLogs] = useState(false);

  // Real-time synchronization with itsmService
  useEffect(() => {
    const unsubLogs = itsmService.onLogsChange((updatedLogs) => setLogs(updatedLogs));
    const unsubQueue = itsmService.onQueueChange((updatedQueue) => setQueue(updatedQueue));
    return () => {
      unsubLogs();
      unsubQueue();
    };
  }, []);

  // Filter logs by selected time range
  const filteredLogs = useMemo(() => {
    const now = Date.now();
    if (timeRange === '1h') {
      return logs.filter((l) => now - l.timestamp <= 3600 * 1000);
    }
    if (timeRange === '24h') {
      return logs.filter((l) => now - l.timestamp <= 86400 * 1000);
    }
    return logs;
  }, [logs, timeRange]);

  // Derived metrics calculations
  const stats = useMemo(() => {
    const total = filteredLogs.length;
    const successful = filteredLogs.filter(
      (l) => !l.isError && l.status >= 200 && l.status < 300
    ).length;
    const clientErrors = filteredLogs.filter(
      (l) => l.status >= 400 && l.status < 500
    ).length;
    const serverErrors = filteredLogs.filter(
      (l) => l.status >= 500 && l.status < 600
    ).length;
    const networkErrors = filteredLogs.filter((l) => l.status === 0 || l.isError).length;
    const failed = filteredLogs.filter(
      (l) => l.isError || l.status >= 400 || l.status === 0
    ).length;

    const successRate = total > 0 ? (successful / total) * 100 : 100;

    const durations = filteredLogs
      .map((l) => l.durationMs)
      .filter((d) => typeof d === 'number' && d >= 0);
    const avgLatency =
      durations.length > 0
        ? Math.round(durations.reduce((acc, curr) => acc + curr, 0) / durations.length)
        : 0;
    const minLatency = durations.length > 0 ? Math.min(...durations) : 0;
    const maxLatency = durations.length > 0 ? Math.max(...durations) : 0;

    // Latency by HTTP Method
    const getLogs = filteredLogs.filter((l) => l.method === 'GET');
    const postLogs = filteredLogs.filter((l) => l.method === 'POST');
    const putLogs = filteredLogs.filter((l) => l.method === 'PUT' || l.method === 'PATCH');

    const avgGetLatency =
      getLogs.length > 0
        ? Math.round(getLogs.reduce((acc, l) => acc + l.durationMs, 0) / getLogs.length)
        : 0;
    const avgPostLatency =
      postLogs.length > 0
        ? Math.round(postLogs.reduce((acc, l) => acc + l.durationMs, 0) / postLogs.length)
        : 0;
    const avgPutLatency =
      putLogs.length > 0
        ? Math.round(putLogs.reduce((acc, l) => acc + l.durationMs, 0) / putLogs.length)
        : 0;

    // Category distribution
    const sourceBreakdown = {
      ticket_creation: filteredLogs.filter((l) => l.source === 'ticket_creation').length,
      ticket_resolution: filteredLogs.filter((l) => l.source === 'ticket_resolution').length,
      badge_scan: filteredLogs.filter((l) => l.source === 'badge_scan').length,
      ping: filteredLogs.filter((l) => l.source === 'ping').length,
      offline_sync: filteredLogs.filter((l) => l.source === 'offline_sync').length,
    };

    return {
      total,
      successful,
      failed,
      clientErrors,
      serverErrors,
      networkErrors,
      successRate,
      avgLatency,
      minLatency,
      maxLatency,
      getLogsCount: getLogs.length,
      postLogsCount: postLogs.length,
      putLogsCount: putLogs.length,
      avgGetLatency,
      avgPostLatency,
      avgPutLatency,
      sourceBreakdown,
    };
  }, [filteredLogs]);

  // Re-sync offline queue
  const handleSyncQueue = async () => {
    if (queue.length === 0 || isSyncing) return;
    soundEffects.playTick();
    setIsSyncing(true);
    setSyncFeedback(null);

    try {
      const res = await itsmService.syncOfflineQueue(config, (current, total) => {
        setSyncProgress({ current, total });
      });

      if (res.successCount > 0) {
        soundEffects.playSuccessChime();
        setSyncFeedback(
          `${res.successCount} ticket(s) synchronisé(s) avec succès dans votre ITSM !`
        );
      } else if (res.failedCount > 0) {
        soundEffects.playLowBoop();
        setSyncFeedback(
          `Échec de la synchronisation : ${res.errors[0] || 'Serveur indisponible'}`
        );
      }
    } catch (err: any) {
      soundEffects.playLowBoop();
      setSyncFeedback(`Erreur : ${err.message || 'Impossible de joindre le serveur'}`);
    } finally {
      setIsSyncing(false);
      setSyncProgress(null);
      setTimeout(() => setSyncFeedback(null), 5000);
    }
  };

  // Test Ping in direct
  const handleTestPing = async () => {
    soundEffects.playTick();
    setIsPinging(true);
    setPingFeedback(null);

    try {
      const result = await itsmService.testPing(config);
      if (result.ok) {
        soundEffects.playSuccessChime();
        setPingFeedback({
          ok: true,
          message: `Ping réussi : ${result.durationMs}ms (HTTP ${result.status})`,
        });
      } else {
        soundEffects.playLowBoop();
        setPingFeedback({
          ok: false,
          message: `Échec du ping : HTTP ${result.status} - ${result.message}`,
        });
      }
    } catch (err: any) {
      soundEffects.playLowBoop();
      setPingFeedback({
        ok: false,
        message: `Erreur ping : ${err.message}`,
      });
    } finally {
      setIsPinging(false);
      setTimeout(() => setPingFeedback(null), 4000);
    }
  };

  // Simulate test traffic
  const handleSimulateTraffic = async () => {
    soundEffects.playTick();
    setIsSimulatingTraffic(true);

    const fullBase = config.baseUrl.replace(/\/+$/, '');
    const cleanEndpoint = (config.endpoints.createTicket || '/tickets').replace(/^\/?/, '/');

    // 1. Ticket POST
    await new Promise((r) => setTimeout(r, 120));
    const dur1 = Math.floor(35 + Math.random() * 35);
    itsmService.addLog({
      method: 'POST',
      url: `${fullBase}${cleanEndpoint}`,
      requestHeaders: { 'Content-Type': 'application/json' },
      requestBody: {
        short_description: 'Test métriques - Remplacement câble écran',
        caller_id: 'Utilisateur Guichet',
        category: 'Matériel',
      },
      status: 201,
      statusText: 'Created',
      responseBody: { result: { number: `INC-TEST-${Math.floor(1000 + Math.random() * 9000)}` } },
      durationMs: dur1,
      isSimulation: true,
      isError: false,
      source: 'ticket_creation',
    });

    // 2. Badge GET
    await new Promise((r) => setTimeout(r, 100));
    const dur2 = Math.floor(25 + Math.random() * 25);
    itsmService.addLog({
      method: 'GET',
      url: `${fullBase}${config.endpoints.getUser}?query=test`,
      requestHeaders: { Accept: 'application/json' },
      status: 200,
      statusText: 'OK',
      responseBody: { result: [{ user_name: 'test.user', department: 'IT Operations' }] },
      durationMs: dur2,
      isSimulation: true,
      isError: false,
      source: 'badge_scan',
    });

    // 3. Ping
    await new Promise((r) => setTimeout(r, 90));
    const dur3 = Math.floor(28 + Math.random() * 20);
    itsmService.addLog({
      method: 'GET',
      url: `${fullBase}${config.endpoints.ping}`,
      requestHeaders: { Accept: 'application/json' },
      status: 200,
      statusText: 'OK (Health Check)',
      responseBody: { status: 'healthy', latency: dur3 },
      durationMs: dur3,
      isSimulation: true,
      isError: false,
      source: 'ping',
    });

    soundEffects.playSuccessChime();
    setIsSimulatingTraffic(false);
  };

  // Simulate an offline ticket to test queue
  const handleSimulateOfflineTicket = () => {
    soundEffects.playTick();
    const mockId = Math.floor(100 + Math.random() * 900);
    itsmService.addToQueue({
      action: 'create_ticket',
      ticketId: `tkt-sim-${Date.now()}`,
      ticketCode: `TK-2026-0${mockId}`,
      ticketTitle: 'Incident test hors-ligne (Simulation panne réseau)',
      endpoint: config.endpoints.createTicket || '/table/incident',
      method: 'POST',
      payload: {
        short_description: 'Incident test hors-ligne',
        correlation_id: `TK-2026-0${mockId}`,
      },
      lastError: 'HTTP 504: Gateway Timeout (Passerelle injoignable)',
    });
  };

  // Réinitialisation sécurisée sans window.confirm (compatible iframe)
  const handleClearLogs = () => {
    if (!confirmClearLogs) {
      soundEffects.playTick();
      setConfirmClearLogs(true);
      setTimeout(() => setConfirmClearLogs(false), 3500);
      return;
    }
    soundEffects.playTick();
    itsmService.clearLogs();
    setConfirmClearLogs(false);
  };

  // Recent 18 requests for the latency histogram
  const recentLogsForChart = useMemo(() => {
    return [...filteredLogs].reverse().slice(0, 18);
  }, [filteredLogs]);

  // Max duration in recent logs to normalize bar heights
  const chartMaxDuration = useMemo(() => {
    if (recentLogsForChart.length === 0) return 100;
    const max = Math.max(...recentLogsForChart.map((l) => l.durationMs || 1));
    return Math.max(max, 80);
  }, [recentLogsForChart]);

  const providerPreset = PROVIDER_PRESETS[config.provider] || PROVIDER_PRESETS.servicenow;

  return (
    <div className="w-full space-y-6 animate-in fade-in duration-150">
      {/* ========================================================= */}
      {/* HEADER BANNER & QUICK CONTROLS                            */}
      {/* ========================================================= */}
      <div className="bg-white dark:bg-neutral-850 rounded-2xl border border-neutral-200 dark:border-neutral-700/80 p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start md:items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-900/60 flex items-center justify-center shrink-0">
            <BarChart3 className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-lg font-bold text-neutral-900 dark:text-white tracking-tight">
                Statistiques & Métriques de l'API ITSM
              </h3>
              <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                {providerPreset.name.split(' ')[0]}
              </span>
              <span
                className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full flex items-center gap-1 ${
                  config.enabled
                    ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300'
                    : 'bg-neutral-200 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-300'
                }`}
              >
                {config.enabled ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
                {config.enabled ? 'Connecteur Actif' : 'Désactivé'}
              </span>

              {config.simulationMode && (
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  Mode Simulation ON
                </span>
              )}
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
              Surveillance temps réel du taux de succès, de la latence réseau moyenne et de la file de synchronisation hors-ligne.
            </p>
          </div>
        </div>

        {/* Action CTAs */}
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          {/* Time range filter */}
          <div className="flex items-center bg-neutral-100 dark:bg-neutral-800 p-0.5 rounded-xl border border-neutral-200 dark:border-neutral-700 text-xs">
            <button
              onClick={() => {
                soundEffects.playTick();
                setTimeRange('all');
              }}
              className={`px-2.5 py-1 rounded-lg font-medium transition-all cursor-pointer ${
                timeRange === 'all'
                  ? 'bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white shadow-xs font-bold'
                  : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
              }`}
            >
              Tout
            </button>
            <button
              onClick={() => {
                soundEffects.playTick();
                setTimeRange('1h');
              }}
              className={`px-2.5 py-1 rounded-lg font-medium transition-all cursor-pointer ${
                timeRange === '1h'
                  ? 'bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white shadow-xs font-bold'
                  : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
              }`}
            >
              1h
            </button>
            <button
              onClick={() => {
                soundEffects.playTick();
                setTimeRange('24h');
              }}
              className={`px-2.5 py-1 rounded-lg font-medium transition-all cursor-pointer ${
                timeRange === '24h'
                  ? 'bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white shadow-xs font-bold'
                  : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-white'
              }`}
            >
              24h
            </button>
          </div>

          <button
            onClick={handleTestPing}
            disabled={isPinging}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-200 rounded-xl text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
            title="Tester le ping en direct pour mesurer la latence"
          >
            <Activity className={`w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 ${isPinging ? 'animate-spin' : ''}`} />
            <span>{isPinging ? 'Ping...' : 'Tester le Ping'}</span>
          </button>

          <button
            onClick={handleSimulateTraffic}
            disabled={isSimulatingTraffic}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/80 rounded-xl text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
            title="Génère 3 requêtes de test pour observer les métriques en direct"
          >
            <Zap className={`w-3.5 h-3.5 ${isSimulatingTraffic ? 'animate-bounce' : ''}`} />
            <span>Simuler Requêtes</span>
          </button>

          <button
            onClick={handleClearLogs}
            className={`px-2.5 py-1.5 rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 text-xs font-semibold ${
              confirmClearLogs
                ? 'bg-rose-600 text-white hover:bg-rose-700'
                : 'text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40'
            }`}
            title="Réinitialiser les compteurs de statistiques"
          >
            <Trash2 className="w-4 h-4" />
            {confirmClearLogs && <span>Confirmer ?</span>}
          </button>
        </div>
      </div>

      {/* Ping Feedback Banner */}
      {pingFeedback && (
        <div
          className={`p-3 rounded-xl border text-xs font-medium flex items-center gap-2 animate-in fade-in duration-150 ${
            pingFeedback.ok
              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
              : 'bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800'
          }`}
        >
          {pingFeedback.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{pingFeedback.message}</span>
        </div>
      )}

      {/* Sync Feedback Banner */}
      {syncFeedback && (
        <div className="p-3 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs font-medium flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{syncFeedback}</span>
        </div>
      )}

      {/* ========================================================= */}
      {/* 3 CORE KPI CARDS (THE 3 SPECIFIED USER REQUIREMENTS)      */}
      {/* ========================================================= */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-5">
        {/* KPI 1: TAUX DE SUCCÈS DES REQUÊTES */}
        <div className="bg-white dark:bg-neutral-800/90 rounded-2xl border border-neutral-200 dark:border-neutral-700/80 p-5 shadow-xs relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block">
                Taux de Succès des Requêtes
              </span>
              <div className="flex items-baseline gap-2 mt-2">
                <span
                  className={`text-3xl lg:text-4xl font-extrabold tracking-tight font-mono ${
                    stats.successRate >= 95
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : stats.successRate >= 80
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {stats.total > 0 ? stats.successRate.toFixed(1) : '100'}%
                </span>
                <span className="text-xs text-neutral-400 font-medium">
                  ({stats.successful}/{stats.total} req)
                </span>
              </div>
            </div>
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                stats.successRate >= 95
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60'
                  : stats.successRate >= 80
                  ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800/60'
                  : 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60'
              }`}
            >
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>

          {/* Visual Progress Bar */}
          <div className="mt-4 space-y-2">
            <div className="w-full bg-neutral-100 dark:bg-neutral-700 h-2.5 rounded-full overflow-hidden flex">
              <div
                style={{ width: `${stats.total > 0 ? (stats.successful / stats.total) * 100 : 100}%` }}
                className="bg-emerald-500 h-full transition-all duration-300"
                title={`${stats.successful} requêtes réussies`}
              />
              <div
                style={{ width: `${stats.total > 0 ? (stats.clientErrors / stats.total) * 100 : 0}%` }}
                className="bg-amber-500 h-full transition-all duration-300"
                title={`${stats.clientErrors} erreurs 4xx`}
              />
              <div
                style={{ width: `${stats.total > 0 ? ((stats.serverErrors + stats.networkErrors) / stats.total) * 100 : 0}%` }}
                className="bg-rose-500 h-full transition-all duration-300"
                title={`${stats.serverErrors + stats.networkErrors} erreurs serveur/réseau`}
              />
            </div>

            <div className="flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400">
              <span className="flex items-center gap-1.5 font-medium">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Succès (HTTP 2xx) : <strong>{stats.successful}</strong>
              </span>
              <span className="flex items-center gap-1.5 font-medium">
                <span className="w-2 h-2 rounded-full bg-rose-500" />
                Échecs : <strong>{stats.failed}</strong>
              </span>
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-neutral-100 dark:border-neutral-700/60 flex items-center justify-between text-xs">
            <span className="text-neutral-400 text-[11px]">Fiabilité globale :</span>
            <span
              className={`font-semibold text-[11px] px-2 py-0.5 rounded-full ${
                stats.successRate >= 95
                  ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                  : 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300'
              }`}
            >
              {stats.successRate >= 95 ? 'Excellente (Nominal)' : 'Attention requise'}
            </span>
          </div>
        </div>

        {/* KPI 2: TEMPS DE RÉPONSE MOYEN */}
        <div className="bg-white dark:bg-neutral-800/90 rounded-2xl border border-neutral-200 dark:border-neutral-700/80 p-5 shadow-xs relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block">
                Temps de Réponse Moyen
              </span>
              <div className="flex items-baseline gap-2 mt-2">
                <span className="text-3xl lg:text-4xl font-extrabold tracking-tight font-mono text-neutral-900 dark:text-white">
                  {stats.avgLatency}
                </span>
                <span className="text-sm font-bold text-neutral-500 dark:text-neutral-400 font-mono">ms</span>
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                    stats.avgLatency < 100
                      ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                      : stats.avgLatency < 300
                      ? 'bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300'
                      : 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {stats.avgLatency < 100 ? 'Ultra-Rapide ⚡' : stats.avgLatency < 300 ? 'Standard' : 'Élevé'}
                </span>
              </div>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800/60 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
          </div>

          {/* Breakdown by HTTP method */}
          <div className="mt-4 grid grid-cols-3 gap-2 p-2 bg-neutral-50 dark:bg-neutral-850 rounded-xl text-center border border-neutral-100 dark:border-neutral-700/50">
            <div>
              <span className="text-[10px] font-bold text-neutral-400 block uppercase">GET</span>
              <span className="text-xs font-mono font-bold text-neutral-800 dark:text-neutral-200">
                {stats.avgGetLatency > 0 ? `${stats.avgGetLatency}ms` : '--'}
              </span>
            </div>
            <div className="border-x border-neutral-200 dark:border-neutral-700">
              <span className="text-[10px] font-bold text-neutral-400 block uppercase">POST</span>
              <span className="text-xs font-mono font-bold text-neutral-800 dark:text-neutral-200">
                {stats.avgPostLatency > 0 ? `${stats.avgPostLatency}ms` : '--'}
              </span>
            </div>
            <div>
              <span className="text-[10px] font-bold text-neutral-400 block uppercase">PUT</span>
              <span className="text-xs font-mono font-bold text-neutral-800 dark:text-neutral-200">
                {stats.avgPutLatency > 0 ? `${stats.avgPutLatency}ms` : '--'}
              </span>
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-neutral-100 dark:border-neutral-700/60 flex items-center justify-between text-xs font-mono text-[11px] text-neutral-500 dark:text-neutral-400">
            <span>Min : <strong className="text-neutral-800 dark:text-neutral-200">{stats.minLatency}ms</strong></span>
            <span>Max : <strong className="text-neutral-800 dark:text-neutral-200">{stats.maxLatency}ms</strong></span>
          </div>
        </div>

        {/* KPI 3: TICKETS EN ATTENTE DE SYNCHRONISATION (OFFLINE QUEUE) */}
        <div
          className={`rounded-2xl border p-5 shadow-xs relative overflow-hidden flex flex-col justify-between transition-all ${
            queue.length > 0
              ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800/80 ring-2 ring-amber-500/20'
              : 'bg-white dark:bg-neutral-800/90 border-neutral-200 dark:border-neutral-700/80'
          }`}
        >
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block">
                Tickets en Attente de Synchro
              </span>
              <div className="flex items-baseline gap-2 mt-2">
                <span
                  className={`text-3xl lg:text-4xl font-extrabold tracking-tight font-mono ${
                    queue.length > 0
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {queue.length}
                </span>
                <span className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">
                  {queue.length > 1 ? 'tickets en file' : 'ticket en file'}
                </span>
              </div>
            </div>
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                queue.length > 0
                  ? 'bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-700'
                  : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60'
              }`}
            >
              {queue.length > 0 ? (
                <RotateCcw className="w-5 h-5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-5 h-5" />
              )}
            </div>
          </div>

          <p className="text-xs text-neutral-600 dark:text-neutral-300 mt-2 leading-relaxed">
            {queue.length > 0
              ? `${queue.length} ticket(s) stocké(s) localement en raison d'une indisponibilité temporaire de l'ITSM.`
              : 'File d’attente vide. Tous les tickets guichet sont synchronisés en direct avec l’ITSM.'}
          </p>

          <div className="mt-4 pt-3 border-t border-neutral-200/80 dark:border-neutral-700/60 flex items-center justify-between gap-2">
            {queue.length > 0 ? (
              <button
                onClick={handleSyncQueue}
                disabled={isSyncing}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white rounded-xl text-xs font-bold transition-all cursor-pointer shadow-xs disabled:opacity-50"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>
                  {isSyncing
                    ? `Synchronisation (${syncProgress?.current || 1}/${syncProgress?.total || queue.length})...`
                    : `Forcer la synchronisation (${queue.length})`}
                </span>
              </button>
            ) : (
              <button
                onClick={handleSimulateOfflineTicket}
                className="text-[11px] text-neutral-500 hover:text-indigo-600 dark:hover:text-indigo-400 font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                title="Ajouter un ticket dans la file pour tester le comportement hors-ligne"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Simuler un ticket hors-ligne</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* LATENCY HISTOGRAM & RECENT REQUESTS TIMELINE              */}
      {/* ========================================================= */}
      <div className="bg-white dark:bg-neutral-800/90 rounded-2xl border border-neutral-200 dark:border-neutral-700/80 p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-800 dark:text-neutral-200 flex items-center gap-2">
              <Activity className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>Chronologie de Latence des Dernières Requêtes API</span>
            </h4>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              Visualisation des 18 derniers appels HTTP (hauteur = durée en ms, couleur = statut HTTP) :
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="flex items-center gap-1.5 font-medium text-neutral-600 dark:text-neutral-300">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Succès (2xx)
            </span>
            <span className="flex items-center gap-1.5 font-medium text-neutral-600 dark:text-neutral-300">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Erreur / Échec
            </span>
          </div>
        </div>

        {recentLogsForChart.length > 0 ? (
          <div className="space-y-3">
            {/* Histogram bars */}
            <div className="h-36 bg-neutral-50 dark:bg-neutral-850 rounded-xl p-3 border border-neutral-100 dark:border-neutral-700/50 flex items-end justify-between gap-1 sm:gap-2">
              {recentLogsForChart.map((log, idx) => {
                const isSelected = selectedBarIndex === idx;
                const isSuccess = !log.isError && log.status >= 200 && log.status < 300;
                const heightPercent = Math.max(
                  Math.min(Math.round((log.durationMs / chartMaxDuration) * 100), 100),
                  12
                );

                return (
                  <button
                    key={log.id}
                    onClick={() => {
                      soundEffects.playTick();
                      setSelectedBarIndex(isSelected ? null : idx);
                    }}
                    title={`${log.method} ${log.url} - ${log.durationMs}ms (HTTP ${log.status})`}
                    className="flex-1 flex flex-col items-center justify-end h-full group focus:outline-none cursor-pointer"
                  >
                    <span className="text-[9px] font-mono font-bold text-neutral-400 group-hover:text-neutral-900 dark:group-hover:text-white mb-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      {log.durationMs}ms
                    </span>
                    <div
                      style={{ height: `${heightPercent}%` }}
                      className={`w-full rounded-t-md transition-all duration-200 ${
                        isSelected
                          ? 'ring-2 ring-indigo-500 scale-105'
                          : 'group-hover:brightness-110'
                      } ${
                        isSuccess
                          ? 'bg-gradient-to-t from-emerald-600 to-emerald-400'
                          : 'bg-gradient-to-t from-rose-600 to-rose-400'
                      }`}
                    />
                    <span className="text-[9px] font-mono text-neutral-400 mt-1 truncate max-w-[28px]">
                      {log.method}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Selected Log Inspector from Histogram */}
            {selectedBarIndex !== null && recentLogsForChart[selectedBarIndex] && (
              <div className="p-3.5 bg-indigo-50/70 dark:bg-indigo-950/40 rounded-xl border border-indigo-200 dark:border-indigo-800 text-xs animate-in fade-in">
                <div className="flex items-center justify-between font-mono font-semibold">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                        !recentLogsForChart[selectedBarIndex].isError &&
                        recentLogsForChart[selectedBarIndex].status >= 200 &&
                        recentLogsForChart[selectedBarIndex].status < 300
                          ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                          : 'bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300'
                      }`}
                    >
                      HTTP {recentLogsForChart[selectedBarIndex].status}
                    </span>
                    <span className="text-neutral-900 dark:text-white">
                      {recentLogsForChart[selectedBarIndex].method}
                    </span>
                    <span className="text-neutral-500 truncate max-w-sm">
                      {recentLogsForChart[selectedBarIndex].url}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-indigo-700 dark:text-indigo-300">
                      {recentLogsForChart[selectedBarIndex].durationMs} ms
                    </span>
                    <button
                      onClick={() => setSelectedBarIndex(null)}
                      className="text-neutral-400 hover:text-neutral-600 font-bold"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="p-8 text-center text-xs text-neutral-400">
            Aucun historique de requêtes pour le filtre sélectionné.
          </div>
        )}
      </div>

      {/* ========================================================= */}
      {/* SECONDARY GRIDS: DISTRIBUTION BY HTTP CODE & BY OPERATION */}
      {/* ========================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Card A: Répartition par Statut HTTP */}
        <div className="bg-white dark:bg-neutral-800/90 rounded-2xl border border-neutral-200 dark:border-neutral-700/80 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3 border-b border-neutral-100 dark:border-neutral-700/60 pb-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-800 dark:text-neutral-200 flex items-center gap-2">
              <Layers className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>Répartition par Code Réponse HTTP</span>
            </h4>
            <span className="text-xs text-neutral-400 font-mono">
              Total : {stats.total}
            </span>
          </div>

          <div className="space-y-3">
            {/* 2xx Created / OK */}
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-semibold text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  2xx Succès (200 OK / 201 Created)
                </span>
                <span className="font-mono font-bold text-neutral-900 dark:text-white">
                  {stats.successful} (
                  {stats.total > 0
                    ? ((stats.successful / stats.total) * 100).toFixed(0)
                    : 100}
                  %)
                </span>
              </div>
              <div className="w-full bg-neutral-100 dark:bg-neutral-700 h-2 rounded-full overflow-hidden">
                <div
                  style={{
                    width: `${stats.total > 0 ? (stats.successful / stats.total) * 100 : 100}%`,
                  }}
                  className="bg-emerald-500 h-full rounded-full"
                />
              </div>
            </div>

            {/* 4xx Client Errors */}
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-semibold text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-500" />
                  4xx Erreurs Client (400, 401 Auth, 404)
                </span>
                <span className="font-mono font-bold text-neutral-900 dark:text-white">
                  {stats.clientErrors} (
                  {stats.total > 0
                    ? ((stats.clientErrors / stats.total) * 100).toFixed(0)
                    : 0}
                  %)
                </span>
              </div>
              <div className="w-full bg-neutral-100 dark:bg-neutral-700 h-2 rounded-full overflow-hidden">
                <div
                  style={{
                    width: `${stats.total > 0 ? (stats.clientErrors / stats.total) * 100 : 0}%`,
                  }}
                  className="bg-amber-500 h-full rounded-full"
                />
              </div>
            </div>

            {/* 5xx Server Errors */}
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-semibold text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-rose-500" />
                  5xx Erreurs Serveur (500, 503 Passerelle saturée)
                </span>
                <span className="font-mono font-bold text-neutral-900 dark:text-white">
                  {stats.serverErrors} (
                  {stats.total > 0
                    ? ((stats.serverErrors / stats.total) * 100).toFixed(0)
                    : 0}
                  %)
                </span>
              </div>
              <div className="w-full bg-neutral-100 dark:bg-neutral-700 h-2 rounded-full overflow-hidden">
                <div
                  style={{
                    width: `${stats.total > 0 ? (stats.serverErrors / stats.total) * 100 : 0}%`,
                  }}
                  className="bg-rose-500 h-full rounded-full"
                />
              </div>
            </div>

            {/* 0 / Network / CORS */}
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-semibold text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-neutral-400" />
                  Erreurs Réseau / CORS / Déconnexion
                </span>
                <span className="font-mono font-bold text-neutral-900 dark:text-white">
                  {stats.networkErrors} (
                  {stats.total > 0
                    ? ((stats.networkErrors / stats.total) * 100).toFixed(0)
                    : 0}
                  %)
                </span>
              </div>
              <div className="w-full bg-neutral-100 dark:bg-neutral-700 h-2 rounded-full overflow-hidden">
                <div
                  style={{
                    width: `${stats.total > 0 ? (stats.networkErrors / stats.total) * 100 : 0}%`,
                  }}
                  className="bg-neutral-400 h-full rounded-full"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Card B: Répartition par Type d'Opération ITSM */}
        <div className="bg-white dark:bg-neutral-800/90 rounded-2xl border border-neutral-200 dark:border-neutral-700/80 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3 border-b border-neutral-100 dark:border-neutral-700/60 pb-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-800 dark:text-neutral-200 flex items-center gap-2">
              <Database className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>Opérations ITSM Effectuées</span>
            </h4>
            <span className="text-xs text-neutral-400 font-mono">Guichet & API</span>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between p-2.5 bg-neutral-50 dark:bg-neutral-850 rounded-xl">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-indigo-500" />
                <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                  Création de Tickets (POST)
                </span>
              </div>
              <span className="font-mono font-bold text-neutral-900 dark:text-white">
                {stats.sourceBreakdown.ticket_creation} requêtes
              </span>
            </div>

            <div className="flex items-center justify-between p-2.5 bg-neutral-50 dark:bg-neutral-850 rounded-xl">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                  Résolution / Clôture (PUT)
                </span>
              </div>
              <span className="font-mono font-bold text-neutral-900 dark:text-white">
                {stats.sourceBreakdown.ticket_resolution} requêtes
              </span>
            </div>

            <div className="flex items-center justify-between p-2.5 bg-neutral-50 dark:bg-neutral-850 rounded-xl">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-blue-500" />
                <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                  Scan Badge & CMDB (GET)
                </span>
              </div>
              <span className="font-mono font-bold text-neutral-900 dark:text-white">
                {stats.sourceBreakdown.badge_scan} requêtes
              </span>
            </div>

            <div className="flex items-center justify-between p-2.5 bg-neutral-50 dark:bg-neutral-850 rounded-xl">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-purple-500" />
                <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                  Pings & Tests de Santé
                </span>
              </div>
              <span className="font-mono font-bold text-neutral-900 dark:text-white">
                {stats.sourceBreakdown.ping} requêtes
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* DETAILED OFFLINE QUEUE INSPECTION                         */}
      {/* ========================================================= */}
      {queue.length > 0 && (
        <div className="bg-amber-50/70 dark:bg-amber-950/20 rounded-2xl border border-amber-300 dark:border-amber-800 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-200">
                Détail des {queue.length} Ticket(s) en File Hors-Ligne (Offline Queue)
              </h4>
            </div>
            <button
              onClick={handleSyncQueue}
              disabled={isSyncing}
              className="flex items-center gap-2 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-all cursor-pointer shadow-xs disabled:opacity-50"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Synchronisation...' : 'Synchroniser tout maintenant'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {queue.map((item) => (
              <div
                key={item.id}
                className="bg-white dark:bg-neutral-800 rounded-xl border border-amber-200 dark:border-amber-800/80 p-3.5 space-y-2 shadow-2xs"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-xs bg-amber-100 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 px-2 py-0.5 rounded">
                      {item.ticketCode}
                    </span>
                    <span className="text-xs font-bold text-neutral-900 dark:text-white truncate max-w-[180px]">
                      {item.ticketTitle}
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      soundEffects.playTick();
                      itsmService.removeFromQueue(item.id);
                    }}
                    className="text-neutral-400 hover:text-rose-600 cursor-pointer p-1"
                    title="Supprimer de la file"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="text-[11px] font-mono text-neutral-500 flex items-center justify-between">
                  <span>Endpoint : {item.endpoint}</span>
                  <span>{item.retryCount} essai(s)</span>
                </div>

                {item.lastError && (
                  <div className="p-2 bg-rose-50 dark:bg-rose-950/50 rounded-lg text-[10px] text-rose-700 dark:text-rose-300 font-mono">
                    Dernière erreur : {item.lastError}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* QUICK SHORTCUTS TO OTHER ITSM TABS                        */}
      {/* ========================================================= */}
      <div className="bg-neutral-50 dark:bg-neutral-850/60 rounded-2xl border border-neutral-200 dark:border-neutral-700/60 p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
        <span className="text-neutral-600 dark:text-neutral-300 font-medium">
          Besoin d'ajuster les endpoints ou d'inspecter chaque trame JSON ?
        </span>
        <div className="flex items-center gap-2 flex-wrap">
          {onNavigateSubTab ? (
            <>
              <button
                onClick={() => {
                  soundEffects.playTick();
                  onNavigateSubTab('connection');
                }}
                className="px-3 py-1.5 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 rounded-xl hover:bg-neutral-100 font-semibold cursor-pointer"
              >
                Paramètres HTTP
              </button>
              <button
                onClick={() => {
                  soundEffects.playTick();
                  onNavigateSubTab('mapping');
                }}
                className="px-3 py-1.5 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 rounded-xl hover:bg-neutral-100 font-semibold cursor-pointer"
              >
                Moteur de Mapping
              </button>
              <button
                onClick={() => {
                  soundEffects.playTick();
                  onNavigateSubTab('logs_queue');
                }}
                className="px-3 py-1.5 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 font-semibold cursor-pointer"
              >
                Inspecteur de Logs Détaillé
              </button>
            </>
          ) : onNavigateToItsmSettings ? (
            <button
              onClick={() => {
                soundEffects.playTick();
                onNavigateToItsmSettings();
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 font-semibold cursor-pointer"
            >
              <span>Accéder aux Paramètres & Logs ITSM</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
};
