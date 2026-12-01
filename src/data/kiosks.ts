export interface KioskLocation {
  id: string;
  name: string;
  site?: string;
  isVip?: boolean;
}

export const KIOSK_LOCATIONS: KioskLocation[] = [
  { id: 'kiosk-ang', name: 'Kiosque Angers' },
  { id: 'kiosk-bdx', name: 'Kiosque Bordeaux' },
  { id: 'kiosk-56rdl', name: 'Kiosque 56RDL' },
  { id: 'kiosk-aust1', name: 'Kiosque Austerlitz 1' },
  { id: 'kiosk-aust2', name: 'Kiosque Austerlitz 2' },
  { id: 'kiosk-bgn', name: 'Kiosque Bagneux' },
  { id: 'kiosk-campus', name: 'Kiosque Campus' },
  { id: 'kiosk-vip', name: 'Kiosque VIP', isVip: true },
];

export const DEFAULT_KIOSK = KIOSK_LOCATIONS[3]; // Kiosque Austerlitz 1 by default
