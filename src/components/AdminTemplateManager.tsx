import React, { useState, useEffect } from 'react';
import { ExpressTemplateItem } from '../types/kiosk';
import { KioskLocation } from '../data/kiosks';
import { renderTemplateIcon } from '../utils/templateIcons';
import {
  ShieldCheck,
  Plus,
  RotateCcw,
  Pencil,
  Copy,
  Trash2,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  CheckCircle2,
  MonitorCheck,
  LayoutGrid,
  Check,
  AlertTriangle,
  X,
  PlugZap,
  BarChart3,
  Database,
} from 'lucide-react';
import { soundEffects } from '../utils/audio';
import { ItsmAdminModule } from './ItsmAdminModule';
import { ApiStatsView } from './ApiStatsView';
import { itsmService } from '../utils/itsmClient';

type ConfirmDialogState =
  | { type: 'delete_kiosk'; kiosk: KioskLocation }
  | { type: 'delete_template'; id: string; title: string }
  | { type: 'reset_templates' }
  | { type: 'reset_kiosks' }
  | { type: 'alert_min_kiosks' }
  | { type: 'alert_min_templates' }
  | null;

interface AdminTemplateManagerProps {
  templates: ExpressTemplateItem[];
  onAddOrEditTemplate: (template: ExpressTemplateItem) => void;
  onReorderTemplates: (fromIndex: number, direction: 'up' | 'down') => void;
  onDeleteTemplate: (templateId: string) => void;
  onResetDefaultTemplates: () => void;
  onOpenCreateModal: () => void;
  onOpenEditModal: (template: ExpressTemplateItem) => void;

  // Kiosks management
  kiosks: KioskLocation[];
  currentKiosk: KioskLocation;
  onSelectKiosk: (kiosk: KioskLocation) => void;
  onOpenCreateKioskModal: () => void;
  onOpenEditKioskModal: (kiosk: KioskLocation) => void;
  onDeleteKiosk: (kioskId: string) => void;
  onResetDefaultKiosks: () => void;

  onExitAdmin: () => void;
}

export const AdminTemplateManager: React.FC<AdminTemplateManagerProps> = ({
  templates,
  onAddOrEditTemplate,
  onReorderTemplates,
  onDeleteTemplate,
  onResetDefaultTemplates,
  onOpenCreateModal,
  onOpenEditModal,

  kiosks,
  currentKiosk,
  onSelectKiosk,
  onOpenCreateKioskModal,
  onOpenEditKioskModal,
  onDeleteKiosk,
  onResetDefaultKiosks,

  onExitAdmin,
}) => {
  const [adminTab, setAdminTab] = useState<'templates' | 'kiosks' | 'stats' | 'itsm'>('templates');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [dialogState, setDialogState] = useState<ConfirmDialogState>(null);
  const [offlineQueueCount, setOfflineQueueCount] = useState<number>(() => itsmService.getQueue().length);

  useEffect(() => {
    return itsmService.onQueueChange((q) => setOfflineQueueCount(q.length));
  }, []);

  // Duplicate a template quickly
  const handleDuplicate = (tpl: ExpressTemplateItem) => {
    soundEffects.playTick();
    const nextShortcut = ['1', '2', '3', '4', '5', '6', '7', '8', '9'].find(
      (s) => !templates.some((t) => t.shortcut === s)
    ) || '9';

    const duplicated: ExpressTemplateItem = {
      ...tpl,
      id: `tpl-${Date.now()}`,
      title: `${tpl.title} (Copie)`,
      shortcut: nextShortcut,
    };
    onAddOrEditTemplate(duplicated);
    setCopiedId(duplicated.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Réordonne les tuiles modèles et recalcule les raccourcis clavier sans mutation directe
  const handleMove = (index: number, direction: 'up' | 'down') => {
    if (
      (direction === 'up' && index === 0) ||
      (direction === 'down' && index === templates.length - 1)
    ) {
      return;
    }
    soundEffects.playTick();
    onReorderTemplates(index, direction);
  };

  const handleDeleteTemplatePrompt = (id: string, title: string) => {
    soundEffects.playTick();
    if (templates.length <= 1) {
      setDialogState({ type: 'alert_min_templates' });
      return;
    }
    setDialogState({ type: 'delete_template', id, title });
  };

  const handleDeleteKioskPrompt = (kiosk: KioskLocation) => {
    soundEffects.playTick();
    if (kiosks.length <= 1) {
      setDialogState({ type: 'alert_min_kiosks' });
      return;
    }
    setDialogState({ type: 'delete_kiosk', kiosk });
  };

  return (
    <div className="w-full max-w-7xl mx-auto flex flex-col gap-5 animate-in fade-in duration-150">
      {/* Top Admin Banner */}
      <div className="bg-gradient-to-r from-blue-900 to-indigo-900 text-white rounded-3xl p-6 shadow-md border border-blue-700/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6 text-blue-300" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg md:text-xl font-bold tracking-tight text-white">
                Console Administrateur DeskIT
              </h2>
              <span className="text-[10px] uppercase font-bold tracking-wider bg-blue-500 text-white px-2 py-0.5 rounded-full">
                Accès Restreint
              </span>
            </div>
            <p className="text-xs text-blue-200 mt-1 max-w-2xl leading-relaxed">
              Personnalisez les <strong>modèles de tuiles</strong> du guichet ou gérez la liste de vos <strong>kiosques IT physiques</strong>.
            </p>
          </div>
        </div>

        {/* Header Actions */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={onExitAdmin}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-neutral-800/80 hover:bg-neutral-800 border border-neutral-700 rounded-xl transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Quitter le mode Admin</span>
          </button>
        </div>
      </div>

      {/* Main Tabs Navigation */}
      <div className="flex items-center gap-2 border-b border-neutral-200 dark:border-neutral-800 pb-1">
        <button
          onClick={() => {
            soundEffects.playTick();
            setAdminTab('templates');
          }}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs md:text-sm font-bold transition-all cursor-pointer ${
            adminTab === 'templates'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
          }`}
        >
          <LayoutGrid className="w-4 h-4" />
          <span>Modèles de Tuiles ({templates.length})</span>
        </button>

        <button
          onClick={() => {
            soundEffects.playTick();
            setAdminTab('kiosks');
          }}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs md:text-sm font-bold transition-all cursor-pointer ${
            adminTab === 'kiosks'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
          }`}
        >
          <MonitorCheck className="w-4 h-4" />
          <span>Gestion des Kiosques ({kiosks.length})</span>
        </button>

        <button
          onClick={() => {
            soundEffects.playTick();
            setAdminTab('stats');
          }}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs md:text-sm font-bold transition-all cursor-pointer ${
            adminTab === 'stats'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          <span>Statistiques API</span>
          {offlineQueueCount > 0 && (
            <span className="font-mono text-[10px] px-1.5 py-0.2 rounded-full bg-amber-500 text-white font-bold animate-pulse">
              {offlineQueueCount}
            </span>
          )}
        </button>

        <button
          onClick={() => {
            soundEffects.playTick();
            setAdminTab('itsm');
          }}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs md:text-sm font-bold transition-all cursor-pointer ${
            adminTab === 'itsm'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
          }`}
        >
          <PlugZap className="w-4 h-4" />
          <span>Configuration & Mappings ITSM</span>
        </button>
      </div>

      {adminTab === 'templates' ? (
        /* ========================================================= */
        /* TAB 1: MODÈLES DE TUILES ONE-CLICK                        */
        /* ========================================================= */
        <>
          {/* Toolbar strip */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-neutral-800/90 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-700 shadow-xs">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-neutral-800 dark:text-neutral-200 block">
                Tuiles actives sur le Guichet ({templates.length})
              </span>
              <span className="text-xs text-neutral-500 dark:text-neutral-400">
                Ordonnées par raccourci clavier de 1 à {templates.length}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  soundEffects.playTick();
                  setDialogState({ type: 'reset_templates' });
                }}
                title="Rétablir les tuiles d'origine"
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-xl border border-neutral-200 dark:border-neutral-700 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Modèles par défaut</span>
              </button>

              <button
                onClick={onOpenCreateModal}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-semibold text-xs rounded-xl shadow-sm transition-all cursor-pointer active:scale-[0.98]"
              >
                <Plus className="w-4 h-4" />
                <span>Créer un modèle de tuile</span>
              </button>
            </div>
          </div>

          {/* Grid of Templates in Admin Mode */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {templates.map((tpl, index) => {
              const isInstant = tpl.actionType === 'instant_resolve';

              return (
                <div
                  key={tpl.id}
                  className="bg-white dark:bg-neutral-800/90 rounded-2xl border border-neutral-200 dark:border-neutral-700 shadow-xs hover:shadow-md transition-all p-4 md:p-5 flex flex-col justify-between"
                >
                  <div>
                    {/* Top row: Icon + Shortcut number + status badge */}
                    <div className="flex items-start justify-between gap-2">
                      <div
                        className={`w-11 h-11 rounded-xl flex items-center justify-center ${tpl.accentColor.bg} ${tpl.accentColor.darkBg} ${tpl.accentColor.text} ${tpl.accentColor.darkText}`}
                      >
                        {renderTemplateIcon(tpl.iconName, 'w-5 h-5')}
                      </div>

                      <div className="flex items-center gap-1.5">
                        {isInstant && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/80 px-2 py-0.5 rounded-full">
                            1-Clic
                          </span>
                        )}
                        <span className="font-mono text-xs font-bold text-neutral-500 bg-neutral-100 dark:bg-neutral-700 w-6 h-6 rounded-md flex items-center justify-center border border-neutral-200 dark:border-neutral-600">
                          {tpl.shortcut}
                        </span>
                      </div>
                    </div>

                    {/* Title & Subtitle */}
                    <div className="mt-3">
                      <h4 className="text-base font-bold text-neutral-900 dark:text-neutral-50 tracking-tight">
                        {tpl.title}
                      </h4>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 line-clamp-2 leading-relaxed">
                        {tpl.subtitle}
                      </p>
                    </div>

                    {/* Metadata */}
                    <div className="mt-3 pt-2.5 border-t border-neutral-100 dark:border-neutral-700/60 flex items-center justify-between text-[11px] text-neutral-400">
                      <span>Catégorie : {tpl.category}</span>
                      <span className="font-semibold text-neutral-700 dark:text-neutral-300">
                        {tpl.defaultStatus}
                      </span>
                    </div>

                    {/* CMDB Impact Badge */}
                    {tpl.cmdbImpact && tpl.cmdbImpact.action !== 'none' && (
                      <div className="mt-2 flex items-center justify-between px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/60 text-[10px] text-indigo-700 dark:text-indigo-300 font-semibold">
                        <span className="flex items-center gap-1">
                          <Database className="w-3 h-3 text-indigo-500" />
                          <span>
                            CMDB :{' '}
                            {tpl.cmdbImpact.action === 'assign'
                              ? 'Attribution'
                              : tpl.cmdbImpact.action === 'return'
                              ? 'Restitution'
                              : 'Échange standard'}
                          </span>
                        </span>
                        <span className="font-mono text-[9px] text-indigo-500 font-bold">
                          {tpl.cmdbImpact.action === 'assign'
                            ? `➔ ${tpl.cmdbImpact.newAssetTargetStatus}`
                            : tpl.cmdbImpact.action === 'return'
                            ? `➔ ${tpl.cmdbImpact.oldAssetTargetStatus}`
                            : `Échange`}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Actions Toolbar */}
                  <div className="mt-4 pt-3 border-t border-neutral-100 dark:border-neutral-700/60 flex items-center justify-between">
                    {/* Reordering */}
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleMove(index, 'up')}
                        disabled={index === 0}
                        title="Monter"
                        className="p-1.5 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 disabled:opacity-30 disabled:pointer-events-none hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg transition-colors cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleMove(index, 'down')}
                        disabled={index === templates.length - 1}
                        title="Descendre"
                        className="p-1.5 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 disabled:opacity-30 disabled:pointer-events-none hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg transition-colors cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Edit, Copy, Delete */}
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleDuplicate(tpl)}
                        title="Dupliquer"
                        className="p-1.5 text-neutral-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/60 rounded-lg transition-colors cursor-pointer"
                      >
                        {copiedId === tpl.id ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>

                      <button
                        onClick={() => onOpenEditModal(tpl)}
                        title="Modifier le modèle"
                        className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-neutral-700 dark:text-neutral-200 bg-neutral-100 dark:bg-neutral-700 hover:bg-neutral-200 dark:hover:bg-neutral-600 rounded-lg transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Modifier</span>
                      </button>

                      <button
                        onClick={() => handleDeleteTemplatePrompt(tpl.id, tpl.title)}
                        title="Supprimer la tuile"
                        className="p-1.5 text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 rounded-lg transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : adminTab === 'kiosks' ? (
        /* ========================================================= */
        /* TAB 2: GESTION DES KIOSQUES IT                            */
        /* ========================================================= */
        <>
          {/* Toolbar strip */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-neutral-800/90 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-700 shadow-xs">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-neutral-800 dark:text-neutral-200 block">
                Liste des Kiosques IT configurés ({kiosks.length})
              </span>
              <span className="text-xs text-neutral-500 dark:text-neutral-400">
                Guichets disponibles dans le sélecteur rapide de l’application
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  soundEffects.playTick();
                  setDialogState({ type: 'reset_kiosks' });
                }}
                title="Rétablir les 8 kiosques d'origine"
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-xl border border-neutral-200 dark:border-neutral-700 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Kiosques par défaut</span>
              </button>

              <button
                onClick={onOpenCreateKioskModal}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-semibold text-xs rounded-xl shadow-sm transition-all cursor-pointer active:scale-[0.98]"
              >
                <Plus className="w-4 h-4" />
                <span>Ajouter un Kiosque</span>
              </button>
            </div>
          </div>

          {/* Grid of Kiosks */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {kiosks.map((kiosk, idx) => {
              const isCurrent = kiosk.id === currentKiosk.id;

              return (
                <div
                  key={kiosk.id}
                  className={`bg-white dark:bg-neutral-800/90 rounded-2xl border p-4 shadow-xs transition-all flex flex-col justify-between ${
                    isCurrent
                      ? 'border-blue-500 ring-2 ring-blue-500/20'
                      : 'border-neutral-200 dark:border-neutral-700 hover:border-neutral-300'
                  }`}
                >
                  <div>
                    {/* Top Row: Icon + VIP badge + Active indicator */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs ${
                            isCurrent
                              ? 'bg-blue-600 text-white shadow-xs'
                              : 'bg-neutral-100 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-300'
                          }`}
                        >
                          {kiosk.isVip ? '★' : <MonitorCheck className="w-4 h-4" />}
                        </div>
                        <span className="font-mono text-xs font-bold text-neutral-400">
                          #{idx + 1}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {kiosk.isVip && (
                          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/80 px-2 py-0.5 rounded-full">
                            VIP
                          </span>
                        )}
                        {isCurrent && (
                          <span className="text-[10px] font-bold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/80 px-2 py-0.5 rounded-full flex items-center gap-1 border border-blue-200 dark:border-blue-800">
                            <Check className="w-3 h-3" />
                            Actif
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Kiosk Name only (no subtitles or comments) */}
                    <div className="mt-3">
                      <h4 className="text-base font-bold text-neutral-900 dark:text-neutral-50 tracking-tight">
                        {kiosk.name}
                      </h4>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="mt-4 pt-3 border-t border-neutral-100 dark:border-neutral-700/60 flex items-center justify-between">
                    <div>
                      {!isCurrent && (
                        <button
                          onClick={() => {
                            soundEffects.playTick();
                            onSelectKiosk(kiosk);
                          }}
                          className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                        >
                          Activer sur ce poste
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => onOpenEditKioskModal(kiosk)}
                        title="Modifier le nom ou le statut"
                        className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-neutral-700 dark:text-neutral-200 bg-neutral-100 dark:bg-neutral-700 hover:bg-neutral-200 dark:hover:bg-neutral-600 rounded-lg transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Modifier</span>
                      </button>

                      <button
                        onClick={() => handleDeleteKioskPrompt(kiosk)}
                        title="Supprimer ce kiosque"
                        className="p-1.5 text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 rounded-lg transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : adminTab === 'stats' ? (
        /* ========================================================= */
        /* TAB 3: STATISTIQUES & MONITORING API ITSM                 */
        /* ========================================================= */
        <ApiStatsView onNavigateToItsmSettings={() => setAdminTab('itsm')} />
      ) : (
        /* ========================================================= */
        /* TAB 4: CONNEXION & CONFIGURATION API ITSM UNIVERSEL       */
        /* ========================================================= */
        <ItsmAdminModule templates={templates} initialSubTab="connection" />
      )}

      {/* In-App Confirmation & Alert Modal (100% reliable inside iframes) */}
      {dialogState && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-white dark:bg-neutral-900 rounded-3xl border border-neutral-200 dark:border-neutral-700 shadow-2xl p-6 flex flex-col gap-4 animate-in zoom-in-95 duration-150">
            {/* Top Icon & Close */}
            <div className="flex items-center justify-between">
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
                  dialogState.type === 'delete_kiosk' || dialogState.type === 'delete_template'
                    ? 'bg-rose-50 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/60'
                    : dialogState.type === 'alert_min_kiosks' || dialogState.type === 'alert_min_templates'
                    ? 'bg-amber-50 dark:bg-amber-950/80 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-900/60'
                    : 'bg-blue-50 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-900/60'
                }`}
              >
                {dialogState.type === 'delete_kiosk' || dialogState.type === 'delete_template' ? (
                  <Trash2 className="w-6 h-6" />
                ) : dialogState.type === 'alert_min_kiosks' || dialogState.type === 'alert_min_templates' ? (
                  <AlertTriangle className="w-6 h-6" />
                ) : (
                  <RotateCcw className="w-6 h-6" />
                )}
              </div>
              <button
                onClick={() => setDialogState(null)}
                className="p-1.5 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 rounded-xl hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content Text */}
            <div>
              <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100">
                {dialogState.type === 'delete_kiosk' && 'Supprimer ce kiosque ?'}
                {dialogState.type === 'delete_template' && 'Supprimer ce modèle de tuile ?'}
                {dialogState.type === 'reset_kiosks' && 'Rétablir les 8 kiosques d’origine ?'}
                {dialogState.type === 'reset_templates' && 'Rétablir les modèles par défaut ?'}
                {dialogState.type === 'alert_min_kiosks' && 'Suppression impossible'}
                {dialogState.type === 'alert_min_templates' && 'Suppression impossible'}
              </h3>
              <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1.5 leading-relaxed">
                {dialogState.type === 'delete_kiosk' && (
                  <>
                    Êtes-vous certain de vouloir supprimer le <strong>« {dialogState.kiosk.name} »</strong> ?
                    {dialogState.kiosk.id === currentKiosk.id && (
                      <span className="block mt-1 text-amber-600 dark:text-amber-400">
                        Ce kiosque étant actuellement actif, l'application basculera automatiquement sur un autre guichet disponible.
                      </span>
                    )}
                  </>
                )}
                {dialogState.type === 'delete_template' && (
                  <>
                    Êtes-vous certain de vouloir retirer la tuile <strong>« {dialogState.title} »</strong> du guichet express ?
                  </>
                )}
                {dialogState.type === 'reset_kiosks' && (
                  <>
                    Cette opération va réinitialiser la liste complète des guichets vers les 8 kiosques standard (Angers, Bordeaux, 56RDL, Austerlitz 1, Austerlitz 2, Bagneux, Campus, VIP).
                  </>
                )}
                {dialogState.type === 'reset_templates' && (
                  <>
                    Cette opération va rétablir les 8 tuiles One-Click standard d'origine sur le guichet express.
                  </>
                )}
                {dialogState.type === 'alert_min_kiosks' && (
                  <>
                    Vous devez conserver au moins un kiosque actif dans l'application. Vous ne pouvez pas supprimer le dernier kiosque existant.
                  </>
                )}
                {dialogState.type === 'alert_min_templates' && (
                  <>
                    Vous devez conserver au moins un modèle de ticket actif pour permettre les prises en charge au guichet.
                  </>
                )}
              </p>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-neutral-100 dark:border-neutral-800">
              {dialogState.type === 'alert_min_kiosks' || dialogState.type === 'alert_min_templates' ? (
                <button
                  onClick={() => setDialogState(null)}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold cursor-pointer shadow-xs transition-colors"
                >
                  Compris
                </button>
              ) : (
                <>
                  <button
                    onClick={() => setDialogState(null)}
                    className="px-4 py-2 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-300 rounded-xl text-xs font-semibold cursor-pointer transition-colors"
                  >
                    Annuler
                  </button>
                  <button
                    onClick={() => {
                      if (dialogState.type === 'delete_kiosk') {
                        soundEffects.playTick();
                        onDeleteKiosk(dialogState.kiosk.id);
                      } else if (dialogState.type === 'delete_template') {
                        soundEffects.playTick();
                        onDeleteTemplate(dialogState.id);
                      } else if (dialogState.type === 'reset_kiosks') {
                        soundEffects.playSuccessChime();
                        onResetDefaultKiosks();
                      } else if (dialogState.type === 'reset_templates') {
                        soundEffects.playSuccessChime();
                        onResetDefaultTemplates();
                      }
                      setDialogState(null);
                    }}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold text-white shadow-xs cursor-pointer transition-colors ${
                      dialogState.type === 'delete_kiosk' || dialogState.type === 'delete_template'
                        ? 'bg-rose-600 hover:bg-rose-700'
                        : 'bg-blue-600 hover:bg-blue-700'
                    }`}
                  >
                    {dialogState.type === 'delete_kiosk' && 'Oui, supprimer le kiosque'}
                    {dialogState.type === 'delete_template' && 'Oui, supprimer la tuile'}
                    {dialogState.type === 'reset_kiosks' && 'Rétablir les 8 kiosques'}
                    {dialogState.type === 'reset_templates' && 'Rétablir les modèles'}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
