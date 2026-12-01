import React, { useState, useRef, useEffect } from 'react';
import {
  Volume2,
  VolumeX,
  Moon,
  Sun,
  History,
  HelpCircle,
  MonitorCheck,
  ShieldCheck,
  Lock,
  ChevronDown,
  Check,
  MapPin,
} from 'lucide-react';
import { soundEffects } from '../utils/audio';
import { KioskLocation } from '../data/kiosks';

interface HeaderBarProps {
  currentKiosk: KioskLocation;
  kiosks: KioskLocation[];
  onSelectKiosk: (kiosk: KioskLocation) => void;
  activeView: 'kiosk' | 'in_progress' | 'admin';
  onSelectView: (view: 'kiosk' | 'in_progress' | 'admin') => void;
  inProgressCount: number;
  isAdminAuthenticated: boolean;
  onOpenAdminPinModal: () => void;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  isSoundMuted: boolean;
  onToggleSound: () => void;
  todayCount: number;
  currentInterventionTime: number | null;
  onOpenHistory: () => void;
  onOpenHelp: () => void;
  onLockKiosk?: () => void;
}

export const HeaderBar: React.FC<HeaderBarProps> = React.memo(({
  currentKiosk,
  kiosks,
  onSelectKiosk,
  activeView,
  onSelectView,
  inProgressCount,
  isAdminAuthenticated,
  onOpenAdminPinModal,
  isDarkMode,
  onToggleDarkMode,
  isSoundMuted,
  onToggleSound,
  todayCount,
  currentInterventionTime,
  onOpenHistory,
  onOpenHelp,
  onLockKiosk,
}) => {
  const [isKioskDropdownOpen, setIsKioskDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on click outside and handle keyboard shortcuts (1-8, Escape)
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsKioskDropdownOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (!isKioskDropdownOpen) return;

      if (event.key === 'Escape') {
        setIsKioskDropdownOpen(false);
        return;
      }

      // If user presses 1-N, select that kiosk
      const num = parseInt(event.key, 10);
      if (!isNaN(num) && num >= 1 && num <= kiosks.length) {
        event.preventDefault();
        const selected = kiosks[num - 1];
        if (selected) {
          handleKioskChange(selected);
        }
      }
    };

    if (isKioskDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isKioskDropdownOpen, kiosks]);

  const handleKioskChange = (kiosk: KioskLocation) => {
    soundEffects.playTick();
    onSelectKiosk(kiosk);
    setIsKioskDropdownOpen(false);
  };

  return (
    <header className="flex items-center justify-between gap-4 md:gap-8 px-4 md:px-8 py-3.5 border-b border-neutral-200 dark:border-neutral-800 bg-white/90 dark:bg-neutral-900/90 backdrop-blur-md sticky top-0 z-30">
      {/* Zone 1: Interactive Brand & Kiosk Location Selector */}
      <div className="relative shrink-0" ref={dropdownRef}>
        <button
          onClick={() => {
            soundEffects.playTick();
            setIsKioskDropdownOpen(!isKioskDropdownOpen);
          }}
          title="Changer de Kiosque IT (Cliquer sur l'icône DeskIT Express)"
          className="group flex items-center gap-3 p-1.5 -ml-1.5 rounded-xl hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-all cursor-pointer text-left focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          aria-haspopup="true"
          aria-expanded={isKioskDropdownOpen}
        >
          {/* Logo icon with interactive badge */}
          <div className="relative">
            <div className="w-10 h-10 rounded-xl bg-blue-600 group-hover:bg-blue-700 text-white flex items-center justify-center shadow-md transition-all duration-200 group-hover:scale-105 ring-2 ring-blue-500/20 group-hover:ring-blue-500/40">
              <MonitorCheck className="w-5 h-5 transition-transform group-hover:rotate-[-6deg]" />
            </div>
            {currentKiosk.isVip ? (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-amber-500 text-white rounded-full flex items-center justify-center text-[9px] font-bold shadow-xs">
                ★
              </span>
            ) : (
              <span className="absolute -bottom-1 -right-1 w-3.5 h-3.5 bg-emerald-500 ring-2 ring-white dark:ring-neutral-900 rounded-full" title="Kiosque connecté" />
            )}
          </div>

          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-base md:text-lg font-black tracking-tight text-neutral-900 dark:text-neutral-50 whitespace-nowrap block">
                DeskIT Express
              </span>
              <span className="hidden sm:inline-flex items-center gap-0.5 text-[10px] font-semibold text-neutral-500 dark:text-neutral-400 bg-neutral-100 dark:bg-neutral-800 px-1.5 py-0.5 rounded-md border border-neutral-200 dark:border-neutral-700 group-hover:border-blue-400 dark:group-hover:border-blue-500 transition-colors">
                <span>Changer</span>
                <ChevronDown
                  className={`w-3 h-3 transition-transform duration-200 ${
                    isKioskDropdownOpen ? 'rotate-180 text-blue-600' : 'text-neutral-400'
                  }`}
                />
              </span>
            </div>

            {/* Active kiosk name only */}
            <div className="flex items-center gap-1.5 text-xs text-blue-600 dark:text-blue-400 font-semibold">
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate max-w-[150px] sm:max-w-[210px]">
                {currentKiosk.name}
              </span>
            </div>
          </div>
        </button>

        {/* Dropdown Menu for choosing Kiosk */}
        {isKioskDropdownOpen && (
          <div className="absolute left-0 top-full mt-2 w-80 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-2xl shadow-2xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-3 bg-neutral-50 dark:bg-neutral-850 border-b border-neutral-200 dark:border-neutral-800">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-bold text-neutral-900 dark:text-white uppercase tracking-wider block">
                  Changer de Kiosque IT
                </span>
                <span className="text-[11px] font-mono text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/80 px-2 py-0.5 rounded-full font-semibold">
                  {kiosks.length} guichet{kiosks.length > 1 ? 's' : ''}
                </span>
              </div>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Sélectionnez le guichet physique sur lequel vous intervenez :
              </p>
            </div>

            <div className="max-h-84 overflow-y-auto p-1.5 space-y-1">
              {kiosks.map((kiosk, idx) => {
                const isSelected = kiosk.id === currentKiosk.id;
                const shortcutIndex = idx + 1;
                return (
                  <button
                    key={kiosk.id}
                    onClick={() => handleKioskChange(kiosk)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer group/kiosk ${
                      isSelected
                        ? 'bg-blue-600 text-white shadow-sm font-semibold'
                        : 'hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-800 dark:text-neutral-200'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs shrink-0 font-mono font-bold transition-colors ${
                          isSelected
                            ? 'bg-white/20 text-white'
                            : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 group-hover/kiosk:bg-blue-50 dark:group-hover/kiosk:bg-blue-950 group-hover/kiosk:text-blue-600 dark:group-hover/kiosk:text-blue-400'
                        }`}
                      >
                        {kiosk.isVip ? '★' : <MapPin className="w-4 h-4" />}
                      </div>

                      <div className="truncate">
                        <div className="flex items-center gap-1.5 text-xs font-bold">
                          <span className="truncate">{kiosk.name}</span>
                          {kiosk.isVip && (
                            <span
                              className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.2 rounded ${
                                isSelected
                                  ? 'bg-amber-400 text-amber-950'
                                  : 'text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/80'
                              }`}
                            >
                              VIP
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 ml-2">
                      {isSelected ? (
                        <Check className="w-4 h-4 text-white shrink-0" />
                      ) : (
                        shortcutIndex <= 9 && (
                          <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono text-neutral-400 bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded">
                            {shortcutIndex}
                          </kbd>
                        )
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="px-3 py-2 bg-neutral-50 dark:bg-neutral-850 border-t border-neutral-200 dark:border-neutral-800 text-[11px] text-neutral-500 dark:text-neutral-400 flex items-center justify-between">
              <span>💡 Kiosque sélectionné enregistré</span>
              <kbd className="px-1.5 py-0.5 text-[10px] font-mono bg-neutral-200 dark:bg-neutral-700 rounded">
                Échap pour fermer
              </kbd>
            </div>
          </div>
        )}
      </div>

      {/* Zone 2: Navigation Links between Guichet, Tickets En Cours and Admin */}
      <nav className="flex items-center gap-1 sm:gap-2">
        <button
          onClick={() => onSelectView('kiosk')}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs md:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
            activeView === 'kiosk'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800'
          }`}
        >
          <span>Guichet Accueil</span>
          {currentInterventionTime !== null && activeView === 'kiosk' && (
            <span className="font-mono bg-blue-700 text-white text-[10px] px-1.5 py-0.2 rounded tabular-nums">
              {currentInterventionTime.toFixed(1)}s
            </span>
          )}
        </button>

        <button
          onClick={() => onSelectView('in_progress')}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs md:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
            activeView === 'in_progress'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800'
          }`}
        >
          <span>Tickets en cours</span>
          <span
            className={`font-mono text-[11px] px-1.5 py-0.2 rounded-full tabular-nums font-bold ${
              activeView === 'in_progress'
                ? 'bg-white text-blue-700'
                : inProgressCount > 0
                ? 'bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-400'
                : 'bg-neutral-200 dark:bg-neutral-700 text-neutral-600'
            }`}
          >
            {inProgressCount}
          </span>
        </button>

        {isAdminAuthenticated ? (
          <button
            onClick={() => onSelectView('admin')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs md:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
              activeView === 'admin'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Admin & API ITSM</span>
          </button>
        ) : (
          <button
            onClick={onOpenAdminPinModal}
            title="Accès Administrateur pour configurer les tuiles et l'API ITSM"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer whitespace-nowrap"
          >
            <Lock className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Admin & API</span>
          </button>
        )}
      </nav>

      {/* Zone 3: Actions & utilities */}
      <div className="flex items-center gap-1.5 md:gap-2.5 shrink-0">
        <button
          onClick={onToggleSound}
          title={isSoundMuted ? 'Activer le son des bips' : 'Couper le son des bips'}
          className="p-2 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg transition-colors cursor-pointer"
          aria-label="Toggle Sound"
        >
          {isSoundMuted ? <VolumeX className="w-4 h-4 text-neutral-400" /> : <Volume2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />}
        </button>

        <button
          onClick={onToggleDarkMode}
          title="Basculer le thème"
          className="p-2 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg transition-colors cursor-pointer"
          aria-label="Toggle Theme"
        >
          {isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
        </button>

        <button
          onClick={onOpenHelp}
          title="Raccourcis clavier"
          className="p-2 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg transition-colors cursor-pointer hidden md:flex"
          aria-label="Keyboard Shortcuts"
        >
          <HelpCircle className="w-4 h-4" />
        </button>

        <button
          onClick={() => {
            soundEffects.playTick();
            onOpenHistory();
          }}
          className="flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-200 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
        >
          <History className="w-4 h-4" />
          <span className="hidden md:inline">Journal</span>
          <span className="font-mono bg-neutral-200 dark:bg-neutral-700 px-1.5 py-0.2 rounded text-[11px] tabular-nums">
            {todayCount}
          </span>
        </button>

        {onLockKiosk && (
          <button
            onClick={() => {
              soundEffects.playTick();
              onLockKiosk();
            }}
            title="Verrouiller le poste Kiosque & masquer les données (Alt+L)"
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/60 border border-rose-200/80 dark:border-rose-800/70 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Lock className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Verrouiller</span>
          </button>
        )}
      </div>
    </header>
  );
});
