import React, { useState, useEffect } from 'react';
import { User, Equipment, LoanerDevice } from '../../types/kiosk';
import { AlertTriangle, Laptop, CheckCircle2, X, BatteryCharging } from 'lucide-react';
import { soundEffects } from '../../utils/audio';

interface HardwareWorkshopModalProps {
  user: User;
  selectedAsset: Equipment | null;
  loaners: LoanerDevice[];
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: {
    targetAsset: Equipment | null;
    symptom: string;
    needsLoaner: boolean;
    selectedLoaner: LoanerDevice | null;
    workshopNote: string;
  }) => void;
}

const COMMON_SYMPTOMS = [
  'Ne s’allume plus / Écran noir',
  'Liquide / Café renversé',
  'Chute / Dalle écran fissurée',
  'Batterie gonflée / Ne charge plus',
  'Surchauffe sévère / Bruit ventilateur',
  'BSOD / Crash Windows récurrent',
];

export const HardwareWorkshopModal: React.FC<HardwareWorkshopModalProps> = ({
  user,
  selectedAsset,
  loaners,
  isOpen,
  onClose,
  onSubmit,
}) => {
  const [targetAsset, setTargetAsset] = useState<Equipment | null>(null);
  const [symptom, setSymptom] = useState(COMMON_SYMPTOMS[0]);
  const [needsLoaner, setNeedsLoaner] = useState(true);
  const [selectedLoaner, setSelectedLoaner] = useState<LoanerDevice | null>(null);
  const DEFAULT_WORKSHOP_NOTE = 'Dépôt physique au guichet. Prise en charge atelier Kiosque.';

  const availableLoaners = loaners.filter((l) => l.isAvailable);

  useEffect(() => {
    if (isOpen) {
      // Pick user's laptop by default
      const userLaptop = selectedAsset || user.assignedAssets.find((a) => a.category === 'laptop') || null;
      setTargetAsset(userLaptop);
      setSymptom(COMMON_SYMPTOMS[0]);
      setNeedsLoaner(true);
      setSelectedLoaner(availableLoaners[0] || null);
    }
  }, [isOpen, selectedAsset, user]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    soundEffects.playScanBeep();
    onSubmit({
      targetAsset,
      symptom,
      needsLoaner,
      selectedLoaner: needsLoaner ? selectedLoaner : null,
      workshopNote: DEFAULT_WORKSHOP_NOTE,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-xl bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-700 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 bg-rose-50/50 dark:bg-rose-950/20">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-neutral-900 dark:text-neutral-50 text-base">
                Panne PC · Prise en charge Atelier Kiosque
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Statut : En cours (Atelier) · Proposition machine de secours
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

        {/* Content Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Target Laptop */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5">
              Machine en panne
            </label>
            <div className="flex flex-wrap gap-2">
              {user.assignedAssets
                .filter((a) => a.category === 'laptop')
                .map((asset) => (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => setTargetAsset(asset)}
                    className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium cursor-pointer transition-all ${
                      targetAsset?.id === asset.id
                        ? 'bg-rose-600 text-white font-semibold shadow-xs'
                        : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700'
                    }`}
                  >
                    <Laptop className="w-4 h-4" />
                    <span>{asset.name}</span>
                    <span className="font-mono text-[10px] opacity-80">({asset.assetTag})</span>
                  </button>
                ))}
              {!user.assignedAssets.some((a) => a.category === 'laptop') && (
                <div className="text-xs text-neutral-500 italic p-2 bg-neutral-100 dark:bg-neutral-800 rounded-lg">
                  Aucun PC principal répertorié. Un ticket d'accueil matériel générique sera créé.
                </div>
              )}
            </div>
          </div>

          {/* Quick Symptoms */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5">
              Symptôme constaté (1-clic)
            </label>
            <div className="grid grid-cols-2 gap-2">
              {COMMON_SYMPTOMS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setSymptom(item)}
                  className={`text-left p-2.5 rounded-xl border text-xs transition-all cursor-pointer ${
                    symptom === item
                      ? 'border-rose-500 bg-rose-50/60 dark:bg-rose-950/40 text-rose-950 dark:text-rose-100 font-semibold'
                      : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          {/* Loaner Laptop Proposal */}
          <div className="p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-850 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Laptop className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                <span className="text-xs font-bold text-neutral-900 dark:text-neutral-100">
                  Proposer un PC de prêt immédiat
                </span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={needsLoaner}
                  onChange={(e) => setNeedsLoaner(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-neutral-300 peer-focus:outline-none rounded-full peer dark:bg-neutral-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-neutral-600 peer-checked:bg-violet-600"></div>
              </label>
            </div>

            {needsLoaner && (
              <div className="pt-2 border-t border-neutral-200 dark:border-neutral-700 space-y-1.5">
                <span className="text-[11px] text-neutral-500 dark:text-neutral-400 block font-medium">
                  Sélectionner dans le stock prêt Kiosque :
                </span>
                <div className="grid grid-cols-1 gap-1.5 max-h-36 overflow-y-auto">
                  {availableLoaners.map((loaner) => (
                    <button
                      key={loaner.id}
                      type="button"
                      onClick={() => setSelectedLoaner(loaner)}
                      className={`flex items-center justify-between p-2 rounded-lg text-xs border text-left transition-all cursor-pointer ${
                        selectedLoaner?.id === loaner.id
                          ? 'border-violet-500 bg-violet-50 dark:bg-violet-950/40 text-violet-950 dark:text-violet-100 font-semibold'
                          : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] text-violet-600 dark:text-violet-400">
                          {loaner.assetTag}
                        </span>
                        <span>{loaner.model}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-neutral-500">
                        <BatteryCharging className="w-3.5 h-3.5 text-emerald-500" />
                        <span>{loaner.batteryHealth}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Footer actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-neutral-100 dark:border-neutral-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-semibold text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl transition-colors cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="flex items-center gap-2 px-5 py-2.5 bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white font-semibold text-xs rounded-xl shadow-sm transition-all cursor-pointer active:scale-[0.98]"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Valider Prise en charge Atelier [Entrée]</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
