import { MATERIAL_META, RARITY_META } from '../game/data/catalog';
import type { ExpeditionResultSnapshot, MaterialId } from '../game/types';

interface ResultsModalProps {
  result: ExpeditionResultSnapshot;
  onRetry: () => void;
  onOpenBase: () => void;
}

function formatSec(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function ResultsModal({ result, onRetry, onOpenBase }: ResultsModalProps) {
  const isWin = result.outcome === 'extracted';
  const securedMatEntries = (Object.entries(result.securedMaterials) as Array<[MaterialId, number]>).filter(
    ([, v]) => v > 0
  );

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Resumen de expedición"
        className="w-full max-w-2xl bg-[#0e151e] border border-slate-500/40 rounded-md p-6 shadow-2xl"
      >
        <div className="border-b border-slate-700/60 pb-4 mb-5">
          <div className="text-xs font-medium text-slate-400 mb-1">
            {result.planetName} · {result.zoneName} · {result.difficultyName}
          </div>
          <h2
            className={`font-display text-4xl font-bold uppercase tracking-wide ${
              isWin ? 'text-emerald-400' : 'text-red-400'
            }`}
          >
            {isWin ? 'Extracción completada' : result.outcome === 'aborted' ? 'Expedición abortada' : 'Caída en combate'}
          </h2>
          <p className="text-sm text-slate-300 mt-1">
            {isWin
              ? 'Todo el botín temporal ha sido asegurado en tu inventario permanente.'
              : `Tu equipamiento equipado permanece intacto. Se perdió parte del botín temporal (${result.deathLossPct}% en derrota).`}
          </p>
        </div>

        {/* 3 Core Stat Metrics */}
        <div className="grid grid-cols-3 gap-3 mb-5 tabular-nums">
          <div className="bg-[#131d28] border border-slate-700/50 rounded p-3">
            <div className="text-xs text-slate-400">Tiempo</div>
            <div className="font-display text-2xl font-bold text-slate-100">
              {formatSec(result.timeSec)}
            </div>
          </div>
          <div className="bg-[#131d28] border border-slate-700/50 rounded p-3">
            <div className="text-xs text-slate-400">Puntuación / Récord</div>
            <div className="font-display text-2xl font-bold text-amber-400">
              {result.score} <span className="text-sm text-slate-400">/ {result.bestScore}</span>
            </div>
          </div>
          <div className="bg-[#131d28] border border-slate-700/50 rounded p-3">
            <div className="text-xs text-slate-400">
              {result.bossDefeated ? 'Jefe eliminado' : result.bossHpRemainingPct > 0 ? 'Jefe restante' : 'Objetivos'}
            </div>
            <div className="font-display text-2xl font-bold text-slate-100">
              {result.bossDefeated
                ? '100%'
                : result.bossHpRemainingPct > 0
                  ? `${result.bossHpRemainingPct}%`
                  : `${result.objectivesCompleted}/${result.objectivesTotal}`}
            </div>
          </div>
        </div>

        {/* Secured vs Lost Loot */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6 text-sm">
          <div className="bg-[#111b24] border border-emerald-500/25 rounded p-3.5 space-y-1.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              Botín asegurado
            </div>
            <div className="flex justify-between tabular-nums">
              <span className="text-slate-300">Créditos</span>
              <span className="font-mono text-amber-300">+{result.securedCredits}</span>
            </div>
            <div className="flex justify-between tabular-nums">
              <span className="text-slate-300">Experiencia</span>
              <span className="font-mono text-sky-300">+{result.xpGained}</span>
            </div>
            {securedMatEntries.map(([id, qty]) => (
              <div key={id} className="flex justify-between tabular-nums">
                <span className="text-slate-300">{MATERIAL_META[id].short}</span>
                <span className="font-mono text-slate-100">+{qty}</span>
              </div>
            ))}
            {result.securedItems.length > 0 && (
              <div className="pt-1 border-t border-slate-700/50 text-xs text-slate-300">
                Objetos: {result.securedItems.map((i) => `${i.name} (${RARITY_META[i.rarity].label})`).join(', ')}
              </div>
            )}
          </div>

          <div className="bg-[#171216] border border-slate-700/60 rounded p-3.5 space-y-1.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Resumen de combate
            </div>
            <div className="flex justify-between tabular-nums">
              <span className="text-slate-400">Enemigos eliminados</span>
              <span className="font-mono text-slate-100">{result.enemiesKilled} ({result.elitesKilled} élites)</span>
            </div>
            <div className="flex justify-between tabular-nums">
              <span className="text-slate-400">Daño infligido / recibido</span>
              <span className="font-mono text-slate-100">{result.damageDealt} / {result.damageTaken}</span>
            </div>
            {(result.lostCredits > 0 || result.lostItemsCount > 0) && (
              <div className="pt-1 border-t border-slate-700/50 flex justify-between tabular-nums text-red-300">
                <span>Botín temporal perdido</span>
                <span className="font-mono">-{result.lostCredits} cr · {result.lostItemsCount} obj.</span>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={onOpenBase}
            className="px-5 py-2.5 bg-[#16212e] hover:bg-[#1f2e40] text-slate-100 border border-slate-500/40 font-display text-lg font-semibold uppercase tracking-wider rounded transition-colors"
          >
            Volver a la base
          </button>
          <button
            type="button"
            data-start="true"
            onClick={onRetry}
            className="px-7 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-xl font-bold uppercase tracking-wider rounded transition-colors"
          >
            {isWin ? 'Nueva expedición' : 'Reintentar'}
          </button>
        </div>
      </div>
    </div>
  );
}
