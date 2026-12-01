import React, { useState, useEffect } from 'react';
import { ExpressTemplateItem, TicketCategory, TicketStatus, CmdbActionType } from '../../types/kiosk';
import { TEMPLATE_ICONS, COLOR_PALETTES, renderTemplateIcon } from '../../utils/templateIcons';
import { CheckCircle2, X, Sparkles, ShieldCheck, ArrowUpRight, Database } from 'lucide-react';
import { soundEffects } from '../../utils/audio';

interface EditTemplateModalProps {
  isOpen: boolean;
  template: ExpressTemplateItem | null; // null = new template
  existingShortcuts: string[];
  onClose: () => void;
  onSave: (template: ExpressTemplateItem) => void;
}

const CATEGORIES: TicketCategory[] = [
  'Accessoires',
  'Accès',
  'Matériel',
  'Prêt',
  'Télécom',
  'Logiciel',
  'Maintenance',
  'Autre',
];

export const EditTemplateModal: React.FC<EditTemplateModalProps> = ({
  isOpen,
  template,
  existingShortcuts,
  onClose,
  onSave,
}) => {
  const isEditing = Boolean(template);

  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [shortcut, setShortcut] = useState('1');
  const [category, setCategory] = useState<TicketCategory>('Accessoires');
  const [defaultStatus, setDefaultStatus] = useState<TicketStatus>('Résolu');
  const [actionType, setActionType] = useState<ExpressTemplateItem['actionType']>('instant_resolve');
  const [iconName, setIconName] = useState('Zap');
  const [selectedPaletteId, setSelectedPaletteId] = useState('amber');
  const [defaultNote, setDefaultNote] = useState('');

  // CMDB Impact State
  const [cmdbAction, setCmdbAction] = useState<CmdbActionType>('none');
  const [newAssetTargetStatus, setNewAssetTargetStatus] = useState('Déployé');
  const [oldAssetTargetStatus, setOldAssetTargetStatus] = useState('En stock');

  useEffect(() => {
    if (isOpen) {
      if (template) {
        setTitle(template.title);
        setSubtitle(template.subtitle);
        setShortcut(template.shortcut);
        setCategory(template.category);
        setDefaultStatus(template.defaultStatus);
        setActionType(template.actionType);
        setIconName(template.iconName);
        setDefaultNote(template.defaultNote);

        if (template.cmdbImpact) {
          setCmdbAction(template.cmdbImpact.action);
          setNewAssetTargetStatus(template.cmdbImpact.newAssetTargetStatus || 'Déployé');
          setOldAssetTargetStatus(template.cmdbImpact.oldAssetTargetStatus || 'En stock');
        } else {
          setCmdbAction('none');
          setNewAssetTargetStatus('Déployé');
          setOldAssetTargetStatus('En stock');
        }

        // Match palette
        const matched = COLOR_PALETTES.find(
          (p) => p.config.badgeBg === template.accentColor.badgeBg
        );
        setSelectedPaletteId(matched ? matched.id : 'blue');
      } else {
        // New template defaults
        setTitle('');
        setSubtitle('');
        // pick first available shortcut 1..9
        const nextShortcut = ['1', '2', '3', '4', '5', '6', '7', '8', '9'].find(
          (s) => !existingShortcuts.includes(s)
        ) || '9';
        setShortcut(nextShortcut);
        setCategory('Accessoires');
        setDefaultStatus('Résolu');
        setActionType('instant_resolve');
        setIconName('Zap');
        setSelectedPaletteId('blue');
        setDefaultNote('Intervention rapide réalisée au guichet.');
        setCmdbAction('none');
        setNewAssetTargetStatus('Déployé');
        setOldAssetTargetStatus('En stock');
      }
    }
  }, [isOpen, template, existingShortcuts]);

  if (!isOpen) return null;

  const currentPalette =
    COLOR_PALETTES.find((p) => p.id === selectedPaletteId) || COLOR_PALETTES[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    soundEffects.playSuccessChime();
    const finalTemplate: ExpressTemplateItem = {
      id: template ? template.id : `tpl-${Date.now()}`,
      shortcut,
      title: title.trim(),
      subtitle: subtitle.trim() || 'Action rapide guichet',
      category,
      defaultStatus: actionType === 'hardware_failure_modal' ? 'En cours (Atelier)' : actionType === 'loaner_laptop_modal' ? 'Prêt actif' : defaultStatus,
      iconName,
      accentColor: currentPalette.config,
      actionType,
      defaultNote: defaultNote.trim() || `${title} validé au guichet.`,
      cmdbImpact: {
        action: cmdbAction,
        newAssetTargetStatus,
        oldAssetTargetStatus,
      },
    };

    onSave(finalTemplate);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/70 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="w-full max-w-2xl max-h-[92vh] bg-white dark:bg-neutral-900 rounded-3xl border border-neutral-200 dark:border-neutral-700 shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between bg-neutral-50 dark:bg-neutral-850 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-neutral-900 dark:text-neutral-50 text-base">
                {isEditing ? `Modifier la tuile « ${template?.title} »` : 'Créer un nouveau modèle de tuile'}
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Configurez l'action express One-Click pour le guichet d'accueil
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Live Preview Strip */}
          <div className="p-4 bg-neutral-50 dark:bg-neutral-850 rounded-2xl border border-neutral-200 dark:border-neutral-700">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                Aperçu visuel en direct sur le Kiosque
              </span>
              <span className="text-[11px] text-neutral-400 font-mono">
                Touche [{shortcut}]
              </span>
            </div>

            {/* Simulated Tile */}
            <div
              className={`p-4 rounded-2xl border bg-white dark:bg-neutral-800 shadow-xs flex flex-col justify-between min-h-[130px] border-neutral-200 dark:border-neutral-700`}
            >
              <div className="flex items-start justify-between gap-2">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center ${currentPalette.config.bg} ${currentPalette.config.darkBg} ${currentPalette.config.text} ${currentPalette.config.darkText}`}
                >
                  {renderTemplateIcon(iconName, 'w-5 h-5')}
                </div>
                <div className="flex items-center gap-1.5">
                  {actionType === 'instant_resolve' && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/80 px-2 py-0.5 rounded-full">
                      <ShieldCheck className="w-3 h-3" />
                      1-Clic Clôturé
                    </span>
                  )}
                  <span className="font-mono text-xs font-bold text-neutral-400 bg-neutral-100 dark:bg-neutral-700/60 w-6 h-6 rounded-md flex items-center justify-center border border-neutral-200 dark:border-neutral-600">
                    {shortcut}
                  </span>
                </div>
              </div>

              <div className="mt-2.5">
                <div className="flex items-baseline justify-between">
                  <h4 className="text-sm font-bold text-neutral-900 dark:text-neutral-50">
                    {title || 'Titre de la tuile'}
                  </h4>
                  <ArrowUpRight className="w-3.5 h-3.5 text-neutral-400" />
                </div>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 line-clamp-1 mt-0.5">
                  {subtitle || 'Sous-titre explicatif court...'}
                </p>
              </div>

              <div className="mt-2 pt-2 border-t border-neutral-100 dark:border-neutral-700/60 flex items-center justify-between text-[10px] text-neutral-400">
                <span>Catégorie : {category}</span>
                <span className="font-semibold text-neutral-700 dark:text-neutral-300">
                  {actionType === 'instant_resolve' ? 'Résolu direct' : 'Formulaire express'}
                </span>
              </div>
            </div>
          </div>

          {/* Form Inputs Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5">
                Titre principal de la tuile *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex: Prêt Câble HDMI, Reset VPN, etc."
                className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-medium text-neutral-900 dark:text-white focus:outline-none focus:border-blue-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5">
                Raccourci clavier (Touche 1-9) *
              </label>
              <select
                value={shortcut}
                onChange={(e) => setShortcut(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-semibold text-neutral-900 dark:text-white focus:outline-none focus:border-blue-500"
              >
                {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((s) => (
                  <option key={s} value={s}>
                    Touche {s} {existingShortcuts.includes(s) && s !== template?.shortcut ? '(déjà attribuée)' : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5">
              Sous-titre descriptif (1 ligne)
            </label>
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="Ex: Remplacement rapide ou mise à disposition immédiate"
              className="w-full px-3.5 py-2 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs text-neutral-900 dark:text-white focus:outline-none focus:border-blue-500"
            />
          </div>

          {/* Action Type & Category */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5">
                Type d’action au clic
              </label>
              <select
                value={actionType}
                onChange={(e) => setActionType(e.target.value as ExpressTemplateItem['actionType'])}
                className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-medium text-neutral-900 dark:text-white focus:outline-none focus:border-blue-500"
              >
                <option value="instant_resolve">⚡ 1-Clic : Résolu & Clôturé immédiat</option>
                <option value="barcode_modal">🏷️ Modale Scan Douchette (Périphérique)</option>
                <option value="hardware_failure_modal">🛠️ Modale Prise en charge Atelier (Panne PC)</option>
                <option value="loaner_laptop_modal">💻 Modale Prêt PC Portable & Signature</option>
                <option value="custom_modal">💬 Modale Saisie Express (1 ligne texte)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5">
                Catégorie du ticket
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as TicketCategory)}
                className="w-full px-3.5 py-2.5 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-medium text-neutral-900 dark:text-white focus:outline-none focus:border-blue-500"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Icon Selection */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-2">
              Icône visuelle de la tuile
            </label>
            <div className="grid grid-cols-6 sm:grid-cols-9 gap-2">
              {Object.entries(TEMPLATE_ICONS).map(([key, item]) => {
                const isSelected = iconName === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setIconName(key);
                      soundEffects.playTick();
                    }}
                    title={item.label}
                    className={`p-2.5 rounded-xl border flex flex-col items-center justify-center transition-all cursor-pointer ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 ring-2 ring-blue-500 shadow-xs'
                        : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-400'
                    }`}
                  >
                    {renderTemplateIcon(key, 'w-5 h-5')}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Color Palette Presets */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-2">
              Thème couleur
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {COLOR_PALETTES.map((pal) => (
                <button
                  key={pal.id}
                  type="button"
                  onClick={() => {
                    setSelectedPaletteId(pal.id);
                    soundEffects.playTick();
                  }}
                  className={`flex items-center gap-2 p-2 rounded-xl border text-xs text-left cursor-pointer transition-all ${
                    selectedPaletteId === pal.id
                      ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/40 text-neutral-900 dark:text-white font-semibold ring-1 ring-blue-500'
                      : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300'
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded-full shrink-0 shadow-2xs"
                    style={{ backgroundColor: pal.previewColor }}
                  />
                  <span className="truncate">{pal.label.split(' ')[0]}</span>
                </button>
              ))}
            </div>
          </div>

          {/* CMDB & Inventory Impact Block */}
          <div className="p-4 bg-indigo-50/70 dark:bg-indigo-950/40 rounded-2xl border border-indigo-200 dark:border-indigo-850/80 space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-950 dark:text-indigo-200">
                  Impact CMDB & Inventaire du Parc
                </h4>
              </div>
              <span className="text-[10px] font-mono bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-full font-bold">
                Règle des 15 secondes
              </span>
            </div>

            <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
              Définit si l'exécution de cette tuile déclenche une mise à jour d'affectation automatique du matériel dans votre CMDB :
            </p>

            {/* Action CMDB Choice Buttons */}
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400 mb-1.5">
                Action sur l'inventaire matériel
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: 'none', label: 'Aucune', desc: 'Ticket simple sans CMDB' },
                  { id: 'assign', label: 'Attribution', desc: 'Nouveau matériel' },
                  { id: 'return', label: 'Restitution', desc: 'Retour au stock' },
                  { id: 'exchange', label: 'Échange standard', desc: 'Ancien ➔ Nouveau' },
                ].map((act) => {
                  const isSel = cmdbAction === act.id;
                  return (
                    <button
                      key={act.id}
                      type="button"
                      onClick={() => {
                        soundEffects.playTick();
                        setCmdbAction(act.id as CmdbActionType);
                      }}
                      className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                        isSel
                          ? 'border-indigo-600 bg-white dark:bg-indigo-900/60 text-indigo-900 dark:text-white font-bold ring-2 ring-indigo-500/20 shadow-xs'
                          : 'border-neutral-200 dark:border-neutral-700 hover:bg-white/60 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300'
                      }`}
                    >
                      <div className="text-xs">{act.label}</div>
                      <div className="text-[10px] text-neutral-400 font-normal">{act.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Target Status Configurations when Action is not 'none' */}
            {cmdbAction !== 'none' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-indigo-100 dark:border-indigo-900/60 animate-in fade-in">
                {(cmdbAction === 'assign' || cmdbAction === 'exchange') && (
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1">
                      Statut cible du NOUVEAU matériel
                    </label>
                    <select
                      value={newAssetTargetStatus}
                      onChange={(e) => setNewAssetTargetStatus(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs text-neutral-900 dark:text-white font-medium cursor-pointer"
                    >
                      <option value="Déployé">Déployé (Assigné au collaborateur)</option>
                      <option value="En service">En service (Opérationnel)</option>
                      <option value="Attribué">Attribué</option>
                      <option value="En production">En production</option>
                    </select>
                  </div>
                )}

                {(cmdbAction === 'return' || cmdbAction === 'exchange') && (
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1">
                      Statut cible de l'ANCIEN matériel
                    </label>
                    <select
                      value={oldAssetTargetStatus}
                      onChange={(e) => setOldAssetTargetStatus(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs text-neutral-900 dark:text-white font-medium cursor-pointer"
                    >
                      <option value="En stock">En stock (Disponible au guichet)</option>
                      <option value="À reconditionner">À reconditionner (Atelier / Test)</option>
                      <option value="Hors service">Hors service / Rebut</option>
                      <option value="En réparation">En réparation atelier</option>
                    </select>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Default resolution note */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5">
              Note de résolution automatique
            </label>
            <input
              type="text"
              value={defaultNote}
              onChange={(e) => setDefaultNote(e.target.value)}
              placeholder="Ex: Mise à disposition au guichet réalisée immédiatement."
              className="w-full px-3.5 py-2 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs text-neutral-900 dark:text-white focus:outline-none focus:border-blue-500"
            />
          </div>

          {/* Footer Actions */}
          <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-semibold text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl transition-colors cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-semibold text-xs rounded-xl shadow-md transition-all cursor-pointer active:scale-[0.98]"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isEditing ? 'Enregistrer les modifications' : 'Créer et ajouter la tuile'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
