import React, { useState, useEffect, useRef } from 'react';
import { Lock, X, AlertCircle } from 'lucide-react';
import { soundEffects } from '../../utils/audio';
import { sanitizePinInput } from '../../utils/security';

interface AdminPinModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const ADMIN_DEFAULT_PIN = '8842';

export const AdminPinModal: React.FC<AdminPinModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setPin('');
      setError(false);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (sanitizePinInput(pin, 6) === ADMIN_DEFAULT_PIN) {
      soundEffects.playSuccessChime();
      onSuccess();
      onClose();
    } else {
      soundEffects.playTick();
      setError(true);
      setPin('');
      inputRef.current?.focus();
    }
  };

  const handleQuickUnlock = () => {
    setPin(ADMIN_DEFAULT_PIN);
    soundEffects.playSuccessChime();
    setTimeout(() => {
      onSuccess();
      onClose();
    }, 100);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="w-full max-w-sm bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-700 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-850">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-neutral-900 dark:text-neutral-50 text-sm">
                Accès Administrateur Kiosque
              </h3>
              <p className="text-[11px] text-neutral-400">
                Configuration des modèles de tickets
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="text-center">
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-400 mb-2">
              Saisir le code PIN administrateur
            </label>
            <input
              ref={inputRef}
              type="password"
              maxLength={6}
              value={pin}
              onChange={(e) => {
                setError(false);
                setPin(sanitizePinInput(e.target.value, 6));
              }}
              placeholder="••••"
              className="w-40 mx-auto px-4 py-2.5 text-center text-xl font-mono tracking-widest bg-neutral-50 dark:bg-neutral-800 border-2 border-neutral-200 dark:border-neutral-700 focus:border-blue-500 rounded-xl text-neutral-900 dark:text-neutral-100 focus:outline-none"
              autoFocus
            />
            {error && (
              <div className="flex items-center justify-center gap-1.5 text-rose-600 text-xs mt-2 font-medium">
                <AlertCircle className="w-3.5 h-3.5" />
                <span>Code PIN incorrect</span>
              </div>
            )}
          </div>

          <div className="p-3 bg-blue-50/60 dark:bg-blue-950/40 border border-blue-200/60 dark:border-blue-800/60 rounded-xl text-center">
            <div className="text-xs text-neutral-500 dark:text-neutral-400 mb-1.5">
              Code PIN par défaut pour le test : <strong className="font-mono text-neutral-900 dark:text-white">8842</strong>
            </div>
            <button
              type="button"
              onClick={handleQuickUnlock}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
            >
              Déverrouiller directement en 1 clic
            </button>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-neutral-100 dark:border-neutral-800">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-semibold text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-xl shadow-xs cursor-pointer"
            >
              Valider le code
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
