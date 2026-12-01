import React from 'react';
import { X, Keyboard, Zap } from 'lucide-react';

interface KioskHelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const KioskHelpModal: React.FC<KioskHelpModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  const shortcuts = [
    { key: 'F2 ou /', desc: 'Focalise immédiatement le champ de recherche universel' },
    { key: '1 à 8', desc: 'Exécute l’action One-Click correspondante dès qu’un profil est actif' },
    { key: 'Entrée', desc: 'Valide le scan de badge / sélectionne le premier résultat / valide la modale' },
    { key: 'Échap', desc: 'Réinitialise l’utilisateur sélectionné ou ferme la modale ouverte' },
    { key: 'Espace', desc: 'Bascule immédiatement sur l’employé suivant sans attendre les 2s d’auto-reset' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="w-full max-w-lg bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-700 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-850">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Keyboard className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-neutral-900 dark:text-neutral-50 text-base">
                Guide Technicien Guichet & Raccourcis
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Optimisé pour utilisation 100% clavier, douchette et écran tactile
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="p-3 bg-blue-50/60 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-800/80 rounded-xl text-xs text-blue-900 dark:text-blue-200 flex items-start gap-2.5">
            <Zap className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            <div>
              <strong>Objectif &lt; 15 secondes :</strong> La douchette RFID scanne le badge, vous appuyez sur <kbd className="bg-white/80 dark:bg-neutral-800 px-1 py-0.5 rounded border border-blue-300">1</kbd> pour le chargeur ou <kbd className="bg-white/80 dark:bg-neutral-800 px-1 py-0.5 rounded border border-blue-300">2</kbd> pour le reset MFA : le ticket est instantanément créé et clôturé, et l'écran se réinitialise automatiquement en 2 secondes.
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
              Raccourcis Clavier & Douchette
            </h4>
            <div className="divide-y divide-neutral-100 dark:divide-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl overflow-hidden">
              {shortcuts.map((sc) => (
                <div key={sc.key} className="flex items-center justify-between p-3 text-xs">
                  <span className="text-neutral-700 dark:text-neutral-300 font-medium">{sc.desc}</span>
                  <kbd className="font-mono text-[11px] font-bold px-2 py-1 bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 border border-neutral-200 dark:border-neutral-700 rounded whitespace-nowrap ml-3">
                    {sc.key}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="p-4 bg-neutral-50 dark:bg-neutral-850 border-t border-neutral-200 dark:border-neutral-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-neutral-100 dark:hover:bg-neutral-200 dark:text-neutral-900 rounded-xl text-xs font-semibold cursor-pointer transition-colors"
          >
            Fermer le guide
          </button>
        </div>
      </div>
    </div>
  );
};
