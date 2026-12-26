import type { UpgradeChoice } from '../game/types';

interface LevelUpModalProps {
  choices: UpgradeChoice[];
  level: number;
  onSelect: (choice: UpgradeChoice) => void;
}

export function LevelUpModal({ choices, level, onSelect }: LevelUpModalProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Selección de mejora"
        className="w-full max-w-3xl bg-[#0e151e] border border-slate-500/40 rounded-md p-6 shadow-2xl"
      >
        <div className="flex items-baseline justify-between gap-4 border-b border-slate-700/60 pb-3 mb-5">
          <div>
            <h2 className="font-display text-3xl font-bold tracking-wide text-slate-100 uppercase">
              Nivel {level} alcanzado
            </h2>
            <p className="text-sm text-slate-400">
              Elige una mejora táctica para continuar la expedición.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {choices.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => onSelect(c)}
              className="group text-left bg-[#131d28] hover:bg-[#192635] border border-slate-600/45 hover:border-amber-400 rounded p-4 flex flex-col justify-between transition-colors min-h-[168px]"
            >
              <div>
                <div className="text-xs font-medium text-slate-400 mb-2">
                  {c.tagHint} · Nivel {c.nextLevel}/{c.maxLevel}
                </div>
                <h3
                  className="font-display text-2xl font-bold leading-tight mb-2"
                  style={{ color: c.kind === 'evolucion' ? '#fbbf24' : '#f1f5f9' }}
                >
                  {c.name}
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">{c.description}</p>
              </div>
              <div
                className="mt-4 pt-2 border-t border-slate-700/60 text-xs font-semibold uppercase tracking-wider"
                style={{ color: c.color }}
              >
                {c.kind === 'evolucion' ? 'Evolucionar' : 'Seleccionar'}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
