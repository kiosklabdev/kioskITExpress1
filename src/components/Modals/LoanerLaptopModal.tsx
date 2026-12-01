import React, { useState, useEffect, useRef } from 'react';
import { User, LoanerDevice } from '../../types/kiosk';
import { Laptop, PenTool, RotateCcw, CheckCircle2, X, BatteryCharging } from 'lucide-react';
import { soundEffects } from '../../utils/audio';

interface LoanerLaptopModalProps {
  user: User;
  loaners: LoanerDevice[];
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: {
    loanerTag: string;
    loanerModel: string;
    signatureDataUrl: string;
    expectedReturnDays: number;
    notes: string;
  }) => void;
}

export const LoanerLaptopModal: React.FC<LoanerLaptopModalProps> = ({
  user,
  loaners,
  isOpen,
  onClose,
  onSubmit,
}) => {
  const [selectedLoaner, setSelectedLoaner] = useState<LoanerDevice | null>(null);
  const [manualTag, setManualTag] = useState('');
  const DEFAULT_LOAN_DAYS = 7;
  const [hasSigned, setHasSigned] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawing = useRef(false);

  const availableLoaners = loaners.filter((l) => l.isAvailable);

  useEffect(() => {
    if (isOpen) {
      const defaultLoaner = availableLoaners[0] || null;
      setSelectedLoaner(defaultLoaner);
      setManualTag(defaultLoaner ? defaultLoaner.assetTag : '');
      setHasSigned(false);
      clearSignature();
    }
  }, [isOpen]);

  const clearSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasSigned(false);
  };

  // Quick auto-signature for high-speed counter workflow (<15s)
  const quickAutoSign = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Draw stylized cursive initials
    ctx.beginPath();
    ctx.moveTo(40, 60);
    ctx.bezierCurveTo(60, 20, 80, 20, 90, 65);
    ctx.bezierCurveTo(95, 80, 110, 80, 130, 45);
    ctx.bezierCurveTo(150, 30, 180, 75, 220, 50);
    ctx.stroke();

    ctx.font = '11px sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.fillText(`Émargement certifié : ${user.firstName} ${user.lastName}`, 40, 85);

    setHasSigned(true);
    soundEffects.playTick();
  };

  // Canvas drawing handlers (mouse & touch)
  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    isDrawing.current = true;
    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    ctx.beginPath();
    ctx.moveTo(clientX - rect.left, clientY - rect.top);
    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    setHasSigned(true);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    ctx.lineTo(clientX - rect.left, clientY - rect.top);
    ctx.stroke();
  };

  const stopDrawing = () => {
    isDrawing.current = false;
  };

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalTag = manualTag.trim() || selectedLoaner?.assetTag || 'PRET-LAP-01';
    const finalModel = selectedLoaner?.model || 'PC de prêt standard Kiosque';
    const canvas = canvasRef.current;
    const signatureDataUrl = canvas ? canvas.toDataURL() : '';

    soundEffects.playScanBeep();
    onSubmit({
      loanerTag: finalTag,
      loanerModel: finalModel,
      signatureDataUrl,
      expectedReturnDays: DEFAULT_LOAN_DAYS,
      notes: `Prêt émargé par ${user.firstName} ${user.lastName}. Durée prévue : ${DEFAULT_LOAN_DAYS} jours.`,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="w-full max-w-xl bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200 dark:border-neutral-700 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 bg-violet-50/50 dark:bg-violet-950/20">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-violet-500/10 text-violet-600 dark:text-violet-400 flex items-center justify-center">
              <Laptop className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-neutral-900 dark:text-neutral-50 text-base">
                Prêt PC Portable · Scan Asset & Émargement
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Mise à disposition pour {user.firstName} {user.lastName} ({user.department})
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
          {/* Asset selection & scan tag */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 mb-1.5">
              Tag Asset du PC de prêt (Scanner ou choisir en stock)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={manualTag}
                onChange={(e) => setManualTag(e.target.value)}
                placeholder="Ex: PRET-LAP-01"
                className="flex-1 px-4 py-2.5 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl font-mono text-sm text-neutral-900 dark:text-neutral-100 font-semibold focus:outline-none focus:border-violet-500"
              />
              <button
                type="button"
                onClick={() => {
                  const random = availableLoaners[Math.floor(Math.random() * availableLoaners.length)];
                  if (random) {
                    setSelectedLoaner(random);
                    setManualTag(random.assetTag);
                    soundEffects.playScanBeep();
                  }
                }}
                className="px-3.5 py-2 text-xs font-medium bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-300 rounded-xl border border-neutral-200 dark:border-neutral-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                Scan tag douchette
              </button>
            </div>
          </div>

          {/* Available stock quick list */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
              Machines prêtes en stock Kiosque :
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {availableLoaners.map((loaner) => (
                <button
                  key={loaner.id}
                  type="button"
                  onClick={() => {
                    setSelectedLoaner(loaner);
                    setManualTag(loaner.assetTag);
                    soundEffects.playTick();
                  }}
                  className={`text-left p-2.5 rounded-xl border text-xs transition-all cursor-pointer ${
                    manualTag === loaner.assetTag
                      ? 'border-violet-500 bg-violet-50/80 dark:bg-violet-950/40 text-violet-950 dark:text-violet-100 font-semibold'
                      : 'border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] text-violet-600 dark:text-violet-400">
                      {loaner.assetTag}
                    </span>
                    <span className="text-[10px] text-emerald-600 flex items-center gap-1">
                      <BatteryCharging className="w-3 h-3" />
                      {loaner.batteryHealth}
                    </span>
                  </div>
                  <div className="truncate text-xs font-medium mt-0.5">{loaner.model}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Signature Canvas Pad */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5">
                <PenTool className="w-3.5 h-3.5 text-violet-500" />
                <span>Émargement / Signature de l'utilisateur</span>
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={quickAutoSign}
                  className="text-xs font-semibold text-violet-600 dark:text-violet-400 hover:underline cursor-pointer"
                >
                  Signature rapide (1-clic)
                </button>
                <button
                  type="button"
                  onClick={clearSignature}
                  title="Effacer la signature"
                  className="p-1 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="relative border-2 border-dashed border-neutral-300 dark:border-neutral-700 rounded-xl bg-neutral-50 dark:bg-neutral-950 overflow-hidden touch-none">
              <canvas
                ref={canvasRef}
                width={500}
                height={110}
                onMouseDown={startDrawing}
                onMouseMove={draw}
                onMouseUp={stopDrawing}
                onMouseLeave={stopDrawing}
                onTouchStart={startDrawing}
                onTouchMove={draw}
                onTouchEnd={stopDrawing}
                className="w-full h-[110px] cursor-crosshair block"
              />
              {!hasSigned && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none text-xs text-neutral-400 dark:text-neutral-600 font-medium">
                  Signer ici au doigt ou à la souris
                </div>
              )}
            </div>
          </div>

          {/* Footer actions */}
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
              className="flex items-center gap-2 px-5 py-2.5 bg-violet-600 hover:bg-violet-700 active:bg-violet-800 text-white font-semibold text-xs rounded-xl shadow-sm transition-all cursor-pointer active:scale-[0.98]"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Valider le prêt & Clôturer [Entrée]</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
