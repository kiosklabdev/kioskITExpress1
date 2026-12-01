import React, { useState, useEffect, useRef } from 'react';
import { Ticket } from '../../types/kiosk';
import { CheckCircle2, X, BellRing } from 'lucide-react';
import { soundEffects } from '../../utils/audio';

interface ResolveTicketModalProps {
  ticket: Ticket | null;
  isOpen: boolean;
  onClose: () => void;
  onConfirmResolve: (ticketId: string, resolutionNote: string, notifyUser: boolean) => void;
}

const QUICK_RESOLUTION_SNIPPETS = [
  'Intervention terminée avec succès. Matériel testé et restitué au collaborateur au guichet.',
  'Réparation atelier validée. Tests fonctionnels et diagnostics matériels conformes.',
  'Accès débloqués et synchronisation confirmée avec l’utilisateur.',
  'Échange standard réalisé et nouveau périphérique affecté dans le CMDB.',
];

export const ResolveTicketModal: React.FC<ResolveTicketModalProps> = ({
  ticket,
  isOpen,
  onClose,
  onConfirmResolve,
}) => {
  const [resolutionNote, setResolutionNote] = useState('');
  const [notifyUser, setNotifyUser] = useState(true);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (isOpen && ticket) {
      setResolutionNote(QUICK_RESOLUTION_SNIPPETS[0]);
      setNotifyUser(true);
      setTimeout(() => textareaRef.current?.focus(), 50);
    }
  }, [isOpen, ticket]);

  if (!isOpen || !ticket) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    soundEffects.playSuccessChime();
    onConfirmResolve(ticket.id, resolutionNote.trim(), notifyUser);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-lg bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-700 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 bg-emerald-50/60 dark:bg-emerald-950/20">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-neutral-900 dark:text-neutral-50 text-base">
                Clôturer le ticket {ticket.code}
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {ticket.userName} · {ticket.title}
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
              Note de résolution / Clôture
            </label>
            <textarea
              ref={textareaRef}
              rows={3}
              value={resolutionNote}
              onChange={(e) => setResolutionNote(e.target.value)}
              placeholder="Indiquez la solution apportée..."
              className="w-full px-4 py-2.5 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 focus:border-emerald-500 rounded-xl text-neutral-900 dark:text-neutral-100 text-xs font-medium focus:outline-none transition-all"
              required
            />
          </div>

          {/* Quick Snippets */}
          <div>
            <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 block mb-1.5">
              Modèles de clôture rapide :
            </span>
            <div className="space-y-1.5">
              {QUICK_RESOLUTION_SNIPPETS.map((snippet, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setResolutionNote(snippet);
                    soundEffects.playTick();
                  }}
                  className={`w-full text-left p-2 rounded-lg text-xs border transition-colors cursor-pointer ${
                    resolutionNote === snippet
                      ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-100 font-medium'
                      : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300'
                  }`}
                >
                  {snippet}
                </button>
              ))}
            </div>
          </div>

          {/* Notify User Checkbox */}
          <div className="flex items-center gap-2 pt-1">
            <input
              id="notify-user-chk"
              type="checkbox"
              checked={notifyUser}
              onChange={(e) => setNotifyUser(e.target.checked)}
              className="w-4 h-4 text-emerald-600 rounded border-neutral-300 focus:ring-emerald-500 cursor-pointer"
            />
            <label htmlFor="notify-user-chk" className="text-xs text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5 cursor-pointer">
              <BellRing className="w-3.5 h-3.5 text-neutral-400" />
              <span>Notifier le collaborateur par email/SMS de la résolution</span>
            </label>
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
              <span>Confirmer la Clôture [Entrée]</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
