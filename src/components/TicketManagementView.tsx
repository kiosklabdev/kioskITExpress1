import React, { useState, useEffect } from 'react';
import { Ticket } from '../types/kiosk';
import { KioskLocation } from '../data/kiosks';
import {
  Wrench,
  Laptop,
  Clock,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  MessageSquare,
  Search,
  Printer,
  ChevronRight,
  ChevronLeft,
  ArrowLeft,
  Calendar,
  BellRing,
  Plus,
  X,
} from 'lucide-react';
import { soundEffects } from '../utils/audio';
import { matchesKioskScope } from '../utils/ticketHelpers';
import { escapeHtml } from '../utils/security';

interface TicketManagementViewProps {
  currentKiosk?: KioskLocation;
  tickets: Ticket[];
  onOpenResolveModal: (ticket: Ticket) => void;
  onOpenReturnLoanerModal: (ticket: Ticket) => void;
  onOpenAddNoteModal: (ticket: Ticket) => void;
  onToggleReadyForPickup: (ticketId: string) => void;
  onBackToKiosk: () => void;
}

export const TicketManagementView: React.FC<TicketManagementViewProps> = ({
  currentKiosk,
  tickets,
  onOpenResolveModal,
  onOpenReturnLoanerModal,
  onOpenAddNoteModal,
  onToggleReadyForPickup,
  onBackToKiosk,
}) => {
  // Kiosk scope filter: 'current' (default: only active kiosk) or 'all' (all kiosks)
  const [kioskFilterScope, setKioskFilterScope] = useState<'current' | 'all'>('current');

  // In-progress tickets: system-wide vs current kiosk
  const allInProgressTickets = tickets.filter((t) => t.status !== 'Résolu');
  const currentKioskInProgressTickets = allInProgressTickets.filter((t) =>
    matchesKioskScope(t, currentKiosk)
  );

  // Tickets active in current view based on kioskFilterScope
  const inProgressTickets = kioskFilterScope === 'current'
    ? currentKioskInProgressTickets
    : allInProgressTickets;

  const [activeFilter, setActiveFilter] = useState<
    'all' | 'Atelier' | 'Pret' | 'PretRetrait'
  >('all');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Directly opened ticket for processing (opens immediately in modal view)
  const [openedTicketId, setOpenedTicketId] = useState<string | null>(null);

  // Reset opened ticket when switching kiosks
  useEffect(() => {
    setOpenedTicketId(null);
  }, [currentKiosk?.id]);

  // Close opened ticket with Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && openedTicketId) {
        setOpenedTicketId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [openedTicketId]);

  // Filter logic
  const filteredTickets = inProgressTickets.filter((t) => {
    if (activeFilter === 'Atelier' && t.status !== 'En cours (Atelier)') return false;
    if (activeFilter === 'Pret' && t.status !== 'Prêt actif') return false;
    if (activeFilter === 'PretRetrait' && !t.readyForPickup) return false;

    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      t.code.toLowerCase().includes(q) ||
      t.userName.toLowerCase().includes(q) ||
      t.userDepartment.toLowerCase().includes(q) ||
      t.title.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      (t.selectedAsset?.assetTag && t.selectedAsset.assetTag.toLowerCase().includes(q)) ||
      (t.loanerAssetTag && t.loanerAssetTag.toLowerCase().includes(q))
    );
  });

  const openedTicket = inProgressTickets.find((t) => t.id === openedTicketId) || null;

  // Print Workshop label for physical laptop (safe iframe printing without window.open)
  const handlePrintLabel = (ticket: Ticket) => {
    soundEffects.playTick();
    try {
      const existingIframe = document.getElementById('print-label-frame');
      if (existingIframe) existingIframe.remove();

      const iframe = document.createElement('iframe');
      iframe.id = 'print-label-frame';
      iframe.style.position = 'fixed';
      iframe.style.top = '-10000px';
      iframe.style.left = '-10000px';
      iframe.style.width = '1px';
      iframe.style.height = '1px';
      document.body.appendChild(iframe);

      const doc = iframe.contentWindow?.document;
      if (!doc) return;
      doc.open();
      doc.write(`
        <html>
          <head>
            <title>Étiquette Atelier · ${escapeHtml(ticket.code)}</title>
            <style>
              body { font-family: monospace; padding: 20px; border: 2px dashed #000; margin: 10px; }
              h2 { margin: 0 0 10px 0; font-size: 20px; }
              p { margin: 5px 0; font-size: 14px; }
              .tag { font-size: 24px; font-weight: bold; background: #eee; padding: 5px; display: inline-block; }
            </style>
          </head>
          <body>
            <h2>${escapeHtml((ticket.kioskName || currentKiosk?.name || 'KIOSQUE IT').toUpperCase())} · ATELIER</h2>
            <div class="tag">${escapeHtml(ticket.code)}</div>
            <p><strong>Collaborateur :</strong> ${escapeHtml(ticket.userName)} (${escapeHtml(ticket.userDepartment)})</p>
            <p><strong>Machine :</strong> ${escapeHtml(ticket.selectedAsset?.name || 'N/A')} [${escapeHtml(ticket.selectedAsset?.assetTag || 'S/N')}]</p>
            <p><strong>Symptôme :</strong> ${escapeHtml(ticket.title)}</p>
            <p><strong>Prise en charge :</strong> ${escapeHtml(new Date(ticket.timestamp).toLocaleString('fr-FR'))}</p>
            <p><strong>Technicien :</strong> ${escapeHtml(ticket.technicianName)}</p>
          </body>
        </html>
      `);
      doc.close();

      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setTimeout(() => iframe.remove(), 2000);
      }, 150);
    } catch {
      // safe fallback
    }
  };

  // Navigate to prev / next ticket directly in modal
  const handleNavigateTicket = (direction: 'prev' | 'next') => {
    if (!openedTicketId || filteredTickets.length <= 1) return;
    const currentIndex = filteredTickets.findIndex((t) => t.id === openedTicketId);
    if (currentIndex === -1) return;

    soundEffects.playTick();
    if (direction === 'prev') {
      const prevIdx = currentIndex > 0 ? currentIndex - 1 : filteredTickets.length - 1;
      setOpenedTicketId(filteredTickets[prevIdx].id);
    } else {
      const nextIdx = currentIndex < filteredTickets.length - 1 ? currentIndex + 1 : 0;
      setOpenedTicketId(filteredTickets[nextIdx].id);
    }
  };

  // KPIs
  const totalCount = inProgressTickets.length;
  const workshopCount = inProgressTickets.filter((t) => t.status === 'En cours (Atelier)').length;
  const loanCount = inProgressTickets.filter((t) => t.status === 'Prêt actif').length;
  const readyPickupCount = inProgressTickets.filter((t) => t.readyForPickup).length;

  return (
    <div className="w-full max-w-7xl mx-auto flex flex-col gap-5 animate-in fade-in duration-150">
      {/* Kiosk Active Context Banner */}
      <div className="bg-white dark:bg-neutral-850 rounded-2xl border border-neutral-200 dark:border-neutral-700/80 p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <span className="text-base font-black">IT</span>
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-bold text-neutral-900 dark:text-white flex items-center gap-1.5">
                <span>Tickets en cours</span>
                <span className="text-neutral-400">·</span>
                <span className="text-blue-600 dark:text-blue-400">
                  {kioskFilterScope === 'current' ? currentKiosk?.name || 'Kiosque Actif' : 'Tous les Kiosques'}
                </span>
              </h2>
              {currentKiosk?.isVip && kioskFilterScope === 'current' && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                  ★ VIP
                </span>
              )}
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              {kioskFilterScope === 'current'
                ? `Affichage exclusif des tickets rattachés au ${currentKiosk?.name || 'kiosque sélectionné'}`
                : `Affichage consolidé de tous les kiosques du réseau (${allInProgressTickets.length} tickets en cours)`}
            </p>
          </div>
        </div>

        {/* Scope switcher tabs */}
        <div className="flex items-center gap-2 self-start md:self-auto">
          <div className="flex items-center bg-neutral-100 dark:bg-neutral-900 p-1 rounded-xl border border-neutral-200 dark:border-neutral-700 text-xs font-semibold">
            <button
              onClick={() => {
                soundEffects.playTick();
                setKioskFilterScope('current');
              }}
              title="Afficher uniquement les tickets de ce kiosque"
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                kioskFilterScope === 'current'
                  ? 'bg-white dark:bg-neutral-800 text-blue-600 dark:text-blue-400 shadow-xs font-bold'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
              }`}
            >
              <span>{currentKiosk?.name || 'Ce kiosque'}</span>
              <span
                className={`font-mono text-[10px] px-1.5 py-0.2 rounded-full tabular-nums ${
                  kioskFilterScope === 'current'
                    ? 'bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold'
                    : 'bg-neutral-200 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-300'
                }`}
              >
                {currentKioskInProgressTickets.length}
              </span>
            </button>

            <button
              onClick={() => {
                soundEffects.playTick();
                setKioskFilterScope('all');
              }}
              title="Afficher les tickets de tous les kiosques confondus"
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                kioskFilterScope === 'all'
                  ? 'bg-white dark:bg-neutral-800 text-blue-600 dark:text-blue-400 shadow-xs font-bold'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
              }`}
            >
              <span>Tous les kiosques</span>
              <span
                className={`font-mono text-[10px] px-1.5 py-0.2 rounded-full tabular-nums ${
                  kioskFilterScope === 'all'
                    ? 'bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold'
                    : 'bg-neutral-200 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-300'
                }`}
              >
                {allInProgressTickets.length}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Top Banner KPI strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <button
          onClick={() => setActiveFilter('all')}
          className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
            activeFilter === 'all'
              ? 'bg-blue-600 text-white shadow-sm border-blue-600'
              : 'bg-white dark:bg-neutral-800/90 border-neutral-200 dark:border-neutral-700 hover:border-neutral-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className={`text-xs font-semibold ${activeFilter === 'all' ? 'text-blue-100' : 'text-neutral-500'}`}>
              Total en cours
            </span>
            <Clock className="w-4 h-4 opacity-70" />
          </div>
          <div className="text-2xl font-bold font-mono mt-1 tabular-nums">
            {totalCount}
          </div>
        </button>

        <button
          onClick={() => setActiveFilter('Atelier')}
          className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
            activeFilter === 'Atelier'
              ? 'bg-rose-600 text-white shadow-sm border-rose-600'
              : 'bg-white dark:bg-neutral-800/90 border-neutral-200 dark:border-neutral-700 hover:border-neutral-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className={`text-xs font-semibold ${activeFilter === 'Atelier' ? 'text-rose-100' : 'text-neutral-500'}`}>
              Atelier Réparation
            </span>
            <Wrench className="w-4 h-4 opacity-70" />
          </div>
          <div className="text-2xl font-bold font-mono mt-1 tabular-nums">
            {workshopCount}
          </div>
        </button>

        <button
          onClick={() => setActiveFilter('Pret')}
          className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
            activeFilter === 'Pret'
              ? 'bg-violet-600 text-white shadow-sm border-violet-600'
              : 'bg-white dark:bg-neutral-800/90 border-neutral-200 dark:border-neutral-700 hover:border-neutral-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className={`text-xs font-semibold ${activeFilter === 'Pret' ? 'text-violet-100' : 'text-neutral-500'}`}>
              Prêts actifs
            </span>
            <Laptop className="w-4 h-4 opacity-70" />
          </div>
          <div className="text-2xl font-bold font-mono mt-1 tabular-nums">
            {loanCount}
          </div>
        </button>

        <button
          onClick={() => setActiveFilter('PretRetrait')}
          className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
            activeFilter === 'PretRetrait'
              ? 'bg-emerald-600 text-white shadow-sm border-emerald-600'
              : 'bg-white dark:bg-neutral-800/90 border-neutral-200 dark:border-neutral-700 hover:border-neutral-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className={`text-xs font-semibold ${activeFilter === 'PretRetrait' ? 'text-emerald-100' : 'text-neutral-500'}`}>
              Prêts pour retrait
            </span>
            <CheckCircle2 className="w-4 h-4 opacity-70" />
          </div>
          <div className="text-2xl font-bold font-mono mt-1 tabular-nums">
            {readyPickupCount}
          </div>
        </button>
      </div>

      {/* Search and Filters toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white dark:bg-neutral-800/90 p-3.5 rounded-2xl border border-neutral-200 dark:border-neutral-700 shadow-xs">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-3 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher par code, collaborateur, matériel..."
            className="w-full pl-9 pr-4 py-2 bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-xl text-xs font-medium text-neutral-900 dark:text-white focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onBackToKiosk}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold transition-colors cursor-pointer shadow-xs"
          >
            <span>+ Guichet Accueil Express</span>
          </button>
        </div>
      </div>

      {/* Main Full-Width Tickets Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <span className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
            Tickets en cours {kioskFilterScope === 'current' ? `· ${currentKiosk?.name || 'Ce kiosque'}` : '· Tous les kiosques'} ({filteredTickets.length})
          </span>
          <span className="text-xs text-neutral-400">
            Cliquez sur un ticket pour l'ouvrir directement en traitement
          </span>
        </div>

        {filteredTickets.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filteredTickets.map((ticket) => {
              const isAtelier = ticket.status === 'En cours (Atelier)';
              const isLoan = ticket.status === 'Prêt actif';

              return (
                <div
                  key={ticket.id}
                  onClick={() => {
                    soundEffects.playScanBeep();
                    setOpenedTicketId(ticket.id);
                  }}
                  className="group bg-white dark:bg-neutral-800/90 hover:bg-blue-50/30 dark:hover:bg-neutral-800 rounded-2xl border border-neutral-200 dark:border-neutral-700 hover:border-blue-500 dark:hover:border-blue-500 p-5 shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col justify-between"
                >
                  <div>
                    {/* Top row: Code + status + date */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-neutral-900 dark:text-neutral-100">
                          {ticket.code}
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                            isAtelier
                              ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60'
                              : isLoan
                              ? 'bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-400 border border-violet-200 dark:border-violet-800/60'
                              : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800/60'
                          }`}
                        >
                          {ticket.status}
                        </span>
                        {ticket.readyForPickup && (
                          <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/80 px-1.5 py-0.5 rounded">
                            Prêt retrait
                          </span>
                        )}
                      </div>

                      <span className="text-[11px] font-mono text-neutral-400">
                        {new Date(ticket.timestamp).toLocaleTimeString('fr-FR', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>

                    {/* Title */}
                    <h4 className="text-sm md:text-base font-bold text-neutral-900 dark:text-neutral-50 mt-2.5 line-clamp-1 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                      {ticket.title}
                    </h4>

                    {/* Collaborator */}
                    <div className="mt-1 flex items-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-300">
                      <span className="font-semibold text-neutral-900 dark:text-white">
                        {ticket.userName}
                      </span>
                      <span>·</span>
                      <span className="truncate">{ticket.userDepartment}</span>
                    </div>

                    {/* Description preview */}
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-2 line-clamp-2 leading-relaxed">
                      {ticket.description}
                    </p>
                  </div>

                  {/* Bottom tags & Action CTA button */}
                  <div className="mt-4 pt-3 border-t border-neutral-100 dark:border-neutral-700/60 flex items-center justify-between">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {ticket.kioskName && (
                        <span className="text-[10px] text-blue-600 dark:text-blue-400 font-semibold bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded-md">
                          📍 {ticket.kioskName}
                        </span>
                      )}
                      {ticket.selectedAsset && (
                        <span className="font-mono text-[11px] text-neutral-600 dark:text-neutral-300 bg-neutral-100 dark:bg-neutral-700 px-2 py-0.5 rounded">
                          Asset: {ticket.selectedAsset.assetTag}
                        </span>
                      )}
                      {ticket.loanerAssetTag && (
                        <span className="font-mono text-[11px] text-violet-700 dark:text-violet-300 bg-violet-50 dark:bg-violet-950/60 px-2 py-0.5 rounded font-semibold">
                          Prêt: {ticket.loanerAssetTag}
                        </span>
                      )}
                      {ticket.cmdbNewAssetTag && (
                        <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded font-bold">
                          Nouveau: {ticket.cmdbNewAssetTag}
                        </span>
                      )}
                      {ticket.cmdbOldAssetTag && (
                        <span className="font-mono text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 rounded font-bold">
                          Restitué: {ticket.cmdbOldAssetTag}
                        </span>
                      )}
                      {ticket.cmdbSyncStatus === 'needs_review' && (
                        <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 px-2 py-0.5 rounded flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3 text-amber-500" />
                          <span>À régulariser CMDB</span>
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      className="flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-blue-400 group-hover:translate-x-0.5 transition-transform"
                    >
                      <span>Traiter & Clôturer</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="bg-white/80 dark:bg-neutral-800/80 rounded-2xl border border-dashed border-neutral-200 dark:border-neutral-700 p-10 text-center flex flex-col items-center justify-center">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-3">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="text-sm md:text-base font-bold text-neutral-800 dark:text-neutral-100">
              {kioskFilterScope === 'current'
                ? `Aucun ticket en cours au ${currentKiosk?.name || 'guichet sélectionné'}`
                : 'Aucun ticket en cours dans le système'}
            </h3>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 max-w-md mt-1 leading-relaxed">
              {kioskFilterScope === 'current'
                ? `Toutes les réparations et tous les prêts de ${currentKiosk?.name || 'ce guichet'} sont traités ou restitués.`
                : 'Aucun ticket ne correspond à vos filtres actuels.'}
            </p>
            <div className="mt-4 flex items-center gap-2.5 flex-wrap justify-center">
              <button
                onClick={onBackToKiosk}
                className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold cursor-pointer shadow-xs transition-colors"
              >
                + Nouvelle prise en charge au guichet
              </button>
              {kioskFilterScope === 'current' && allInProgressTickets.length > 0 && (
                <button
                  onClick={() => {
                    soundEffects.playTick();
                    setKioskFilterScope('all');
                  }}
                  className="px-3.5 py-2 bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-700 dark:hover:bg-neutral-600 text-neutral-700 dark:text-neutral-200 rounded-xl text-xs font-semibold cursor-pointer transition-colors"
                >
                  Voir tous les kiosques ({allInProgressTickets.length})
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* DIRECT TICKET OPENING WORKBENCH MODAL (Direct processing as requested!)   */}
      {/* ========================================================================= */}
      {openedTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/70 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-3xl max-h-[92vh] bg-white dark:bg-neutral-900 rounded-3xl border border-neutral-200 dark:border-neutral-700 shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between bg-neutral-50 dark:bg-neutral-850 shrink-0">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => {
                    soundEffects.playTick();
                    setOpenedTicketId(null);
                  }}
                  title="Revenir instantanément à la liste des tickets en cours"
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-200 bg-white dark:bg-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-700 border border-neutral-300 dark:border-neutral-600 rounded-xl transition-colors cursor-pointer shadow-2xs whitespace-nowrap"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  <span>Retour à la liste</span>
                </button>

                <span className="font-mono text-base font-bold text-neutral-900 dark:text-neutral-50 bg-neutral-200/70 dark:bg-neutral-700 px-2.5 py-1 rounded-lg">
                  {openedTicket.code}
                </span>

                <span
                  className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                    openedTicket.status === 'En cours (Atelier)'
                      ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60'
                      : openedTicket.status === 'Prêt actif'
                      ? 'bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-400 border border-violet-200 dark:border-violet-800/60'
                      : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800/60'
                  }`}
                >
                  {openedTicket.status}
                </span>

                {openedTicket.readyForPickup && (
                  <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/80 px-2 py-0.5 rounded-md flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Prêt pour retrait
                  </span>
                )}
              </div>

              {/* Navigation prev/next & close button */}
              <div className="flex items-center gap-2">
                {filteredTickets.length > 1 && (
                  <div className="flex items-center gap-1 border border-neutral-200 dark:border-neutral-700 rounded-lg p-0.5 bg-white dark:bg-neutral-800">
                    <button
                      onClick={() => handleNavigateTicket('prev')}
                      title="Ticket précédent"
                      className="p-1 text-neutral-500 hover:text-neutral-900 dark:hover:text-white rounded cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleNavigateTicket('next')}
                      title="Ticket suivant"
                      className="p-1 text-neutral-500 hover:text-neutral-900 dark:hover:text-white rounded cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}

                <button
                  onClick={() => handlePrintLabel(openedTicket)}
                  title="Imprimer l'étiquette atelier"
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-200 bg-neutral-200/80 dark:bg-neutral-700 hover:bg-neutral-300 dark:hover:bg-neutral-600 rounded-lg transition-colors cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Étiquette</span>
                </button>

                <button
                  onClick={() => setOpenedTicketId(null)}
                  title="Fermer la vue (Touche Échap)"
                  className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {/* Ticket Title */}
              <div>
                <h2 className="text-xl font-bold text-neutral-900 dark:text-neutral-50">
                  {openedTicket.title}
                </h2>
                <div className="flex items-center gap-2 text-xs text-neutral-500 mt-1 flex-wrap">
                  <span>Pris en charge à : {new Date(openedTicket.timestamp).toLocaleString('fr-FR')}</span>
                  <span>·</span>
                  <span>Par : {openedTicket.technicianName}</span>
                  {openedTicket.kioskName && (
                    <>
                      <span>·</span>
                      <span className="text-blue-600 dark:text-blue-400 font-semibold">📍 {openedTicket.kioskName}</span>
                    </>
                  )}
                </div>
              </div>

              {/* Collaborator & Asset Info Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="p-4 rounded-2xl bg-neutral-50 dark:bg-neutral-850 border border-neutral-200/80 dark:border-neutral-700/80 text-xs space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                    Collaborateur
                  </span>
                  <div className="font-bold text-neutral-900 dark:text-neutral-100 text-sm">
                    {openedTicket.userName}
                  </div>
                  <div className="text-neutral-600 dark:text-neutral-300 font-medium">
                    {openedTicket.userDepartment}
                  </div>
                  <div className="text-neutral-400">
                    {openedTicket.userSite}
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-neutral-50 dark:bg-neutral-850 border border-neutral-200/80 dark:border-neutral-700/80 text-xs space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                    Matériel rattaché
                  </span>
                  {openedTicket.selectedAsset ? (
                    <>
                      <div className="font-bold text-neutral-900 dark:text-neutral-100 text-sm">
                        {openedTicket.selectedAsset.name}
                      </div>
                      <div className="font-mono text-neutral-600 dark:text-neutral-300">
                        Asset : {openedTicket.selectedAsset.assetTag}
                      </div>
                      <div className="text-neutral-400">
                        {openedTicket.selectedAsset.model}
                      </div>
                    </>
                  ) : openedTicket.loanerAssetTag ? (
                    <>
                      <div className="font-bold text-violet-700 dark:text-violet-400 text-sm">
                        {openedTicket.loanerModel || 'PC Portable de prêt'}
                      </div>
                      <div className="font-mono font-semibold text-violet-600 dark:text-violet-300">
                        Tag prêt : {openedTicket.loanerAssetTag}
                      </div>
                      {openedTicket.dueDate && (
                        <div className="text-neutral-400 flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" />
                          <span>Échéance restitution : {new Date(openedTicket.dueDate).toLocaleDateString('fr-FR')}</span>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="text-neutral-400 italic">Aucun équipement physique spécifique</div>
                  )}
                </div>
              </div>

              {/* Initial description */}
              <div className="p-4 rounded-2xl bg-neutral-50 dark:bg-neutral-850 border border-neutral-200/80 dark:border-neutral-700/80">
                <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 block mb-1">
                  Description initiale & Constat guichet
                </span>
                <p className="text-xs text-neutral-800 dark:text-neutral-200 leading-relaxed">
                  {openedTicket.description}
                </p>
              </div>

              {/* Timeline / Events History */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                    Historique & Suivi technique
                  </span>
                  <button
                    onClick={() => onOpenAddNoteModal(openedTicket)}
                    className="flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Ajouter une étape</span>
                  </button>
                </div>

                <div className="border border-neutral-200 dark:border-neutral-700 rounded-2xl p-4 bg-neutral-50/50 dark:bg-neutral-850/50 space-y-3">
                  {/* Intake event */}
                  <div className="flex items-start gap-3 text-xs">
                    <div className="w-2.5 h-2.5 rounded-full bg-blue-500 mt-1 shrink-0" />
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                          Prise en charge initiale au guichet
                        </span>
                        <span className="font-mono text-[11px] text-neutral-400">
                          {new Date(openedTicket.timestamp).toLocaleTimeString('fr-FR', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <p className="text-neutral-500 mt-0.5">Par {openedTicket.technicianName}</p>
                    </div>
                  </div>

                  {/* Dynamic events */}
                  {openedTicket.events?.map((ev) => (
                    <div key={ev.id} className="flex items-start gap-3 text-xs pt-2.5 border-t border-neutral-200/60 dark:border-neutral-700/60">
                      <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 mt-1 shrink-0" />
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                            {ev.action}
                          </span>
                          <span className="font-mono text-[11px] text-neutral-400">
                            {new Date(ev.timestamp).toLocaleTimeString('fr-FR', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        {ev.note && <p className="text-neutral-600 dark:text-neutral-300 mt-0.5">{ev.note}</p>}
                        <span className="text-[10px] text-neutral-400 mt-0.5 block">Par {ev.author}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Modal Action Bar Footer */}
            <div className="p-5 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-850 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => onOpenAddNoteModal(openedTicket)}
                  className="flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-neutral-700 dark:text-neutral-200 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-xl transition-colors cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Ajouter une note</span>
                </button>

                {openedTicket.status === 'En cours (Atelier)' && (
                  <button
                    onClick={() => onToggleReadyForPickup(openedTicket.id)}
                    className={`flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold rounded-xl transition-colors cursor-pointer ${
                      openedTicket.readyForPickup
                        ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-300'
                        : 'bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100'
                    }`}
                  >
                    <BellRing className="w-4 h-4" />
                    <span>
                      {openedTicket.readyForPickup
                        ? 'Prêt pour retrait (Alerte active)'
                        : 'Notifier prêt pour retrait'}
                    </span>
                  </button>
                )}
              </div>

              {/* Main Closure CTAs */}
              <div className="flex items-center gap-3">
                <button
                  onClick={() => {
                    soundEffects.playTick();
                    setOpenedTicketId(null);
                  }}
                  className="flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-xl transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Retour à la liste</span>
                </button>

                {openedTicket.status === 'Prêt actif' ? (
                  <button
                    onClick={() => {
                      onOpenReturnLoanerModal(openedTicket);
                      setOpenedTicketId(null);
                    }}
                    className="flex items-center gap-2 px-6 py-2.5 bg-violet-600 hover:bg-violet-700 active:bg-violet-800 text-white font-semibold text-xs rounded-xl shadow-md transition-all cursor-pointer active:scale-[0.98]"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Enregistrer Retour de Prêt & Clôturer</span>
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      onOpenResolveModal(openedTicket);
                      setOpenedTicketId(null);
                    }}
                    className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-semibold text-xs rounded-xl shadow-md transition-all cursor-pointer active:scale-[0.98]"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Clôturer le Ticket (Restituer au collaborateur)</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
