/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  MOCK_USERS,
  MOCK_LOANER_DEVICES,
  EXPRESS_TEMPLATES,
  INITIAL_TODAY_TICKETS,
} from './data/mockData';
import {
  User,
  Equipment,
  LoanerDevice,
  ExpressTemplateItem,
  Ticket,
  TicketCategory,
  TicketStatus,
  TicketEvent,
  CmdbActionType,
} from './types/kiosk';
import { KioskLocation, KIOSK_LOCATIONS, DEFAULT_KIOSK } from './data/kiosks';
import { soundEffects } from './utils/audio';

import { HeaderBar } from './components/HeaderBar';
import { UniversalSearch } from './components/UniversalSearch';
import { UserContextCard } from './components/UserContextCard';
import { ExpressTemplatesGrid } from './components/ExpressTemplatesGrid';
import { FastToastNotification } from './components/FastToastNotification';
import { RecentTicketsDrawer } from './components/RecentTicketsDrawer';
import { KioskHelpModal } from './components/KioskHelpModal';
import { TicketManagementView } from './components/TicketManagementView';
import { AdminTemplateManager } from './components/AdminTemplateManager';

import { DouchetteBarcodeModal } from './components/Modals/DouchetteBarcodeModal';
import { ExpressCmdbModal } from './components/Modals/ExpressCmdbModal';
import { HardwareWorkshopModal } from './components/Modals/HardwareWorkshopModal';
import { LoanerLaptopModal } from './components/Modals/LoanerLaptopModal';
import { CustomQuickTicketModal } from './components/Modals/CustomQuickTicketModal';
import { ResolveTicketModal } from './components/Modals/ResolveTicketModal';
import { ReturnLoanerModal } from './components/Modals/ReturnLoanerModal';
import { AddNoteModal } from './components/Modals/AddNoteModal';
import { AdminPinModal } from './components/Modals/AdminPinModal';
import { EditTemplateModal } from './components/Modals/EditTemplateModal';
import { EditKioskModal } from './components/Modals/EditKioskModal';

import { itsmService } from './utils/itsmClient';
import { ItsmUserRecentTicket } from './types/itsm';
import { KioskLockScreen } from './components/KioskLockScreen';
import { storageService, LS_KEYS } from './services/storageService';
import {
  applyCmdbInventoryImpact,
  calculateInterventionDuration,
  matchesKioskScope,
  reorderTemplatesWithShortcuts,
} from './utils/ticketHelpers';

import { AlertTriangle } from 'lucide-react';

export default function App() {
  // Dynamic Kiosks State (persisted in localStorage)
  const [kiosks, setKiosks] = useState<KioskLocation[]>(() => {
    try {
      const stored = localStorage.getItem('kiosk_locations_list');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // fallback
    }
    return KIOSK_LOCATIONS;
  });

  // Active Kiosk Location (selected via top-left brand lockup)
  const [currentKiosk, setCurrentKiosk] = useState<KioskLocation>(() => {
    try {
      const savedId = localStorage.getItem('kiosk_active_id');
      if (savedId) {
        const found = KIOSK_LOCATIONS.find((k) => k.id === savedId);
        if (found) return found;
      }
    } catch {
      // fallback
    }
    return DEFAULT_KIOSK;
  });

  const handleSelectKiosk = (kiosk: KioskLocation) => {
    setCurrentKiosk(kiosk);
    try {
      localStorage.setItem('kiosk_active_id', kiosk.id);
    } catch {
      // ignore
    }
  };

  // View mode: 'kiosk' | 'in_progress' | 'admin'
  const [activeView, setActiveView] = useState<'kiosk' | 'in_progress' | 'admin'>('kiosk');

  // Administrator State
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(() => {
    try {
      return localStorage.getItem('kiosk_admin_auth') === 'true';
    } catch {
      return false;
    }
  });
  const [isAdminPinModalOpen, setIsAdminPinModalOpen] = useState(false);
  const [isEditTemplateModalOpen, setIsEditTemplateModalOpen] = useState(false);
  const [templateBeingEdited, setTemplateBeingEdited] = useState<ExpressTemplateItem | null>(null);

  // Dynamic Templates State (persisted in localStorage)
  const [templates, setTemplates] = useState<ExpressTemplateItem[]>(() => {
    try {
      const stored = localStorage.getItem('kiosk_templates');
      if (stored) {
        const parsed: ExpressTemplateItem[] = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // If stored templates lack CMDB impact config, use updated defaults
          const hasCmdb = parsed.some((p) => p.cmdbImpact && p.cmdbImpact.action !== 'none');
          if (hasCmdb) return parsed;
        }
      }
    } catch {
      // fallback
    }
    return EXPRESS_TEMPLATES;
  });

  // Save templates helper
  const persistTemplates = (newTemplates: ExpressTemplateItem[]) => {
    setTemplates(newTemplates);
    try {
      localStorage.setItem('kiosk_templates', JSON.stringify(newTemplates));
    } catch {
      // ignore
    }
  };

  // Theme state
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    try {
      const stored = localStorage.getItem('kiosk_theme');
      if (stored) return stored === 'dark';
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    } catch {
      return false;
    }
  });

  // Sound state
  const [isSoundMuted, setIsSoundMuted] = useState<boolean>(() => soundEffects.getMuted());

  // État de verrouillage de sécurité du Kiosque (persiste en sessionStorage au rechargement)
  const [isKioskLocked, setIsKioskLocked] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(LS_KEYS.LOCK_STATE) === 'true';
    } catch {
      return false;
    }
  });
  const [focusTrigger, setFocusTrigger] = useState<number>(0);

  useEffect(() => {
    try {
      sessionStorage.setItem(LS_KEYS.LOCK_STATE, String(isKioskLocked));
    } catch {
      // ignore
    }
  }, [isKioskLocked]);

  // Kiosk Core State (Initialisé depuis IndexedDB / LocalStorage avec secours MOCK)
  const [users, setUsers] = useState<User[]>(() =>
    storageService.loadUsersDirectory(MOCK_USERS)
  );
  const [loaners, setLoaners] = useState<LoanerDevice[]>(MOCK_LOANER_DEVICES);
  const [tickets, setTickets] = useState<Ticket[]>(() =>
    storageService.loadTickets(INITIAL_TODAY_TICKETS)
  );

  // Sauvegarde asynchrone des tickets dans IndexedDB à chaque évolution
  useEffect(() => {
    storageService.saveTickets(tickets);
  }, [tickets]);

  // Raccourci clavier global Alt+L pour verrouiller immédiatement le poste Kiosque
  useEffect(() => {
    const handleGlobalLockShortcut = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        soundEffects.playTick();
        setIsKioskLocked(true);
      }
    };
    window.addEventListener('keydown', handleGlobalLockShortcut);
    return () => window.removeEventListener('keydown', handleGlobalLockShortcut);
  }, []);

  // Active interaction state for Kiosk View
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [selectedAsset, setSelectedAsset] = useState<Equipment | null>(null);
  const [interventionStartTime, setInterventionStartTime] = useState<number | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState<number | null>(null);

  // Modals state for creation
  const [activeModal, setActiveModal] = useState<
    'barcode' | 'hardware' | 'loaner' | 'custom' | 'cmdb_express' | null
  >(null);
  const [selectedCmdbTemplate, setSelectedCmdbTemplate] = useState<ExpressTemplateItem | null>(null);

  // Modals state for management & closure of in-progress tickets
  const [ticketToResolve, setTicketToResolve] = useState<Ticket | null>(null);
  const [ticketToReturnLoan, setTicketToReturnLoan] = useState<Ticket | null>(null);
  const [ticketToAddNote, setTicketToAddNote] = useState<Ticket | null>(null);

  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);

  // Fast Confirmation Toast & Auto-Reset State
  const [lastCreatedTicket, setLastCreatedTicket] = useState<Ticket | null>(null);
  const autoResetTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const apiToastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Apply dark mode to document HTML element
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('kiosk_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('kiosk_theme', 'light');
    }
  }, [isDarkMode]);

  // Live stopwatch when an employee is selected at the Kiosk
  useEffect(() => {
    if (!selectedUser || !interventionStartTime) {
      setElapsedSeconds(null);
      return;
    }

    const interval = setInterval(() => {
      const now = Date.now();
      const elapsed = (now - interventionStartTime) / 1000;
      setElapsedSeconds(elapsed);
    }, 100);

    return () => clearInterval(interval);
  }, [selectedUser, interventionStartTime]);

  // ITSM Inbound Data & Notifications State
  const [recentItsmTickets, setRecentItsmTickets] = useState<ItsmUserRecentTicket[]>([]);
  const [apiToastNotice, setApiToastNotice] = useState<string | null>(null);
  const [offlineQueueCount, setOfflineQueueCount] = useState<number>(() => itsmService.getQueue().length);

  // Helper centralisé d'affichage et nettoyage des notifications API/CMDB
  const showApiToast = useCallback((message: string) => {
    setApiToastNotice(message);
    if (apiToastTimeoutRef.current) {
      clearTimeout(apiToastTimeoutRef.current);
    }
    apiToastTimeoutRef.current = setTimeout(() => {
      setApiToastNotice(null);
      apiToastTimeoutRef.current = null;
    }, 6000);
  }, []);

  // Subscribe to ITSM Offline Queue and Error notices
  useEffect(() => {
    const unsubQueue = itsmService.onQueueChange((queue) => {
      setOfflineQueueCount(queue.length);
    });
    const unsubError = itsmService.onErrorNotice((notice) => {
      showApiToast(notice.message);
    });
    return () => {
      unsubQueue();
      unsubError();
      if (apiToastTimeoutRef.current) {
        clearTimeout(apiToastTimeoutRef.current);
      }
    };
  }, [showApiToast]);

  // Toggle handlers
  const handleToggleDarkMode = () => setIsDarkMode((prev) => !prev);
  const handleToggleSound = () => setIsSoundMuted(soundEffects.toggleMute());

  // User Selection
  const handleSelectUser = (user: User) => {
    if (autoResetTimeoutRef.current) {
      clearTimeout(autoResetTimeoutRef.current);
      autoResetTimeoutRef.current = null;
    }
    setLastCreatedTicket(null);
    setSelectedUser(user);
    const primaryLaptop = user.assignedAssets.find((a) => a.category === 'laptop') || null;
    setSelectedAsset(primaryLaptop);
    setInterventionStartTime(Date.now());

    // Inbound GET: Query ITSM for CMDB and 3 recent tickets
    itsmService
      .fetchUserDataFromItsm(user.badgeNumber, user.id)
      .then((res) => {
        if (res && res.recentTickets) {
          setRecentItsmTickets(res.recentTickets);
        }
      })
      .catch(() => {
        setRecentItsmTickets([]);
      });
  };

  const handleClearUser = () => {
    if (autoResetTimeoutRef.current) {
      clearTimeout(autoResetTimeoutRef.current);
      autoResetTimeoutRef.current = null;
    }
    setSelectedUser(null);
    setSelectedAsset(null);
    setRecentItsmTickets([]);
    setInterventionStartTime(null);
    setElapsedSeconds(null);
    setActiveModal(null);
    setLastCreatedTicket(null);
  };

  // Helper to calculate duration of intervention
  const getCalculatedDuration = (): number =>
    calculateInterventionDuration(interventionStartTime);

  // Ticket Generator & Auto-Reset Scheduler for New Tickets
  const finalizeTicket = (newTicketData: {
    category: TicketCategory;
    title: string;
    description: string;
    status: TicketStatus;
    selectedAsset?: Equipment;
    loanerAssetTag?: string;
    loanerModel?: string;
    scannedNewAssetTag?: string;
    signatureDataUrl?: string;
    cmdbAction?: CmdbActionType;
    cmdbNewAssetTag?: string;
    cmdbOldAssetTag?: string;
    cmdbSyncStatus?: 'synced' | 'pending' | 'error' | 'needs_review' | 'not_applicable';
    cmdbSyncMessage?: string;
  }) => {
    if (!selectedUser) return;

    const duration = getCalculatedDuration();
    const ticketCode = `TK-2026-${String(tickets.length + 85).padStart(3, '0')}`;

    const newTicket: Ticket = {
      id: `tkt-${Date.now()}`,
      code: ticketCode,
      timestamp: Date.now(),
      userId: selectedUser.id,
      userName: `${selectedUser.firstName} ${selectedUser.lastName}`,
      userDepartment: selectedUser.department,
      userSite: selectedUser.site,
      category: newTicketData.category,
      title: newTicketData.title,
      description: newTicketData.description,
      status: newTicketData.status,
      selectedAsset: newTicketData.selectedAsset || selectedAsset || undefined,
      loanerAssetTag: newTicketData.loanerAssetTag,
      loanerModel: newTicketData.loanerModel,
      scannedNewAssetTag: newTicketData.scannedNewAssetTag,
      durationSeconds: duration,
      technicianName: `Maxime R. (${currentKiosk.name})`,
      kioskId: currentKiosk.id,
      kioskName: currentKiosk.name,
      signatureDataUrl: newTicketData.signatureDataUrl,
      cmdbAction: newTicketData.cmdbAction,
      cmdbNewAssetTag: newTicketData.cmdbNewAssetTag,
      cmdbOldAssetTag: newTicketData.cmdbOldAssetTag,
      cmdbSyncStatus: newTicketData.cmdbSyncStatus,
      cmdbSyncMessage: newTicketData.cmdbSyncMessage,
      events: [
        {
          id: `ev-${Date.now()}`,
          timestamp: Date.now(),
          author: `Maxime R. (${currentKiosk.name})`,
          action: 'Création du ticket',
          note: newTicketData.description,
        },
      ],
    };

    // Reflect inventory impact locally for user context card & persist to IndexedDB
    if (newTicketData.cmdbAction && newTicketData.cmdbAction !== 'none') {
      const nextAssets = applyCmdbInventoryImpact(
        selectedUser.assignedAssets,
        newTicketData.cmdbAction,
        newTicketData.cmdbNewAssetTag,
        newTicketData.cmdbOldAssetTag,
        newTicketData.title
      );

      setSelectedUser({ ...selectedUser, assignedAssets: nextAssets });
      setUsers((prev) => {
        const updatedUsers = prev.map((u) =>
          u.id === selectedUser.id ? { ...u, assignedAssets: nextAssets } : u
        );
        storageService.saveUsersDirectory(updatedUsers);
        return updatedUsers;
      });
      if (nextAssets.length > 0) {
        setSelectedAsset(nextAssets[0]);
      }
    }

    setActiveModal(null);
    soundEffects.playSuccessChime();
    setTickets((prev) => [newTicket, ...prev]);
    setLastCreatedTicket(newTicket);

    // Discreet notification if CMDB needs review
    if (newTicketData.cmdbSyncStatus === 'needs_review') {
      showApiToast(
        `⚠️ CMDB à régulariser : ${newTicketData.cmdbSyncMessage || 'Matériel non identifié dans la base'}`
      );
    }

    // Asynchronously dispatch to ITSM via itsmService in background
    try {
      const itsmConfig = itsmService.getConfig();
      const matchingTemplate = templates.find(
        (t) => t.category === newTicketData.category || t.title === newTicketData.title
      );
      const routing = matchingTemplate ? itsmConfig.templateRoutings[matchingTemplate.id] : undefined;
      itsmService.createTicket(newTicket, routing, itsmConfig).then((res) => {
        if (res.offlineQueued) {
          showApiToast(
            `⚠️ ITSM indisponible : ticket ${newTicket.code} sauvegardé dans la file d'attente hors-ligne.`
          );
        }
      });
    } catch (e) {
      console.warn('ITSM dispatch error', e);
    }

    if (autoResetTimeoutRef.current) {
      clearTimeout(autoResetTimeoutRef.current);
    }
    autoResetTimeoutRef.current = setTimeout(() => {
      handleClearUser();
    }, 2500);
  };

  const handleCancelAutoReset = () => {
    if (autoResetTimeoutRef.current) {
      clearTimeout(autoResetTimeoutRef.current);
      autoResetTimeoutRef.current = null;
    }
  };

  const handleForceResetNow = () => {
    handleClearUser();
  };

  // ==========================================
  // MANAGEMENT & CLOSURE OF IN-PROGRESS TICKETS
  // ==========================================

  const handleConfirmResolveTicket = (
    ticketId: string,
    resolutionNote: string,
    notifyUser: boolean
  ) => {
    setTickets((prev) =>
      prev.map((t) => {
        if (t.id !== ticketId) return t;
        const resolutionEvent: TicketEvent = {
          id: `ev-${Date.now()}`,
          timestamp: Date.now(),
          author: 'Maxime R. (Technicien)',
          action: 'Clôture & Résolution',
          note: resolutionNote + (notifyUser ? ' (Notification envoyée au collaborateur)' : ''),
        };
        return {
          ...t,
          status: 'Résolu' as TicketStatus,
          resolutionNote,
          events: [...(t.events || []), resolutionEvent],
        };
      })
    );

    const closedTicket = tickets.find((t) => t.id === ticketId);
    if (closedTicket) {
      const updatedTicket: Ticket = {
        ...closedTicket,
        status: 'Résolu',
        resolutionNote,
      };
      setLastCreatedTicket(updatedTicket);
      // Dispatch resolution to ITSM
      itsmService.resolveTicket(updatedTicket).catch(() => {});
    }

    setTicketToResolve(null);
  };

  const handleConfirmReturnLoaner = (
    ticketId: string,
    loanerTag: string,
    returnNotes: string
  ) => {
    setLoaners((prev) =>
      prev.map((l) => (l.assetTag === loanerTag ? { ...l, isAvailable: true } : l))
    );

    setTickets((prev) =>
      prev.map((t) => {
        if (t.id !== ticketId) return t;
        const returnEvent: TicketEvent = {
          id: `ev-${Date.now()}`,
          timestamp: Date.now(),
          author: 'Maxime R. (Guichet)',
          action: 'Restitution du matériel de prêt',
          note: `${returnNotes} Machine ${loanerTag} réintégrée au stock.`,
        };
        return {
          ...t,
          status: 'Résolu' as TicketStatus,
          resolutionNote: returnNotes,
          events: [...(t.events || []), returnEvent],
        };
      })
    );

    const closedTicket = tickets.find((t) => t.id === ticketId);
    if (closedTicket) {
      setLastCreatedTicket({
        ...closedTicket,
        status: 'Résolu',
        title: `Retour prêt validé (${loanerTag})`,
      });
    }

    setTicketToReturnLoan(null);
  };

  const handleConfirmAddNote = (ticketId: string, action: string, note: string) => {
    setTickets((prev) =>
      prev.map((t) => {
        if (t.id !== ticketId) return t;
        const newEvent: TicketEvent = {
          id: `ev-${Date.now()}`,
          timestamp: Date.now(),
          author: 'Maxime R. (Atelier)',
          action,
          note,
        };
        return {
          ...t,
          events: [...(t.events || []), newEvent],
        };
      })
    );
    setTicketToAddNote(null);
  };

  const handleToggleReadyForPickup = (ticketId: string) => {
    soundEffects.playScanBeep();
    setTickets((prev) =>
      prev.map((t) => {
        if (t.id !== ticketId) return t;
        const nextState = !t.readyForPickup;
        const newEvent: TicketEvent = {
          id: `ev-${Date.now()}`,
          timestamp: Date.now(),
          author: 'Maxime R. (Guichet)',
          action: nextState
            ? 'Prêt pour retrait (SMS & email envoyés)'
            : 'Remis en cours de travaux',
          note: nextState
            ? 'Machine réparée et testée, mise à disposition en casier de retrait Kiosque.'
            : 'Diagnostic ou ajustement supplémentaire requis.',
        };
        return {
          ...t,
          readyForPickup: nextState,
          events: [...(t.events || []), newEvent],
        };
      })
    );
  };

  // ==========================================
  // ADMIN TEMPLATE MANAGEMENT LOGIC
  // ==========================================

  const handleAdminAuthSuccess = () => {
    setIsAdminAuthenticated(true);
    localStorage.setItem('kiosk_admin_auth', 'true');
    setActiveView('admin');
  };

  const handleExitAdmin = () => {
    setActiveView('kiosk');
  };

  const handleAddOrEditTemplate = (updated: ExpressTemplateItem) => {
    const exists = templates.some((t) => t.id === updated.id);
    let nextList: ExpressTemplateItem[];
    if (exists) {
      nextList = templates.map((t) => (t.id === updated.id ? updated : t));
    } else {
      nextList = [...templates, updated];
    }
    persistTemplates(nextList);
    setIsEditTemplateModalOpen(false);
    setTemplateBeingEdited(null);
  };

  const handleDeleteTemplate = (templateId: string) => {
    const nextList = templates.filter((t) => t.id !== templateId);
    persistTemplates(nextList);
  };

  const handleResetDefaultTemplates = () => {
    soundEffects.playSuccessChime();
    persistTemplates(EXPRESS_TEMPLATES);
  };

  const handleReorderTemplates = useCallback(
    (index: number, direction: 'up' | 'down') => {
      setTemplates((prev) => {
        const next = reorderTemplatesWithShortcuts(prev, index, direction);
        try {
          localStorage.setItem(LS_KEYS.TEMPLATES, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    []
  );

  const handleOpenCreateModal = () => {
    setTemplateBeingEdited(null);
    setIsEditTemplateModalOpen(true);
  };

  const handleOpenEditModal = (tpl: ExpressTemplateItem) => {
    setTemplateBeingEdited(tpl);
    setIsEditTemplateModalOpen(true);
  };

  // ==========================================
  // ADMIN KIOSK MANAGEMENT LOGIC
  // ==========================================

  const [isEditKioskModalOpen, setIsEditKioskModalOpen] = useState(false);
  const [kioskBeingEdited, setKioskBeingEdited] = useState<KioskLocation | null>(null);

  const handleOpenCreateKioskModal = () => {
    setKioskBeingEdited(null);
    setIsEditKioskModalOpen(true);
  };

  const handleOpenEditKioskModal = (kiosk: KioskLocation) => {
    setKioskBeingEdited(kiosk);
    setIsEditKioskModalOpen(true);
  };

  const handleSaveKiosk = (savedKiosk: KioskLocation) => {
    setKiosks((prev) => {
      const exists = prev.some((k) => k.id === savedKiosk.id);
      let updated: KioskLocation[];
      if (exists) {
        updated = prev.map((k) => (k.id === savedKiosk.id ? savedKiosk : k));
      } else {
        updated = [...prev, savedKiosk];
      }
      try {
        localStorage.setItem('kiosk_locations_list', JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });

    // If currently active kiosk was edited, update currentKiosk immediately
    if (currentKiosk.id === savedKiosk.id) {
      setCurrentKiosk(savedKiosk);
    }
  };

  const handleDeleteKiosk = (kioskId: string) => {
    soundEffects.playTick();
    setKiosks((prev) => {
      const updated = prev.filter((k) => k.id !== kioskId);
      try {
        localStorage.setItem('kiosk_locations_list', JSON.stringify(updated));
      } catch {
        // ignore
      }
      if (currentKiosk.id === kioskId && updated.length > 0) {
        handleSelectKiosk(updated[0]);
      }
      return updated;
    });
  };

  const handleResetDefaultKiosks = () => {
    soundEffects.playSuccessChime();
    setKiosks(KIOSK_LOCATIONS);
    try {
      localStorage.removeItem('kiosk_locations_list');
    } catch {
      // ignore
    }
    const defaultKiosk = KIOSK_LOCATIONS[0];
    handleSelectKiosk(defaultKiosk);
  };

  // Execute template click from Grid
  const handleExecuteTemplate = (tpl: ExpressTemplateItem) => {
    if (!selectedUser) return;

    // CMDB & INVENTORY AUTOMATION: Check if template has an active CMDB action (assign, return, exchange)
    if (tpl.cmdbImpact && tpl.cmdbImpact.action !== 'none') {
      setSelectedCmdbTemplate(tpl);
      setActiveModal('cmdb_express');
      return;
    }

    switch (tpl.actionType) {
      case 'instant_resolve':
        finalizeTicket({
          category: tpl.category,
          title: tpl.title,
          description: tpl.defaultNote,
          status: 'Résolu',
          selectedAsset: selectedAsset || undefined,
        });
        break;

      case 'barcode_modal':
        setActiveModal('barcode');
        break;

      case 'hardware_failure_modal':
        setActiveModal('hardware');
        break;

      case 'loaner_laptop_modal':
        setActiveModal('loaner');
        break;

      case 'custom_modal':
        setActiveModal('custom');
        break;
    }
  };

  const handleRequestSelectUserPrompt = useCallback(() => {
    soundEffects.playScanBeep();
    if (users.length > 0) {
      handleSelectUser(users[0]);
    }
  }, [users]);

  // Compteur mémoïsé des tickets en cours pour le kiosque actif
  const inProgressCount = useMemo(
    () => tickets.filter((t) => t.status !== 'Résolu' && matchesKioskScope(t, currentKiosk)).length,
    [tickets, currentKiosk]
  );

  // SÉCURITÉ RGPD & LOCK SCREEN :
  // Si le poste est verrouillé, aucune donnée sensible du Kiosque ni de l'Admin n'est montée dans le DOM.
  if (isKioskLocked) {
    return (
      <KioskLockScreen
        isLocked={isKioskLocked}
        currentKiosk={currentKiosk}
        offlineQueueCount={offlineQueueCount}
        onUnlock={() => {
          setIsKioskLocked(false);
          setFocusTrigger((prev) => prev + 1);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-neutral-100 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-50 flex flex-col font-sans transition-colors duration-150">
      {/* Top Bar Header with Navigation Tabs */}
      <HeaderBar
        currentKiosk={currentKiosk}
        kiosks={kiosks}
        onSelectKiosk={handleSelectKiosk}
        activeView={activeView}
        onSelectView={(v) => {
          if (v === 'admin' && !isAdminAuthenticated) {
            setIsAdminPinModalOpen(true);
          } else {
            setActiveView(v);
          }
        }}
        inProgressCount={inProgressCount}
        isAdminAuthenticated={isAdminAuthenticated}
        onOpenAdminPinModal={() => setIsAdminPinModalOpen(true)}
        isDarkMode={isDarkMode}
        onToggleDarkMode={handleToggleDarkMode}
        isSoundMuted={isSoundMuted}
        onToggleSound={handleToggleSound}
        todayCount={tickets.length}
        currentInterventionTime={elapsedSeconds}
        onOpenHistory={() => setIsHistoryOpen(true)}
        onOpenHelp={() => setIsHelpOpen(true)}
        onLockKiosk={() => setIsKioskLocked(true)}
      />

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 md:py-6 flex flex-col gap-5">
        {activeView === 'kiosk' ? (
          /* ==================================================== */
          /* 1. GUICHET EXPRESS INTAKE & 1-CLICK ACTIONS VIEW     */
          /* ==================================================== */
          <>
            {/* Zone de Recherche et Identification */}
            <section aria-label="Zone de Recherche et Identification">
              <UniversalSearch
                users={users}
                selectedUser={selectedUser}
                onSelectUser={handleSelectUser}
                onClearUser={handleClearUser}
                onUpdateUsersDirectory={(updatedList) => setUsers(updatedList)}
                focusTrigger={focusTrigger}
              />
            </section>

            {/* Fiche Contexte Utilisateur */}
            {selectedUser && (
              <section
                aria-label="Fiche Contexte Utilisateur"
                className="animate-in fade-in slide-in-from-top-2 duration-150"
              >
                <UserContextCard
                  user={selectedUser}
                  selectedAsset={selectedAsset}
                  onSelectAsset={setSelectedAsset}
                  onClearUser={handleClearUser}
                  recentItsmTickets={recentItsmTickets}
                  isItsmEnabled={itsmService.getConfig().enabled}
                />
              </section>
            )}

            {/* Grille dynamique des Actions Express One-Click */}
            <section aria-label="Actions Express One-Click">
              <ExpressTemplatesGrid
                templates={templates}
                selectedUser={selectedUser}
                selectedAsset={selectedAsset}
                onExecuteTemplate={handleExecuteTemplate}
                onRequestSelectUserPrompt={handleRequestSelectUserPrompt}
              />
            </section>
          </>
        ) : activeView === 'in_progress' ? (
          /* ==================================================== */
          /* 2. GESTION DES TICKETS EN COURS / ATELIER / PRÊTS    */
          /* ==================================================== */
          <TicketManagementView
            currentKiosk={currentKiosk}
            tickets={tickets}
            onOpenResolveModal={(ticket) => setTicketToResolve(ticket)}
            onOpenReturnLoanerModal={(ticket) => setTicketToReturnLoan(ticket)}
            onOpenAddNoteModal={(ticket) => setTicketToAddNote(ticket)}
            onToggleReadyForPickup={handleToggleReadyForPickup}
            onBackToKiosk={() => setActiveView('kiosk')}
          />
        ) : (
          /* ==================================================== */
          /* 3. ADMINISTRATION DES MODÈLES DE TICKETS (TUILES)    */
          /* ==================================================== */
          <AdminTemplateManager
            templates={templates}
            onAddOrEditTemplate={handleAddOrEditTemplate}
            onReorderTemplates={handleReorderTemplates}
            onDeleteTemplate={handleDeleteTemplate}
            onResetDefaultTemplates={handleResetDefaultTemplates}
            onOpenCreateModal={handleOpenCreateModal}
            onOpenEditModal={handleOpenEditModal}
            kiosks={kiosks}
            currentKiosk={currentKiosk}
            onSelectKiosk={handleSelectKiosk}
            onOpenCreateKioskModal={handleOpenCreateKioskModal}
            onOpenEditKioskModal={handleOpenEditKioskModal}
            onDeleteKiosk={handleDeleteKiosk}
            onResetDefaultKiosks={handleResetDefaultKiosks}
            onExitAdmin={handleExitAdmin}
          />
        )}
      </main>

      {/* Confirmation Furtive Toast (Auto-Reset) */}
      <FastToastNotification
        ticket={lastCreatedTicket}
        onCancelReset={handleCancelAutoReset}
        onForceResetNow={handleForceResetNow}
        durationMs={2000}
      />

      {/* Creation Modal 0: Express CMDB Barcode Scanner & Automation */}
      {selectedUser && selectedCmdbTemplate && (
        <ExpressCmdbModal
          user={selectedUser}
          template={selectedCmdbTemplate}
          isOpen={activeModal === 'cmdb_express'}
          onClose={() => {
            setActiveModal(null);
            setSelectedCmdbTemplate(null);
          }}
          onSubmit={(data) => {
            finalizeTicket({
              category: selectedCmdbTemplate.category,
              title: selectedCmdbTemplate.title,
              description: data.note,
              status: 'Résolu',
              scannedNewAssetTag: data.newAssetTag,
              selectedAsset: selectedAsset || undefined,
              cmdbAction: selectedCmdbTemplate.cmdbImpact?.action,
              cmdbNewAssetTag: data.newAssetTag,
              cmdbOldAssetTag: data.oldAssetTag,
              cmdbSyncStatus: data.cmdbSyncStatus,
              cmdbSyncMessage: data.cmdbSyncMessage,
            });
            setSelectedCmdbTemplate(null);
          }}
        />
      )}

      {/* Creation Modal 1: Douchette Barcode Scanner for Mouse/Keyboard */}
      {selectedUser && (
        <DouchetteBarcodeModal
          user={selectedUser}
          isOpen={activeModal === 'barcode'}
          onClose={() => setActiveModal(null)}
          onSubmit={(data) => {
            finalizeTicket({
              category: 'Accessoires',
              title: `Remplacement ${data.itemType}`,
              description: `${data.note} Nouveau tag scanné : ${data.scannedTag}`,
              status: 'Résolu',
              scannedNewAssetTag: data.scannedTag,
              selectedAsset: selectedAsset || undefined,
            });
          }}
        />
      )}

      {/* Creation Modal 2: Hardware Failure Workshop Intake & Loaner */}
      {selectedUser && (
        <HardwareWorkshopModal
          user={selectedUser}
          selectedAsset={selectedAsset}
          loaners={loaners}
          isOpen={activeModal === 'hardware'}
          onClose={() => setActiveModal(null)}
          onSubmit={(data) => {
            finalizeTicket({
              category: 'Matériel',
              title: `Panne PC : ${data.symptom}`,
              description: `${data.workshopNote} Symptôme : ${data.symptom}.${
                data.selectedLoaner
                  ? ` PC de prêt remis : ${data.selectedLoaner.model} (${data.selectedLoaner.assetTag})`
                  : ''
              }`,
              status: 'En cours (Atelier)',
              selectedAsset: data.targetAsset || undefined,
              loanerAssetTag: data.selectedLoaner?.assetTag,
              loanerModel: data.selectedLoaner?.model,
            });
          }}
        />
      )}

      {/* Creation Modal 3: Loaner Laptop Checkout with Signature Canvas */}
      {selectedUser && (
        <LoanerLaptopModal
          user={selectedUser}
          loaners={loaners}
          isOpen={activeModal === 'loaner'}
          onClose={() => setActiveModal(null)}
          onSubmit={(data) => {
            setLoaners((prev) =>
              prev.map((l) =>
                l.assetTag === data.loanerTag ? { ...l, isAvailable: false } : l
              )
            );

            finalizeTicket({
              category: 'Prêt',
              title: `Prêt PC Portable : ${data.loanerModel}`,
              description: data.notes,
              status: 'Prêt actif',
              loanerAssetTag: data.loanerTag,
              loanerModel: data.loanerModel,
              signatureDataUrl: data.signatureDataUrl,
            });
          }}
        />
      )}

      {/* Creation Modal 4: Custom Rapid 1-Line Ticket */}
      {selectedUser && (
        <CustomQuickTicketModal
          user={selectedUser}
          isOpen={activeModal === 'custom'}
          onClose={() => setActiveModal(null)}
          onSubmit={(data) => {
            finalizeTicket({
              category: data.category,
              title: data.title,
              description: data.description,
              status: data.status,
              selectedAsset: selectedAsset || undefined,
            });
          }}
        />
      )}

      {/* In-Progress Management Modal 1: Resolve & Close Ticket */}
      <ResolveTicketModal
        ticket={ticketToResolve}
        isOpen={Boolean(ticketToResolve)}
        onClose={() => setTicketToResolve(null)}
        onConfirmResolve={handleConfirmResolveTicket}
      />

      {/* In-Progress Management Modal 2: Return Loaner Laptop & Reintegrate Stock */}
      <ReturnLoanerModal
        ticket={ticketToReturnLoan}
        isOpen={Boolean(ticketToReturnLoan)}
        onClose={() => setTicketToReturnLoan(null)}
        onConfirmReturn={handleConfirmReturnLoaner}
      />

      {/* In-Progress Management Modal 3: Add Note / Technical Update */}
      <AddNoteModal
        ticket={ticketToAddNote}
        isOpen={Boolean(ticketToAddNote)}
        onClose={() => setTicketToAddNote(null)}
        onConfirmAddNote={handleConfirmAddNote}
      />

      {/* Admin Modal 1: PIN Authentication */}
      <AdminPinModal
        isOpen={isAdminPinModalOpen}
        onClose={() => setIsAdminPinModalOpen(false)}
        onSuccess={handleAdminAuthSuccess}
      />

      {/* Admin Modal 2: Create / Edit Template Tile */}
      <EditTemplateModal
        isOpen={isEditTemplateModalOpen}
        template={templateBeingEdited}
        existingShortcuts={templates.map((t) => t.shortcut)}
        onClose={() => {
          setIsEditTemplateModalOpen(false);
          setTemplateBeingEdited(null);
        }}
        onSave={handleAddOrEditTemplate}
      />

      {/* Admin Modal 3: Create / Edit Kiosk */}
      <EditKioskModal
        isOpen={isEditKioskModalOpen}
        onClose={() => {
          setIsEditKioskModalOpen(false);
          setKioskBeingEdited(null);
        }}
        onSave={handleSaveKiosk}
        kioskToEdit={kioskBeingEdited}
        existingKiosks={kiosks}
      />

      {/* History Drawer */}
      <RecentTicketsDrawer
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        tickets={tickets}
      />

      {/* Shortcuts & Help Modal */}
      <KioskHelpModal
        isOpen={isHelpOpen}
        onClose={() => setIsHelpOpen(false)}
      />

      {/* Floating ITSM API Offline Notification Banner */}
      {apiToastNotice && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-3 p-4 bg-neutral-900 text-white dark:bg-neutral-800 dark:text-neutral-100 rounded-2xl shadow-2xl border border-amber-500/50 max-w-md animate-in slide-in-from-bottom-3 duration-200 text-xs">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
          <span className="flex-1 font-medium leading-relaxed">{apiToastNotice}</span>
          <button
            onClick={() => setApiToastNotice(null)}
            className="p-1 text-neutral-400 hover:text-white rounded-lg cursor-pointer transition-colors"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
