/**
 * Fonctions pures métier pour les tickets, l'inventaire CMDB et les kiosques.
 * Centralise la logique partagée (DRY) pour faciliter la maintenance et les tests unitaires.
 */

import { CmdbActionType, Equipment, ExpressTemplateItem, Ticket } from '../types/kiosk';
import { KioskLocation } from '../data/kiosks';

/**
 * Calcule la durée d'intervention au guichet en secondes (minimum 1.2s, arrondi à 0.1s).
 */
export function calculateInterventionDuration(
  startTimeMs: number | null,
  nowMs: number = Date.now()
): number {
  if (!startTimeMs || startTimeMs > nowMs) return 7.5;
  const duration = (nowMs - startTimeMs) / 1000;
  return Math.max(1.2, Math.round(duration * 10) / 10);
}

/**
 * Vérifie de manière uniforme si un ticket est rattaché à un kiosque donné.
 */
export function matchesKioskScope(ticket: Ticket, kiosk?: KioskLocation | null): boolean {
  if (!kiosk) return true;
  if (ticket.kioskId && ticket.kioskId === kiosk.id) return true;

  const targetName = kiosk.name.trim().toLowerCase();
  if (ticket.kioskName && ticket.kioskName.trim().toLowerCase() === targetName) return true;
  if (ticket.technicianName && ticket.technicianName.toLowerCase().includes(targetName)) return true;
  return false;
}

/**
 * Réordonne proprement une liste de tuiles modèles et réattribue les raccourcis clavier (1..N)
 * sans mutation directe des objets existants.
 */
export function reorderTemplatesWithShortcuts(
  templates: ExpressTemplateItem[],
  fromIndex: number,
  direction: 'up' | 'down'
): ExpressTemplateItem[] {
  const toIndex = direction === 'up' ? fromIndex - 1 : fromIndex + 1;
  if (
    fromIndex < 0 ||
    fromIndex >= templates.length ||
    toIndex < 0 ||
    toIndex >= templates.length
  ) {
    return templates;
  }

  const reordered = [...templates];
  const [moved] = reordered.splice(fromIndex, 1);
  reordered.splice(toIndex, 0, moved);

  return reordered.map((tpl, idx) => ({
    ...tpl,
    shortcut: String(idx + 1),
  }));
}

/**
 * Applique de manière pure l'impact CMDB sur la liste des équipements d'un collaborateur.
 */
export function applyCmdbInventoryImpact(
  currentAssets: Equipment[],
  cmdbAction: CmdbActionType | undefined,
  newAssetTag?: string,
  oldAssetTag?: string,
  ticketTitle = '',
  nowMs: number = Date.now()
): Equipment[] {
  if (!cmdbAction || cmdbAction === 'none') {
    return currentAssets;
  }

  if (cmdbAction === 'return' && oldAssetTag) {
    return currentAssets.filter((a) => a.assetTag !== oldAssetTag);
  }

  if (cmdbAction === 'assign' && newAssetTag) {
    const assignedItem: Equipment = {
      id: `ast-${nowMs}`,
      assetTag: newAssetTag,
      name: ticketTitle.replace('Attribution ', '') || 'Équipement DeskIT',
      category: 'laptop',
      serialNumber: `SN-${newAssetTag}`,
      model: 'Matériel Déployé DeskIT',
      status: 'assigned',
    };
    return [...currentAssets, assignedItem];
  }

  if (cmdbAction === 'exchange' && newAssetTag) {
    const exchangedItem: Equipment = {
      id: `ast-${nowMs}`,
      assetTag: newAssetTag,
      name: 'Matériel Remplacé (Échange)',
      category: 'laptop',
      serialNumber: `SN-${newAssetTag}`,
      model: 'Master Déployé Kiosque',
      status: 'assigned',
    };
    return currentAssets
      .filter((a) => a.assetTag !== oldAssetTag)
      .concat(exchangedItem);
  }

  return currentAssets;
}
