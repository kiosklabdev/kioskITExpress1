import React, { useState, useEffect, useRef } from 'react';
import { Ticket } from '../../types/kiosk';
import { MessageSquare, X, Plus } from 'lucide-react';
import { soundEffects } from '../../utils/audio';

interface AddNoteModalProps {
  ticket: Ticket | null;
  isOpen: boolean;
  onClose: () => void;
  onConfirmAddNote: (ticketId: string, action: string, note: string) => void;
}

const COMMON_ACTIONS = [
  'Diagnostic matériel effectué',
  'Attente pièce détachée',
  'Test d’allumage & charge OK',
  'Contact téléphonique collaborateur',
  'Révision & nettoyage terminés',
];

export const AddNoteModal: React.FC<AddNoteModalProps> = ({
  ticket,
  isOpen,
  onClose,
  onConfirmAddNote,
}) => {
  const [action, setAction] = useState(COMMON_ACTIONS[0]);
  const [note, setNote] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (isOpen) {
      setAction(COMMON_ACTIONS[0]);
      setNote('');
      setTimeout(() => textareaRef.current?.focus(), 50);
    }
  }, [isOpen]);

  if (!isOpen || !ticket) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    soundEffects.playTick();
    onConfirmAddNote(ticket.id, action, note.trim() || action);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-lg bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-700 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-850">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-neutral-900 dark:text-neutral-50 text-base">
                Ajouter une note technique · {ticket.code}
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

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5">
              Type d’étape / Action
            </label>
            <div className="flex flex-wrap gap-1.5">
              {COMMON_ACTIONS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setAction(item)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-all ${
                    action === item
                      ? 'bg-blue-600 text-white font-semibold shadow-xs'
                      : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5">
              Détail technique de l'intervention
            </label>
            <textarea
              ref={textareaRef}
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ex: Remplacement effectué, test d'affichage à 120Hz validé, PC rechargé à 100%..."
              className="w-full px-4 py-2.5 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 focus:border-blue-500 rounded-xl text-neutral-900 dark:text-neutral-100 text-xs font-medium focus:outline-none transition-all"
              required
            />
          </div>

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
              className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-semibold text-xs rounded-xl shadow-sm transition-all cursor-pointer active:scale-[0.98]"
            >
              <Plus className="w-4 h-4" />
              <span>Enregistrer l'étape [Entrée]</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
