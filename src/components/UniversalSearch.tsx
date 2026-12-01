/**
 * Barre de Recherche Universelle & Lecteur de Badges RFID/NFC
 * - Recherche indexée en mémoire O(1) via UserDirectoryIndex (< 0.2ms)
 * - Gestion automatique du focus curseur pour les lecteurs NFC/Douchette
 * - Import et synchronisation de fichier CSV de badges collaborateurs avec statut visuel explicite
 */

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Search,
  CreditCard,
  X,
  ArrowRight,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Database,
} from 'lucide-react';
import { User } from '../types/kiosk';
import { soundEffects } from '../utils/audio';
import {
  UserDirectoryIndex,
  sanitizeTextInput,
  parseAndValidateBadgesCsv,
} from '../utils/security';
import { storageService, CsvSyncMetadata } from '../services/storageService';

interface UniversalSearchProps {
  users: User[];
  selectedUser: User | null;
  onSelectUser: (user: User) => void;
  onClearUser: () => void;
  onUpdateUsersDirectory?: (updatedUsers: User[]) => void;
  focusTrigger?: number;
}

const SAMPLE_BADGES_CSV = `badgeNumber;firstName;lastName;email;department;site;assetTag
BDG-4410;Claire;Fontaine;claire.fontaine@entreprise.fr;Direction Juridique;Siège Paris - Tour Horizon;TAG-7710
BDG-4411;Nicolas;Mercier;nicolas.mercier@entreprise.fr;Cybersécurité & SOC;Siège Paris - Tour Horizon;TAG-7711
BDG-4412;Inès;Mansouri;ines.mansouri@entreprise.fr;Produit & Design;Campus Lyon Part-Dieu;TAG-7712`;

export const UniversalSearch: React.FC<UniversalSearchProps> = React.memo(
  ({
    users,
    selectedUser,
    onSelectUser,
    onClearUser,
    onUpdateUsersDirectory,
    focusTrigger = 0,
  }) => {
    const [query, setQuery] = useState('');
    const [isOpen, setIsOpen] = useState(false);
    const [selectedIndex, setSelectedIndex] = useState(0);
    const [csvStatus, setCsvStatus] = useState<CsvSyncMetadata | null>(() =>
      storageService.loadCsvSyncStatus()
    );
    const [showCsvBanner, setShowCsvBanner] = useState(false);

    const inputRef = useRef<HTMLInputElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);

    // Indexation mémoire O(1) reconstruite uniquement lorsque la liste d'utilisateurs change
    const directoryIndex = useMemo(() => new UserDirectoryIndex(users), [users]);

    // Gestion automatique du focus sur le champ de scan dès que la fiche est libérée ou qu'une modale se ferme
    useEffect(() => {
      if (!selectedUser) {
        const timer = setTimeout(() => {
          if (
            document.activeElement?.tagName !== 'INPUT' &&
            document.activeElement?.tagName !== 'TEXTAREA'
          ) {
            inputRef.current?.focus();
          }
        }, 40);
        return () => clearTimeout(timer);
      }
    }, [selectedUser, focusTrigger]);

    // Raccourci clavier global [F2] ou [/] pour forcer le focus immédiat sur le lecteur NFC
    useEffect(() => {
      const handleGlobalKeyDown = (e: KeyboardEvent) => {
        if (
          e.key === 'F2' ||
          (e.key === '/' &&
            document.activeElement?.tagName !== 'INPUT' &&
            document.activeElement?.tagName !== 'TEXTAREA')
        ) {
          e.preventDefault();
          inputRef.current?.focus();
          inputRef.current?.select();
        }
      };
      window.addEventListener('keydown', handleGlobalKeyDown);
      return () => window.removeEventListener('keydown', handleGlobalKeyDown);
    }, []);

    // Recherche ultra-rapide via l'index en mémoire
    const filteredUsers = useMemo(() => {
      if (!query.trim()) return [];
      return directoryIndex.search(query, 12);
    }, [directoryIndex, query]);

    const handleSelect = useCallback(
      (user: User) => {
        soundEffects.playScanBeep();
        onSelectUser(user);
        setQuery('');
        setIsOpen(false);
      },
      [onSelectUser]
    );

    // Gestion du lecteur matériel RFID/Douchette (touche Entrée) et navigation clavier
    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          prev < filteredUsers.length - 1 ? prev + 1 : 0
        );
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          prev > 0 ? prev - 1 : Math.max(0, filteredUsers.length - 1)
        );
      } else if (e.key === 'Enter') {
        e.preventDefault();
        // 1. Vérification O(1) par code badge exact
        const exactBadge = directoryIndex.findByExactBadge(query);
        if (exactBadge) {
          handleSelect(exactBadge);
          return;
        }
        // 2. Sélection du premier élément pertinent de la liste
        if (filteredUsers.length > 0) {
          handleSelect(filteredUsers[selectedIndex] || filteredUsers[0]);
        }
      } else if (e.key === 'Escape') {
        setIsOpen(false);
        if (!query && selectedUser) {
          onClearUser();
        } else {
          setQuery('');
        }
      }
    };

    // Simulation d'un scan de badge RFID/NFC en < 150ms
    const simulateBadgeScan = useCallback(
      (customBadge?: string) => {
        if (users.length === 0) return;
        const targetBadge =
          customBadge ||
          users[Math.floor(Math.random() * users.length)].badgeNumber;
        const matchedUser =
          directoryIndex.findByExactBadge(targetBadge) || users[0];

        setQuery(matchedUser.badgeNumber);
        soundEffects.playScanBeep();

        setTimeout(() => {
          onSelectUser(matchedUser);
          setQuery('');
          setIsOpen(false);
        }, 120);
      },
      [users, directoryIndex, onSelectUser]
    );

    /**
     * Traite et sécurise l'importation d'un fichier CSV de badges collaborateurs
     */
    const processCsvContent = (content: string, fileName: string) => {
      try {
        const result = parseAndValidateBadgesCsv(content, users);
        const meta: CsvSyncMetadata = {
          lastSyncTimestamp: result.timestamp,
          fileName: sanitizeTextInput(fileName, 60),
          importedCount: result.importedCount,
          updatedCount: result.updatedCount,
          rejectedCount: result.rejectedCount,
          totalBadgesIndexed: result.users.length,
          status: !result.success
            ? 'error'
            : result.rejectedCount > 0
            ? 'warning'
            : 'synced',
          message: result.success
            ? `Import CSV « ${fileName} » réussi : +${result.importedCount} nouveaux, ${result.updatedCount} mis à jour (${result.users.length} badges indexés en mémoire & IndexedDB).`
            : `Échec de l'import CSV « ${fileName} » : ${result.errors[0] || 'Format invalide'}`,
        };

        setCsvStatus(meta);
        setShowCsvBanner(true);
        storageService.saveCsvSyncStatus(meta);

        if (result.success) {
          soundEffects.playSuccessChime();
          storageService.saveUsersDirectory(result.users);
          onUpdateUsersDirectory?.(result.users);
        } else {
          soundEffects.playLowBoop();
        }
      } catch (err: any) {
        soundEffects.playLowBoop();
        const errMeta: CsvSyncMetadata = {
          lastSyncTimestamp: Date.now(),
          fileName,
          importedCount: 0,
          updatedCount: 0,
          rejectedCount: 1,
          totalBadgesIndexed: users.length,
          status: 'error',
          message: `Erreur lecture CSV : ${err?.message || 'Fichier corrompu'}`,
        };
        setCsvStatus(errMeta);
        setShowCsvBanner(true);
      }
    };

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (ev) => {
        const text = typeof ev.target?.result === 'string' ? ev.target.result : '';
        processCsvContent(text, file.name);
      };
      reader.onerror = () => {
        soundEffects.playLowBoop();
      };
      reader.readAsText(file, 'UTF-8');
      e.target.value = '';
    };

    return (
      <div ref={containerRef} className="relative w-full">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          {/* Champ principal de scan NFC / Recherche universelle */}
          <div className="relative flex-1">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-neutral-400">
              <Search className="w-5 h-5 text-neutral-400 dark:text-neutral-500" />
            </div>

            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => {
                const cleaned = sanitizeTextInput(e.target.value, 80);
                setQuery(cleaned);
                setIsOpen(true);
                setSelectedIndex(0);
              }}
              onFocus={() => setIsOpen(true)}
              onKeyDown={handleKeyDown}
              placeholder="Scanner badge RFID / NFC ou saisir Nom, Prénom, Badge ID, Asset Tag..."
              className="w-full pl-12 pr-28 py-3.5 text-base md:text-lg bg-white dark:bg-neutral-800/90 text-neutral-900 dark:text-white rounded-xl border-2 border-neutral-200 dark:border-neutral-700 focus:border-blue-500 dark:focus:border-blue-500 focus:outline-none transition-all placeholder:text-neutral-400 dark:placeholder:text-neutral-500 font-sans shadow-xs"
              autoFocus
            />

            {/* Indicateur raccourci & effacement */}
            <div className="absolute inset-y-0 right-0 pr-3 flex items-center gap-2">
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    inputRef.current?.focus();
                  }}
                  className="p-1 rounded-md text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 cursor-pointer"
                  title="Effacer la saisie"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <kbd className="hidden md:inline-flex items-center px-2 py-0.5 text-[11px] font-mono text-neutral-500 dark:text-neutral-400 bg-neutral-100 dark:bg-neutral-700 border border-neutral-200 dark:border-neutral-600 rounded">
                F2 / Entrée
              </kbd>
            </div>
          </div>

          {/* Boutons d'actions rapides : Simuler Scan NFC + Import CSV Badges */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => simulateBadgeScan()}
              className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-3.5 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-semibold text-sm rounded-xl transition-all shadow-sm active:scale-[0.98] cursor-pointer whitespace-nowrap"
            >
              <CreditCard className="w-4 h-4" />
              <span>Simuler scan badge</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.txt"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Importer un fichier CSV d'annuaire de badges collaborateurs dans IndexedDB"
              className="flex items-center justify-center gap-1.5 px-3.5 py-3.5 bg-white dark:bg-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-750 text-neutral-700 dark:text-neutral-200 border border-neutral-200 dark:border-neutral-700 font-semibold text-xs rounded-xl transition-all cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span className="hidden lg:inline">Import CSV Badges</span>
            </button>
          </div>
        </div>

        {/* Bannière explicite du statut d'import CSV de badges (si déclenché) */}
        {showCsvBanner && csvStatus && (
          <div
            className={`mt-2.5 px-3.5 py-2 rounded-xl border flex items-center justify-between gap-3 text-xs animate-in fade-in duration-150 ${
              csvStatus.status === 'synced'
                ? 'bg-emerald-50/90 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                : csvStatus.status === 'warning'
                ? 'bg-amber-50/90 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200'
                : 'bg-rose-50/90 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {csvStatus.status === 'synced' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              )}
              <span className="font-semibold">{csvStatus.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setShowCsvBanner(false)}
              className="p-1 text-neutral-400 hover:text-neutral-700 dark:hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Badges rapides de démonstration et compteur d'indexation mémoire */}
        {!selectedUser && !query && (
          <div className="mt-2.5 flex items-center justify-between flex-wrap gap-2 text-xs text-neutral-500 dark:text-neutral-400">
            <div className="flex items-center flex-wrap gap-1.5">
              <span className="font-medium text-neutral-400 dark:text-neutral-500">
                Exemples rapides :
              </span>
              {users.slice(0, 4).map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => simulateBadgeScan(u.badgeNumber)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white dark:bg-neutral-800/80 hover:bg-neutral-100 dark:hover:bg-neutral-700/80 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700 rounded-md transition-colors cursor-pointer text-xs"
                >
                  <span>
                    {u.firstName} {u.lastName}
                  </span>
                  <span className="font-mono text-[10px] text-neutral-400 dark:text-neutral-500">
                    ({u.badgeNumber})
                  </span>
                  {u.isVip && (
                    <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400">
                      VIP
                    </span>
                  )}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1 text-neutral-400 dark:text-neutral-500 font-mono">
                <Database className="w-3 h-3 text-emerald-500" />
                <span>{users.length} badges indexés O(1)</span>
              </span>
              <button
                type="button"
                onClick={() =>
                  processCsvContent(SAMPLE_BADGES_CSV, 'annuaire_badges_2026.csv')
                }
                className="text-indigo-600 dark:text-indigo-400 hover:underline font-semibold cursor-pointer"
              >
                + Tester synchro CSV (3 badges)
              </button>
            </div>
          </div>
        )}

        {/* Liste déroulante d'autocomplétion indexée */}
        {isOpen && query.trim() && (
          <div className="absolute left-0 right-0 top-full mt-2 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-xl shadow-xl z-50 overflow-hidden divide-y divide-neutral-100 dark:divide-neutral-800">
            {filteredUsers.length > 0 ? (
              <div className="max-h-72 overflow-y-auto">
                {filteredUsers.map((user, idx) => (
                  <div
                    key={user.id}
                    onClick={() => handleSelect(user)}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    className={`flex items-center justify-between px-4 py-3 cursor-pointer transition-colors ${
                      selectedIndex === idx
                        ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-900 dark:text-blue-50'
                        : 'hover:bg-neutral-50 dark:hover:bg-neutral-800/50'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden shrink-0 border border-neutral-200 dark:border-neutral-700">
                        {user.avatarUrl ? (
                          <img
                            src={user.avatarUrl}
                            alt={`${user.firstName} ${user.lastName}`}
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center font-bold text-neutral-600 dark:text-neutral-300">
                            {user.firstName[0]}
                            {user.lastName[0]}
                          </div>
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                            {user.firstName} {user.lastName}
                          </span>
                          {user.isVip && (
                            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 px-1.5 py-0.5 rounded border border-amber-200 dark:border-amber-800">
                              VIP
                            </span>
                          )}
                          <span className="font-mono text-xs text-neutral-500 dark:text-neutral-400">
                            [{user.badgeNumber}]
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                          <span>{user.jobTitle}</span>
                          <span aria-hidden="true">·</span>
                          <span>{user.department}</span>
                          <span aria-hidden="true">·</span>
                          <span>{user.site}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 text-xs text-neutral-400">
                      <span className="hidden sm:inline">
                        {user.assignedAssets.length} équipement
                        {user.assignedAssets.length > 1 ? 's' : ''}
                      </span>
                      <ArrowRight className="w-4 h-4 text-blue-500" />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-6 text-center text-sm text-neutral-500 dark:text-neutral-400">
                Aucun collaborateur trouvé pour « {query} ». Vérifiez le badge ou l'orthographe.
              </div>
            )}
          </div>
        )}
      </div>
    );
  }
);
