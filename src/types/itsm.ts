import { Equipment, CmdbImpactConfig } from './kiosk';

export type ItsmProvider = 'servicenow' | 'glpi' | 'jira' | 'easyvista' | 'bmcremedy' | 'custom';

export type ItsmAuthType = 'bearer' | 'apiKey' | 'basic' | 'oauth2';

export interface FieldMappingRule {
  id: string;
  kioskField: string;
  kioskFieldLabel: string;
  apiField: string;
  transformer: 'direct' | 'uppercase' | 'lowercase' | 'number' | 'iso_date' | 'boolean';
  defaultValue?: string;
  isActive: boolean;
}

export interface CmdbFieldMappingRule {
  id: string;
  cmdbField:
    | 'assetTag'
    | 'serialNumber'
    | 'status'
    | 'ownerId'
    | 'ownerEmail'
    | 'ownerName'
    | 'model'
    | 'lastUpdated';
  cmdbFieldLabel: string;
  apiField: string;
  transformer?: 'direct' | 'uppercase' | 'lowercase';
  isActive: boolean;
}

export interface CustomFieldRule {
  id: string;
  localKey: string;
  apiKey: string;
  valueType: 'static' | 'kiosk_token' | 'environment';
  staticValue: string;
  isActive: boolean;
}

export interface TemplateItsmRouting {
  serviceId?: string;
  categoryCode?: string;
  urgency?: string;
  targetStatus?: string;
  customPayloadJson?: string;
  cmdbImpact?: CmdbImpactConfig;
}

export interface ItsmEndpointsConfig {
  ping: string;
  createTicket: string;
  resolveTicket: string;
  getUser: string;
  getUserAssets: string;
  getUserTickets: string;
  updateAsset: string;
  getAsset: string;
}

export interface ItsmConfig {
  enabled: boolean;
  simulationMode: boolean; // Enables realistic mock responses if external server is unreachable or CORS restricted
  provider: ItsmProvider;
  name: string;
  baseUrl: string;
  authType: ItsmAuthType;
  bearerToken: string;
  apiKeyHeader: string;
  apiKeyValue: string;
  basicUsername: string;
  basicPassword: string;
  oauthToken: string;
  customHeaders: Array<{ id: string; key: string; value: string }>;
  endpoints: ItsmEndpointsConfig;
  fieldMappings: FieldMappingRule[];
  cmdbFieldMappings: CmdbFieldMappingRule[];
  customFields: CustomFieldRule[];
  templateRoutings: Record<string, TemplateItsmRouting>; // keyed by template id
  autoSyncOfflineQueue: boolean;
}

export interface ApiLogEntry {
  id: string;
  timestamp: number;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  url: string;
  requestHeaders: Record<string, string>;
  requestBody?: any;
  status: number;
  statusText: string;
  responseHeaders?: Record<string, string>;
  responseBody?: any;
  durationMs: number;
  isSimulation?: boolean;
  isError: boolean;
  source:
    | 'ticket_creation'
    | 'ticket_resolution'
    | 'badge_scan'
    | 'ping'
    | 'manual_test'
    | 'offline_sync'
    | 'cmdb_update';
}

export interface OfflineQueueItem {
  id: string;
  timestamp: number;
  action: 'create_ticket' | 'resolve_ticket' | 'update_cmdb';
  ticketId: string;
  ticketCode: string;
  ticketTitle: string;
  endpoint: string;
  method: 'POST' | 'PUT' | 'PATCH';
  payload: any;
  retryCount: number;
  lastError?: string;
}

export interface ItsmUserRecentTicket {
  id: string;
  number: string;
  title: string;
  status: string;
  createdDate: string;
  urgency?: string;
}

export interface ItsmUserLookupResult {
  source: 'itsm_api' | 'local_fallback';
  cmdbAssets: Equipment[];
  recentTickets: ItsmUserRecentTicket[];
  itsmUserId?: string;
}
