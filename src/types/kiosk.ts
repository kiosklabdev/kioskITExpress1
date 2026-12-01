export type AssetCategory = 'laptop' | 'phone' | 'monitor' | 'accessory' | 'tablet';

export interface Equipment {
  id: string;
  assetTag: string; // e.g. "TAG-8842"
  name: string; // e.g. "Dell XPS 15 (9520)"
  category: AssetCategory;
  serialNumber: string;
  model: string;
  status: 'assigned' | 'repair' | 'loaned';
}

export interface User {
  id: string;
  badgeNumber: string; // e.g. "BADGE-99412" or RFID hexadecimal
  firstName: string;
  lastName: string;
  email: string;
  department: string;
  site: string; // e.g. "Tour Horizon - Paris 13e"
  office: string; // e.g. "Étage 4 - Pôle Nord (B-412)"
  jobTitle: string;
  isVip?: boolean;
  avatarUrl?: string;
  assignedAssets: Equipment[];
  openTicketsCount?: number;
}

export type TicketCategory =
  | 'Accessoires'
  | 'Accès'
  | 'Matériel'
  | 'Prêt'
  | 'Télécom'
  | 'Logiciel'
  | 'Maintenance'
  | 'Autre';

export type TicketStatus =
  | 'Résolu'
  | 'En cours (Atelier)'
  | 'Prêt actif'
  | 'En attente';

export interface TicketEvent {
  id: string;
  timestamp: number;
  author: string;
  action: string;
  note?: string;
}

export interface Ticket {
  id: string;
  code: string; // e.g. "TK-2026-0492"
  timestamp: number;
  userId: string;
  userName: string;
  userDepartment: string;
  userSite: string;
  category: TicketCategory;
  title: string;
  description: string;
  status: TicketStatus;
  selectedAsset?: Equipment;
  loanerAssetTag?: string;
  loanerModel?: string;
  scannedNewAssetTag?: string;
  durationSeconds: number; // Duration of kiosk intervention
  technicianName: string;
  kioskId?: string;
  kioskName?: string;
  resolutionNote?: string;
  signatureDataUrl?: string;
  readyForPickup?: boolean; // When workshop repair is finished and awaiting employee pickup
  dueDate?: number; // e.g. for loaners return deadline
  events?: TicketEvent[];
  cmdbAction?: CmdbActionType;
  cmdbOldAssetTag?: string;
  cmdbNewAssetTag?: string;
  cmdbSyncStatus?: 'synced' | 'pending' | 'error' | 'needs_review' | 'not_applicable';
  cmdbSyncMessage?: string;
}

export type CmdbActionType = 'none' | 'assign' | 'return' | 'exchange';

export interface CmdbImpactConfig {
  action: CmdbActionType;
  newAssetTargetStatus: string; // e.g. "Déployé" ou "En service"
  oldAssetTargetStatus: string; // e.g. "En stock", "À reconditionner", "Hors service"
}

export interface LoanerDevice {
  id: string;
  assetTag: string;
  model: string;
  category: 'laptop' | 'charger' | 'headset' | 'phone';
  batteryHealth?: string;
  isAvailable: boolean;
  os: string;
}

export interface ExpressTemplateItem {
  id: string;
  shortcut: string;
  title: string;
  subtitle: string;
  category: TicketCategory;
  defaultStatus: TicketStatus;
  iconName: string;
  accentColor: {
    bg: string;
    border: string;
    text: string;
    darkBg: string;
    darkBorder: string;
    darkText: string;
    badgeBg: string;
  };
  actionType:
    | 'instant_resolve'
    | 'barcode_modal'
    | 'hardware_failure_modal'
    | 'loaner_laptop_modal'
    | 'custom_modal';
  defaultNote: string;
  cmdbImpact?: CmdbImpactConfig;
}

export interface KioskStats {
  ticketsToday: number;
  avgDurationSeconds: number;
  resolvedDirectlyRate: number; // percentage e.g. 94%
  activeLoaners: number;
}
