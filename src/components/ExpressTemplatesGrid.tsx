/**
 * Grille des Modèles d'Intervention Express (Règle des 15 secondes)
 * - Optimisation des rendus DOM via React.memo sur chaque tuile individuelle (TemplateTileCard)
 * - Écouteur de raccourcis clavier matériels (Touches 1 à 9)
 */

import React, { useEffect, useCallback } from 'react';
import { ArrowUpRight, ShieldCheck, Database } from 'lucide-react';
import { ExpressTemplateItem, User, Equipment } from '../types/kiosk';
import { soundEffects } from '../utils/audio';
import { renderTemplateIcon } from '../utils/templateIcons';

interface ExpressTemplatesGridProps {
  templates: ExpressTemplateItem[];
  selectedUser: User | null;
  selectedAsset: Equipment | null;
  onExecuteTemplate: (template: ExpressTemplateItem) => void;
  onRequestSelectUserPrompt: () => void;
}

interface TemplateTileCardProps {
  tpl: ExpressTemplateItem;
  hasSelectedUser: boolean;
  onSelectTile: (tpl: ExpressTemplateItem) => void;
}

/**
 * Composant Tuile Individuel mémoïsé : évite tout re-rendu DOM inutile
 * lorsque le chronomètre défile ou qu'une autre tuile est manipulée.
 */
const TemplateTileCard: React.FC<TemplateTileCardProps> = React.memo(
  ({ tpl, hasSelectedUser, onSelectTile }) => {
    const isInstant = tpl.actionType === 'instant_resolve';
    const hasCmdbImpact = tpl.cmdbImpact && tpl.cmdbImpact.action !== 'none';

    return (
      <button
        onClick={() => onSelectTile(tpl)}
        type="button"
        className={`group relative text-left p-4 md:p-5 rounded-2xl border transition-all duration-150 cursor-pointer flex flex-col justify-between min-h-[140px] md:min-h-[155px] ${
          hasSelectedUser
            ? 'bg-white dark:bg-neutral-800/90 border-neutral-200 dark:border-neutral-700 hover:border-blue-500 dark:hover:border-blue-400 hover:shadow-md active:scale-[0.98]'
            : 'bg-white/70 dark:bg-neutral-800/40 border-dashed border-neutral-200 dark:border-neutral-700/80 hover:border-neutral-400 opacity-90'
        }`}
      >
        {/* Ligne supérieure : Icône + Badge CMDB/1-Clic + Raccourci clavier */}
        <div className="flex items-start justify-between gap-2">
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center transition-transform group-hover:scale-105 ${tpl.accentColor.bg} ${tpl.accentColor.darkBg} ${tpl.accentColor.text} ${tpl.accentColor.darkText}`}
          >
            {renderTemplateIcon(tpl.iconName, 'w-5 h-5')}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap justify-end">
            {hasCmdbImpact ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/80 px-2 py-0.5 rounded-full">
                <Database className="w-3 h-3 text-indigo-500 shrink-0" />
                <span>
                  {tpl.cmdbImpact?.action === 'assign'
                    ? 'Attribution'
                    : tpl.cmdbImpact?.action === 'return'
                    ? 'Restitution'
                    : 'Échange'}
                </span>
              </span>
            ) : isInstant ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/80 px-2 py-0.5 rounded-full">
                <ShieldCheck className="w-3 h-3" />
                1-Clic Clôturé
              </span>
            ) : null}
            <span className="font-mono text-xs font-bold text-neutral-400 dark:text-neutral-500 bg-neutral-100 dark:bg-neutral-700/60 w-6 h-6 rounded-md flex items-center justify-center border border-neutral-200 dark:border-neutral-600">
              {tpl.shortcut}
            </span>
          </div>
        </div>

        {/* Titre & Description */}
        <div className="mt-3">
          <div className="flex items-baseline justify-between gap-1">
            <h4 className="text-base font-bold text-neutral-900 dark:text-neutral-50 tracking-tight group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
              {tpl.title}
            </h4>
            <ArrowUpRight className="w-4 h-4 text-neutral-300 dark:text-neutral-600 group-hover:text-blue-500 transition-colors shrink-0" />
          </div>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 line-clamp-2 leading-relaxed">
            {tpl.subtitle}
          </p>
        </div>

        {/* Pied de tuile : Catégorie & Statut */}
        <div className="mt-3 pt-2.5 border-t border-neutral-100 dark:border-neutral-700/60 flex items-center justify-between text-[11px] text-neutral-400 dark:text-neutral-500">
          <span>Catégorie : {tpl.category}</span>
          <span className="font-medium text-neutral-600 dark:text-neutral-300">
            {tpl.defaultStatus}
          </span>
        </div>
      </button>
    );
  }
);

export const ExpressTemplatesGrid: React.FC<ExpressTemplatesGridProps> = React.memo(
  ({ templates, selectedUser, onExecuteTemplate, onRequestSelectUserPrompt }) => {
    const hasSelectedUser = Boolean(selectedUser);

    const handleTileClick = useCallback(
      (tpl: ExpressTemplateItem) => {
        if (!hasSelectedUser) {
          onRequestSelectUserPrompt();
          return;
        }
        soundEffects.playTick();
        onExecuteTemplate(tpl);
      },
      [hasSelectedUser, onExecuteTemplate, onRequestSelectUserPrompt]
    );

    // Écoute des raccourcis numériques 1 à 9 (hors champs de saisie)
    useEffect(() => {
      const handleKeyDown = (e: KeyboardEvent) => {
        if (
          document.activeElement?.tagName === 'INPUT' ||
          document.activeElement?.tagName === 'TEXTAREA' ||
          document.activeElement?.tagName === 'SELECT'
        ) {
          return;
        }

        const matched = templates.find((t) => t.shortcut === e.key);
        if (matched) {
          e.preventDefault();
          handleTileClick(matched);
        }
      };

      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }, [templates, handleTileClick]);

    return (
      <div className="w-full">
        {/* En-tête de section */}
        <div className="flex items-center justify-between mb-3 px-1">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold uppercase tracking-wider text-neutral-900 dark:text-neutral-100">
              Actions Express One-Click (Guichet)
            </h3>
            <span className="text-xs text-neutral-400 dark:text-neutral-500">
              · Moins de 15s par intervention
            </span>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400">
            <span>Raccourcis clavier :</span>
            <kbd className="px-1.5 py-0.5 font-mono text-[11px] bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded">
              Touches 1 à 8
            </kbd>
          </div>
        </div>

        {/* Grille mémoïsée des modèles Express */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 md:gap-4">
          {templates.map((tpl) => (
            <TemplateTileCard
              key={tpl.id}
              tpl={tpl}
              hasSelectedUser={hasSelectedUser}
              onSelectTile={handleTileClick}
            />
          ))}
        </div>
      </div>
    );
  }
);
