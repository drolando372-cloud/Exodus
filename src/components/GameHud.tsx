import {
  Pause,
  Volume2,
  VolumeX,
  ArrowLeftRight,
  Radio,
  Maximize2,
  Crosshair,
  Move,
  Bomb,
  Zap,
  Shield,
  Sparkles,
} from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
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

interface StickState {
  active: boolean;
  originX: number;
  originY: number;
  knobX: number;
  knobY: number;
}

function getSkillIcon(id: string) {
  if (id.includes('granada') || id.includes('explosion')) return <Bomb className="w-5 h-5" />;
  if (id.includes('pulso') || id.includes('electr')) return <Zap className="w-5 h-5" />;
  if (id.includes('escudo') || id.includes('curacion')) return <Shield className="w-5 h-5" />;
  return <Sparkles className="w-5 h-5" />;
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

  // Floating Joysticks State
  const [leftStick, setLeftStick] = useState<StickState>({
    active: false,
    originX: 0,
    originY: 0,
    knobX: 0,
    knobY: 0,
  });
  const [rightStick, setRightStick] = useState<StickState>({
    active: false,
    originX: 0,
    originY: 0,
    knobX: 0,
    knobY: 0,
  });

  const leftPointerIdRef = useRef<number | null>(null);
  const rightPointerIdRef = useRef<number | null>(null);
  const leftOriginRef = useRef({ x: 0, y: 0 });
  const rightOriginRef = useRef({ x: 0, y: 0 });

  const maxR = 54;

  // Cleanup on unmount or blur
  useEffect(() => {
    const handleClear = () => {
      leftPointerIdRef.current = null;
      rightPointerIdRef.current = null;
      setLeftStick({ active: false, originX: 0, originY: 0, knobX: 0, knobY: 0 });
      setRightStick({ active: false, originX: 0, originY: 0, knobX: 0, knobY: 0 });
      onJoystickMove('move', 0, 0, false);
      onJoystickMove('aim', 0, 0, false);
    };
    window.addEventListener('blur', handleClear);
    return () => window.removeEventListener('blur', handleClear);
  }, [onJoystickMove]);

  // Touch Movement Zone Handlers (Left Screen Half)
  const handleLeftDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (leftPointerIdRef.current !== null) return;
    leftPointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    leftOriginRef.current = { x: e.clientX, y: e.clientY };
    setLeftStick({
      active: true,
      originX: e.clientX,
      originY: e.clientY,
      knobX: 0,
      knobY: 0,
    });
  };

  const handleLeftMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== leftPointerIdRef.current) return;
    const origin = leftOriginRef.current;
    let dx = e.clientX - origin.x;
    let dy = e.clientY - origin.y;
    const dist = Math.hypot(dx, dy);

    // Dynamic origin glide: if thumb wanders far away, glide the origin so joystick doesn't stretch infinitely
    if (dist > maxR * 1.35) {
      const excess = dist - maxR * 1.35;
      const angle = Math.atan2(dy, dx);
      origin.x += Math.cos(angle) * excess * 0.4;
      origin.y += Math.sin(angle) * excess * 0.4;
      dx = e.clientX - origin.x;
      dy = e.clientY - origin.y;
    }

    const clampedDist = Math.min(maxR, Math.hypot(dx, dy));
    const angle = Math.atan2(dy, dx);
    const knobX = Math.cos(angle) * clampedDist;
    const knobY = Math.sin(angle) * clampedDist;

    setLeftStick({
      active: true,
      originX: origin.x,
      originY: origin.y,
      knobX,
      knobY,
    });

    onJoystickMove('move', knobX / maxR, knobY / maxR, true);
  };

  const handleLeftUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== leftPointerIdRef.current) return;
    leftPointerIdRef.current = null;
    setLeftStick({ active: false, originX: 0, originY: 0, knobX: 0, knobY: 0 });
    onJoystickMove('move', 0, 0, false);
  };

  // Touch Aim & Fire Zone Handlers (Right Screen Half)
  const handleRightDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (rightPointerIdRef.current !== null) return;
    rightPointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    rightOriginRef.current = { x: e.clientX, y: e.clientY };
    setRightStick({
      active: true,
      originX: e.clientX,
      originY: e.clientY,
      knobX: 0,
      knobY: 0,
    });
  };

  const handleRightMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== rightPointerIdRef.current) return;
    const origin = rightOriginRef.current;
    let dx = e.clientX - origin.x;
    let dy = e.clientY - origin.y;
    const dist = Math.hypot(dx, dy);

    if (dist > maxR * 1.35) {
      const excess = dist - maxR * 1.35;
      const angle = Math.atan2(dy, dx);
      origin.x += Math.cos(angle) * excess * 0.4;
      origin.y += Math.sin(angle) * excess * 0.4;
      dx = e.clientX - origin.x;
      dy = e.clientY - origin.y;
    }

    const clampedDist = Math.min(maxR, Math.hypot(dx, dy));
    const angle = Math.atan2(dy, dx);
    const knobX = Math.cos(angle) * clampedDist;
    const knobY = Math.sin(angle) * clampedDist;

    setRightStick({
      active: true,
      originX: origin.x,
      originY: origin.y,
      knobX,
      knobY,
    });

    // Twin-stick fire: aims and fires weapon when deflected past small deadzone (10px)
    if (clampedDist >= 10) {
      onJoystickMove('aim', knobX / maxR, knobY / maxR, true);
    } else {
      onJoystickMove('aim', 0, 0, false);
    }
  };

  const handleRightUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== rightPointerIdRef.current) return;
    rightPointerIdRef.current = null;
    setRightStick({ active: false, originX: 0, originY: 0, knobX: 0, knobY: 0 });
    onJoystickMove('aim', 0, 0, false);
  };

  const rightAimAngle = Math.atan2(rightStick.knobY, rightStick.knobX);

  return (
    <div className="fixed inset-0 pointer-events-none z-20 flex flex-col justify-between p-3 sm:p-4 select-none touch-none">
      {/* Top XP razor bar across viewport */}
      <div className="fixed top-0 left-0 right-0 h-1 bg-slate-900/90 pointer-events-none">
        <div
          className="h-full bg-sky-400 transition-transform duration-150 origin-left"
          style={{ transform: `scaleX(${xpPct / 100})` }}
        />
      </div>

      {/* Top Row: Left Cluster (Vitality + Level + Objectives) & Right Cluster (Timer + Utility Buttons) */}
      <div className="flex items-start justify-between gap-4 pt-1 z-30">
        {/* Cluster 1: Vitality & Objectives */}
        <div className="flex flex-col gap-2 max-w-[260px] sm:max-w-[300px] pointer-events-auto">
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
          <div className="bg-[#0c121a]/80 border border-slate-400/15 rounded px-2.5 py-1.5 text-[11px] text-slate-300 space-y-0.5 max-w-[210px] sm:max-w-none">
            {showTouchControls ? (
              // 1-line compact summary in mobile touch mode to keep vertical space completely free
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-200 truncate">
                  {hud.objectives.find((o) => !o.completed)?.label ?? 'Objetivos completados'}
                </span>
                <span className="font-mono tabular-nums text-amber-400 text-[10px] shrink-0">
                  {hud.objectives.filter((o) => o.completed).length}/{hud.objectives.length}
                </span>
              </div>
            ) : (
              hud.objectives.map((obj) => (
                <div key={obj.id} className="flex items-center justify-between gap-3">
                  <span className={obj.completed ? 'line-through text-emerald-400' : 'text-slate-200'}>
                    {obj.label}
                  </span>
                  <span className={`font-mono tabular-nums ${obj.completed ? 'text-emerald-400' : 'text-slate-400'}`}>
                    {obj.current}/{obj.target}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Center Top: Boss Bar or Active Event / Danger Alert */}
        <div className="flex-1 flex flex-col items-center gap-1.5 max-w-md mx-auto pointer-events-auto">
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

          {/* Extraction Alert Button */}
          {hud.extraction.available && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.stopPropagation();
                e.currentTarget.blur();
                onRequestExtraction();
              }}
              className="mt-1 h-10 px-4 bg-amber-500 hover:bg-amber-400 active:scale-95 text-slate-950 rounded-full font-display text-xs sm:text-sm font-bold tracking-wider uppercase flex items-center gap-2 shadow-lg shadow-amber-500/30 animate-pulse border-2 border-amber-300"
            >
              <Radio className="w-4 h-4 animate-spin" />
              {hud.extraction.active
                ? `Extracción: ${hud.extraction.progressPct.toFixed(0)}%`
                : `¡Zona de Extracción! (${hud.extraction.distanceMeters}m)`}
            </button>
          )}
        </div>

        {/* Cluster 2: Match Counters & Utility Icons */}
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

      {/* DUAL FLOATING TOUCH CONTROLS */}
      {showTouchControls && (
        <>
          {/* Left Touch Screen Half: Movement Floating Joystick Zone */}
          <div
            className="absolute left-0 top-16 bottom-0 w-[45%] pointer-events-auto touch-none z-10"
            onPointerDown={handleLeftDown}
            onPointerMove={handleLeftMove}
            onPointerUp={handleLeftUp}
            onPointerCancel={handleLeftUp}
          >
            {leftStick.active ? (
              <div
                className="fixed pointer-events-none rounded-full flex items-center justify-center border-2 border-sky-400/40 bg-slate-950/70 shadow-lg shadow-sky-500/25"
                style={{
                  width: `${maxR * 2}px`,
                  height: `${maxR * 2}px`,
                  left: `${leftStick.originX - maxR}px`,
                  top: `${leftStick.originY - maxR}px`,
                  transform: 'translate3d(0,0,0)',
                }}
              >
                <div className="absolute inset-2 rounded-full border border-dashed border-sky-400/20" />
                <div className="w-2 h-2 rounded-full bg-sky-400/40" />
                <div
                  className="absolute w-12 h-12 rounded-full bg-sky-500/85 border-2 border-sky-200 shadow-md flex items-center justify-center"
                  style={{
                    transform: `translate3d(${leftStick.knobX}px, ${leftStick.knobY}px, 0)`,
                  }}
                >
                  <Move className="w-5 h-5 text-white" />
                </div>
              </div>
            ) : (
              <div className="absolute left-7 bottom-6 pointer-events-none flex flex-col items-center opacity-60">
                <div className="w-24 h-24 rounded-full border-2 border-dashed border-sky-400/35 bg-[#0c121a]/40 flex items-center justify-center">
                  <div className="w-10 h-10 rounded-full border border-sky-400/50 bg-sky-500/20 flex items-center justify-center">
                    <Move className="w-5 h-5 text-sky-400" />
                  </div>
                </div>
                <span className="mt-1 text-[9px] font-semibold tracking-wider text-sky-300 uppercase">
                  Mover (Toca aquí o en la pantalla)
                </span>
              </div>
            )}
          </div>

          {/* Right Touch Screen Half: Aim & Fire Floating Joystick Zone */}
          <div
            className="absolute right-0 top-16 bottom-0 w-[45%] pointer-events-auto touch-none z-10"
            onPointerDown={handleRightDown}
            onPointerMove={handleRightMove}
            onPointerUp={handleRightUp}
            onPointerCancel={handleRightUp}
          >
            {rightStick.active ? (
              <div
                className="fixed pointer-events-none rounded-full flex items-center justify-center border-2 border-amber-400/50 bg-slate-950/70 shadow-lg shadow-amber-500/30"
                style={{
                  width: `${maxR * 2}px`,
                  height: `${maxR * 2}px`,
                  left: `${rightStick.originX - maxR}px`,
                  top: `${rightStick.originY - maxR}px`,
                  transform: 'translate3d(0,0,0)',
                }}
              >
                {Math.hypot(rightStick.knobX, rightStick.knobY) >= 8 && (
                  <div
                    className="absolute h-0.5 bg-gradient-to-r from-amber-400 to-amber-200/20 origin-left"
                    style={{
                      width: '150px',
                      left: '50%',
                      top: '50%',
                      transform: `rotate(${rightAimAngle}rad)`,
                    }}
                  />
                )}
                <div className="absolute inset-2 rounded-full border border-dashed border-amber-400/25" />
                <div className="w-2 h-2 rounded-full bg-amber-400/40" />
                <div
                  className="absolute w-12 h-12 rounded-full bg-amber-500/90 border-2 border-amber-200 shadow-md flex items-center justify-center"
                  style={{
                    transform: `translate3d(${rightStick.knobX}px, ${rightStick.knobY}px, 0)`,
                  }}
                >
                  <Crosshair className="w-5 h-5 text-slate-950 font-bold" />
                </div>
              </div>
            ) : (
              <div className="absolute right-7 bottom-6 pointer-events-none flex flex-col items-center opacity-60">
                <div className="w-24 h-24 rounded-full border-2 border-dashed border-amber-400/35 bg-[#0c121a]/40 flex items-center justify-center">
                  <div className="w-10 h-10 rounded-full border border-amber-400/50 bg-amber-500/20 flex items-center justify-center">
                    <Crosshair className="w-5 h-5 text-amber-400" />
                  </div>
                </div>
                <span className="mt-1 text-[9px] font-semibold tracking-wider text-amber-300 uppercase">
                  Apuntar y Disparar (Arrastra)
                </span>
              </div>
            )}
          </div>

          {/* LEFT-HAND QUICK TRIGGER (DISPARADOR RÁPIDO IZQUIERDO) */}
          {/* Ergonomically positioned above the left thumb zone so it never overlaps objectives or sticks */}
          {hud.activeSkills.length > 0 && (
            <div className="absolute left-6 bottom-36 z-30 pointer-events-auto">
              {(() => {
                const skill = hud.activeSkills[0];
                const ready = skill.cooldownRemaining <= 0;
                const cdPct = Math.min(100, (skill.cooldownRemaining / Math.max(0.1, skill.cooldownMax)) * 100);
                return (
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label={`Disparador rápido: ${skill.name}`}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.currentTarget.blur();
                      onTriggerSkill(skill.slot);
                    }}
                    className="relative w-13 h-13 sm:w-14 sm:h-14 rounded-full border-2 bg-[#0c121a]/95 shadow-lg active:scale-90 flex flex-col items-center justify-center text-center overflow-hidden transition-transform"
                    style={{
                      borderColor: ready ? skill.color : 'rgba(148,163,184,0.3)',
                      boxShadow: ready ? `0 0 14px ${skill.color}55` : 'none',
                    }}
                  >
                    {!ready && (
                      <div
                        className="absolute inset-x-0 bottom-0 bg-slate-950/80"
                        style={{ height: `${cdPct}%` }}
                      />
                    )}
                    <div className="relative z-10 text-slate-100">
                      {getSkillIcon(skill.id)}
                    </div>
                    <span className="relative z-10 text-[9px] font-bold text-amber-300 leading-none">
                      {ready ? skill.name.split(' ')[0] : `${skill.cooldownRemaining.toFixed(1)}s`}
                    </span>
                    <span className="absolute top-0.5 right-1 text-[8px] text-sky-400 font-mono">
                      IZQ
                    </span>
                  </button>
                );
              })()}
            </div>
          )}

          {/* RIGHT-HAND RADIAL ACTION ARC (HABILIDADES Y CAMBIO DE ARMA) */}
          {/* Curved along natural thumb sweep arc */}
          <div className="absolute right-4 bottom-4 z-30 pointer-events-none">
            {/* Weapon Switch Button [F] */}
            <button
              type="button"
              tabIndex={-1}
              aria-label={`Cambiar a ${hud.secondaryName}`}
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.blur();
                onSwitchWeapon();
              }}
              className="absolute right-36 bottom-2 pointer-events-auto w-11 h-11 rounded-full bg-[#0c121a]/95 hover:bg-slate-800 border-2 border-slate-400/40 active:scale-90 shadow-md flex items-center justify-center text-slate-100 transition-transform"
              title="Cambiar arma [F]"
            >
              <ArrowLeftRight className="w-4 h-4 text-amber-400" />
            </button>

            {/* Radial Arc Skill Buttons */}
            {hud.activeSkills.map((skill, index) => {
              const ready = skill.cooldownRemaining <= 0;
              const cdPct = Math.min(100, (skill.cooldownRemaining / Math.max(0.1, skill.cooldownMax)) * 100);

              const positions = [
                { right: '145px', bottom: '55px' },
                { right: '115px', bottom: '115px' },
                { right: '45px', bottom: '145px' },
              ];
              const pos = positions[index] || { right: `${25 + index * 45}px`, bottom: '140px' };

              return (
                <button
                  key={skill.id}
                  type="button"
                  tabIndex={-1}
                  aria-label={`${skill.name} [${skill.keyLabel}]`}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.currentTarget.blur();
                    onTriggerSkill(skill.slot);
                  }}
                  className="absolute pointer-events-auto w-13 h-13 sm:w-14 sm:h-14 rounded-full bg-[#0c121a]/95 border-2 shadow-lg active:scale-90 flex flex-col items-center justify-center text-center overflow-hidden transition-transform"
                  style={{
                    right: pos.right,
                    bottom: pos.bottom,
                    borderColor: ready ? skill.color : 'rgba(148,163,184,0.3)',
                    boxShadow: ready ? `0 0 12px ${skill.color}55` : 'none',
                  }}
                >
                  {!ready && (
                    <div
                      className="absolute inset-x-0 bottom-0 bg-slate-950/80"
                      style={{ height: `${cdPct}%` }}
                    />
                  )}
                  <div className="relative z-10 text-slate-100">
                    {getSkillIcon(skill.id)}
                  </div>
                  <span className="relative z-10 text-[9px] font-bold text-slate-100 leading-none truncate max-w-[46px]">
                    {ready ? skill.name.split(' ')[0] : `${skill.cooldownRemaining.toFixed(1)}s`}
                  </span>
                  <span className="absolute top-0.5 right-1.5 text-[8px] text-amber-400 font-mono">
                    {skill.evolved ? 'EVO' : `N${skill.level}`}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}

      {/* BOTTOM BAR: WEAPON & AMMO STATUS CARD + DESKTOP SKILLS DOCK */}
      <div
        className={`flex items-end gap-3 z-30 pointer-events-none ${
          showTouchControls
            ? 'justify-center pb-1'
            : 'justify-between'
        }`}
      >
        {/* Weapon & Ammo Card */}
        <div className="pointer-events-auto bg-[#0c121a]/92 border border-slate-400/25 rounded-md px-3 py-1.5 flex items-center gap-2.5 shadow-lg">
          <div>
            <div className="text-[10px] font-medium text-slate-300 truncate max-w-[120px] sm:max-w-[180px]">
              {hud.weaponName}
            </div>
            <div className="flex items-baseline gap-1.5 font-mono tabular-nums leading-none">
              <span className={`font-display text-xl leading-none font-bold ${hud.reloading ? 'text-amber-400 text-sm' : 'text-slate-100'}`}>
                {hud.reloading ? 'RECARGANDO...' : hud.ammo}
              </span>
              {!hud.reloading && (
                <span className="text-[11px] text-slate-400">/ {hud.maxAmmo}</span>
              )}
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
            className="w-8 h-8 bg-slate-800/90 hover:bg-slate-700 border border-slate-500/35 rounded flex items-center justify-center text-slate-200 active:scale-95 transition-transform"
            title="Cambiar arma [F]"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-amber-400" />
          </button>
        </div>

        {/* Center/Right for Desktop View: Classic Skills Dock */}
        {!showTouchControls && (
          <div className="flex items-end gap-2 pointer-events-auto">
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
                  className="relative w-14 h-14 sm:w-16 sm:h-16 bg-[#0c121a]/92 border rounded overflow-hidden flex flex-col items-center justify-center text-center px-1 transition-transform active:scale-95 shadow-md"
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
        )}

        {/* Desktop Helper text */}
        {!showTouchControls && (
          <div className="hidden sm:block text-right text-[11px] text-slate-400/90 tabular-nums bg-[#0c121a]/75 border border-slate-400/15 rounded px-2.5 py-1">
            Amenaza {hud.intensityLabel} · Activos {hud.activeEnemies}
          </div>
        )}
      </div>
    </div>
  );
}
