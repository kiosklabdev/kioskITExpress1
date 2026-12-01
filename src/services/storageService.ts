/**
 * Service de Gestion du Stockage Local Hybride (IndexedDB + LocalStorage)
 * Assure la résilience totale du Kiosque IT Express en cas de coupure réseau ou d'échec API :
 * - Persistance asynchrone haute capacité via IndexedDB
 * - Cache synchrone instantané (0ms au démarrage) via LocalStorage
 * - Encapsulation complète dans des blocs try/catch sécurisés
 */

import { User, Ticket } from '../types/kiosk';
import { OfflineQueueItem } from '../types/itsm';

const DB_NAME = 'DeskitExpressKioskDB';
const DB_VERSION = 1;

const STORE_OFFLINE_QUEUE = 'offline_queue';
const STORE_USERS = 'users_directory';
const STORE_TICKETS = 'tickets_history';
const STORE_KV = 'kiosk_kv_config';

// Clés LocalStorage de secours et d'accès synchrone immédiat
export const LS_KEYS = {
  CONFIG: 'kiosk_itsm_config_v1',
  LOGS: 'kiosk_itsm_logs_v1',
  QUEUE: 'kiosk_itsm_offline_queue_v1',
  USERS: 'kiosk_users_directory_v1',
  TICKETS: 'kiosk_tickets_today_v1',
  TEMPLATES: 'kiosk_templates',
  LOCK_STATE: 'kiosk_screen_locked_v1',
  CSV_STATUS: 'kiosk_last_csv_import_status_v1',
} as const;

export interface CsvSyncMetadata {
  lastSyncTimestamp: number;
  fileName: string;
  importedCount: number;
  updatedCount: number;
  rejectedCount: number;
  totalBadgesIndexed: number;
  status: 'synced' | 'warning' | 'error';
  message: string;
}

class KioskStorageService {
  private dbPromise: Promise<IDBDatabase | null> | null = null;

  constructor() {
    this.initIndexedDB();
  }

  /**
   * Initialise la base de données IndexedDB du navigateur de manière sécurisée.
   */
  private initIndexedDB(): Promise<IDBDatabase | null> {
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise((resolve) => {
      try {
        if (typeof window === 'undefined' || !('indexedDB' in window)) {
          resolve(null);
          return;
        }

        const request = window.indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = (event) => {
          try {
            const db = (event.target as IDBOpenDBRequest).result;
            if (!db.objectStoreNames.contains(STORE_OFFLINE_QUEUE)) {
              db.createObjectStore(STORE_OFFLINE_QUEUE, { keyPath: 'id' });
            }
            if (!db.objectStoreNames.contains(STORE_USERS)) {
              db.createObjectStore(STORE_USERS, { keyPath: 'id' });
            }
            if (!db.objectStoreNames.contains(STORE_TICKETS)) {
              db.createObjectStore(STORE_TICKETS, { keyPath: 'id' });
            }
            if (!db.objectStoreNames.contains(STORE_KV)) {
              db.createObjectStore(STORE_KV, { keyPath: 'key' });
            }
          } catch (upgradeErr) {
            console.warn('[StorageService] Avertissement création stores IndexedDB:', upgradeErr);
          }
        };

        request.onsuccess = () => {
          resolve(request.result);
        };

        request.onerror = () => {
          console.warn('[StorageService] IndexedDB indisponible, bascule sur LocalStorage.');
          resolve(null);
        };
      } catch (err) {
        console.warn('[StorageService] Exception ouverture IndexedDB:', err);
        resolve(null);
      }
    });

    return this.dbPromise;
  }

  /**
   * Sauvegarde générique clé-valeur dans IndexedDB + LocalStorage.
   */
  public async saveKeyValue<T>(key: string, value: T): Promise<void> {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (lsErr) {
      console.warn(`[StorageService] Quota LocalStorage atteint pour ${key}:`, lsErr);
    }

    try {
      const db = await this.initIndexedDB();
      if (!db) return;

      await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE_KV, 'readwrite');
        const store = tx.objectStore(STORE_KV);
        store.put({ key, value, updatedAt: Date.now() });
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch {
      // Silencieux : LocalStorage assure déjà la continuité
    }
  }

  /**
   * Lecture synchrone rapide depuis LocalStorage avec validation JSON.
   */
  public loadSync<T>(key: string, fallback: T): T {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed ?? fallback;
    } catch {
      return fallback;
    }
  }

  /**
   * Lecture asynchrone depuis IndexedDB (utile pour restaurer de gros volumes au démarrage).
   */
  public async loadAsync<T>(key: string, fallback: T): Promise<T> {
    try {
      const db = await this.initIndexedDB();
      if (db) {
        const idbResult = await new Promise<T | undefined>((resolve) => {
          const tx = db.transaction(STORE_KV, 'readonly');
          const store = tx.objectStore(STORE_KV);
          const req = store.get(key);
          req.onsuccess = () => resolve(req.result?.value);
          req.onerror = () => resolve(undefined);
        });
        if (idbResult !== undefined) {
          return idbResult;
        }
      }
    } catch {
      // Fallback sur LocalStorage
    }
    return this.loadSync<T>(key, fallback);
  }

  /**
   * Persiste la file d'attente hors-ligne (Tickets & Actions CMDB "À re-synchroniser")
   * dans IndexedDB ET LocalStorage pour garantir zéro perte de données.
   */
  public async saveOfflineQueue(queue: OfflineQueueItem[]): Promise<void> {
    await this.saveKeyValue(LS_KEYS.QUEUE, queue);

    try {
      const db = await this.initIndexedDB();
      if (!db) return;

      await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE_OFFLINE_QUEUE, 'readwrite');
        const store = tx.objectStore(STORE_OFFLINE_QUEUE);
        store.clear();
        for (const item of queue) {
          store.put(item);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch (err) {
      console.warn('[StorageService] Erreur écriture file IndexedDB:', err);
    }
  }

  /**
   * Persiste l'annuaire local des collaborateurs et badges RFID/NFC dans IndexedDB.
   */
  public async saveUsersDirectory(users: User[]): Promise<void> {
    await this.saveKeyValue(LS_KEYS.USERS, users);

    try {
      const db = await this.initIndexedDB();
      if (!db) return;

      await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE_USERS, 'readwrite');
        const store = tx.objectStore(STORE_USERS);
        store.clear();
        for (const u of users) {
          store.put(u);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch (err) {
      console.warn('[StorageService] Erreur sauvegarde annuaire IndexedDB:', err);
    }
  }

  /**
   * Charge l'annuaire des collaborateurs (LocalStorage synchrone + fallback initial).
   */
  public loadUsersDirectory(defaultUsers: User[]): User[] {
    const stored = this.loadSync<User[]>(LS_KEYS.USERS, []);
    if (Array.isArray(stored) && stored.length > 0) {
      return stored;
    }
    return defaultUsers;
  }

  /**
   * Persiste les tickets du jour dans IndexedDB et LocalStorage.
   */
  public async saveTickets(tickets: Ticket[]): Promise<void> {
    await this.saveKeyValue(LS_KEYS.TICKETS, tickets);

    try {
      const db = await this.initIndexedDB();
      if (!db) return;

      await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE_TICKETS, 'readwrite');
        const store = tx.objectStore(STORE_TICKETS);
        store.clear();
        for (const t of tickets) {
          store.put(t);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch {
      // ignore
    }
  }

  /**
   * Charge les tickets sauvegardés localement.
   */
  public loadTickets(defaultTickets: Ticket[]): Ticket[] {
    const stored = this.loadSync<Ticket[]>(LS_KEYS.TICKETS, []);
    if (Array.isArray(stored) && stored.length > 0) {
      return stored;
    }
    return defaultTickets;
  }

  /**
   * Sauvegarde le statut du dernier import CSV de badges collaborateurs.
   */
  public saveCsvSyncStatus(meta: CsvSyncMetadata): void {
    this.saveKeyValue(LS_KEYS.CSV_STATUS, meta);
  }

  /**
   * Récupère le statut du dernier import CSV de badges collaborateurs.
   */
  public loadCsvSyncStatus(): CsvSyncMetadata | null {
    return this.loadSync<CsvSyncMetadata | null>(LS_KEYS.CSV_STATUS, null);
  }
}

export const storageService = new KioskStorageService();
