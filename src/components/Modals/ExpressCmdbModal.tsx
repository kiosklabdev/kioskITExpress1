import React, { useState, useEffect, useRef } from 'react';
import { User, ExpressTemplateItem } from '../../types/kiosk';
import {
  ScanLine,
  X,
  CheckCircle2,
  AlertTriangle,
  QrCode,
  Database,
  Laptop,
  Check,
  RefreshCw,
} from 'lucide-react';
import { soundEffects } from '../../utils/audio';
import { itsmService } from '../../utils/itsmClient';
import { sanitizeAssetTag } from '../../utils/security';

interface ExpressCmdbModalProps {
  user: User;
  template: ExpressTemplateItem;
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (result: {
    newAssetTag?: string;
    oldAssetTag?: string;
    cmdbSyncStatus: 'synced' | 'needs_review';
    cmdbSyncMessage: string;
    note: string;
  }) => void;
}

// Tags de démonstration préconfigurés pour un test en 1 clic
const DEMO_PRESETS = {
  assign: [
    { tag: 'TAG-9941', label: 'Dell Latitude 5440 Neuf' },
    { tag: 'ECR-4412', label: 'Écran Dell UltraSharp 27" 4K' },
    { tag: 'SN-LOGI-8841', label: 'Clavier MX Keys Mini' },
    { tag: 'ERR-404-ASSET', label: '⚠️ Test Erreur CMDB (Asset inconnu)' },
  ],
  return: [
    { tag: 'ERR-STOCK-FAIL', label: '⚠️ Test Erreur Restitution CMDB' },
  ],
  exchangeNew: [
    { tag: 'TAG-9950', label: 'Dell XPS 15 (9530) Neuf' },
    { tag: 'MAC-M3-9012', label: 'MacBook Pro 16" M3' },
    { tag: 'ECR-5520', label: 'Écran Dell 32" Hub USB-C' },
    { tag: 'ERR-NOT-FOUND', label: '⚠️ Test Erreur CMDB 404' },
  ],
};

export const ExpressCmdbModal: React.FC<ExpressCmdbModalProps> = ({
  user,
  template,
  isOpen,
  onClose,
  onSubmit,
}) => {
  const impact = template.cmdbImpact || {
    action: 'none',
    newAssetTargetStatus: 'Déployé',
    oldAssetTargetStatus: 'En stock',
  };

  const action = impact.action; // 'assign' | 'return' | 'exchange' | 'none'

  const [newAssetTag, setNewAssetTag] = useState('');
  const [oldAssetTag, setOldAssetTag] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [cmdbPreviewStatus, setCmdbPreviewStatus] = useState<
    'ready' | 'loading' | 'success' | 'error'
  >('ready');
  const [statusFeedbackMessage, setStatusFeedbackMessage] = useState<string>('');

  const newAssetInputRef = useRef<HTMLInputElement>(null);
  const oldAssetInputRef = useRef<HTMLInputElement>(null);
  const submitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Nettoyage des timers en suspens à la fermeture ou au démontage
  useEffect(() => {
    return () => {
      if (submitTimerRef.current) {
        clearTimeout(submitTimerRef.current);
      }
    };
  }, []);

  // Focus automatique sur le champ de scan requis dès l'ouverture (Règle des 15 secondes)
  useEffect(() => {
    if (!isOpen) {
      if (submitTimerRef.current) {
        clearTimeout(submitTimerRef.current);
        submitTimerRef.current = null;
      }
      return;
    }

    setNewAssetTag('');
    setCmdbPreviewStatus('ready');
    setStatusFeedbackMessage('');
    setIsSubmitting(false);

    const primaryAsset =
      user.assignedAssets && user.assignedAssets.length > 0
        ? user.assignedAssets[0].assetTag
        : '';

    const focusTimer = setTimeout(() => {
      if (action === 'return') {
        oldAssetInputRef.current?.focus();
      } else if (action === 'exchange') {
        if (primaryAsset) {
          newAssetInputRef.current?.focus();
        } else {
          oldAssetInputRef.current?.focus();
        }
      } else if (action === 'assign') {
        newAssetInputRef.current?.focus();
      }
    }, 50);

    if (action === 'return' || action === 'exchange') {
      setOldAssetTag(primaryAsset);
    } else {
      setOldAssetTag('');
    }

    return () => clearTimeout(focusTimer);
  }, [isOpen, action, user]);

  if (!isOpen) return null;

  const handleSimulateScan = (field: 'new' | 'old', tag: string) => {
    const clean = sanitizeAssetTag(tag);
    soundEffects.playScanBeep();
    if (field === 'new') {
      setNewAssetTag(clean);
      newAssetInputRef.current?.focus();
    } else {
      setOldAssetTag(clean);
      if (action === 'exchange' && !newAssetTag) {
        newAssetInputRef.current?.focus();
      } else {
        oldAssetInputRef.current?.focus();
      }
    }
  };

  const handle1ClickCloture = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isSubmitting) return;

    // Nettoyage et validation stricte contre les injections ou caractères de contrôle douchette
    const cleanNew = sanitizeAssetTag(newAssetTag);
    const cleanOld = sanitizeAssetTag(oldAssetTag);

    if (action === 'assign' && !cleanNew) {
      soundEffects.playLowBoop();
      newAssetInputRef.current?.focus();
      return;
    }
    if (action === 'return' && !cleanOld) {
      soundEffects.playLowBoop();
      oldAssetInputRef.current?.focus();
      return;
    }
    if (action === 'exchange' && (!cleanOld || !cleanNew)) {
      soundEffects.playLowBoop();
      if (!cleanOld) oldAssetInputRef.current?.focus();
      else newAssetInputRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    setCmdbPreviewStatus('loading');
    soundEffects.playScanBeep();

    const ticketCode = `TK-2026-${Math.floor(100 + Math.random() * 900)}`;

    try {
      // Execute the real/simulated CMDB API call via itsmService
      const cmdbResult = await itsmService.executeCmdbTicketImpact({
        ticketCode,
        user: {
          id: user.id,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
        },
        impact,
        newAssetTag: cleanNew || undefined,
        oldAssetTag: cleanOld || undefined,
      });

      if (cmdbResult.success) {
        setCmdbPreviewStatus('success');
        setStatusFeedbackMessage(cmdbResult.message || 'CMDB à jour');
        soundEffects.playSuccessChime();

        submitTimerRef.current = setTimeout(() => {
          onSubmit({
            newAssetTag: cleanNew || undefined,
            oldAssetTag: cleanOld || undefined,
            cmdbSyncStatus: 'synced',
            cmdbSyncMessage: cmdbResult.message,
            note: `${template.defaultNote} [CMDB Synchronisée : ${
              cleanNew ? `Nouveau ${cleanNew} ➔ ${impact.newAssetTargetStatus}` : ''
            } ${cleanOld ? `| Ancien ${cleanOld} ➔ ${impact.oldAssetTargetStatus}` : ''}]`,
          });
        }, 350);
      } else {
        // Règle 4: Ne pas bloquer la création du ticket en cas d'échec CMDB
        setCmdbPreviewStatus('error');
        setStatusFeedbackMessage(cmdbResult.message || 'Erreur API CMDB');
        soundEffects.playLowBoop();

        submitTimerRef.current = setTimeout(() => {
          onSubmit({
            newAssetTag: cleanNew || undefined,
            oldAssetTag: cleanOld || undefined,
            cmdbSyncStatus: 'needs_review',
            cmdbSyncMessage: cmdbResult.message || 'Matériel non identifié dans la CMDB (À régulariser)',
            note: `${template.defaultNote} [⚠️ CMDB À RÉGULARISER : ${cmdbResult.message}]`,
          });
        }, 500);
      }
    } catch (err: any) {
      setCmdbPreviewStatus('error');
      const errMsg = err?.message || 'Erreur réseau CMDB';
      setStatusFeedbackMessage(errMsg);
      soundEffects.playLowBoop();

      submitTimerRef.current = setTimeout(() => {
        onSubmit({
          newAssetTag: cleanNew || undefined,
          oldAssetTag: cleanOld || undefined,
          cmdbSyncStatus: 'needs_review',
          cmdbSyncMessage: errMsg,
          note: `${template.defaultNote} [⚠️ CMDB À RÉGULARISER : ${errMsg}]`,
        });
      }, 500);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="w-full max-w-xl bg-white dark:bg-neutral-900 rounded-3xl border border-neutral-200 dark:border-neutral-700 shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between bg-neutral-50 dark:bg-neutral-850">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-neutral-900 dark:text-neutral-50 text-base">
                  {template.title}
                </h3>
                <span className="text-[10px] font-bold uppercase tracking-wider bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-full border border-indigo-200 dark:border-indigo-800">
                  {action === 'assign'
                    ? 'Attribution CMDB'
                    : action === 'return'
                    ? 'Restitution CMDB'
                    : 'Échange Standard CMDB'}
                </span>
              </div>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Bénéficiaire : <strong className="text-neutral-700 dark:text-neutral-300">{user.firstName} {user.lastName}</strong> ({user.department})
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 15-Second IT Counter Rule Banner */}
        <div className="px-6 py-2 bg-indigo-50/60 dark:bg-indigo-950/30 border-b border-indigo-100 dark:border-indigo-900/40 flex items-center justify-between text-[11px] text-indigo-900 dark:text-indigo-200">
          <span className="flex items-center gap-1.5 font-medium">
            <ScanLine className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
            <span>Règle des 15 secondes : scannez le code-barres et validez en 1 clic</span>
          </span>
          <span className="font-mono text-[10px] text-neutral-500">Touche [Entrée] pour valider</span>
        </div>

        {/* Form Body */}
        <form onSubmit={handle1ClickCloture} className="p-6 space-y-4">
          {/* FIELD 1: RESTITUTION / ANCIEN MATÉRIEL (If Return or Exchange) */}
          {(action === 'return' || action === 'exchange') && (
            <div className="p-4 rounded-2xl bg-neutral-50 dark:bg-neutral-850 border border-neutral-200 dark:border-neutral-750 space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5">
                  <span>Ancien Asset Tag (Restitué)</span>
                  <span className="text-rose-500">*</span>
                </label>
                <span className="text-[10px] font-semibold text-neutral-500 dark:text-neutral-400 bg-neutral-200/60 dark:bg-neutral-700/60 px-2 py-0.5 rounded">
                  Statut cible : <strong className="text-amber-600 dark:text-amber-400">{impact.oldAssetTargetStatus || 'En stock'}</strong>
                </span>
              </div>

              <div className="relative">
                <input
                  ref={oldAssetInputRef}
                  type="text"
                  value={oldAssetTag}
                  onChange={(e) => setOldAssetTag(e.target.value.toUpperCase())}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (action === 'exchange' && !newAssetTag) {
                        newAssetInputRef.current?.focus();
                      } else {
                        handle1ClickCloture();
                      }
                    }
                  }}
                  placeholder="Scannez l'ancien matériel ou sélectionnez ci-dessous..."
                  className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-neutral-800 border-2 border-neutral-200 dark:border-neutral-700 focus:border-indigo-500 focus:bg-white dark:focus:bg-neutral-800 rounded-xl font-mono text-sm text-neutral-900 dark:text-white font-bold focus:outline-none transition-all placeholder:text-neutral-400 placeholder:font-normal"
                />
                <QrCode className="w-5 h-5 text-neutral-400 absolute left-3 top-3 pointer-events-none" />
              </div>

              {/* Quick 1-click selection from user's current equipment */}
              {user.assignedAssets && user.assignedAssets.length > 0 && (
                <div className="pt-1">
                  <span className="text-[11px] text-neutral-500 dark:text-neutral-400 block mb-1">
                    Équipements actuels du collaborateur (1-clic) :
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {user.assignedAssets.map((asset) => (
                      <button
                        key={asset.id}
                        type="button"
                        onClick={() => handleSimulateScan('old', asset.assetTag)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-mono border transition-all cursor-pointer flex items-center gap-1.5 ${
                          oldAssetTag === asset.assetTag
                            ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-bold'
                            : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-750 text-neutral-700 dark:text-neutral-300'
                        }`}
                      >
                        <Laptop className="w-3 h-3 text-neutral-400" />
                        <span>{asset.assetTag}</span>
                        <span className="text-[10px] text-neutral-400 font-sans truncate max-w-[120px]">
                          ({asset.name})
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* FIELD 2: ATTRIBUTION / NOUVEAU MATÉRIEL (If Assign or Exchange) */}
          {(action === 'assign' || action === 'exchange') && (
            <div className="p-4 rounded-2xl bg-neutral-50 dark:bg-neutral-850 border border-neutral-200 dark:border-neutral-750 space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5">
                  <ScanLine className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>N° de série / Asset Tag NOUVEAU matériel</span>
                  <span className="text-rose-500">*</span>
                </label>
                <span className="text-[10px] font-semibold text-neutral-500 dark:text-neutral-400 bg-neutral-200/60 dark:bg-neutral-700/60 px-2 py-0.5 rounded">
                  Statut cible : <strong className="text-emerald-600 dark:text-emerald-400">{impact.newAssetTargetStatus || 'Déployé'}</strong>
                </span>
              </div>

              <div className="relative">
                <input
                  ref={newAssetInputRef}
                  type="text"
                  value={newAssetTag}
                  onChange={(e) => setNewAssetTag(e.target.value.toUpperCase())}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handle1ClickCloture();
                    }
                  }}
                  placeholder="Ex: TAG-9950 ou scan douchette / NFC..."
                  className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-neutral-800 border-2 border-dashed border-emerald-500/60 focus:border-emerald-600 focus:bg-white dark:focus:bg-neutral-800 rounded-xl font-mono text-sm text-neutral-900 dark:text-white font-bold focus:outline-none transition-all placeholder:text-neutral-400 placeholder:font-normal"
                />
                <QrCode className="w-5 h-5 text-emerald-600 dark:text-emerald-400 absolute left-3 top-3 pointer-events-none" />
              </div>

              {/* Demo test presets */}
              <div className="pt-1">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    Stock préparé au guichet (Test démo) :
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(action === 'exchange' ? DEMO_PRESETS.exchangeNew : DEMO_PRESETS.assign).map(
                    (demo) => (
                      <button
                        key={demo.tag}
                        type="button"
                        onClick={() => handleSimulateScan('new', demo.tag)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-mono border transition-all cursor-pointer ${
                          demo.tag.startsWith('ERR')
                            ? 'border-amber-300 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 hover:bg-amber-100'
                            : newAssetTag === demo.tag
                            ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-bold'
                            : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-750 text-neutral-700 dark:text-neutral-300'
                        }`}
                      >
                        <span>{demo.tag}</span>
                      </button>
                    )
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Target Impact Summary Banner */}
          <div className="p-3 bg-neutral-100/70 dark:bg-neutral-800/60 rounded-xl border border-neutral-200/80 dark:border-neutral-700/60 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <div className="text-[11px] text-neutral-600 dark:text-neutral-300">
                {action === 'assign' && (
                  <span>CMDB : Nouveau matériel passera à <strong>{impact.newAssetTargetStatus}</strong> (Assigné à {user.id})</span>
                )}
                {action === 'return' && (
                  <span>CMDB : Ancien matériel passera à <strong>{impact.oldAssetTargetStatus}</strong> (Désassigné / Au stock)</span>
                )}
                {action === 'exchange' && (
                  <span>CMDB : Ancien ➔ <strong>{impact.oldAssetTargetStatus}</strong> | Nouveau ➔ <strong>{impact.newAssetTargetStatus}</strong></span>
                )}
              </div>
            </div>
            <span className="text-[10px] font-mono text-neutral-400 shrink-0">Table: alm_asset</span>
          </div>

          {/* Footer Actions & Live Status Indicator (Requirement 4) */}
          <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {/* Visual Indicator (Green/Red) */}
            <div className="flex items-center gap-2">
              {cmdbPreviewStatus === 'loading' && (
                <div className="flex items-center gap-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Mise à jour CMDB en cours...</span>
                </div>
              )}

              {cmdbPreviewStatus === 'success' && (
                <div
                  title={statusFeedbackMessage || 'CMDB à jour'}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold animate-in fade-in"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>CMDB à jour</span>
                </div>
              )}

              {cmdbPreviewStatus === 'error' && (
                <div
                  title={statusFeedbackMessage || 'Erreur API CMDB'}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold animate-in fade-in"
                >
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>
                    Erreur CMDB{statusFeedbackMessage ? ` : ${statusFeedbackMessage}` : ' (À régulariser)'}
                  </span>
                </div>
              )}

              {cmdbPreviewStatus === 'ready' && (
                <div className="flex items-center gap-1.5 text-xs text-neutral-500">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span>CMDB prête pour clôture</span>
                </div>
              )}
            </div>

            {/* Buttons */}
            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="px-3 py-2 text-xs font-semibold text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl transition-colors cursor-pointer"
              >
                Annuler
              </button>

              <button
                type="submit"
                disabled={isSubmitting}
                className={`flex items-center gap-2 px-5 py-2.5 font-bold text-xs rounded-xl shadow-md transition-all cursor-pointer active:scale-[0.98] text-white ${
                  cmdbPreviewStatus === 'error'
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800'
                }`}
              >
                {isSubmitting ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                <span>Clôturer le ticket (1-Click)</span>
                <kbd className="font-mono text-[10px] bg-black/20 px-1.5 py-0.5 rounded">Entrée</kbd>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
