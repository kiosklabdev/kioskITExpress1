import React, { useState, useEffect, useRef } from 'react';
import { KioskLocation } from '../../data/kiosks';
import { MonitorCheck, X, CheckCircle2 } from 'lucide-react';
import { soundEffects } from '../../utils/audio';
import { sanitizeTextInput } from '../../utils/security';

interface EditKioskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (kiosk: KioskLocation) => void;
  kioskToEdit: KioskLocation | null;
  existingKiosks: KioskLocation[];
}

export const EditKioskModal: React.FC<EditKioskModalProps> = ({
  isOpen,
  onClose,
  onSave,
  kioskToEdit,
  existingKiosks,
}) => {
  const [name, setName] = useState('');
  const [isVip, setIsVip] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      if (kioskToEdit) {
        setName(kioskToEdit.name);
        setIsVip(!!kioskToEdit.isVip);
      } else {
        setName('');
        setIsVip(false);
      }
      setError(null);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen, kioskToEdit]);

  if (!isOpen) return null;

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = sanitizeTextInput(name, 80);
    if (!trimmed) {
      setError('Veuillez saisir un nom pour ce kiosque (ex: Kiosque Lyon).');
      return;
    }

    // Check duplicate name
    const isDuplicate = existingKiosks.some(
      (k) => k.name.toLowerCase() === trimmed.toLowerCase() && k.id !== kioskToEdit?.id
    );
    if (isDuplicate) {
      setError('Un kiosque avec ce nom existe déjà.');
      return;
    }

    soundEffects.playSuccessChime();
    const finalKiosk: KioskLocation = {
      id: kioskToEdit?.id || `kiosk-${Date.now()}`,
      name: trimmed,
      isVip,
    };

    onSave(finalKiosk);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="w-full max-w-md bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-5 bg-gradient-to-r from-blue-900 to-indigo-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center">
              <MonitorCheck className="w-5 h-5 text-blue-300" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                {kioskToEdit ? 'Modifier le Kiosque IT' : 'Nouveau Kiosque IT'}
              </h3>
              <p className="text-xs text-blue-200">
                {kioskToEdit
                  ? 'Modifiez le nom ou statut de ce guichet'
                  : 'Ajoutez un nouveau guichet physique pour vos techniciens'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-blue-200 hover:text-white hover:bg-blue-800/50 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Kiosk Name */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 flex items-center justify-between">
              <span>Nom du Kiosque</span>
              <span className="text-[11px] font-normal text-neutral-400">Requis</span>
            </label>
            <input
              ref={inputRef}
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Ex: Kiosque Angers, Kiosque Lyon, Kiosque Hub Nord..."
              className="w-full px-3.5 py-2.5 text-sm bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all font-medium"
            />
            {error && (
              <p className="text-xs text-rose-600 dark:text-rose-400 font-medium mt-1">
                {error}
              </p>
            )}
            <p className="text-[11px] text-neutral-400 dark:text-neutral-500">
              Ce nom apparaîtra dans le sélecteur rapide et sera mentionné sur tous les tickets créés depuis ce kiosque.
            </p>
          </div>

          {/* Quick Suggestions */}
          {!kioskToEdit && (
            <div className="space-y-1.5">
              <span className="text-[11px] font-medium text-neutral-500">Suggestions rapides :</span>
              <div className="flex flex-wrap gap-1.5">
                {['Kiosque Lyon', 'Kiosque Nantes', 'Kiosque Lille', 'Kiosque Marseille', 'Kiosque Tour 2'].map((sug) => (
                  <button
                    key={sug}
                    type="button"
                    onClick={() => {
                      soundEffects.playTick();
                      setName(sug);
                      if (error) setError(null);
                    }}
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-300 transition-colors cursor-pointer"
                  >
                    + {sug}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* VIP Status Option */}
          <div className="p-3.5 rounded-2xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 flex items-center justify-between cursor-pointer"
            onClick={() => setIsVip(!isVip)}
          >
            <div className="flex items-center gap-3">
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-sm ${
                  isVip
                    ? 'bg-amber-400 text-amber-950'
                    : 'bg-neutral-200 dark:bg-neutral-700 text-neutral-400'
                }`}
              >
                ★
              </div>
              <div>
                <span className="text-xs font-bold text-neutral-800 dark:text-neutral-200 block">
                  Guichet prioritaire / VIP
                </span>
                <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                  Affiche l'étoile dorée VIP dans le sélecteur
                </span>
              </div>
            </div>

            <input
              type="checkbox"
              checked={isVip}
              onChange={(e) => setIsVip(e.target.checked)}
              className="w-4 h-4 text-blue-600 rounded cursor-pointer"
            />
          </div>

          {/* Footer CTA */}
          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-neutral-100 dark:border-neutral-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl transition-colors cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 active:bg-blue-800 rounded-xl shadow-sm transition-all cursor-pointer active:scale-[0.98]"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{kioskToEdit ? 'Enregistrer les modifications' : 'Créer le kiosque'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
