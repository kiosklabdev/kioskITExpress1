import React, { useState } from 'react';
import { Ticket } from '../../types/kiosk';
import { CheckCircle2, X, RotateCcw, ShieldCheck } from 'lucide-react';
import { soundEffects } from '../../utils/audio';

interface ReturnLoanerModalProps {
  ticket: Ticket | null;
  isOpen: boolean;
  onClose: () => void;
  onConfirmReturn: (ticketId: string, loanerAssetTag: string, returnNotes: string) => void;
}

export const ReturnLoanerModal: React.FC<ReturnLoanerModalProps> = ({
  ticket,
  isOpen,
  onClose,
  onConfirmReturn,
}) => {
  const [chargerReturned, setChargerReturned] = useState(true);
  const [cosmeticOk, setCosmeticOk] = useState(true);
  const [wipeConfirmed, setWipeConfirmed] = useState(true);
  const [notes, setNotes] = useState('Matériel restitué au guichet en parfait état de fonctionnement.');

  if (!isOpen || !ticket) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    soundEffects.playSuccessChime();
    onConfirmReturn(
      ticket.id,
      ticket.loanerAssetTag || '',
      `Restitution conforme guichet IT : ${notes}`
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-lg bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-700 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 bg-violet-50/60 dark:bg-violet-950/20">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-violet-500/10 text-violet-600 dark:text-violet-400 flex items-center justify-center">
              <RotateCcw className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-neutral-900 dark:text-neutral-50 text-base">
                Retour de Prêt · Réintégration Stock
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {ticket.userName} · Tag : <span className="font-mono font-bold text-violet-600">{ticket.loanerAssetTag}</span>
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

        {/* Content */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="p-3.5 bg-neutral-50 dark:bg-neutral-800 rounded-xl border border-neutral-200 dark:border-neutral-700 flex items-center justify-between">
            <div>
              <span className="text-[11px] font-semibold text-neutral-500 block">Modèle prêté</span>
              <span className="text-sm font-bold text-neutral-900 dark:text-white">
                {ticket.loanerModel || 'PC Portable de secours'}
              </span>
            </div>
            <div className="text-right">
              <span className="text-[11px] font-semibold text-neutral-500 block">Asset Tag</span>
              <span className="font-mono text-xs font-bold text-violet-600 bg-violet-100 dark:bg-violet-950/60 px-2 py-0.5 rounded">
                {ticket.loanerAssetTag}
              </span>
            </div>
          </div>

          {/* Inspection Checklist */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-2">
              Contrôle express au guichet
            </label>
            <div className="space-y-2 text-xs">
              <label className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-neutral-50 dark:hover:bg-neutral-800/60 cursor-pointer">
                <input
                  type="checkbox"
                  checked={chargerReturned}
                  onChange={(e) => setChargerReturned(e.target.checked)}
                  className="w-4 h-4 text-violet-600 rounded border-neutral-300 focus:ring-violet-500 cursor-pointer"
                />
                <span className="text-neutral-700 dark:text-neutral-300 font-medium">
                  Bloc chargeur secteur & câble USB-C restitués
                </span>
              </label>

              <label className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-neutral-50 dark:hover:bg-neutral-800/60 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cosmeticOk}
                  onChange={(e) => setCosmeticOk(e.target.checked)}
                  className="w-4 h-4 text-violet-600 rounded border-neutral-300 focus:ring-violet-500 cursor-pointer"
                />
                <span className="text-neutral-700 dark:text-neutral-300 font-medium">
                  État esthétique conforme (pas de casse d'écran ni de choc)
                </span>
              </label>

              <label className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-neutral-50 dark:hover:bg-neutral-800/60 cursor-pointer">
                <input
                  type="checkbox"
                  checked={wipeConfirmed}
                  onChange={(e) => setWipeConfirmed(e.target.checked)}
                  className="w-4 h-4 text-violet-600 rounded border-neutral-300 focus:ring-violet-500 cursor-pointer"
                />
                <span className="text-neutral-700 dark:text-neutral-300 font-medium">
                  Session collaborateur fermée / profil prêt réinitialisé
                </span>
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-600 dark:text-neutral-400 mb-1">
              Remarque de clôture
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-white focus:outline-none focus:border-violet-500"
            />
          </div>

          {/* Reintegration notice */}
          <div className="p-3 bg-violet-50/60 dark:bg-violet-950/30 border border-violet-200/60 dark:border-violet-800/50 rounded-xl flex items-center gap-2 text-xs text-violet-900 dark:text-violet-300">
            <ShieldCheck className="w-4 h-4 text-violet-600 shrink-0" />
            <span>
              La machine sera immédiatement repositionnée en statut <strong>Disponible</strong> dans le stock de prêt du Kiosque.
            </span>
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
              className="flex items-center gap-2 px-5 py-2.5 bg-violet-600 hover:bg-violet-700 active:bg-violet-800 text-white font-semibold text-xs rounded-xl shadow-sm transition-all cursor-pointer active:scale-[0.98]"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Valider le retour & Clôturer [Entrée]</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
