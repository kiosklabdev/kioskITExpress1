import React, { useState, useEffect } from 'react';
import {
  ItsmConfig,
  FieldMappingRule,
  CmdbFieldMappingRule,
  CustomFieldRule,
  ItsmProvider,
  ItsmAuthType,
  ApiLogEntry,
  OfflineQueueItem,
  TemplateItsmRouting,
} from '../types/itsm';
import { ExpressTemplateItem, Ticket } from '../types/kiosk';
import { itsmService } from '../utils/itsmClient';
import { buildItsmPayload } from '../utils/itsmMapping';
import {
  PROVIDER_PRESETS,
  DEFAULT_FIELD_MAPPINGS,
  DEFAULT_CMDB_FIELD_MAPPINGS,
} from '../data/itsmDefaults';
import { renderTemplateIcon } from '../utils/templateIcons';
import { soundEffects } from '../utils/audio';
import {
  PlugZap,
  Globe,
  Key,
  Database,
  ArrowRightLeft,
  History,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Play,
  RotateCcw,
  Plus,
  Trash2,
  Save,
  FileCode,
  Layers,
  Copy,
  Check,
  Search,
  RefreshCw,
  Sparkles,
  Wifi,
  WifiOff,
  BarChart3,
} from 'lucide-react';
import { ApiStatsView } from './ApiStatsView';

interface ItsmAdminModuleProps {
  templates: ExpressTemplateItem[];
  initialSubTab?: 'stats' | 'connection' | 'mapping' | 'templates' | 'inbound' | 'logs_queue';
}

export const ItsmAdminModule: React.FC<ItsmAdminModuleProps> = ({
  templates,
  initialSubTab = 'stats',
}) => {
  const [config, setConfig] = useState<ItsmConfig>(() => itsmService.getConfig());
  const [activeSubTab, setActiveSubTab] = useState<
    'stats' | 'connection' | 'mapping' | 'templates' | 'inbound' | 'logs_queue'
  >(initialSubTab);

  useEffect(() => {
    if (initialSubTab) {
      setActiveSubTab(initialSubTab);
    }
  }, [initialSubTab]);

  // Secrets visibility
  const [showBearer, setShowBearer] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
  const [showBasicPass, setShowBasicPass] = useState(false);

  // Ping test state
  const [isPinging, setIsPinging] = useState(false);
  const [pingResult, setPingResult] = useState<{
    ok: boolean;
    status: number;
    durationMs: number;
    message: string;
    data?: any;
  } | null>(null);

  // Logs & Queue state
  const [logs, setLogs] = useState<ApiLogEntry[]>(() => itsmService.getLogs());
  const [queue, setQueue] = useState<OfflineQueueItem[]>(() => itsmService.getQueue());
  const [selectedLog, setSelectedLog] = useState<ApiLogEntry | null>(null);
  const [isSyncingQueue, setIsSyncingQueue] = useState(false);
  const [syncProgress, setSyncProgress] = useState<{ current: number; total: number } | null>(null);

  // Live Payload Sample Ticket State
  const [sampleTicketCategory, setSampleTicketCategory] = useState<'Accessoires' | 'Matériel' | 'Prêt'>('Accessoires');
  const [copiedPayload, setCopiedPayload] = useState(false);
  const [isConfigSaved, setIsConfigSaved] = useState(false);
  const [mappingSubTab, setMappingSubTab] = useState<'tickets' | 'cmdb'>('tickets');

  // Logs filters
  const [logFilter, setLogFilter] = useState<'all' | 'errors' | 'post' | 'get'>('all');
  const [logSearch, setLogSearch] = useState('');

  // Inbound Test State
  const [testBadgeInput, setTestBadgeInput] = useState('BDG-8401');
  const [isInboundTesting, setIsInboundTesting] = useState(false);
  const [inboundTestResult, setInboundTestResult] = useState<any>(null);

  // Listen to queue and logs updates
  useEffect(() => {
    const unsubQueue = itsmService.onQueueChange((newQueue) => setQueue(newQueue));
    const unsubLogs = itsmService.onLogsChange((newLogs) => setLogs(newLogs));
    return () => {
      unsubQueue();
      unsubLogs();
    };
  }, []);

  const handleSaveConfig = () => {
    soundEffects.playSuccessChime();
    itsmService.saveConfig(config);
    setIsConfigSaved(true);
    setTimeout(() => setIsConfigSaved(false), 2500);
  };

  // Provider Preset change
  const handleSelectProviderPreset = (provider: ItsmProvider) => {
    soundEffects.playTick();
    const preset = PROVIDER_PRESETS[provider];
    if (!preset) return;

    // Apply preset defaults while preserving existing custom fields
    const updated: ItsmConfig = {
      ...config,
      provider,
      name: `${preset.name} (Connecteur DeskIT)`,
      baseUrl: preset.defaultBaseUrl,
      authType: preset.defaultAuthType,
      apiKeyHeader: preset.defaultHeaderKey,
      endpoints: { ...preset.endpoints },
      fieldMappings: config.fieldMappings.map((m) => {
        const override = preset.fieldMappingOverrides[m.kioskField];
        return override ? { ...m, apiField: override } : m;
      }),
    };

    setConfig(updated);
    itsmService.saveConfig(updated);
    setPingResult(null);
  };

  // Ping Test
  const handleTestPing = async () => {
    soundEffects.playTick();
    setIsPinging(true);
    setPingResult(null);
    try {
      const res = await itsmService.testPing(config);
      setPingResult(res);
      if (res.ok) {
        soundEffects.playSuccessChime();
      } else {
        soundEffects.playLowBoop();
      }
    } finally {
      setIsPinging(false);
    }
  };

  // Queue Sync
  const handleSyncQueue = async () => {
    soundEffects.playTick();
    setIsSyncingQueue(true);
    try {
      await itsmService.syncOfflineQueue(config, (curr, tot) => {
        setSyncProgress({ current: curr, total: tot });
      });
      soundEffects.playSuccessChime();
    } finally {
      setIsSyncingQueue(false);
      setSyncProgress(null);
    }
  };

  // Field Mapping Handlers
  const handleUpdateMapping = (id: string, updates: Partial<FieldMappingRule>) => {
    const updated = config.fieldMappings.map((m) => (m.id === id ? { ...m, ...updates } : m));
    setConfig({ ...config, fieldMappings: updated });
  };

  const handleToggleMapping = (id: string) => {
    soundEffects.playTick();
    const updated = config.fieldMappings.map((m) =>
      m.id === id ? { ...m, isActive: !m.isActive } : m
    );
    setConfig({ ...config, fieldMappings: updated });
  };

  const handleUpdateCmdbMapping = (id: string, updates: Partial<CmdbFieldMappingRule>) => {
    const currentMappings = config.cmdbFieldMappings || DEFAULT_CMDB_FIELD_MAPPINGS;
    const updated = currentMappings.map((m) => (m.id === id ? { ...m, ...updates } : m));
    setConfig({ ...config, cmdbFieldMappings: updated });
  };

  const handleToggleCmdbMapping = (id: string) => {
    soundEffects.playTick();
    const currentMappings = config.cmdbFieldMappings || DEFAULT_CMDB_FIELD_MAPPINGS;
    const updated = currentMappings.map((m) =>
      m.id === id ? { ...m, isActive: !m.isActive } : m
    );
    setConfig({ ...config, cmdbFieldMappings: updated });
  };

  const handleAddCustomField = () => {
    soundEffects.playTick();
    const newField: CustomFieldRule = {
      id: `cf-${Date.now()}`,
      localKey: 'Nouveau Champ',
      apiKey: 'custom_key',
      valueType: 'static',
      staticValue: 'Valeur fixe',
      isActive: true,
    };
    setConfig({ ...config, customFields: [...config.customFields, newField] });
  };

  const handleUpdateCustomField = (id: string, updates: Partial<CustomFieldRule>) => {
    const updated = config.customFields.map((cf) => (cf.id === id ? { ...cf, ...updates } : cf));
    setConfig({ ...config, customFields: updated });
  };

  const handleDeleteCustomField = (id: string) => {
    soundEffects.playTick();
    const updated = config.customFields.filter((cf) => cf.id !== id);
    setConfig({ ...config, customFields: updated });
  };

  // Template Routing Handler
  const handleUpdateTemplateRouting = (templateId: string, updates: Partial<TemplateItsmRouting>) => {
    const existing = config.templateRoutings[templateId] || {};
    const updated = {
      ...config.templateRoutings,
      [templateId]: { ...existing, ...updates },
    };
    setConfig({ ...config, templateRoutings: updated });
  };

  // Inbound Test Runner
  const handleRunInboundTest = async () => {
    soundEffects.playTick();
    setIsInboundTesting(true);
    setInboundTestResult(null);
    try {
      const res = await itsmService.fetchUserDataFromItsm(testBadgeInput, 'usr-1', config);
      setInboundTestResult(res);
      soundEffects.playSuccessChime();
    } finally {
      setIsInboundTesting(false);
    }
  };

  // Sample Ticket for Live Preview
  const sampleTicket: Ticket = {
    id: 'tkt-sample-live',
    code: 'TK-2026-0492',
    timestamp: Date.now(),
    userId: 'usr-1',
    userName: 'Sophie Martin',
    userDepartment: 'Direction Financière',
    userSite: 'Siège Paris - Tour Horizon',
    category: sampleTicketCategory,
    title:
      sampleTicketCategory === 'Accessoires'
        ? 'Remplacement Câble HDMI & Chargeur USB-C'
        : sampleTicketCategory === 'Matériel'
        ? 'Écran noir après reboot'
        : 'Prêt PC de secours Dell XPS 15',
    description: 'Intervention immédiate au guichet DeskIT Express. Collaborateur pris en charge.',
    status: 'Résolu',
    selectedAsset: {
      id: 'ast-101',
      assetTag: 'TAG-9421',
      name: 'Dell XPS 15 (9530)',
      category: 'laptop',
      serialNumber: 'SN-XPS-99210-FR',
      model: 'i7 32GB',
      status: 'assigned',
    },
    durationSeconds: 12.4,
    technicianName: 'Maxime R. (Kiosque Austerlitz 1)',
    kioskId: 'kiosk-aust1',
    kioskName: 'Kiosque Austerlitz 1',
    resolutionNote: 'Remplacement immédiat validé et testé au guichet.',
  };

  // Render sample payload
  const currentSamplePayload = buildItsmPayload(
    sampleTicket,
    config.templateRoutings['tpl-cable'],
    config
  );

  // Filter logs
  const filteredLogs = logs.filter((l) => {
    if (logFilter === 'errors' && !l.isError) return false;
    if (logFilter === 'post' && l.method !== 'POST') return false;
    if (logFilter === 'get' && l.method !== 'GET') return false;
    if (logSearch.trim()) {
      const q = logSearch.toLowerCase();
      return (
        l.url.toLowerCase().includes(q) ||
        l.method.toLowerCase().includes(q) ||
        String(l.status).includes(q) ||
        l.statusText.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="w-full space-y-5 animate-in fade-in duration-150">
      {/* Top Banner / Header */}
      <div className="bg-white dark:bg-neutral-850 rounded-2xl border border-neutral-200 dark:border-neutral-700/80 p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start md:items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-900/60 flex items-center justify-center shrink-0">
            <PlugZap className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-lg font-bold text-neutral-900 dark:text-white tracking-tight">
                Module d'Intégration API ITSM Universel
              </h3>
              <span
                className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full flex items-center gap-1 ${
                  config.enabled
                    ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300'
                    : 'bg-neutral-200 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-300'
                }`}
              >
                {config.enabled ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
                {config.enabled ? 'Module Actif' : 'Désactivé'}
              </span>

              {config.simulationMode && (
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  Mode Simulation ON
                </span>
              )}

              {queue.length > 0 && (
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800 flex items-center gap-1">
                  <RotateCcw className="w-3 h-3 animate-spin" />
                  {queue.length} en file offline
                </span>
              )}
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 max-w-3xl leading-relaxed">
              Connectez DeskIT Express à votre outil de ticketing d'entreprise (<strong>ServiceNow, GLPI, Jira Service Management, EasyVista</strong>) avec mappage dynamique des champs, routage par tuile, lecture CMDB entrante et file d'attente hors-ligne résiliente.
            </p>
          </div>
        </div>

        {/* Global Action CTAs */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={handleSaveConfig}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-semibold text-xs rounded-xl shadow-xs transition-all cursor-pointer active:scale-[0.98]"
          >
            {isConfigSaved ? <Check className="w-4 h-4 text-emerald-200" /> : <Save className="w-4 h-4" />}
            <span>{isConfigSaved ? 'Configuration Enregistrée !' : 'Enregistrer la configuration'}</span>
          </button>
        </div>
      </div>

      {/* Sub Tabs Navigation */}
      <div className="flex items-center gap-1.5 border-b border-neutral-200 dark:border-neutral-800 overflow-x-auto pb-1 scrollbar-none">
        <button
          onClick={() => {
            soundEffects.playTick();
            setActiveSubTab('stats');
          }}
          className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
            activeSubTab === 'stats'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          <span>Statistiques API</span>
          {queue.length > 0 && (
            <span className="font-mono text-[10px] px-1.5 py-0.2 rounded-full bg-amber-500 text-white font-bold animate-pulse">
              {queue.length}
            </span>
          )}
        </button>

        <button
          onClick={() => {
            soundEffects.playTick();
            setActiveSubTab('connection');
          }}
          className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
            activeSubTab === 'connection'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
          }`}
        >
          <Globe className="w-4 h-4" />
          <span>1. Connexion & Paramètres HTTP</span>
        </button>

        <button
          onClick={() => {
            soundEffects.playTick();
            setActiveSubTab('mapping');
          }}
          className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
            activeSubTab === 'mapping'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
          }`}
        >
          <ArrowRightLeft className="w-4 h-4" />
          <span>2. Moteur de Mapping Dynamique ({config.fieldMappings.filter((m) => m.isActive).length})</span>
        </button>

        <button
          onClick={() => {
            soundEffects.playTick();
            setActiveSubTab('templates');
          }}
          className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
            activeSubTab === 'templates'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>3. Routage des Modèles ({templates.length})</span>
        </button>

        <button
          onClick={() => {
            soundEffects.playTick();
            setActiveSubTab('inbound');
          }}
          className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
            activeSubTab === 'inbound'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
          }`}
        >
          <Database className="w-4 h-4" />
          <span>4. Flux Entrant GET (Badge & CMDB)</span>
        </button>

        <button
          onClick={() => {
            soundEffects.playTick();
            setActiveSubTab('logs_queue');
          }}
          className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
            activeSubTab === 'logs_queue'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
          }`}
        >
          <History className="w-4 h-4" />
          <span>5. Logs API & File Offline</span>
          {queue.length > 0 && (
            <span className="font-mono text-[10px] px-1.5 py-0.2 rounded-full bg-amber-500 text-white font-bold">
              {queue.length}
            </span>
          )}
        </button>
      </div>

      {/* ========================================================================= */}
      {/* SUB-TAB 0: STATISTIQUES & MÉTRIQUES API                                   */}
      {/* ========================================================================= */}
      {activeSubTab === 'stats' && (
        <ApiStatsView onNavigateSubTab={(tab) => setActiveSubTab(tab)} />
      )}

      {/* ========================================================================= */}
      {/* SUB-TAB 1: CONNEXION & PARAMÈTRES HTTP/REST                               */}
      {/* ========================================================================= */}
      {activeSubTab === 'connection' && (
        <div className="space-y-6">
          {/* Presets Cards */}
          <div className="bg-white dark:bg-neutral-800/90 rounded-2xl border border-neutral-200 dark:border-neutral-700 p-5 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-800 dark:text-neutral-200">
                  Sélectionnez votre Logiciel ITSM (Pré-configurations 1-Clic)
                </h4>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Charge automatiquement les endpoints recommandés et la convention de clés JSON :
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              {(Object.keys(PROVIDER_PRESETS) as ItsmProvider[]).map((key) => {
                const preset = PROVIDER_PRESETS[key];
                const isSelected = config.provider === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleSelectProviderPreset(key)}
                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-50/80 dark:bg-indigo-950/50 ring-2 ring-indigo-500/20'
                        : 'border-neutral-200 dark:border-neutral-700 hover:border-neutral-300 dark:hover:border-neutral-600 bg-neutral-50/50 dark:bg-neutral-850/50'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-bold text-neutral-900 dark:text-neutral-100">
                          {preset.id === 'bmcremedy' ? 'BMC Remedy' : preset.name.split(' ')[0]}
                        </span>
                        {isSelected && <CheckCircle2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />}
                      </div>
                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400 line-clamp-2 leading-relaxed">
                        {preset.description}
                      </p>
                    </div>
                    <span className="mt-2 text-[10px] font-mono text-neutral-400">
                      Auth : {preset.defaultAuthType.toUpperCase()}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Connection Parameters Form */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-5 bg-white dark:bg-neutral-800/90 rounded-2xl border border-neutral-200 dark:border-neutral-700 p-5 shadow-xs">
              <div className="flex items-center justify-between border-b border-neutral-100 dark:border-neutral-700 pb-3">
                <div className="flex items-center gap-2">
                  <Key className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-900 dark:text-neutral-100">
                    Paramètres de Connexion REST
                  </h4>
                </div>
                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.enabled}
                      onChange={(e) => setConfig({ ...config, enabled: e.target.checked })}
                      className="w-4 h-4 text-indigo-600 rounded cursor-pointer"
                    />
                    <span className="text-neutral-700 dark:text-neutral-300 font-bold">Activer les appels API</span>
                  </label>
                </div>
              </div>

              {/* Base URL */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 flex items-center justify-between">
                  <span>URL de Base de l'API ITSM (Base REST Endpoint)</span>
                  <span className="text-[11px] font-normal text-neutral-400">Requis</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-neutral-400">
                    <Globe className="w-4 h-4" />
                  </div>
                  <input
                    type="url"
                    value={config.baseUrl}
                    onChange={(e) => setConfig({ ...config, baseUrl: e.target.value })}
                    placeholder="https://itsm.mon-entreprise.com/api/v1"
                    className="w-full pl-9 pr-4 py-2.5 text-xs font-mono bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  />
                </div>
                <p className="text-[11px] text-neutral-400">
                  Exemple : <code className="text-indigo-600 dark:text-indigo-400">https://instance.service-now.com/api/now</code> ou <code className="text-indigo-600 dark:text-indigo-400">https://glpi.corp/apirest.php</code>
                </p>
              </div>

              {/* Authentication Type Picker */}
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 block">
                  Mode d'Authentification HTTP
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: 'bearer', label: 'Bearer Token' },
                    { id: 'apiKey', label: 'API Key (Header)' },
                    { id: 'basic', label: 'Basic Auth' },
                    { id: 'oauth2', label: 'OAuth2 Token' },
                  ].map((auth) => (
                    <button
                      key={auth.id}
                      type="button"
                      onClick={() => {
                        soundEffects.playTick();
                        setConfig({ ...config, authType: auth.id as ItsmAuthType });
                      }}
                      className={`px-3 py-2 text-xs font-bold rounded-xl border text-center transition-all cursor-pointer ${
                        config.authType === auth.id
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                          : 'border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-750'
                      }`}
                    >
                      {auth.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Dynamic Auth Fields based on selection */}
              {config.authType === 'bearer' && (
                <div className="space-y-1.5 p-4 rounded-xl bg-neutral-50 dark:bg-neutral-850 border border-neutral-200 dark:border-neutral-700">
                  <label className="text-xs font-bold text-neutral-800 dark:text-neutral-200 block">
                    Jeton Bearer (Bearer Token)
                  </label>
                  <div className="relative">
                    <input
                      type={showBearer ? 'text' : 'password'}
                      value={config.bearerToken}
                      onChange={(e) => setConfig({ ...config, bearerToken: e.target.value })}
                      placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                      className="w-full pr-10 pl-3 py-2 text-xs font-mono bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowBearer(!showBearer)}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-neutral-400 hover:text-neutral-600 cursor-pointer"
                    >
                      {showBearer ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <span className="text-[11px] text-neutral-400">
                    Sera injecté en en-tête <code className="text-xs font-mono">Authorization: Bearer {'<token>'}</code>
                  </span>
                </div>
              )}

              {config.authType === 'apiKey' && (
                <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-850 border border-neutral-200 dark:border-neutral-700 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-neutral-800 dark:text-neutral-200">
                        Nom de l'en-tête (Header Key)
                      </label>
                      <input
                        type="text"
                        value={config.apiKeyHeader}
                        onChange={(e) => setConfig({ ...config, apiKeyHeader: e.target.value })}
                        placeholder="X-API-Key, App-Token, User-Token..."
                        className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-neutral-800 dark:text-neutral-200">
                        Valeur de la clé (Key Value)
                      </label>
                      <div className="relative">
                        <input
                          type={showApiKey ? 'text' : 'password'}
                          value={config.apiKeyValue}
                          onChange={(e) => setConfig({ ...config, apiKeyValue: e.target.value })}
                          placeholder="votre_cle_secrete_api..."
                          className="w-full pr-10 pl-3 py-2 text-xs font-mono bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() => setShowApiKey(!showApiKey)}
                          className="absolute inset-y-0 right-0 pr-3 flex items-center text-neutral-400 hover:text-neutral-600 cursor-pointer"
                        >
                          {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {config.authType === 'basic' && (
                <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-850 border border-neutral-200 dark:border-neutral-700 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-neutral-800 dark:text-neutral-200">
                        Identifiant / Nom de compte (Username)
                      </label>
                      <input
                        type="text"
                        value={config.basicUsername}
                        onChange={(e) => setConfig({ ...config, basicUsername: e.target.value })}
                        placeholder="api_kiosk_service"
                        className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-neutral-800 dark:text-neutral-200">
                        Mot de passe / Secret API (Password)
                      </label>
                      <div className="relative">
                        <input
                          type={showBasicPass ? 'text' : 'password'}
                          value={config.basicPassword}
                          onChange={(e) => setConfig({ ...config, basicPassword: e.target.value })}
                          placeholder="••••••••••••"
                          className="w-full pr-10 pl-3 py-2 text-xs font-mono bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() => setShowBasicPass(!showBasicPass)}
                          className="absolute inset-y-0 right-0 pr-3 flex items-center text-neutral-400 hover:text-neutral-600 cursor-pointer"
                        >
                          {showBasicPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] text-neutral-400">
                    Encodé automatiquement en Base64 dans l'en-tête Authorization Basic.
                  </span>
                </div>
              )}

              {config.authType === 'oauth2' && (
                <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-850 border border-neutral-200 dark:border-neutral-700 space-y-1.5">
                  <label className="text-xs font-bold text-neutral-800 dark:text-neutral-200 block">
                    Access Token OAuth2 (Bearer)
                  </label>
                  <input
                    type="password"
                    value={config.oauthToken}
                    onChange={(e) => setConfig({ ...config, oauthToken: e.target.value })}
                    placeholder="oauth2_access_token_..."
                    className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg"
                  />
                </div>
              )}

              {/* Endpoints URI Details Accordion */}
              <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800">
                <span className="text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 block mb-2">
                  Routes & Chemins REST Relatifs (Endpoints)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs font-mono">
                  <div>
                    <label className="text-[11px] font-sans font-medium text-neutral-500">Création de ticket (POST)</label>
                    <input
                      type="text"
                      value={config.endpoints.createTicket}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          endpoints: { ...config.endpoints, createTicket: e.target.value },
                        })
                      }
                      className="w-full px-2.5 py-1.5 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-sans font-medium text-neutral-500">Clôture / Résolution (PUT/PATCH)</label>
                    <input
                      type="text"
                      value={config.endpoints.resolveTicket}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          endpoints: { ...config.endpoints, resolveTicket: e.target.value },
                        })
                      }
                      className="w-full px-2.5 py-1.5 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-sans font-medium text-neutral-500">Ping Santé / Health (GET)</label>
                    <input
                      type="text"
                      value={config.endpoints.ping}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          endpoints: { ...config.endpoints, ping: e.target.value },
                        })
                      }
                      className="w-full px-2.5 py-1.5 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-sans font-medium text-neutral-500">3 Derniers Tickets Utilisateur (GET)</label>
                    <input
                      type="text"
                      value={config.endpoints.getUserTickets}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          endpoints: { ...config.endpoints, getUserTickets: e.target.value },
                        })
                      }
                      className="w-full px-2.5 py-1.5 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-sans font-medium text-indigo-600 dark:text-indigo-400 font-bold">Mise à jour Matériel CMDB (PATCH/PUT)</label>
                    <input
                      type="text"
                      value={config.endpoints.updateAsset || '/table/alm_asset/:id'}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          endpoints: { ...config.endpoints, updateAsset: e.target.value },
                        })
                      }
                      className="w-full px-2.5 py-1.5 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-sans font-medium text-indigo-600 dark:text-indigo-400 font-bold">Recherche Matériel CMDB (GET)</label>
                    <input
                      type="text"
                      value={config.endpoints.getAsset || '/table/alm_asset?sysparm_query=asset_tag=:assetTag'}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          endpoints: { ...config.endpoints, getAsset: e.target.value },
                        })
                      }
                      className="w-full px-2.5 py-1.5 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Ping Test & Simulation Card */}
            <div className="space-y-4">
              {/* Tester Ping API Card */}
              <div className="bg-white dark:bg-neutral-800/90 rounded-2xl border border-neutral-200 dark:border-neutral-700 p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-900 dark:text-neutral-100">
                    Test de Connexion API
                  </h4>
                  <span className="text-[10px] font-mono text-neutral-400">Ping REST</span>
                </div>

                <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
                  Vérifie la joignabilité de l'URL de base, les en-têtes d'authentification et le temps de latence réseau aller-retour (RTT).
                </p>

                <button
                  type="button"
                  onClick={handleTestPing}
                  disabled={isPinging}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-xs transition-all cursor-pointer active:scale-[0.98]"
                >
                  {isPinging ? (
                    <RotateCcw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Play className="w-4 h-4 fill-white" />
                  )}
                  <span>{isPinging ? 'Test du Ping en cours...' : 'Tester le Ping API'}</span>
                </button>

                {pingResult && (
                  <div
                    className={`p-3.5 rounded-xl border animate-in fade-in duration-150 text-xs ${
                      pingResult.ok
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                        : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold mb-1">
                      {pingResult.ok ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                      )}
                      <span>{pingResult.message}</span>
                    </div>
                    {pingResult.data && (
                      <div className="mt-2 p-2 bg-black/10 dark:bg-black/30 rounded font-mono text-[11px] overflow-x-auto max-h-36">
                        <pre>{JSON.stringify(pingResult.data, null, 2)}</pre>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Mode Simulation Toggle */}
              <div className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-neutral-850 dark:to-indigo-950/30 rounded-2xl border border-blue-200/80 dark:border-neutral-700 p-5 shadow-xs space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                    <span className="text-xs font-bold text-neutral-900 dark:text-neutral-100">
                      Mode Déconnecté & Simulation
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.simulationMode}
                    onChange={(e) => {
                      soundEffects.playTick();
                      setConfig({ ...config, simulationMode: e.target.checked });
                    }}
                    className="w-4 h-4 text-indigo-600 rounded cursor-pointer"
                  />
                </div>
                <p className="text-[11px] text-neutral-600 dark:text-neutral-400 leading-relaxed">
                  Permet de tester <strong>100% de la chaîne API</strong> (ping, scan badge, tickets entrants, création et clôture) avec des réponses réalistes sans être bloqué par les restrictions réseau ou CORS du navigateur.
                </p>
                <div className="pt-2 border-t border-blue-200/50 dark:border-neutral-700 flex items-center justify-between text-[11px]">
                  <span className="text-neutral-500">Statut simulation :</span>
                  <span
                    className={`font-bold ${
                      config.simulationMode ? 'text-blue-600 dark:text-blue-400' : 'text-neutral-500'
                    }`}
                  >
                    {config.simulationMode ? 'Actif (Idéal pour démonstration)' : 'Désactivé (Appels REST réels)'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-TAB 2: MOTEUR DE MAPPING DYNAMIQUE DES CHAMPS                        */}
      {/* ========================================================================= */}
      {activeSubTab === 'mapping' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-neutral-800/90 rounded-2xl border border-neutral-200 dark:border-neutral-700 p-5 shadow-xs">
            {/* Entity Switcher: Tickets vs CMDB */}
            <div className="flex items-center gap-2 border-b border-neutral-200 dark:border-neutral-750 pb-3 mb-4">
              <button
                type="button"
                onClick={() => {
                  soundEffects.playTick();
                  setMappingSubTab('tickets');
                }}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  mappingSubTab === 'tickets'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200 dark:hover:bg-neutral-700'
                }`}
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
                <span>Mappage Tickets & Incidents ({config.fieldMappings.filter((m) => m.isActive).length})</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEffects.playTick();
                  setMappingSubTab('cmdb');
                }}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  mappingSubTab === 'cmdb'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200 dark:hover:bg-neutral-700'
                }`}
              >
                <Database className="w-3.5 h-3.5" />
                <span>Mappage Objets CMDB & Parc ({(config.cmdbFieldMappings || DEFAULT_CMDB_FIELD_MAPPINGS).filter((m) => m.isActive).length})</span>
              </button>
            </div>

            {mappingSubTab === 'tickets' ? (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-800 dark:text-neutral-200 block">
                      Mapping des Champs Standard DeskIT ➔ Clés JSON ITSM
                    </h4>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      Définissez comment chaque information du ticket local est convertie dans la charge utile JSON :
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        soundEffects.playTick();
                        setConfig({ ...config, fieldMappings: DEFAULT_FIELD_MAPPINGS });
                      }}
                      className="px-3 py-1.5 text-xs text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg border border-neutral-200 dark:border-neutral-700 transition-colors cursor-pointer"
                    >
                      Rétablir mapping d'origine
                    </button>
                  </div>
                </div>

                {/* Field Mappings Table */}
                <div className="overflow-x-auto border border-neutral-200 dark:border-neutral-700 rounded-xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-neutral-50 dark:bg-neutral-850 border-b border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 font-bold uppercase text-[11px] tracking-wider">
                      <tr>
                        <th className="py-3 px-3">Actif</th>
                        <th className="py-3 px-3">Champ DeskIT (Source)</th>
                        <th className="py-3 px-3"></th>
                        <th className="py-3 px-3">Clé JSON ITSM (Destination)</th>
                        <th className="py-3 px-3">Transformation</th>
                        <th className="py-3 px-3">Valeur par défaut</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                      {config.fieldMappings.map((m) => (
                        <tr
                          key={m.id}
                          className={`hover:bg-neutral-50/60 dark:hover:bg-neutral-750/50 transition-colors ${
                            !m.isActive ? 'opacity-40 bg-neutral-50/30' : ''
                          }`}
                        >
                          <td className="py-2.5 px-3">
                            <input
                              type="checkbox"
                              checked={m.isActive}
                              onChange={() => handleToggleMapping(m.id)}
                              className="w-4 h-4 text-indigo-600 rounded cursor-pointer"
                            />
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-neutral-900 dark:text-neutral-100">
                            <span>{m.kioskFieldLabel}</span>
                            <span className="block text-[10px] font-mono text-neutral-400">{m.kioskField}</span>
                          </td>
                          <td className="py-2.5 px-2 text-neutral-400">
                            <ArrowRightLeft className="w-3.5 h-3.5" />
                          </td>
                          <td className="py-2.5 px-3">
                            <input
                              type="text"
                              value={m.apiField}
                              onChange={(e) => handleUpdateMapping(m.id, { apiField: e.target.value })}
                              placeholder="nom_cle_json"
                              className="w-full max-w-[220px] px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-white"
                            />
                          </td>
                          <td className="py-2.5 px-3">
                            <select
                              value={m.transformer}
                              onChange={(e) =>
                                handleUpdateMapping(m.id, {
                                  transformer: e.target.value as FieldMappingRule['transformer'],
                                })
                              }
                              className="px-2 py-1.5 text-xs bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg cursor-pointer"
                            >
                              <option value="direct">Direct (Tel quel)</option>
                              <option value="uppercase">MAJUSCULES</option>
                              <option value="lowercase">minuscules</option>
                              <option value="number">Nombre (Integer)</option>
                              <option value="iso_date">Date ISO-8601</option>
                              <option value="boolean">Booléen</option>
                            </select>
                          </td>
                          <td className="py-2.5 px-3">
                            <input
                              type="text"
                              value={m.defaultValue || ''}
                              onChange={(e) => handleUpdateMapping(m.id, { defaultValue: e.target.value })}
                              placeholder="Optionnel..."
                              className="w-full max-w-[160px] px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-500"
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-800 dark:text-neutral-200 block">
                      Mapping des Objets Équipement / CMDB ➔ Clés JSON ITSM
                    </h4>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      Configurez les clés JSON envoyées pour mettre à jour l'inventaire matériel lors des attributions, restitutions et échanges :
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        soundEffects.playTick();
                        setConfig({ ...config, cmdbFieldMappings: DEFAULT_CMDB_FIELD_MAPPINGS });
                      }}
                      className="px-3 py-1.5 text-xs text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg border border-neutral-200 dark:border-neutral-700 transition-colors cursor-pointer"
                    >
                      Rétablir mapping CMDB d'origine
                    </button>
                  </div>
                </div>

                {/* CMDB Field Mappings Table */}
                <div className="overflow-x-auto border border-neutral-200 dark:border-neutral-700 rounded-xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-neutral-50 dark:bg-neutral-850 border-b border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 font-bold uppercase text-[11px] tracking-wider">
                      <tr>
                        <th className="py-3 px-3">Actif</th>
                        <th className="py-3 px-3">Propriété CMDB (Source)</th>
                        <th className="py-3 px-3"></th>
                        <th className="py-3 px-3">Clé JSON CMDB (Destination API)</th>
                        <th className="py-3 px-3">Transformation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                      {(config.cmdbFieldMappings || DEFAULT_CMDB_FIELD_MAPPINGS).map((cm) => (
                        <tr
                          key={cm.id}
                          className={`hover:bg-neutral-50/60 dark:hover:bg-neutral-750/50 transition-colors ${
                            !cm.isActive ? 'opacity-40 bg-neutral-50/30' : ''
                          }`}
                        >
                          <td className="py-2.5 px-3">
                            <input
                              type="checkbox"
                              checked={cm.isActive}
                              onChange={() => handleToggleCmdbMapping(cm.id)}
                              className="w-4 h-4 text-indigo-600 rounded cursor-pointer"
                            />
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-neutral-900 dark:text-neutral-100">
                            <span>{cm.cmdbFieldLabel}</span>
                            <span className="block text-[10px] font-mono text-neutral-400">{cm.cmdbField}</span>
                          </td>
                          <td className="py-2.5 px-2 text-neutral-400">
                            <ArrowRightLeft className="w-3.5 h-3.5" />
                          </td>
                          <td className="py-2.5 px-3">
                            <input
                              type="text"
                              value={cm.apiField}
                              onChange={(e) => handleUpdateCmdbMapping(cm.id, { apiField: e.target.value })}
                              placeholder="cle_json_cmdb"
                              className="w-full max-w-[260px] px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-white"
                            />
                          </td>
                          <td className="py-2.5 px-3">
                            <select
                              value={cm.transformer || 'direct'}
                              onChange={(e) =>
                                handleUpdateCmdbMapping(cm.id, {
                                  transformer: e.target.value as 'direct' | 'uppercase' | 'lowercase',
                                })
                              }
                              className="px-2 py-1.5 text-xs bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg cursor-pointer"
                            >
                              <option value="direct">Direct (Tel quel)</option>
                              <option value="uppercase">MAJUSCULES</option>
                              <option value="lowercase">minuscules</option>
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>

          {/* Custom Fields Section */}
          <div className="bg-white dark:bg-neutral-800/90 rounded-2xl border border-neutral-200 dark:border-neutral-700 p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-800 dark:text-neutral-200 block">
                  Champs Personnalisés Supplémentaires (Custom Fields)
                </h4>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Injectez des clés constantes ou variables dans la charge JSON (ex: code société, canal guichet, tag IT) :
                </p>
              </div>

              <button
                type="button"
                onClick={handleAddCustomField}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Ajouter un champ personnalisé</span>
              </button>
            </div>

            {config.customFields.length > 0 ? (
              <div className="space-y-2">
                {config.customFields.map((cf) => (
                  <div
                    key={cf.id}
                    className="flex flex-col sm:flex-row sm:items-center gap-2.5 p-3 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50/50 dark:bg-neutral-850/50"
                  >
                    <input
                      type="text"
                      value={cf.localKey}
                      onChange={(e) => handleUpdateCustomField(cf.id, { localKey: e.target.value })}
                      placeholder="Libellé local"
                      className="w-full sm:w-44 px-2.5 py-1.5 text-xs bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg font-medium"
                    />

                    <span className="text-neutral-400 text-xs text-center hidden sm:inline">➔</span>

                    <input
                      type="text"
                      value={cf.apiKey}
                      onChange={(e) => handleUpdateCustomField(cf.id, { apiKey: e.target.value })}
                      placeholder="Clé JSON API (ex: contact_type)"
                      className="w-full sm:w-48 px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg"
                    />

                    <select
                      value={cf.valueType}
                      onChange={(e) =>
                        handleUpdateCustomField(cf.id, {
                          valueType: e.target.value as CustomFieldRule['valueType'],
                        })
                      }
                      className="px-2 py-1.5 text-xs bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg"
                    >
                      <option value="static">Valeur fixe (Statique)</option>
                      <option value="kiosk_token">Jeton dynamique {'{{kioskName}}'}</option>
                    </select>

                    <input
                      type="text"
                      value={cf.staticValue}
                      onChange={(e) => handleUpdateCustomField(cf.id, { staticValue: e.target.value })}
                      placeholder="Valeur injectée..."
                      className="flex-1 px-2.5 py-1.5 text-xs font-mono bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg"
                    />

                    <button
                      type="button"
                      onClick={() => handleDeleteCustomField(cf.id)}
                      className="p-1.5 text-neutral-400 hover:text-rose-600 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-neutral-400 italic">
                Aucun champ personnalisé configuré. Cliquez sur « Ajouter un champ personnalisé » ci-dessus.
              </p>
            )}
          </div>

          {/* Interactive Live Payload Preview */}
          <div className="bg-neutral-900 text-neutral-100 rounded-2xl border border-neutral-800 p-5 shadow-lg space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-neutral-800 pb-3">
              <div className="flex items-center gap-2">
                <FileCode className="w-4 h-4 text-indigo-400" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                  Aperçu Temps-Réel du Payload JSON généré
                </h4>
                <span className="text-[10px] font-mono bg-neutral-800 text-neutral-300 px-2 py-0.5 rounded">
                  Live JSON Inspector
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[11px] text-neutral-400">Ticket test :</span>
                {(['Accessoires', 'Matériel', 'Prêt'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      soundEffects.playTick();
                      setSampleTicketCategory(cat);
                    }}
                    className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                      sampleTicketCategory === cat
                        ? 'bg-indigo-600 text-white'
                        : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'
                    }`}
                  >
                    {cat}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(JSON.stringify(currentSamplePayload, null, 2));
                    soundEffects.playTick();
                    setCopiedPayload(true);
                    setTimeout(() => setCopiedPayload(false), 2000);
                  }}
                  className="flex items-center gap-1 px-2.5 py-1 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-[11px] font-mono cursor-pointer transition-colors"
                >
                  {copiedPayload ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedPayload ? 'Copié !' : 'Copier JSON'}</span>
                </button>
              </div>
            </div>

            <div className="bg-black/60 rounded-xl p-4 font-mono text-xs text-emerald-400 max-h-72 overflow-y-auto overflow-x-auto">
              <pre>{JSON.stringify(currentSamplePayload, null, 2)}</pre>
            </div>
            <p className="text-[11px] text-neutral-400">
              💡 Ce JSON correspond exactement au corps HTTP <code className="text-indigo-400">POST</code> envoyé en arrière-plan à votre ITSM lors de la validation du ticket.
            </p>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-TAB 3: ROUTAGE DES MODÈLES ONE-CLICK                                  */}
      {/* ========================================================================= */}
      {activeSubTab === 'templates' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-neutral-800/90 rounded-2xl border border-neutral-200 dark:border-neutral-700 p-5 shadow-xs">
            <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-800 dark:text-neutral-200 block">
              Routage & Surcharge par Tuile Modèle ({templates.length} tuiles actives)
            </h4>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
              Associez à chaque bouton d'action rapide le Service ID, la Catégorie ITSM cible et les paramètres spécifiques requis par votre catalogue de services :
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {templates.map((tpl) => {
              const routing = config.templateRoutings[tpl.id] || {};

              return (
                <div
                  key={tpl.id}
                  className="bg-white dark:bg-neutral-800/90 rounded-2xl border border-neutral-200 dark:border-neutral-700 p-4 shadow-xs space-y-3.5"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-neutral-100 dark:border-neutral-700">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center ${tpl.accentColor.bg} ${tpl.accentColor.text}`}
                      >
                        {renderTemplateIcon(tpl.iconName, 'w-4 h-4')}
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-xs font-bold text-neutral-400">#{tpl.shortcut}</span>
                          <span className="text-xs font-bold text-neutral-900 dark:text-white">{tpl.title}</span>
                        </div>
                        <span className="text-[11px] text-neutral-500 dark:text-neutral-400">{tpl.category}</span>
                      </div>
                    </div>

                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-neutral-100 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-300">
                      {tpl.actionType === 'instant_resolve' ? 'Clôture Instantanée' : 'Avec Prise en charge'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div>
                      <label className="text-[11px] font-medium text-neutral-500 block">Service ID ITSM</label>
                      <input
                        type="text"
                        value={routing.serviceId || ''}
                        onChange={(e) =>
                          handleUpdateTemplateRouting(tpl.id, { serviceId: e.target.value })
                        }
                        placeholder="Ex: SRV-CABLE-01"
                        className="w-full px-2.5 py-1.5 font-mono text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-neutral-500 block">Code Catégorie ITSM</label>
                      <input
                        type="text"
                        value={routing.categoryCode || ''}
                        onChange={(e) =>
                          handleUpdateTemplateRouting(tpl.id, { categoryCode: e.target.value })
                        }
                        placeholder="Ex: HARDWARE_ACC"
                        className="w-full px-2.5 py-1.5 font-mono text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-neutral-500 block">Priorité / Urgence</label>
                      <select
                        value={routing.urgency || '3 - Normal'}
                        onChange={(e) =>
                          handleUpdateTemplateRouting(tpl.id, { urgency: e.target.value })
                        }
                        className="w-full px-2 py-1.5 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg"
                      >
                        <option value="1 - Urgent">1 - Urgent / Critique</option>
                        <option value="2 - High">2 - Élevée</option>
                        <option value="3 - Normal">3 - Normale</option>
                        <option value="4 - Low">4 - Basse</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-neutral-500 block">Statut par défaut</label>
                      <input
                        type="text"
                        value={routing.targetStatus || (tpl.defaultStatus === 'Résolu' ? 'Closed' : 'In Progress')}
                        onChange={(e) =>
                          handleUpdateTemplateRouting(tpl.id, { targetStatus: e.target.value })
                        }
                        placeholder="Closed / In Progress"
                        className="w-full px-2.5 py-1.5 font-mono text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg"
                      />
                    </div>
                  </div>

                  {/* Custom JSON payload override */}
                  <div>
                    <label className="text-[11px] font-medium text-neutral-500 block mb-1">
                      Surcharge JSON personnalisée (Champs additionnels) :
                    </label>
                    <textarea
                      rows={2}
                      value={routing.customPayloadJson || ''}
                      onChange={(e) =>
                        handleUpdateTemplateRouting(tpl.id, { customPayloadJson: e.target.value })
                      }
                      placeholder='{"assignment_group": "Support-Frontline", "close_code": "Resolved by Kiosk"}'
                      className="w-full px-2.5 py-1.5 font-mono text-[11px] bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-800 dark:text-neutral-200"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-TAB 4: FLUX ENTRANT GET (SCAN BADGE & CMDB)                            */}
      {/* ========================================================================= */}
      {activeSubTab === 'inbound' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-neutral-800/90 rounded-2xl border border-neutral-200 dark:border-neutral-700 p-5 shadow-xs space-y-4">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-800 dark:text-neutral-200 block">
                Lecture de Données Entrantes (GET) : Scan Badge & Fiche Utilisateur
              </h4>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                Lorsque l'employé passe son badge ou est recherché, DeskIT Express interroge l'ITSM pour récupérer en temps-réel son matériel CMDB et ses 3 derniers tickets en cours :
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-850 border border-neutral-200 dark:border-neutral-700">
                <span className="font-bold text-xs text-neutral-800 dark:text-neutral-200 block mb-1">
                  1. Lookup Collaborateur
                </span>
                <p className="text-[11px] text-neutral-500 mb-2">
                  Route pour résoudre l'employé à partir du numéro de badge RFID ou email :
                </p>
                <code className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400 block bg-white dark:bg-neutral-800 p-2 rounded border border-neutral-200 dark:border-neutral-700">
                  {config.endpoints.getUser}
                </code>
              </div>

              <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-850 border border-neutral-200 dark:border-neutral-700">
                <span className="font-bold text-xs text-neutral-800 dark:text-neutral-200 block mb-1">
                  2. Équipements CMDB
                </span>
                <p className="text-[11px] text-neutral-500 mb-2">
                  Récupère la liste des PC portables, écrans et téléphones affectés :
                </p>
                <code className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400 block bg-white dark:bg-neutral-800 p-2 rounded border border-neutral-200 dark:border-neutral-700">
                  {config.endpoints.getUserAssets}
                </code>
              </div>

              <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-850 border border-neutral-200 dark:border-neutral-700">
                <span className="font-bold text-xs text-neutral-800 dark:text-neutral-200 block mb-1">
                  3. Derniers Tickets Ouverts (Limit 3)
                </span>
                <p className="text-[11px] text-neutral-500 mb-2">
                  Affiche au technicien si le collaborateur a déjà un incident ouvert :
                </p>
                <code className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400 block bg-white dark:bg-neutral-800 p-2 rounded border border-neutral-200 dark:border-neutral-700">
                  {config.endpoints.getUserTickets}
                </code>
              </div>
            </div>
          </div>

          {/* Test Runner for Inbound */}
          <div className="bg-white dark:bg-neutral-800/90 rounded-2xl border border-neutral-200 dark:border-neutral-700 p-5 shadow-xs space-y-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-800 dark:text-neutral-200 block">
              Tester la Lecture Entrante (Badge Simulator)
            </h4>

            <div className="flex flex-col sm:flex-row items-center gap-3">
              <div className="relative flex-1 w-full">
                <input
                  type="text"
                  value={testBadgeInput}
                  onChange={(e) => setTestBadgeInput(e.target.value)}
                  placeholder="BDG-8401 ou sophie.martin@entreprise.fr"
                  className="w-full px-3.5 py-2.5 text-xs font-mono bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
                />
              </div>

              <button
                type="button"
                onClick={handleRunInboundTest}
                disabled={isInboundTesting}
                className="w-full sm:w-auto px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-xs transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                {isInboundTesting ? <RotateCcw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                <span>Exécuter la requête GET entrante</span>
              </button>
            </div>

            {inboundTestResult && (
              <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-850 border border-neutral-200 dark:border-neutral-700 space-y-3 animate-in fade-in">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-neutral-900 dark:text-white flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    Données récupérées avec succès ({inboundTestResult.recentTickets.length} tickets récents rattachés)
                  </span>
                  <span className="text-[10px] font-mono bg-emerald-100 dark:bg-emerald-950 text-emerald-700 px-2 py-0.5 rounded">
                    Source: {inboundTestResult.source}
                  </span>
                </div>

                <div className="space-y-2">
                  <span className="text-[11px] font-semibold text-neutral-500 uppercase tracking-wider">
                    3 Derniers Tickets ITSM pour ce collaborateur :
                  </span>
                  {inboundTestResult.recentTickets.map((t: any) => (
                    <div
                      key={t.id}
                      className="p-3 bg-white dark:bg-neutral-800 rounded-xl border border-neutral-200 dark:border-neutral-700 flex items-center justify-between"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-xs text-indigo-600 dark:text-indigo-400">
                            {t.number}
                          </span>
                          <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                            {t.title}
                          </span>
                        </div>
                        <span className="text-[11px] text-neutral-400">Créé le : {t.createdDate}</span>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
                        {t.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-TAB 5: LOGS API & FILE D'ATTENTE HORS-LIGNE (OFFLINE QUEUE)           */}
      {/* ========================================================================= */}
      {activeSubTab === 'logs_queue' && (
        <div className="space-y-6">
          {/* Offline Queue Section */}
          <div className="bg-white dark:bg-neutral-800/90 rounded-2xl border border-neutral-200 dark:border-neutral-700 p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-neutral-100 dark:border-neutral-700">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <RotateCcw className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-900 dark:text-neutral-100">
                      File d'Attente Hors-Ligne (Offline Fallback Queue)
                    </h4>
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300">
                      {queue.length} en attente
                    </span>
                  </div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Si l'API ITSM est indisponible ou renvoie une erreur (4xx/5xx), les tickets sont sauvegardés localement pour être renvoyés sans perte de données.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {queue.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      itsmService.clearQueue();
                      soundEffects.playTick();
                    }}
                    className="px-3 py-1.5 text-xs text-neutral-500 hover:text-rose-600 cursor-pointer"
                  >
                    Vider la file
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSyncQueue}
                  disabled={isSyncingQueue || queue.length === 0}
                  className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 disabled:opacity-40 text-white font-bold text-xs rounded-xl shadow-xs transition-all cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncingQueue ? 'animate-spin' : ''}`} />
                  <span>
                    {isSyncingQueue
                      ? `Synchronisation (${syncProgress?.current || 1}/${syncProgress?.total || queue.length})...`
                      : 'Re-synchroniser la file maintenant'}
                  </span>
                </button>
              </div>
            </div>

            {queue.length > 0 ? (
              <div className="divide-y divide-neutral-100 dark:divide-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl overflow-hidden">
                {queue.map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-neutral-50 dark:hover:bg-neutral-750/50 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                          {item.ticketCode}
                        </span>
                        <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                          {item.ticketTitle}
                        </span>
                        <span className="font-mono text-[10px] bg-neutral-200 dark:bg-neutral-700 px-1.5 py-0.2 rounded">
                          {item.method} {item.endpoint}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-neutral-400 mt-1">
                        <span>Horodatage : {new Date(item.timestamp).toLocaleTimeString()}</span>
                        <span>Tentatives : {item.retryCount}</span>
                        {item.lastError && (
                          <span className="text-rose-600 dark:text-rose-400 font-medium">
                            Dernière erreur : {item.lastError}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          itsmService.removeFromQueue(item.id);
                          soundEffects.playTick();
                        }}
                        className="p-1.5 text-neutral-400 hover:text-rose-600 rounded-lg cursor-pointer"
                        title="Supprimer de la file"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-6 text-center text-xs text-neutral-400 bg-neutral-50 dark:bg-neutral-850 rounded-xl border border-dashed border-neutral-200 dark:border-neutral-700">
                <CheckCircle2 className="w-6 h-6 text-emerald-500 mx-auto mb-1.5" />
                <span>Aucun ticket en file d'attente hors-ligne. Tous les tickets sont synchronisés avec l'ITSM.</span>
              </div>
            )}
          </div>

          {/* API Request Logs Viewer */}
          <div className="bg-white dark:bg-neutral-800/90 rounded-2xl border border-neutral-200 dark:border-neutral-700 p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-900 dark:text-neutral-100 block">
                  Journal des Requêtes API HTTP (Debugger / JSON Inspector)
                </h4>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Consultez les en-têtes, statuts et réponses JSON de chaque appel envoyé ou reçu :
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    itsmService.clearLogs();
                    soundEffects.playTick();
                  }}
                  className="px-3 py-1.5 text-xs text-neutral-500 hover:text-rose-600 rounded-lg cursor-pointer transition-colors"
                >
                  Effacer les logs
                </button>
              </div>
            </div>

            {/* Filter Bar */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5">
              <div className="flex items-center gap-1 bg-neutral-100 dark:bg-neutral-750 p-1 rounded-xl text-xs font-semibold">
                {(['all', 'errors', 'post', 'get'] as const).map((filter) => (
                  <button
                    key={filter}
                    type="button"
                    onClick={() => {
                      soundEffects.playTick();
                      setLogFilter(filter);
                    }}
                    className={`px-3 py-1 rounded-lg transition-colors cursor-pointer capitalize ${
                      logFilter === filter
                        ? 'bg-white dark:bg-neutral-850 text-indigo-600 dark:text-indigo-400 shadow-xs'
                        : 'text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
                    }`}
                  >
                    {filter === 'all' ? 'Tous les logs' : filter === 'errors' ? 'Erreurs' : filter.toUpperCase()}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={logSearch}
                  onChange={(e) => setLogSearch(e.target.value)}
                  placeholder="Rechercher par URL, code HTTP..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl"
                />
              </div>
            </div>

            {/* Logs Table */}
            <div className="border border-neutral-200 dark:border-neutral-700 rounded-xl overflow-hidden overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-neutral-50 dark:bg-neutral-850 border-b border-neutral-200 dark:border-neutral-700 text-neutral-500 font-bold uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="py-2.5 px-3">Statut</th>
                    <th className="py-2.5 px-3">Méthode</th>
                    <th className="py-2.5 px-3">URL & Chemin</th>
                    <th className="py-2.5 px-3">Origine</th>
                    <th className="py-2.5 px-3">Latence</th>
                    <th className="py-2.5 px-3">Heure</th>
                    <th className="py-2.5 px-3 text-right">Inspecter</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                  {filteredLogs.slice(0, 25).map((log) => {
                    const isOk = log.status >= 200 && log.status < 300;
                    return (
                      <tr
                        key={log.id}
                        onClick={() => setSelectedLog(log)}
                        className="hover:bg-neutral-50 dark:hover:bg-neutral-750/50 cursor-pointer transition-colors"
                      >
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={`font-mono font-bold text-[11px] px-2 py-0.5 rounded-full ${
                              isOk
                                ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                                : 'bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300'
                            }`}
                          >
                            HTTP {log.status || 'ERR'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={`font-mono font-bold text-[11px] px-2 py-0.5 rounded ${
                              log.method === 'POST'
                                ? 'bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300'
                                : log.method === 'PUT'
                                ? 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300'
                                : 'bg-neutral-100 dark:bg-neutral-700 text-neutral-700 dark:text-neutral-300'
                            }`}
                          >
                            {log.method}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-neutral-800 dark:text-neutral-200 truncate max-w-xs">
                          {log.url}
                        </td>
                        <td className="py-2.5 px-3 text-[11px] text-neutral-500 whitespace-nowrap">
                          {log.source}
                          {log.isSimulation && (
                            <span className="ml-1 text-[9px] bg-blue-100 dark:bg-blue-950 text-blue-700 px-1 py-0.2 rounded">
                              Simulé
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-neutral-500 whitespace-nowrap">
                          {log.durationMs}ms
                        </td>
                        <td className="py-2.5 px-3 text-[11px] text-neutral-400 whitespace-nowrap">
                          {new Date(log.timestamp).toLocaleTimeString()}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedLog(log);
                            }}
                            className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
                          >
                            Détails
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {filteredLogs.length === 0 && (
                <div className="p-8 text-center text-xs text-neutral-400">
                  Aucun log disponible pour ce filtre.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Detail Modal for Selected Log Entry */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/70 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-2xl bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-700 shadow-2xl flex flex-col max-h-[90vh] overflow-hidden animate-in zoom-in-95">
            <div className="p-4 bg-neutral-50 dark:bg-neutral-850 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span
                  className={`font-mono font-bold text-xs px-2 py-0.5 rounded ${
                    selectedLog.status >= 200 && selectedLog.status < 300
                      ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                      : 'bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300'
                  }`}
                >
                  HTTP {selectedLog.status}
                </span>
                <span className="font-mono text-xs font-bold text-neutral-900 dark:text-white">
                  {selectedLog.method} {selectedLog.url}
                </span>
              </div>
              <button
                onClick={() => setSelectedLog(null)}
                className="text-neutral-400 hover:text-neutral-600 cursor-pointer font-bold text-sm"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto text-xs">
              <div>
                <span className="font-bold text-neutral-700 dark:text-neutral-300 block mb-1 uppercase tracking-wider text-[10px]">
                  En-têtes de Requête (Request Headers)
                </span>
                <div className="bg-neutral-50 dark:bg-neutral-800 p-2.5 rounded-lg font-mono text-[11px] overflow-x-auto">
                  <pre>{JSON.stringify(selectedLog.requestHeaders, null, 2)}</pre>
                </div>
              </div>

              {selectedLog.requestBody && (
                <div>
                  <span className="font-bold text-neutral-700 dark:text-neutral-300 block mb-1 uppercase tracking-wider text-[10px]">
                    Corps de Requête (Outbound JSON Payload)
                  </span>
                  <div className="bg-black/90 text-emerald-400 p-2.5 rounded-lg font-mono text-[11px] overflow-x-auto max-h-48">
                    <pre>{JSON.stringify(selectedLog.requestBody, null, 2)}</pre>
                  </div>
                </div>
              )}

              {selectedLog.responseBody && (
                <div>
                  <span className="font-bold text-neutral-700 dark:text-neutral-300 block mb-1 uppercase tracking-wider text-[10px]">
                    Corps de Réponse ITSM (Response Body)
                  </span>
                  <div className="bg-neutral-50 dark:bg-neutral-800 p-2.5 rounded-lg font-mono text-[11px] overflow-x-auto max-h-48">
                    <pre>{JSON.stringify(selectedLog.responseBody, null, 2)}</pre>
                  </div>
                </div>
              )}
            </div>

            <div className="p-3 bg-neutral-50 dark:bg-neutral-850 border-t border-neutral-200 dark:border-neutral-800 flex justify-end">
              <button
                onClick={() => setSelectedLog(null)}
                className="px-4 py-1.5 bg-neutral-200 dark:bg-neutral-700 text-neutral-800 dark:text-neutral-200 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
