import { Pause, Volume2, VolumeX, ArrowLeftRight, Radio, Maximize2 } from 'lucide-react';
import { useRef } from 'react';
import type { HudSnapshot } from '../game/types';
import { toggleFullscreen } from '../utils/fullscreen';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  showTouchControls: boolean;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onTriggerSkill: (slot: number) => void;
  onSwitchWeapon: () => void;
  onRequestExtraction: () => void;
  onJoystickMove: (kind: 'move' | 'aim', x: number, y: number, active: boolean) => void;
}

function VirtualJoystick({
  label,
  accent,
  onChange,
}: {
  label: string;
  accent: string;
  onChange: (x: number, y: number, active: boolean) => void;
}) {
  const baseRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const pointerIdRef = useRef<number | null>(null);

  const updateKnob = (clientX: number, clientY: number) => {
    const base = baseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    if (knobRef.current) {
      knobRef.current.style.transform = `translate(${dx}px, ${dy}px)`;
    }
    onChange(dx / maxR, dy / maxR, true);
  };

  const reset = () => {
    pointerIdRef.current = null;
    if (knobRef.current) {
      knobRef.current.style.transform = 'translate(0px, 0px)';
    }
    onChange(0, 0, false);
  };

  return (
    <div
      ref={baseRef}
      aria-label={label}
      className="relative w-28 h-28 rounded-full border border-slate-400/35 bg-[#0c121a]/60 touch-none flex items-center justify-center pointer-events-auto"
      onPointerDown={(e) => {
        e.stopPropagation();
        pointerIdRef.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        updateKnob(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        updateKnob(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        reset();
      }}
      onPointerCancel={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        reset();
      }}
    >
      <div
        ref={knobRef}
        className="w-11 h-11 rounded-full border-2 pointer-events-none transition-transform duration-75"
        style={{
          backgroundColor: 'rgba(15, 23, 34, 0.85)',
          borderColor: accent,
        }}
      />
      <span className="absolute -bottom-5 text-[10px] font-medium tracking-wider uppercase text-slate-300/80 pointer-events-none">
        {label}
      </span>
    </div>
  );
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function GameHud({
  hud,
  muted,
  showTouchControls,
  onToggleMute,
  onTogglePause,
  onTriggerSkill,
  onSwitchWeapon,
  onRequestExtraction,
  onJoystickMove,
}: GameHudProps) {
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const rallyPct = Math.max(hpPct, Math.min(100, (hud.rallyHp / Math.max(1, hud.maxHp)) * 100));
  const shieldPct = hud.maxShield > 0 ? Math.max(0, Math.min(100, (hud.shield / hud.maxShield) * 100)) : 0;
  const xpPct = Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpToNext)) * 100));

  return (
    <div className="fixed inset-0 pointer-events-none z-20 flex flex-col justify-between p-3 sm:p-4">
      {/* Top XP razor bar across viewport */}
      <div className="fixed top-0 left-0 right-0 h-1 bg-slate-900/90 pointer-events-none">
        <div
          className="h-full bg-sky-400 transition-transform duration-150 origin-left"
          style={{ transform: `scaleX(${xpPct / 100})` }}
        />
      </div>

      {/* Top Row: Left Cluster (Vitality + Level + Objectives) & Right Cluster (Timer + Utility Buttons) */}
      <div className="flex items-start justify-between gap-4 pt-1">
        {/* Cluster 1: Vitality & Objectives */}
        <div className="flex flex-col gap-2 max-w-[260px] sm:max-w-[300px]">
          <div className="bg-[#0c121a]/88 border border-slate-400/20 rounded px-3 py-2 shadow-md">
            <div className="flex items-baseline justify-between gap-4 mb-1">
              <div className="flex items-baseline gap-2">
                <span className="font-display text-2xl leading-none font-bold text-slate-100 tabular-nums exodus-stroke-text">
                  {hud.hp}
                </span>
                <span className="text-[11px] font-medium text-slate-400 tabular-nums">
                  / {hud.maxHp} PV
                </span>
              </div>
              <span className="font-mono text-xs font-semibold text-amber-400 tabular-nums">
                NV {hud.level}
              </span>
            </div>

            {/* Health bar with delayed trailing damage rally bar */}
            <div className="relative h-2.5 bg-slate-900 rounded-sm overflow-hidden mb-1">
              <div
                className="absolute inset-y-0 left-0 bg-amber-300/65 transition-all duration-200"
                style={{ width: `${rallyPct}%` }}
              />
              <div
                className={`absolute inset-y-0 left-0 transition-all duration-100 ${
                  hud.lowHp ? 'bg-red-500' : 'bg-emerald-500'
                }`}
                style={{ width: `${hpPct}%` }}
              />
            </div>

            {/* Shield bar */}
            {hud.maxShield > 0 && (
              <div className="relative h-1.5 bg-slate-900 rounded-sm overflow-hidden">
                <div
                  className="h-full bg-sky-400 transition-all duration-100"
                  style={{ width: `${shieldPct}%` }}
                />
              </div>
            )}
          </div>

          {/* Compact Objective list */}
          <div className="bg-[#0c121a]/80 border border-slate-400/15 rounded px-2.5 py-1.5 text-[11px] text-slate-300 space-y-0.5">
            {hud.objectives.map((obj) => (
              <div key={obj.id} className="flex items-center justify-between gap-3">
                <span className={obj.completed ? 'line-through text-emerald-400' : 'text-slate-200'}>
                  {obj.label}
                </span>
                <span className={`font-mono tabular-nums ${obj.completed ? 'text-emerald-400' : 'text-slate-400'}`}>
                  {obj.current}/{obj.target}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Center Top: Boss Bar or Active Event / Danger Alert */}
        <div className="flex-1 flex flex-col items-center gap-1.5 max-w-md mx-auto">
          {hud.boss && (
            <div className="w-full bg-[#120d12]/90 border border-red-500/50 rounded px-3 py-1.5 shadow-lg">
              <div className="flex items-baseline justify-between gap-2 mb-1">
                <span className="font-display text-base font-bold tracking-wide text-red-100">
                  {hud.boss.name}
                </span>
                <span className="font-mono text-[11px] text-amber-400 tabular-nums">
                  Fase {hud.boss.phase} · {Math.round((hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100)}%
                </span>
              </div>
              <div className="h-2 bg-slate-900 rounded-sm overflow-hidden">
                <div
                  className="h-full bg-red-500 transition-all duration-100"
                  style={{ width: `${Math.max(0, (hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100)}%` }}
                />
              </div>
            </div>
          )}

          {hud.activeEvent && (
            <div className="bg-[#0c121a]/88 border border-amber-500/45 rounded px-3 py-1 text-xs text-amber-200 tabular-nums">
              {hud.activeEvent.label} · {Math.round(hud.activeEvent.progressPct)}%
            </div>
          )}

          {hud.dangerAlert && (
            <div className="bg-[#18110b]/92 border border-amber-500/60 rounded px-3.5 py-1 text-xs font-medium text-amber-200 tracking-wide">
              {hud.dangerAlert}
            </div>
          )}
        </div>

        {/* Cluster 2: Match Counters & Utility Icons (Minimap sits directly underneath on canvas) */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <div className="hidden sm:flex items-center gap-3 bg-[#0c121a]/86 border border-slate-400/20 rounded px-3 py-1.5 text-xs tabular-nums">
            <span className="font-mono font-semibold text-slate-100">{formatTime(hud.elapsedSec)}</span>
            <span className="text-slate-600">·</span>
            <span className="text-slate-300">Bajas <strong className="text-white font-mono">{hud.kills}</strong></span>
            <span className="text-slate-600">·</span>
            <span className="text-amber-400 font-mono">+{hud.tempCredits} cr</span>
          </div>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Alternar pantalla completa"
            onClick={(e) => {
              e.currentTarget.blur();
              void toggleFullscreen();
            }}
            className="w-9 h-9 bg-[#0c121a]/88 hover:bg-slate-800 border border-slate-400/25 rounded flex items-center justify-center text-slate-200"
            title="Pantalla completa"
          >
            <Maximize2 className="w-4 h-4 text-amber-400" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="w-9 h-9 bg-[#0c121a]/88 hover:bg-slate-800 border border-slate-400/25 rounded flex items-center justify-center text-slate-200"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Pausar expedición"
            onClick={(e) => {
              e.currentTarget.blur();
              onTogglePause();
            }}
            className="w-9 h-9 bg-[#0c121a]/88 hover:bg-slate-800 border border-slate-400/25 rounded flex items-center justify-center text-slate-200"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Bottom Row: Weapon/Skills & Optional Dual Touch Joysticks */}
      <div className="flex items-end justify-between gap-3">
        {/* Left: Touch Move Joystick OR Weapon/Ammo compact card */}
        <div className="flex items-end gap-4">
          {showTouchControls && (
            <div className="pb-5 pl-2">
              <VirtualJoystick
                label="Mover"
                accent="#38bdf8"
                onChange={(x, y, active) => onJoystickMove('move', x, y, active)}
              />
            </div>
          )}

          <div className="pointer-events-auto bg-[#0c121a]/88 border border-slate-400/22 rounded px-3 py-2 flex items-center gap-3">
            <div>
              <div className="text-[11px] font-medium text-slate-300 truncate max-w-[150px]">
                {hud.weaponName}
              </div>
              <div className="flex items-baseline gap-1.5 font-mono tabular-nums">
                <span className="font-display text-2xl leading-none font-bold text-slate-100">
                  {hud.reloading ? 'REC' : hud.ammo}
                </span>
                <span className="text-xs text-slate-400">/ {hud.maxAmmo}</span>
              </div>
            </div>
            <button
              type="button"
              tabIndex={-1}
              aria-label={`Cambiar a ${hud.secondaryName}`}
              onClick={(e) => {
                e.currentTarget.blur();
                onSwitchWeapon();
              }}
              className="w-9 h-9 bg-slate-800/90 hover:bg-slate-700 border border-slate-500/35 rounded flex items-center justify-center text-slate-200"
              title="Cambiar arma [F]"
            >
              <ArrowLeftRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Center/Bottom: Active Skills & Extraction CTA */}
        <div className="flex items-end gap-2 pointer-events-auto">
          {hud.extraction.available && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onRequestExtraction();
              }}
              className="h-12 px-4 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded font-display text-base font-bold tracking-wide uppercase flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Radio className="w-4 h-4" />
              {hud.extraction.active
                ? `Extracción ${hud.extraction.progressPct.toFixed(0)}%`
                : `Extraer · ${hud.extraction.distanceMeters}m`}
            </button>
          )}

          {hud.activeSkills.map((skill) => {
            const ready = skill.cooldownRemaining <= 0;
            const cdPct = Math.min(100, (skill.cooldownRemaining / Math.max(0.1, skill.cooldownMax)) * 100);
            return (
              <button
                key={skill.id}
                type="button"
                tabIndex={-1}
                aria-label={`${skill.name} [${skill.keyLabel}]`}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onTriggerSkill(skill.slot);
                }}
                className="relative w-14 h-14 sm:w-16 sm:h-16 bg-[#0c121a]/92 border rounded overflow-hidden flex flex-col items-center justify-center text-center px-1 transition-transform active:scale-95"
                style={{
                  borderColor: ready ? skill.color : 'rgba(148,163,184,0.22)',
                }}
              >
                {!ready && (
                  <div
                    className="absolute inset-x-0 bottom-0 bg-slate-950/75"
                    style={{ height: `${cdPct}%` }}
                  />
                )}
                <span className="relative z-10 font-mono text-[10px] font-bold text-slate-400">
                  [{skill.keyLabel}]
                </span>
                <span className="relative z-10 font-display text-[11px] leading-tight font-semibold text-slate-100 line-clamp-2">
                  {ready ? skill.name.split(' ')[0] : skill.cooldownRemaining.toFixed(1)}
                </span>
                <span className="relative z-10 text-[9px] text-amber-400 tabular-nums">
                  {skill.evolved ? 'EVO' : `N${skill.level}`}
                </span>
              </button>
            );
          })}
        </div>

        {/* Right: Touch Aim Joystick */}
        {showTouchControls ? (
          <div className="pb-5 pr-2">
            <VirtualJoystick
              label="Apuntar"
              accent="#f59e0b"
              onChange={(x, y, active) => onJoystickMove('aim', x, y, active)}
            />
          </div>
        ) : (
          <div className="hidden sm:block text-right text-[11px] text-slate-400/90 tabular-nums bg-[#0c121a]/75 border border-slate-400/15 rounded px-2.5 py-1">
            Amenaza {hud.intensityLabel} · Activos {hud.activeEnemies}
          </div>
        )}
      </div>
    </div>
  );
}
