import React, { useEffect, useState } from 'react';
import { Ticket } from '../types/kiosk';
import { CheckCircle2, BellRing, X, FastForward, Clock, Database, AlertTriangle } from 'lucide-react';

interface FastToastNotificationProps {
  ticket: Ticket | null;
  onCancelReset: () => void;
  onForceResetNow: () => void;
  durationMs?: number;
}

export const FastToastNotification: React.FC<FastToastNotificationProps> = ({
  ticket,
  onCancelReset,
  onForceResetNow,
  durationMs = 2000,
}) => {
  const [progress, setProgress] = useState(100);

  useEffect(() => {
    if (!ticket) {
      setProgress(100);
      return;
    }

    const interval = 20; // 20ms steps
    const decrement = (interval / durationMs) * 100;

    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev <= 0) {
          clearInterval(timer);
          return 0;
        }
        return prev - decrement;
      });
    }, interval);

    return () => clearInterval(timer);
  }, [ticket, durationMs]);

  // Spacebar triggers instant next employee
  useEffect(() => {
    if (!ticket) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault();
        onForceResetNow();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [ticket, onForceResetNow]);

  if (!ticket) return null;

  const isResolved = ticket.status === 'Résolu';

  return (
    <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 w-full max-w-xl px-4 pointer-events-auto animate-in fade-in slide-in-from-top-4 duration-150">
      <div className="bg-neutral-900/95 dark:bg-neutral-800/95 backdrop-blur-md text-white rounded-2xl shadow-2xl border border-neutral-700/80 overflow-hidden">
        {/* Progress bar countdown */}
        <div className="w-full bg-neutral-800 h-1">
          <div
            className={`h-full transition-all duration-75 ${
              isResolved ? 'bg-emerald-500' : 'bg-blue-500'
            }`}
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                isResolved
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                  : 'bg-blue-500/20 text-blue-400 border border-blue-500/40'
              }`}
            >
              <CheckCircle2 className="w-5 h-5" />
            </div>

            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-sm tracking-wide text-white">
                  Ticket #{ticket.code}
                </span>
                <span
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                    isResolved
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-blue-500/20 text-blue-300'
                  }`}
                >
                  {ticket.status}
                </span>

                {/* CMDB Visual Status Indicator */}
                {ticket.cmdbSyncStatus === 'synced' && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1">
                    <Database className="w-3 h-3 text-emerald-400" />
                    <span>CMDB à jour</span>
                  </span>
                )}
                {ticket.cmdbSyncStatus === 'needs_review' && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-1 animate-pulse">
                    <AlertTriangle className="w-3 h-3 text-amber-400" />
                    <span>À régulariser CMDB</span>
                  </span>
                )}

                <span className="text-[11px] font-mono text-neutral-400 flex items-center gap-1">
                  <Clock className="w-3 h-3 text-neutral-400" />
                  {ticket.durationSeconds.toFixed(1)}s
                </span>
              </div>

              <div className="flex items-center gap-1.5 text-xs text-neutral-300 mt-0.5">
                <span className="font-medium text-neutral-100">{ticket.title}</span>
                <span className="text-neutral-500">·</span>
                <span className="text-neutral-400">{ticket.userName}</span>
                {(ticket.cmdbNewAssetTag || ticket.cmdbOldAssetTag) && (
                  <>
                    <span className="text-neutral-500">·</span>
                    <span className="font-mono text-[11px] text-indigo-300">
                      {ticket.cmdbNewAssetTag ? `Nouveau: ${ticket.cmdbNewAssetTag}` : ''}
                      {ticket.cmdbOldAssetTag ? ` Ancien: ${ticket.cmdbOldAssetTag}` : ''}
                    </span>
                  </>
                )}
                <span className="text-neutral-500">·</span>
                <span className="text-emerald-400 flex items-center gap-1 text-[11px]">
                  <BellRing className="w-3 h-3" />
                  Notification envoyée
                </span>
              </div>
            </div>
          </div>

          {/* Quick interactive controls */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={onForceResetNow}
              title="Passer immédiatement à l'employé suivant (Touche Espace)"
              className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap active:scale-[0.98]"
            >
              <FastForward className="w-3.5 h-3.5" />
              <span>Suivant</span>
              <kbd className="font-mono text-[10px] bg-blue-700/80 px-1 rounded">Espace</kbd>
            </button>

            <button
              onClick={onCancelReset}
              title="Garder la fiche affichée (annuler l'auto-reset)"
              className="p-1.5 text-neutral-400 hover:text-white rounded-lg hover:bg-neutral-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
