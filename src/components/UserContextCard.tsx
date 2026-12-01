import React from 'react';
import { User, Equipment } from '../types/kiosk';
import {
  Laptop,
  Smartphone,
  Monitor,
  Headphones,
  Tablet,
  CheckCircle2,
  X,
  MapPin,
  Building2,
  Briefcase,
  Sparkles,
  History,
  ChevronDown,
} from 'lucide-react';
import { soundEffects } from '../utils/audio';

interface UserContextCardProps {
  user: User;
  selectedAsset: Equipment | null;
  onSelectAsset: (asset: Equipment | null) => void;
  onClearUser: () => void;
  recentItsmTickets?: Array<{
    id: string;
    number: string;
    title: string;
    status: string;
    createdDate: string;
  }>;
  isItsmEnabled?: boolean;
}

export const UserContextCard: React.FC<UserContextCardProps> = ({
  user,
  selectedAsset,
  onSelectAsset,
  onClearUser,
  recentItsmTickets = [],
  isItsmEnabled = true,
}) => {
  const [showRecentTickets, setShowRecentTickets] = React.useState(false);
  const getAssetIcon = (category: Equipment['category']) => {
    switch (category) {
      case 'laptop':
        return <Laptop className="w-4 h-4 shrink-0" />;
      case 'phone':
        return <Smartphone className="w-4 h-4 shrink-0" />;
      case 'monitor':
        return <Monitor className="w-4 h-4 shrink-0" />;
      case 'tablet':
        return <Tablet className="w-4 h-4 shrink-0" />;
      case 'accessory':
      default:
        return <Headphones className="w-4 h-4 shrink-0" />;
    }
  };

  const handleAssetClick = (asset: Equipment) => {
    soundEffects.playTick();
    if (selectedAsset?.id === asset.id) {
      onSelectAsset(null); // toggle off
    } else {
      onSelectAsset(asset);
    }
  };

  return (
    <div className="w-full bg-white dark:bg-neutral-800/90 rounded-2xl border border-neutral-200 dark:border-neutral-700 shadow-sm p-4 md:p-5 transition-all">
      {/* Top row: User summary + change user button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-neutral-100 dark:border-neutral-700/60">
        <div className="flex items-start sm:items-center gap-3.5">
          {/* Avatar with status indicator */}
          <div className="relative">
            <div className="w-13 h-13 rounded-xl overflow-hidden bg-neutral-100 dark:bg-neutral-700 border border-neutral-200 dark:border-neutral-600 shrink-0 shadow-xs">
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={`${user.firstName} ${user.lastName}`}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center font-bold text-neutral-600 dark:text-neutral-300 text-lg">
                  {user.firstName[0]}{user.lastName[0]}
                </div>
              )}
            </div>
            {user.isVip && (
              <span
                title="Utilisateur VIP / Prioritaire"
                className="absolute -top-1.5 -right-1.5 flex items-center justify-center w-5 h-5 rounded-full bg-amber-500 text-white shadow-xs"
              >
                <Sparkles className="w-3 h-3" />
              </span>
            )}
          </div>

          <div>
            <div className="flex items-center flex-wrap gap-2">
              <h2 className="text-lg md:text-xl font-bold text-neutral-900 dark:text-neutral-50 tracking-tight">
                {user.firstName} {user.lastName}
              </h2>
              <span className="font-mono text-xs font-medium text-neutral-500 dark:text-neutral-400 bg-neutral-100 dark:bg-neutral-700/80 px-2 py-0.5 rounded-md">
                {user.badgeNumber}
              </span>
              {user.isVip && (
                <span className="text-[11px] font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/80 px-2 py-0.5 rounded-md uppercase tracking-wider">
                  Protocole VIP
                </span>
              )}
              {isItsmEnabled && (
                <span className="text-[10px] font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/80 px-2 py-0.5 rounded-md flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span>ITSM Synchro</span>
                </span>
              )}
            </div>

            {/* Context meta: Service & Site physique */}
            <div className="flex items-center flex-wrap gap-x-4 gap-y-1 text-xs md:text-sm text-neutral-600 dark:text-neutral-300 mt-1">
              <div className="flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5 text-neutral-400" />
                <span>{user.jobTitle}</span>
              </div>
              <span className="text-neutral-300 dark:text-neutral-600 hidden sm:inline" aria-hidden="true">·</span>
              <div className="flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-neutral-400" />
                <span className="font-medium text-neutral-800 dark:text-neutral-200">{user.department}</span>
              </div>
              <span className="text-neutral-300 dark:text-neutral-600 hidden sm:inline" aria-hidden="true">·</span>
              <div className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-neutral-400" />
                <span>{user.site}</span>
                <span className="text-neutral-400 font-mono text-xs">({user.office})</span>
              </div>
            </div>
          </div>
        </div>

        {/* Change user and Recent tickets buttons */}
        <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
          {recentItsmTickets.length > 0 && (
            <button
              type="button"
              onClick={() => setShowRecentTickets(!showRecentTickets)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 rounded-lg transition-colors cursor-pointer border border-indigo-200 dark:border-indigo-800/60"
            >
              <History className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>{recentItsmTickets.length} tickets ITSM</span>
              <ChevronDown className={`w-3 h-3 transition-transform ${showRecentTickets ? 'rotate-180' : ''}`} />
            </button>
          )}

          <button
            onClick={() => {
              soundEffects.playTick();
              onClearUser();
            }}
            title="Désélectionner l'utilisateur pour le suivant (Touche Échap)"
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-300 bg-neutral-100 dark:bg-neutral-700 hover:bg-neutral-200 dark:hover:bg-neutral-600 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Changer d'utilisateur</span>
            <kbd className="font-mono text-[10px] text-neutral-400 dark:text-neutral-400">Échap</kbd>
          </button>
        </div>
      </div>

      {/* Collapsible 3 Recent ITSM Tickets */}
      {showRecentTickets && recentItsmTickets.length > 0 && (
        <div className="my-3 p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/60 animate-in fade-in duration-150">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-900 dark:text-indigo-200">
              3 Derniers tickets ouverts dans l'ITSM (Flux Entrant GET)
            </span>
            <span className="text-[10px] font-mono text-indigo-600 dark:text-indigo-400">
              Synchronisé en temps réel
            </span>
          </div>
          <div className="space-y-1.5">
            {recentItsmTickets.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between p-2 rounded-lg bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400 shrink-0">
                    {t.number}
                  </span>
                  <span className="font-medium text-neutral-800 dark:text-neutral-200 truncate">
                    {t.title}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0 ml-2">
                  <span className="text-[10px] text-neutral-400 hidden sm:inline">{t.createdDate}</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
                    {t.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bottom row: Clickable Assigned Equipment */}
      <div className="mt-3.5 pt-1">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
            <span>Équipements attribués</span>
            <span className="text-[11px] font-normal normal-case text-neutral-400">
              (Cliquez pour rattacher immédiatement au ticket)
            </span>
          </div>
          {selectedAsset && (
            <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Matériel ciblé : {selectedAsset.name}
            </span>
          )}
        </div>

        {user.assignedAssets.length > 0 ? (
          <div className="flex flex-wrap gap-2.5">
            {user.assignedAssets.map((asset) => {
              const isSelected = selectedAsset?.id === asset.id;
              return (
                <button
                  key={asset.id}
                  onClick={() => handleAssetClick(asset)}
                  type="button"
                  className={`flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-medium transition-all cursor-pointer active:scale-[0.98] ${
                    isSelected
                      ? 'bg-blue-600 text-white shadow-sm ring-2 ring-blue-500 ring-offset-2 dark:ring-offset-neutral-900 font-semibold'
                      : 'bg-neutral-100/80 dark:bg-neutral-700/60 hover:bg-neutral-200/80 dark:hover:bg-neutral-700 text-neutral-800 dark:text-neutral-200 border border-neutral-200/70 dark:border-neutral-600/70'
                  }`}
                >
                  <span className={isSelected ? 'text-white' : 'text-neutral-500 dark:text-neutral-400'}>
                    {getAssetIcon(asset.category)}
                  </span>
                  <span>{asset.name}</span>
                  <span
                    className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${
                      isSelected
                        ? 'bg-blue-700/80 text-blue-100'
                        : 'bg-neutral-200 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300'
                    }`}
                  >
                    {asset.assetTag}
                  </span>
                  {isSelected && <CheckCircle2 className="w-3.5 h-3.5 ml-0.5 text-white" />}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="text-xs text-neutral-400 italic">
            Aucun équipement principal actuellement enregistré dans le parc pour ce collaborateur.
          </div>
        )}
      </div>
    </div>
  );
};
