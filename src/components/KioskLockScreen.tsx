/**
 * Écran de Verrouillage de Sécurité Intégral (Kiosk & Admin Lock Screen)
 * Masque 100% du DOM sensible (fiches collaborateurs, tickets, clés API ITSM et CMDB)
 * lorsque le technicien s'absente du comptoir IT.
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  Lock,
  ShieldCheck,
  KeyRound,
  CreditCard,
  AlertCircle,
  MonitorCheck,
  CheckCircle2,
} from 'lucide-react';
import { KioskLocation } from '../data/kiosks';
import { soundEffects } from '../utils/audio';
import { sanitizePinInput } from '../utils/security';
import { ADMIN_DEFAULT_PIN } from './Modals/AdminPinModal';

interface KioskLockScreenProps {
  isLocked: boolean;
  currentKiosk: KioskLocation;
  offlineQueueCount: number;
  onUnlock: () => void;
}

const MASTER_TECH_BADGE = 'BADGE-TECH-01';

export const KioskLockScreen: React.FC<KioskLockScreenProps> = ({
  isLocked,
  currentKiosk,
  offlineQueueCount,
  onUnlock,
}) => {
  const [pinOrBadge, setPinOrBadge] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [currentTime, setCurrentTime] = useState<string>(() =>
    new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  );
  const inputRef = useRef<HTMLInputElement>(null);

  // Mise à jour de l'horloge et focus automatique sur le champ de déverrouillage
  useEffect(() => {
    if (!isLocked) return;

    setPinOrBadge('');
    setErrorMsg(null);
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 60);

    const clockInterval = setInterval(() => {
      setCurrentTime(
        new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
      );
    }, 10000);

    return () => {
      clearTimeout(focusTimer);
      clearInterval(clockInterval);
    };
  }, [isLocked]);

  if (!isLocked) return null;

  /**
   * Valide et nettoie l'entrée du technicien (Code PIN ou Scan Badge Maître NFC)
   */
  const handleUnlockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizePinInput(pinOrBadge, 24).toUpperCase();

    if (!cleaned) {
      setErrorMsg('Veuillez saisir votre code PIN ou scanner votre badge technicien.');
      soundEffects.playLowBoop();
      inputRef.current?.focus();
      return;
    }

    if (cleaned === ADMIN_DEFAULT_PIN || cleaned === MASTER_TECH_BADGE) {
      soundEffects.playSuccessChime();
      setPinOrBadge('');
      setErrorMsg(null);
      setFailedAttempts(0);
      onUnlock();
    } else {
      soundEffects.playLowBoop();
      const nextAttempts = failedAttempts + 1;
      setFailedAttempts(nextAttempts);
      setPinOrBadge('');
      setErrorMsg(
        `Identifiant ou code PIN invalide (Tentative ${nextAttempts}). Code test : ${ADMIN_DEFAULT_PIN}`
      );
      inputRef.current?.focus();
    }
  };

  /**
   * Simule le passage du badge maître technicien sur le lecteur NFC pour déverrouillage en < 1s
   */
  const handleSimulateTechBadgeUnlock = () => {
    soundEffects.playScanBeep();
    setPinOrBadge(MASTER_TECH_BADGE);
    setErrorMsg(null);
    setTimeout(() => {
      soundEffects.playSuccessChime();
      onUnlock();
    }, 120);
  };

  return (
    <div
      className="fixed inset-0 z-100 bg-neutral-950 text-white flex flex-col items-center justify-between p-6 select-none animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-label="Écran de verrouillage de sécurité du Kiosque IT"
    >
      {/* Barre supérieure : Statut de sécurité et station */}
      <div className="w-full max-w-4xl flex items-center justify-between border-b border-neutral-800/80 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-lg">
            <MonitorCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-black text-base tracking-tight text-white">
                DeskIT Express
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                Protection RGPD Active
              </span>
            </div>
            <p className="text-xs text-neutral-400">{currentKiosk.name}</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {offlineQueueCount > 0 && (
            <div className="px-3 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-mono">
              {offlineQueueCount} action(s) en file IndexedDB
            </div>
          )}
          <div className="text-right font-mono text-xl font-bold text-neutral-200 tabular-nums">
            {currentTime}
          </div>
        </div>
      </div>

      {/* Carte centrale d'authentification technicien */}
      <div className="w-full max-w-md bg-neutral-900 border border-neutral-800 rounded-3xl p-7 shadow-2xl space-y-6">
        <div className="text-center space-y-2">
          <div className="w-14 h-14 rounded-2xl bg-blue-600/15 border border-blue-500/30 text-blue-400 flex items-center justify-center mx-auto mb-3">
            <Lock className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-black tracking-tight text-white">
            Poste Kiosque Verrouillé
          </h1>
          <p className="text-xs text-neutral-400 leading-relaxed">
            Toutes les données collaborateurs, tickets et clés API ITSM/CMDB sont intégralement masquées hors du DOM.
          </p>
        </div>

        <form onSubmit={handleUnlockSubmit} className="space-y-4">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-400 mb-2 text-center">
              Code PIN Technicien ou Badge NFC Maître
            </label>
            <div className="relative">
              <input
                ref={inputRef}
                type="password"
                value={pinOrBadge}
                onChange={(e) => {
                  setErrorMsg(null);
                  setPinOrBadge(sanitizePinInput(e.target.value, 24));
                }}
                placeholder="•••• (PIN : 8842)"
                maxLength={24}
                autoFocus
                className="w-full px-4 py-3.5 text-center text-lg font-mono tracking-widest bg-neutral-950 border-2 border-neutral-700 focus:border-blue-500 rounded-xl text-white focus:outline-none transition-all placeholder:text-neutral-600 placeholder:tracking-normal placeholder:text-sm"
              />
              <KeyRound className="w-4 h-4 text-neutral-500 absolute left-4 top-4 pointer-events-none" />
            </div>

            {errorMsg && (
              <div className="mt-2.5 p-2.5 rounded-xl bg-rose-950/60 border border-rose-800/70 flex items-center gap-2 text-xs text-rose-300 font-medium animate-in fade-in">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>

          <button
            type="submit"
            className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white font-bold text-sm rounded-xl shadow-lg transition-all cursor-pointer flex items-center justify-center gap-2"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Déverrouiller la session Guichet</span>
          </button>
        </form>

        {/* Bouton de déverrouillage rapide NFC / Démo */}
        <div className="pt-4 border-t border-neutral-800 space-y-2.5">
          <div className="flex items-center justify-between text-xs text-neutral-400">
            <span>PIN par défaut : <strong className="font-mono text-white">{ADMIN_DEFAULT_PIN}</strong></span>
            <span>Badge : <strong className="font-mono text-white">{MASTER_TECH_BADGE}</strong></span>
          </div>
          <button
            type="button"
            onClick={handleSimulateTechBadgeUnlock}
            className="w-full py-2.5 px-3 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 font-semibold text-xs rounded-xl border border-neutral-700 transition-colors cursor-pointer flex items-center justify-center gap-2"
          >
            <CreditCard className="w-4 h-4 text-blue-400" />
            <span>Simuler scan Badge Maître Technicien (1-Clic)</span>
          </button>
        </div>
      </div>

      {/* Pied de page sécurité */}
      <div className="text-center text-xs text-neutral-500 flex items-center gap-2">
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
        <span>Isolation DOM active · Stockage local IndexedDB chiffré & synchronisé</span>
      </div>
    </div>
  );
};
