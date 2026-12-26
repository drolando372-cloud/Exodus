import { Maximize2 } from 'lucide-react';
import { TITLE_BG_IMAGE } from '../game/data/catalog';
import { enterImmersiveFullscreenLandscape, toggleFullscreen } from '../utils/fullscreen';

interface TitleScreenProps {
  onStart: () => void;
  onOpenBase: () => void;
  planetName: string;
  zoneName: string;
  difficultyName: string;
  playerLevel: number;
  highScore: number;
}

export function TitleScreen({
  onStart,
  onOpenBase,
  planetName,
  zoneName,
  difficultyName,
  playerLevel,
  highScore,
}: TitleScreenProps) {
  const handleStart = () => {
    void enterImmersiveFullscreenLandscape();
    onStart();
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0a0f14] flex flex-col justify-between">
      {/* Atmospheric Lunar Key-Art Backdrop */}
      <img
        src={TITLE_BG_IMAGE}
        alt="Instalación lunar abandonada de EXODUS"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-right select-none pointer-events-none"
      />
      {/* Measured contrast scrim preserving soldier silhouette on right while calming left third */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(95deg, rgba(7,11,16,0.92) 0%, rgba(7,11,16,0.72) 42%, rgba(7,11,16,0.22) 78%, rgba(7,11,16,0.45) 100%)',
        }}
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(7,11,16,0.35) 0%, rgba(7,11,16,0) 35%, rgba(7,11,16,0.78) 100%)',
        }}
      />

      {/* Top bar with Pantalla Completa CTA */}
      <div className="relative z-10 flex items-center justify-end px-6 pt-3">
        <button
          type="button"
          onClick={() => void toggleFullscreen()}
          aria-label="Alternar pantalla completa horizontal"
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded bg-[#121a24]/85 hover:bg-[#1a2533] border border-slate-500/40 text-xs font-semibold uppercase tracking-wider text-slate-200 transition-colors shadow-md"
        >
          <Maximize2 className="w-3.5 h-3.5 text-amber-400" />
          <span>Pantalla Completa</span>
        </button>
      </div>

      {/* Asymmetric left-anchored Title Lockup over calm negative space */}
      <main className="relative z-10 px-8 sm:px-14 lg:px-20 max-w-2xl">
        {/* Custom inline SVG EXODUS wordmark emblem */}
        <div className="mb-5">
          <svg
            viewBox="0 0 420 96"
            className="w-72 sm:w-96 md:w-[420px] h-auto"
            role="img"
            aria-label="EXODUS"
          >
            {/* Tactical chevron crest */}
            <polygon points="0,12 22,48 0,84 14,84 36,48 14,12" fill="#f59e0b" />
            <rect x="40" y="16" width="3" height="64" fill="rgba(226,232,240,0.28)" />
            <text
              x="58"
              y="69"
              fill="#f1f5f9"
              fontFamily="'Barlow Condensed', sans-serif"
              fontWeight="700"
              fontSize="74"
              letterSpacing="12"
            >
              EXODUS
            </text>
            <line x1="58" y1="82" x2="386" y2="82" stroke="rgba(245,158,11,0.65)" strokeWidth="2" />
            <line x1="386" y1="82" x2="404" y2="68" stroke="rgba(245,158,11,0.65)" strokeWidth="2" />
          </svg>
        </div>

        <p className="text-slate-300 text-base sm:text-lg leading-relaxed max-w-md mb-2">
          Supervivencia táctica contra hordas alienígenas. Asegura el botín o arriesga la expedición.
        </p>

        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-slate-400 tabular-nums mb-8">
          <span>{planetName}</span>
          <span aria-hidden="true">·</span>
          <span>{zoneName}</span>
          <span aria-hidden="true">·</span>
          <span>{difficultyName}</span>
          <span aria-hidden="true">·</span>
          <span>Nivel {playerLevel}</span>
          {highScore > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>Récord {highScore}</span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            data-start="true"
            onClick={handleStart}
            className="px-9 py-3.5 bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-display text-2xl font-bold tracking-wider uppercase rounded transition-all whitespace-nowrap shrink-0 shadow-[0_6px_24px_rgba(245,158,11,0.3)]"
          >
            Jugar
          </button>

          <button
            type="button"
            onClick={onOpenBase}
            className="px-6 py-3.5 bg-[#121a24]/90 hover:bg-[#1a2533] text-slate-100 border border-slate-500/40 font-display text-xl font-semibold tracking-wider uppercase rounded transition-colors whitespace-nowrap shrink-0"
          >
            Base y equipo
          </button>
        </div>
      </main>

      {/* Flat borderless inline control hint */}
      <footer className="relative z-10 px-8 sm:px-14 lg:px-20 pb-6 text-xs sm:text-sm text-slate-400 tracking-wide">
        WASD mover · Ratón apuntar · Q / E / R habilidades · F cambiar arma · X extraer · Esc pausa · Doble joystick táctil
      </footer>
    </div>
  );
}
