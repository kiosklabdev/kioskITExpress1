import { Ticket } from '../types/kiosk';
import { ItsmConfig, TemplateItsmRouting } from '../types/itsm';

/**
 * Builds the outbound JSON payload for a ticket according to active field mappings
 * and template-specific routing rules.
 */
export function buildItsmPayload(
  ticket: Ticket,
  templateRouting?: TemplateItsmRouting,
  config?: ItsmConfig
): Record<string, any> {
  const payload: Record<string, any> = {};

  // Extract raw ticket fields
  const ticketValues: Record<string, any> = {
    id: ticket.id,
    code: ticket.code,
    timestamp: ticket.timestamp,
    userId: ticket.userId,
    userName: ticket.userName,
    userDepartment: ticket.userDepartment,
    userSite: ticket.userSite,
    category: ticket.category,
    title: ticket.title,
    description: ticket.description,
    status: ticket.status,
    selectedAssetTag: ticket.selectedAsset?.assetTag || '',
    selectedAssetModel: ticket.selectedAsset?.name || '',
    selectedAssetCategory: ticket.selectedAsset?.category || '',
    loanerAssetTag: ticket.loanerAssetTag || '',
    loanerModel: ticket.loanerModel || '',
    scannedNewAssetTag: ticket.scannedNewAssetTag || '',
    durationSeconds: ticket.durationSeconds,
    technicianName: ticket.technicianName,
    kioskId: ticket.kioskId || '',
    kioskName: ticket.kioskName || '',
    resolutionNote: ticket.resolutionNote || '',
    readyForPickup: ticket.readyForPickup || false,
    dueDate: ticket.dueDate ? new Date(ticket.dueDate).toISOString() : '',
    cmdbAction: ticket.cmdbAction || '',
    cmdbNewAssetTag: ticket.cmdbNewAssetTag || '',
    cmdbOldAssetTag: ticket.cmdbOldAssetTag || '',
    cmdbSyncStatus: ticket.cmdbSyncStatus || '',
  };

  // 1. Apply Field Mappings
  if (config?.fieldMappings) {
    for (const rule of config.fieldMappings) {
      if (!rule.isActive || !rule.apiField) continue;

      let rawVal = ticketValues[rule.kioskField];
      if (rawVal === undefined || rawVal === null || rawVal === '') {
        if (rule.defaultValue) {
          rawVal = rule.defaultValue;
        } else {
          continue;
        }
      }

      let transformedVal: any = rawVal;
      switch (rule.transformer) {
        case 'uppercase':
          transformedVal = String(rawVal).toUpperCase();
          break;
        case 'lowercase':
          transformedVal = String(rawVal).toLowerCase();
          break;
        case 'number':
          transformedVal = Number(rawVal) || 0;
          break;
        case 'boolean':
          transformedVal = Boolean(rawVal);
          break;
        case 'iso_date':
          transformedVal = typeof rawVal === 'number' ? new Date(rawVal).toISOString() : String(rawVal);
          break;
        case 'direct':
        default:
          transformedVal = rawVal;
          break;
      }

      payload[rule.apiField] = transformedVal;
    }
  } else {
    // Basic fallback if no rules
    payload.code = ticket.code;
    payload.title = ticket.title;
    payload.description = ticket.description;
    payload.caller = ticket.userName;
    payload.state = ticket.status;
  }

  // 2. Apply Custom Fields
  if (config?.customFields) {
    for (const cf of config.customFields) {
      if (!cf.isActive || !cf.apiKey) continue;

      if (cf.valueType === 'static') {
        payload[cf.apiKey] = cf.staticValue;
      } else if (cf.valueType === 'kiosk_token') {
        // dynamic token replacement e.g. {{kioskName}} or {{technicianName}}
        let val = cf.staticValue;
        val = val.replace(/\{\{kioskName\}\}/g, ticket.kioskName || '');
        val = val.replace(/\{\{technicianName\}\}/g, ticket.technicianName || '');
        val = val.replace(/\{\{code\}\}/g, ticket.code);
        payload[cf.apiKey] = val;
      } else {
        payload[cf.apiKey] = cf.staticValue;
      }
    }
  }

  // 3. Apply Template Routing Specifics (if present)
  if (templateRouting) {
    if (templateRouting.serviceId) {
      payload.service_id = templateRouting.serviceId;
    }
    if (templateRouting.categoryCode) {
      payload.category_code = templateRouting.categoryCode;
    }
    if (templateRouting.urgency) {
      payload.urgency = templateRouting.urgency;
    }
    if (templateRouting.targetStatus) {
      payload.itsm_status = templateRouting.targetStatus;
    }

    // Merge custom JSON override if defined
    if (templateRouting.customPayloadJson?.trim()) {
      try {
        const extraJson = JSON.parse(templateRouting.customPayloadJson.trim());
        Object.assign(payload, extraJson);
      } catch (err) {
        console.warn('Invalid customPayloadJson in templateRouting:', err);
      }
    }
  }

  return payload;
}
