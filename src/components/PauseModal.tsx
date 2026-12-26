interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onAbortToBase: () => void;
  onTitle: () => void;
  deathLossPct: number;
}

export function PauseModal({
  onResume,
  onRestart,
  onAbortToBase,
  onTitle,
  deathLossPct,
}: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Expedición en pausa"
        className="w-full max-w-md bg-[#0e151e] border border-slate-500/40 rounded-md p-6 shadow-2xl"
      >
        <h2 className="font-display text-3xl font-bold tracking-wide uppercase text-slate-100 mb-1">
          Pausa
        </h2>
        <p className="text-sm text-slate-400 mb-6">
          Abortar antes de extraer pierde el botín temporal no asegurado. Al morir se pierde el {deathLossPct}% temporal.
        </p>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-xl font-bold tracking-wider uppercase rounded transition-colors"
          >
            Reanudar
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 bg-[#16212e] hover:bg-[#1f2e40] text-slate-100 border border-slate-600/45 font-display text-lg font-semibold tracking-wider uppercase rounded transition-colors"
          >
            Reiniciar expedición
          </button>
          <button
            type="button"
            onClick={onAbortToBase}
            className="w-full py-2.5 bg-[#16212e] hover:bg-red-950/60 text-red-200 border border-red-500/35 font-display text-lg font-semibold tracking-wider uppercase rounded transition-colors"
          >
            Abortar y volver a la base
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="w-full py-2 text-sm text-slate-400 hover:text-slate-200 transition-colors"
          >
            Ir al título
          </button>
        </div>
      </div>
    </div>
  );
}
