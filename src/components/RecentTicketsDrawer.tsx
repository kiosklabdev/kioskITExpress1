import React, { useState } from 'react';
import { Ticket } from '../types/kiosk';
import { X, Search, Download, CheckCircle2, AlertTriangle } from 'lucide-react';
import { soundEffects } from '../utils/audio';
import { escapeCsvCell } from '../utils/security';

interface RecentTicketsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  tickets: Ticket[];
}

export const RecentTicketsDrawer: React.FC<RecentTicketsDrawerProps> = ({
  isOpen,
  onClose,
  tickets,
}) => {
  const [filterQuery, setFilterQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Résolu' | 'En cours (Atelier)' | 'Prêt actif'>('all');
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);

  if (!isOpen) return null;

  const filteredTickets = tickets.filter((t) => {
    const matchesStatus = statusFilter === 'all' || t.status === statusFilter;
    const q = filterQuery.toLowerCase();
    const matchesQuery =
      !q ||
      t.code.toLowerCase().includes(q) ||
      t.userName.toLowerCase().includes(q) ||
      t.title.toLowerCase().includes(q) ||
      t.userDepartment.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  const exportCSV = () => {
    soundEffects.playTick();
    const headers = ['Code', 'Heure', 'Collaborateur', 'Service', 'Catégorie', 'Motif', 'Statut', 'Durée (s)', 'Matériel', 'Technicien'];
    const rows = tickets.map((t) => [
      t.code,
      new Date(t.timestamp).toLocaleTimeString('fr-FR'),
      t.userName,
      t.userDepartment,
      t.category,
      t.title,
      t.status,
      t.durationSeconds.toFixed(1),
      t.selectedAsset ? t.selectedAsset.name : 'N/A',
      t.technicianName,
    ]);

    const csvBody = [
      headers.map(escapeCsvCell).join(','),
      ...rows.map((row) => row.map(escapeCsvCell).join(',')),
    ].join('\n');

    const blob = new Blob(['\uFEFF' + csvBody], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `kiosque_it_tickets_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="w-full max-w-xl bg-white dark:bg-neutral-900 h-full shadow-2xl flex flex-col border-l border-neutral-200 dark:border-neutral-800 animate-in slide-in-from-right duration-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between bg-neutral-50 dark:bg-neutral-850">
          <div>
            <h3 className="font-bold text-neutral-900 dark:text-neutral-50 text-lg">
              Journal des Interventions Guichet
            </h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              {tickets.length} ticket{tickets.length > 1 ? 's' : ''} traités aujourd'hui
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={exportCSV}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-200 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-700 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="p-4 border-b border-neutral-200 dark:border-neutral-800 space-y-3 bg-white dark:bg-neutral-900">
          <div className="relative">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-3 pointer-events-none" />
            <input
              type="text"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder="Filtrer par ticket, nom, département ou mot-clé..."
              className="w-full pl-9 pr-4 py-2 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-white focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-medium text-neutral-400 mr-1">Statut :</span>
            {(['all', 'Résolu', 'En cours (Atelier)', 'Prêt actif'] as const).map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                  statusFilter === st
                    ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900 font-semibold'
                    : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200'
                }`}
              >
                {st === 'all' ? 'Tous' : st}
              </button>
            ))}
          </div>
        </div>

        {/* Tickets List */}
        <div className="flex-1 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800 p-2">
          {filteredTickets.length > 0 ? (
            filteredTickets.map((t) => {
              const isResolved = t.status === 'Résolu';
              const isAtelier = t.status === 'En cours (Atelier)';

              return (
                <div
                  key={t.id}
                  onClick={() => setSelectedTicket(t)}
                  className="p-3.5 hover:bg-neutral-50 dark:hover:bg-neutral-800/60 rounded-xl transition-colors cursor-pointer group"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-neutral-900 dark:text-neutral-100">
                        {t.code}
                      </span>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                          isResolved
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60'
                            : isAtelier
                            ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60'
                            : 'bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-400 border border-violet-200 dark:border-violet-800/60'
                        }`}
                      >
                        {t.status}
                      </span>
                      <span className="text-[11px] text-neutral-400">
                        {t.category}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-xs font-mono text-neutral-400">
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold tabular-nums">
                        {t.durationSeconds.toFixed(1)}s
                      </span>
                      <span>{new Date(t.timestamp).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                  </div>

                  <div className="mt-1.5 flex items-baseline justify-between">
                    <h4 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                      {t.title}
                    </h4>
                    <span className="text-xs text-neutral-500 font-medium">{t.userName}</span>
                  </div>

                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 line-clamp-1">
                    {t.description}
                  </p>

                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-neutral-400">
                    <span className="truncate max-w-[200px]">
                      👤 {t.technicianName}
                    </span>
                    {t.kioskName && (
                      <span className="text-blue-600 dark:text-blue-400 font-medium shrink-0">
                        📍 {t.kioskName}
                      </span>
                    )}
                  </div>

                  {(t.selectedAsset || t.loanerAssetTag || t.scannedNewAssetTag || t.cmdbNewAssetTag || t.cmdbOldAssetTag || t.cmdbSyncStatus) && (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
                      {t.selectedAsset && (
                        <span className="bg-neutral-100 dark:bg-neutral-800 px-2 py-0.5 rounded text-neutral-600 dark:text-neutral-300">
                          Asset: {t.selectedAsset.assetTag}
                        </span>
                      )}
                      {t.loanerAssetTag && (
                        <span className="bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 px-2 py-0.5 rounded">
                          Prêt: {t.loanerAssetTag}
                        </span>
                      )}
                      {t.cmdbNewAssetTag && (
                        <span className="bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded font-bold">
                          Nouveau: {t.cmdbNewAssetTag}
                        </span>
                      )}
                      {t.cmdbOldAssetTag && (
                        <span className="bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded font-bold">
                          Restitué: {t.cmdbOldAssetTag}
                        </span>
                      )}
                      {t.cmdbSyncStatus === 'synced' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100/70 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300 text-[10px] font-sans font-bold">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          <span>CMDB synchronisée</span>
                        </span>
                      )}
                      {t.cmdbSyncStatus === 'needs_review' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100/70 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300 text-[10px] font-sans font-bold">
                          <AlertTriangle className="w-3 h-3 text-amber-600" />
                          <span>À régulariser CMDB</span>
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          ) : (
            <div className="p-8 text-center text-sm text-neutral-400">
              Aucun ticket ne correspond aux critères de filtre.
            </div>
          )}
        </div>

        {/* Detail sub-drawer modal if a ticket is clicked */}
        {selectedTicket && (
          <div className="p-4 bg-neutral-50 dark:bg-neutral-850 border-t border-neutral-200 dark:border-neutral-800">
            <div className="flex items-center justify-between mb-2">
              <span className="font-mono text-xs font-bold text-neutral-900 dark:text-white">
                Détail {selectedTicket.code}
              </span>
              <button
                onClick={() => setSelectedTicket(null)}
                className="text-xs text-neutral-400 hover:text-neutral-700 cursor-pointer"
              >
                Fermer aperçu
              </button>
            </div>
            <div className="text-xs space-y-1 text-neutral-700 dark:text-neutral-300">
              <div><strong className="text-neutral-500">Collaborateur :</strong> {selectedTicket.userName} ({selectedTicket.userDepartment})</div>
              <div><strong className="text-neutral-500">Note :</strong> {selectedTicket.description}</div>
              <div><strong className="text-neutral-500">Pris en charge par :</strong> {selectedTicket.technicianName}</div>
              {selectedTicket.signatureDataUrl && (
                <div className="mt-2">
                  <span className="text-[11px] font-semibold text-neutral-500 block mb-1">Émargement numérique enregistré :</span>
                  <img
                    src={selectedTicket.signatureDataUrl}
                    alt="Signature émargement"
                    className="h-14 border border-neutral-300 dark:border-neutral-700 rounded bg-white p-1"
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
