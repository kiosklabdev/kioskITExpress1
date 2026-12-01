import React, { useState, useEffect, useRef } from 'react';
import { User } from '../../types/kiosk';
import { QrCode, X, CheckCircle2, ScanLine } from 'lucide-react';
import { soundEffects } from '../../utils/audio';
import { sanitizeAssetTag } from '../../utils/security';

interface DouchetteBarcodeModalProps {
  user: User;
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: {
    scannedTag: string;
    itemType: string;
    note: string;
  }) => void;
}

const SAMPLE_PERIPHERALS = [
  { tag: 'MOU-LOGI-8821', type: 'Souris sans fil Logitech M185 (Gris)' },
  { tag: 'MOU-DELL-9410', type: 'Souris filaire optique Dell MS116' },
  { tag: 'KBD-DELL-1149', type: 'Clavier AZERTY filaire Dell KB216' },
  { tag: 'KBD-LOGI-7730', type: 'Clavier sans fil Logitech K380 Multi-OS' },
];

export const DouchetteBarcodeModal: React.FC<DouchetteBarcodeModalProps> = ({
  user,
  isOpen,
  onClose,
  onSubmit,
}) => {
  const [scannedTag, setScannedTag] = useState('');
  const [itemType, setItemType] = useState('Souris sans fil Logitech M185 (Gris)');
  const [note, setNote] = useState('Échange standard au guichet contre matériel défectueux.');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setScannedTag('');
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedTag = sanitizeAssetTag(scannedTag);
    const finalTag = cleanedTag || 'PERIPH-GENERIC-' + Math.floor(1000 + Math.random() * 9000);
    soundEffects.playScanBeep();
    onSubmit({
      scannedTag: finalTag,
      itemType,
      note,
    });
  };

  const handleSimulateScan = (sample?: typeof SAMPLE_PERIPHERALS[0]) => {
    const choice = sample || SAMPLE_PERIPHERALS[Math.floor(Math.random() * SAMPLE_PERIPHERALS.length)];
    soundEffects.playScanBeep();
    setScannedTag(choice.tag);
    setItemType(choice.type);
    inputRef.current?.focus();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-lg bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-700 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-850">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <ScanLine className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-neutral-900 dark:text-neutral-50 text-base">
                Scan Douchette · Périphérique Neuf
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Attribution pour {user.firstName} {user.lastName} ({user.department})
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5">
              Tag Asset Périphérique (Scan douchette ou manuel)
            </label>
            <div className="relative">
              <input
                ref={inputRef}
                type="text"
                value={scannedTag}
                onChange={(e) => setScannedTag(e.target.value)}
                placeholder="Ex: MOU-LOGI-8821 ou passez la douchette..."
                className="w-full pl-10 pr-4 py-3 bg-neutral-50 dark:bg-neutral-800 border-2 border-dashed border-emerald-500/50 focus:border-emerald-500 focus:bg-white dark:focus:bg-neutral-850 rounded-xl text-neutral-900 dark:text-neutral-100 font-mono text-base focus:outline-none transition-all placeholder:text-neutral-400 font-semibold"
              />
              <QrCode className="w-5 h-5 text-emerald-500 absolute left-3 top-3.5 pointer-events-none" />
            </div>
          </div>

          {/* Simulate button & presets */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs text-neutral-500 dark:text-neutral-400">
                Périphériques en stock guichet (1-clic) :
              </span>
              <button
                type="button"
                onClick={() => handleSimulateScan()}
                className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                Simuler bip douchette
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {SAMPLE_PERIPHERALS.map((item) => (
                <button
                  type="button"
                  key={item.tag}
                  onClick={() => handleSimulateScan(item)}
                  className={`text-left p-2.5 rounded-xl border text-xs transition-all cursor-pointer ${
                    scannedTag === item.tag
                      ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-100 font-semibold'
                      : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300'
                  }`}
                >
                  <div className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
                    {item.tag}
                  </div>
                  <div className="truncate text-xs mt-0.5">{item.type}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Quick Note */}
          <div>
            <label className="block text-xs font-semibold text-neutral-600 dark:text-neutral-400 mb-1">
              Note d’intervention (automatique)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full px-3.5 py-2 text-xs bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-800 dark:text-neutral-200 focus:outline-none focus:border-blue-500"
            />
          </div>

          {/* Footer buttons */}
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
              className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-semibold text-xs rounded-xl shadow-sm transition-all cursor-pointer active:scale-[0.98]"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Valider le remplacement & Clôturer [Entrée]</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
