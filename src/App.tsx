import { useCallback, useEffect, useRef, useState } from 'react';
import { BaseHub } from './components/BaseHub';
import { GameHud } from './components/GameHud';
import { LevelUpModal } from './components/LevelUpModal';
import { PauseModal } from './components/PauseModal';
import { ResultsModal } from './components/ResultsModal';
import { TitleScreen } from './components/TitleScreen';
import { audio } from './game/audio';
import { xpForLevel } from './game/combatMath';
import { ExodusEngine } from './game/engine';
import { getDifficulty, getPlanet, getZone } from './game/expeditionRules';
import { loadSave, persistSave, resetSave } from './game/saveManager';
import { Smartphone } from 'lucide-react';
import { enterImmersiveFullscreenLandscape } from './utils/fullscreen';
import type {
  ExpeditionResultSnapshot,
  HudSnapshot,
  MaterialId,
  SaveDataV1,
  UpgradeChoice,
} from './game/types';

type ViewMode = 'title' | 'base' | 'playing' | 'paused' | 'levelup' | 'gameover';

export default function App() {
  const [save, setSave] = useState<SaveDataV1>(() => loadSave());
  const [view, setView] = useState<ViewMode>('title');
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [upgradeChoices, setUpgradeChoices] = useState<UpgradeChoice[]>([]);
  const [result, setResult] = useState<ExpeditionResultSnapshot | null>(null);
  const [isPortrait, setIsPortrait] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.innerHeight > window.innerWidth && window.innerWidth < 850;
  });

  useEffect(() => {
    const checkOrientation = () => {
      const portrait = window.innerHeight > window.innerWidth && window.innerWidth < 850;
      setIsPortrait(portrait);
    };
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, []);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<ExodusEngine | null>(null);
  const saveRef = useRef<SaveDataV1>(save);
  const viewRef = useRef<ViewMode>(view);
  saveRef.current = save;
  viewRef.current = view;

  const updateSave = useCallback((next: SaveDataV1) => {
    setSave(next);
    persistSave(next);
    audio.configure(next.settings.muted, next.settings.sfxVolume);
  }, []);

  const handleFinishExpedition = useCallback(
    (snapshot: ExpeditionResultSnapshot) => {
      const prev = saveRef.current;
      const nextMaterials = { ...prev.materials };
      for (const [k, v] of Object.entries(snapshot.securedMaterials) as Array<[MaterialId, number]>) {
        nextMaterials[k] = (nextMaterials[k] ?? 0) + v;
      }

      // Apply permanent XP & level-ups + specialization point per level gained
      let nextLevel = prev.playerLevel;
      let nextXp = prev.playerXp + snapshot.xpGained;
      let specPoints = prev.specializationPoints;
      while (nextXp >= xpForLevel(nextLevel)) {
        nextXp -= xpForLevel(nextLevel);
        nextLevel++;
        specPoints++;
      }

      const zone = getZone(prev.selectedPlanetId, prev.selectedZoneId);
      const defeatedBossIds = [...prev.stats.defeatedBossIds];
      if (snapshot.bossDefeated && !defeatedBossIds.includes(zone.bossId)) {
        defeatedBossIds.push(zone.bossId);
      }

      const nextSave: SaveDataV1 = {
        ...prev,
        playerLevel: nextLevel,
        playerXp: nextXp,
        specializationPoints: specPoints,
        credits: prev.credits + snapshot.securedCredits,
        materials: nextMaterials,
        inventory: [...snapshot.securedItems, ...prev.inventory],
        highScore: Math.max(prev.highScore, snapshot.score),
        dailyMissionProgress: {
          ...prev.dailyMissionProgress,
          enemiesKilled: (prev.dailyMissionProgress.enemiesKilled ?? 0) + snapshot.enemiesKilled,
          samplesCollected:
            (prev.dailyMissionProgress.samplesCollected ?? 0) +
            (snapshot.outcome === 'extracted' ? zone.targetSamples : 0),
        },
        stats: {
          ...prev.stats,
          expeditionsCompleted: prev.stats.expeditionsCompleted + (snapshot.outcome === 'extracted' ? 1 : 0),
          extractions: prev.stats.extractions + (snapshot.outcome === 'extracted' ? 1 : 0),
          deaths: prev.stats.deaths + (snapshot.outcome === 'defeat' ? 1 : 0),
          enemiesKilled: prev.stats.enemiesKilled + snapshot.enemiesKilled,
          bossesDefeated: prev.stats.bossesDefeated + (snapshot.bossDefeated ? 1 : 0),
          timeSurvivedSec: prev.stats.timeSurvivedSec + snapshot.timeSec,
          damageDealt: prev.stats.damageDealt + snapshot.damageDealt,
          damageTaken: prev.stats.damageTaken + snapshot.damageTaken,
          lootSecuredCredits: prev.stats.lootSecuredCredits + snapshot.securedCredits,
          lootLostCredits: prev.stats.lootLostCredits + snapshot.lostCredits,
          objectivesCompleted: prev.stats.objectivesCompleted + snapshot.objectivesCompleted,
          samplesCollected:
            prev.stats.samplesCollected +
            (snapshot.outcome === 'extracted' ? zone.targetSamples : Math.floor(snapshot.objectivesCompleted)),
          defeatedBossIds,
        },
      };

      updateSave(nextSave);
      setResult(snapshot);
      setView('gameover');
    },
    [updateSave]
  );

  // Sync document.body.dataset.state for predictable game shell state inspection
  useEffect(() => {
    const mapped =
      view === 'title' || view === 'base'
        ? 'title'
        : view === 'playing'
          ? 'playing'
          : view === 'gameover'
            ? 'gameover'
            : 'paused';
    document.body.dataset.state = mapped;
    document.body.dataset.view = view;
  }, [view]);

  // Mount Canvas engine once and keep it decoupled from React state updates
  useEffect(() => {
    if (!canvasRef.current || engineRef.current) return;
    const engine = new ExodusEngine(canvasRef.current, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onLevelUp: (choices) => {
        setUpgradeChoices(choices);
        setView('levelup');
      },
      onFinish: handleFinishExpedition,
      onPauseToggle: () => {
        setView((cur) => {
          if (cur === 'playing') {
            engine.setPaused(true);
            return 'paused';
          }
          if (cur === 'paused') {
            engine.setPaused(false);
            return 'playing';
          }
          return cur;
        });
      },
    });
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [handleFinishExpedition]);

  const startExpedition = useCallback(() => {
    void enterImmersiveFullscreenLandscape();
    const current = saveRef.current;
    const nextSave: SaveDataV1 = {
      ...current,
      stats: {
        ...current.stats,
        expeditionsStarted: current.stats.expeditionsStarted + 1,
      },
    };
    updateSave(nextSave);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setResult(null);
    setUpgradeChoices([]);
    setView('playing');
    document.body.dataset.state = 'playing';
    engineRef.current?.startExpedition(nextSave);
  }, [updateSave]);

  // Support Enter/Space start handshake on title screen + ?autostart=1
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (viewRef.current === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        startExpedition();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [startExpedition]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1' && viewRef.current === 'title') {
      startExpedition();
    }
  }, [startExpedition]);

  const toggleMute = () => {
    updateSave({
      ...save,
      settings: { ...save.settings, muted: !save.settings.muted },
    });
  };

  const togglePause = () => {
    if (view === 'playing') {
      engineRef.current?.setPaused(true);
      setView('paused');
    } else if (view === 'paused') {
      engineRef.current?.setPaused(false);
      setView('playing');
    }
  };

  const planet = getPlanet(save.selectedPlanetId);
  const zone = getZone(save.selectedPlanetId, save.selectedZoneId);
  const diff = getDifficulty(save.selectedDifficulty);

  const showTouchControls =
    save.settings.touchControlsMode === 'siempre' ||
    (save.settings.touchControlsMode === 'auto' && Boolean(hud?.isTouchDevice));

  const isInArena = view === 'playing' || view === 'paused' || view === 'levelup' || view === 'gameover';

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0a0f14]">
      {/* Isolated Canvas mount kept alive across all arena overlays */}
      <div
        className={`absolute inset-0 ${isInArena ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}
      >
        <canvas
          ref={canvasRef}
          data-testid="exodus-canvas"
          className="block w-full h-full"
        />
      </div>

      {/* Title Screen */}
      {view === 'title' && (
        <TitleScreen
          onStart={startExpedition}
          onOpenBase={() => {
            audio.playUiClick();
            setView('base');
          }}
          planetName={planet.name}
          zoneName={zone.name}
          difficultyName={diff.name}
          playerLevel={save.playerLevel}
          highScore={save.highScore}
        />
      )}

      {/* Persistent Base Hub */}
      {view === 'base' && (
        <BaseHub
          save={save}
          onUpdateSave={updateSave}
          onLaunchExpedition={startExpedition}
          onBackTitle={() => setView('title')}
          onResetSave={() => updateSave(resetSave())}
        />
      )}

      {/* Live Playing HUD */}
      {isInArena && hud && view !== 'gameover' && (
        <GameHud
          hud={hud}
          muted={save.settings.muted}
          showTouchControls={showTouchControls}
          onToggleMute={toggleMute}
          onTogglePause={togglePause}
          onTriggerSkill={(slot) => engineRef.current?.triggerSkill(slot)}
          onSwitchWeapon={() => engineRef.current?.switchWeapon()}
          onRequestExtraction={() => engineRef.current?.requestExtraction()}
          onJoystickMove={(kind, x, y, active) => engineRef.current?.setVirtualJoystick(kind, x, y, active)}
        />
      )}

      {/* Level-Up 3-Choice Modal */}
      {view === 'levelup' && hud && (
        <LevelUpModal
          level={hud.level}
          choices={upgradeChoices}
          onSelect={(choice) => {
            setView('playing');
            engineRef.current?.applyUpgradeChoice(choice);
          }}
        />
      )}

      {/* Pause Modal */}
      {view === 'paused' && (
        <PauseModal
          deathLossPct={Math.round(diff.deathLootLossPct * 100)}
          onResume={() => {
            engineRef.current?.setPaused(false);
            setView('playing');
          }}
          onRestart={startExpedition}
          onAbortToBase={() => {
            engineRef.current?.abortExpedition();
          }}
          onTitle={() => {
            engineRef.current?.setPaused(true);
            setView('title');
          }}
        />
      )}

      {/* Results Modal (Victory / Defeat / Aborted) */}
      {view === 'gameover' && result && (
        <ResultsModal
          result={result}
          onRetry={startExpedition}
          onOpenBase={() => setView('base')}
        />
      )}

      {/* Landscape Orientation Warning Modal for Mobile */}
      {isPortrait && (
        <div className="fixed inset-0 z-50 bg-[#0a0f14]/96 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center text-slate-100 select-none">
          <div className="w-16 h-16 rounded-full bg-amber-500/10 border-2 border-amber-500 flex items-center justify-center text-amber-400 mb-4 animate-bounce">
            <Smartphone className="w-8 h-8 rotate-90" />
          </div>
          <h2 className="font-display text-3xl font-bold uppercase tracking-wider text-amber-400 mb-2">
            Orientación Horizontal Requerida
          </h2>
          <p className="text-sm text-slate-300 max-w-sm mb-6 leading-relaxed">
            EXODUS requiere pantalla horizontal y pantalla completa para ocultar la barra inferior de navegación y habilitar los controles táctiles. Gira tu dispositivo o pulsa para activar el modo inmersivo.
          </p>
          <button
            type="button"
            onClick={() => {
              void enterImmersiveFullscreenLandscape();
              setIsPortrait(false);
            }}
            className="px-7 py-3.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-xl font-bold uppercase tracking-wider rounded shadow-[0_6px_20px_rgba(245,158,11,0.35)]"
          >
            Fijar Pantalla Completa Horizontal
          </button>
        </div>
      )}
    </div>
  );
}
