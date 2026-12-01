import React, { useState, useEffect, useRef } from 'react';
import { User, TicketCategory, TicketStatus } from '../../types/kiosk';
import { MessageSquarePlus, X, CheckCircle2 } from 'lucide-react';
import { soundEffects } from '../../utils/audio';

interface CustomQuickTicketModalProps {
  user: User;
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: {
    category: TicketCategory;
    title: string;
    description: string;
    status: TicketStatus;
  }) => void;
}

const CATEGORIES: TicketCategory[] = [
  'Logiciel',
  'Accessoires',
  'Accès',
  'Télécom',
  'Maintenance',
  'Autre',
];

export const CustomQuickTicketModal: React.FC<CustomQuickTicketModalProps> = ({
  user,
  isOpen,
  onClose,
  onSubmit,
}) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<TicketCategory>('Logiciel');
  const [status, setStatus] = useState<TicketStatus>('Résolu');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTitle('');
      setCategory('Logiciel');
      setStatus('Résolu');
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    soundEffects.playScanBeep();
    onSubmit({
      category,
      title: title.trim(),
      description: `Demande spécifique formulée au guichet par ${user.firstName} ${user.lastName}.`,
      status,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-lg bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-700 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-850">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-neutral-200 dark:bg-neutral-700 text-neutral-800 dark:text-neutral-200 flex items-center justify-center">
              <MessageSquarePlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-neutral-900 dark:text-neutral-50 text-base">
                Autre Demande Express (1 Ligne)
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Pour {user.firstName} {user.lastName} ({user.department})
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
              Motif de l'intervention (1 ligne)
            </label>
            <input
              ref={inputRef}
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: Licence Photoshop VIP activée, reconfiguration Wi-Fi, etc."
              className="w-full px-4 py-3 bg-neutral-50 dark:bg-neutral-800 border-2 border-neutral-200 dark:border-neutral-700 focus:border-blue-500 rounded-xl text-neutral-900 dark:text-neutral-100 text-sm font-medium focus:outline-none transition-all placeholder:text-neutral-400"
              required
            />
          </div>

          {/* Category selection */}
          <div>
            <label className="block text-xs font-semibold text-neutral-600 dark:text-neutral-400 mb-1.5">
              Catégorie
            </label>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-all ${
                    category === cat
                      ? 'bg-blue-600 text-white font-semibold shadow-xs'
                      : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Status option */}
          <div>
            <label className="block text-xs font-semibold text-neutral-600 dark:text-neutral-400 mb-1.5">
              Statut du ticket
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setStatus('Résolu')}
                className={`flex-1 py-2 text-xs font-medium rounded-lg border text-center cursor-pointer transition-all ${
                  status === 'Résolu'
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-semibold'
                    : 'border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400'
                }`}
              >
                Résolu immédiatement (Guichet)
              </button>
              <button
                type="button"
                onClick={() => setStatus('En cours (Atelier)')}
                className={`flex-1 py-2 text-xs font-medium rounded-lg border text-center cursor-pointer transition-all ${
                  status === 'En cours (Atelier)'
                    ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 font-semibold'
                    : 'border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400'
                }`}
              >
                En cours (Atelier Kiosque)
              </button>
            </div>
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
              disabled={!title.trim()}
              className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 disabled:opacity-50 text-white font-semibold text-xs rounded-xl shadow-sm transition-all cursor-pointer active:scale-[0.98]"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Valider & Clôturer [Entrée]</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
