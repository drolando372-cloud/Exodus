import { audio } from './audio';
import {
  ActiveStatus,
  aggregatePlayerStats,
  applyStatusEffect,
  calculateDamage,
  xpForLevel,
} from './combatMath';
import {
  ABILITY_DEFS,
  BOSS_DEFS,
  ENEMY_DEFS,
  RARITY_META,
  WEAPON_DEFS,
  generateLootItem,
} from './data/catalog';
import {
  computeHordePlan,
  createEmptyMaterials,
  createInitialObjectives,
  getActiveSynergies,
  getDifficulty,
  getPlanet,
  getZone,
  pickEnemyArchetype,
  pickUpgradeChoices,
  splitDeathLoot,
} from './expeditionRules';
import type {
  DifficultyDef,
  EnemyArchetype,
  EquipmentItem,
  ExpeditionObjective,
  ExpeditionResultSnapshot,
  HudSnapshot,
  LootBundle,
  MaterialId,
  PlanetDef,
  Rarity,
  SaveDataV1,
  StatBlock,
  UpgradeChoice,
  WeaponDef,
  ZoneDef,
} from './types';

interface Obstacle {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'bunker' | 'crate' | 'pipe';
}

interface Projectile {
  active: boolean;
  fromPlayer: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  damage: number;
  damageType: WeaponDef['damageType'];
  radius: number;
  pierceLeft: number;
  chainLeft: number;
  color: string;
  hitIds: number[];
  statusEffect?: ActiveStatus['type'];
  statusChance?: number;
  isCrit?: boolean;
}

interface EnemyEntity {
  id: number;
  archetype: EnemyArchetype;
  isElite: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  angle: number;
  hitFlash: number;
  attackCooldown: number;
  windupTimer: number;
  windupType: 'none' | 'explode' | 'shoot' | 'dash' | 'slam';
  dashDirX: number;
  dashDirY: number;
  dashTimer: number;
  aiTick: number;
  dyingTimer: number;
  statuses: ActiveStatus[];
  strafeSign: number;
}

interface BossEntity {
  id: number;
  bossId: ZoneDef['bossId'];
  name: string;
  title: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  phase: 1 | 2;
  hitFlash: number;
  attackTimer: number;
  patternIdx: number;
  telegraphTimer: number;
  telegraphKind: 'none' | 'charge' | 'slam' | 'barrage';
  telegraphAngle: number;
  chargeActive: number;
  barrierTimer: number;
  statuses: ActiveStatus[];
}

interface NestEntity {
  id: number;
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
  spawnTimer: number;
  pulse: number;
}

interface GroundPickup {
  id: number;
  kind: 'xp' | 'sample' | 'credits' | 'heal' | 'material';
  x: number;
  y: number;
  value: number;
  materialId?: MaterialId;
  bob: number;
}

interface HazardZone {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  kind: 'plasma' | 'stasis' | 'thermal' | 'boss_blast' | 'bio_cloud';
  damage: number;
  fromPlayer: boolean;
  tickTimer: number;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  isCrit: boolean;
}

interface CombatDrone {
  x: number;
  y: number;
  angle: number;
  life: number;
  fireTimer: number;
  electric: boolean;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onLevelUp: (choices: UpgradeChoice[]) => void;
  onFinish: (result: ExpeditionResultSnapshot) => void;
  onPauseToggle: () => void;
}

const WORLD_SIZE = 2400;
const PROJECTILE_POOL_SIZE = 260;
const PARTICLE_POOL_SIZE = 320;
const TEXT_POOL_SIZE = 60;

export class ExodusEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;
  private rafId = 0;
  private lastTs = 0;
  private hudTimer = 0;

  private mode: 'idle' | 'playing' | 'paused' | 'levelup' | 'gameover' = 'idle';
  private saveSnapshot!: SaveDataV1;
  private planet!: PlanetDef;
  private zone!: ZoneDef;
  private difficulty!: DifficultyDef;

  private terrainCanvas: HTMLCanvasElement | null = null;
  private obstacles: Obstacle[] = [];

  // Input state
  private keys = new Set<string>();
  private mouseScreenX = 0;
  private mouseScreenY = 0;
  private mouseDown = false;
  private hasMouseMoved = false;
  private moveJoystick = { active: false, x: 0, y: 0 };
  private aimJoystick = { active: false, x: 0, y: 0 };
  private isTouchDevice = false;

  // Camera & Juice
  private camX = WORLD_SIZE / 2;
  private camY = WORLD_SIZE / 2;
  private trauma = 0;
  private hitstop = 0;
  private viewW = 1280;
  private viewH = 720;
  private resizeObserver: ResizeObserver | null = null;

  // Player
  private player = {
    x: WORLD_SIZE / 2,
    y: WORLD_SIZE / 2,
    vx: 0,
    vy: 0,
    radius: 16,
    aimAngle: 0,
    walkDist: 0,
    hp: 140,
    rallyHp: 140,
    shield: 35,
    shieldRegenDelay: 0,
    invulnTimer: 0,
    hitFlash: 0,
    fireTimer: 0,
    activeWeaponIndex: 0 as 0 | 1,
    ammo: [28, 8],
    reloading: false,
    reloadTimer: 0,
    xp: 0,
    level: 1,
    shieldSkillTimer: 0,
  };

  private stats!: StatBlock;
  private weapons: [WeaponDef, WeaponDef] = [WEAPON_DEFS.fusil_asalto, WEAPON_DEFS.escopeta];
  private abilityLevels: Record<string, number> = {};
  private evolvedIds: string[] = [];
  private activeSkillSlots: Array<{ id: string; cooldown: number }> = [];
  private activeSynergies: string[] = [];

  // World entities
  private nextEntityId = 1;
  private enemies: EnemyEntity[] = [];
  private boss: BossEntity | null = null;
  private bossSpawned = false;
  private bossDefeated = false;
  private nests: NestEntity[] = [];
  private pickups: GroundPickup[] = [];
  private zones: HazardZone[] = [];
  private drones: CombatDrone[] = [];
  private petPos = { x: WORLD_SIZE / 2 + 40, y: WORLD_SIZE / 2 - 20, fireTimer: 0, angle: 0 };

  // Object pools
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];
  private texts: FloatingText[] = [];

  // Expedition state
  private elapsedSec = 0;
  private spawnTimer = 0.8;
  private kills = 0;
  private elitesKilled = 0;
  private score = 0;
  private damageDealt = 0;
  private damageTaken = 0;
  private objectives: ExpeditionObjective[] = [];
  private tempLoot: LootBundle = { credits: 0, materials: createEmptyMaterials(), items: [], xp: 0 };
  private extraction = {
    x: WORLD_SIZE / 2 + 420,
    y: WORLD_SIZE / 2 - 360,
    radius: 88,
    available: false,
    active: false,
    progressSec: 0,
    durationSec: 7.5,
  };
  private dangerAlert: string | null = null;
  private dangerAlertTimer = 0;
  private activeEvent: { label: string; timer: number; duration: number; rewardDone: boolean } | null = null;
  private pendingDefeatTimer = 0;

  // Performance cap
  private profileCap = 70;
  private maxParticles = 240;

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('No se pudo inicializar Canvas 2D');
    this.ctx = context;
    this.callbacks = callbacks;

    this.isTouchDevice =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0);

    // Pre-allocate object pools
    for (let i = 0; i < PROJECTILE_POOL_SIZE; i++) {
      this.projectiles.push({
        active: false,
        fromPlayer: true,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 1,
        damage: 10,
        damageType: 'cinetico',
        radius: 4,
        pierceLeft: 0,
        chainLeft: 0,
        color: '#fff',
        hitIds: [],
      });
    }
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 3,
        life: 0,
        maxLife: 0.4,
        color: '#fff',
      });
    }
    for (let i = 0; i < TEXT_POOL_SIZE; i++) {
      this.texts.push({
        active: false,
        x: 0,
        y: 0,
        vy: -30,
        text: '',
        color: '#fff',
        life: 0,
        maxLife: 0.7,
        isCrit: false,
      });
    }

    this.bindEvents();
    this.handleResize();
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.canvas.addEventListener('mousemove', this.onMouseMove);
    this.canvas.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    if (this.canvas.parentElement) {
      this.resizeObserver.observe(this.canvas.parentElement);
    }
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.canvas.removeEventListener('mousemove', this.onMouseMove);
    this.canvas.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    this.resizeObserver?.disconnect();
  }

  private handleResize(): void {
    const parent = this.canvas.parentElement;
    const width = parent ? parent.clientWidth : window.innerWidth;
    const height = parent ? parent.clientHeight : window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewW = Math.max(320, width);
    this.viewH = Math.max(240, height);
    this.canvas.width = Math.round(this.viewW * dpr);
    this.canvas.height = Math.round(this.viewH * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space' ||
      code === 'Tab'
    ) {
      if (this.mode === 'playing') e.preventDefault();
    }

    if (e.repeat) return;
    if (this.mode === 'playing') {
      if (code === 'Escape' || code === 'KeyP') {
        this.callbacks.onPauseToggle();
        return;
      }
      if (code === 'KeyQ' || code === 'Digit1') this.triggerSkill(0);
      if (code === 'KeyE' || code === 'Digit2') this.triggerSkill(1);
      if (code === 'KeyR' || code === 'Digit3') this.triggerSkill(2);
      if (code === 'KeyF' || code === 'Tab') this.switchWeapon();
      if (code === 'KeyX') this.requestExtraction();
    } else if (this.mode === 'paused') {
      if (code === 'Escape' || code === 'KeyP') {
        this.callbacks.onPauseToggle();
        return;
      }
    }
    this.keys.add(code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onBlur = (): void => {
    this.keys.clear();
    this.mouseDown = false;
    this.moveJoystick.active = false;
    this.moveJoystick.x = 0;
    this.moveJoystick.y = 0;
    this.aimJoystick.active = false;
    this.aimJoystick.x = 0;
    this.aimJoystick.y = 0;
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) this.onBlur();
  };

  private onMouseMove = (e: MouseEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    this.mouseScreenX = e.clientX - rect.left;
    this.mouseScreenY = e.clientY - rect.top;
    this.hasMouseMoved = true;
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (e.button === 0) {
      audio.unlock();
      this.mouseDown = true;
      const rect = this.canvas.getBoundingClientRect();
      this.mouseScreenX = e.clientX - rect.left;
      this.mouseScreenY = e.clientY - rect.top;
      this.hasMouseMoved = true;
    }
  };

  private onMouseUp = (): void => {
    this.mouseDown = false;
  };

  public setVirtualJoystick(kind: 'move' | 'aim', x: number, y: number, active: boolean): void {
    const target = kind === 'move' ? this.moveJoystick : this.aimJoystick;
    const dz = this.saveSnapshot?.settings.joystickDeadzone ?? 0.14;
    const mag = Math.hypot(x, y);
    if (!active || mag < dz) {
      target.active = false;
      target.x = 0;
      target.y = 0;
      return;
    }
    const clamped = Math.min(1, mag);
    target.active = true;
    target.x = (x / mag) * clamped;
    target.y = (y / mag) * clamped;
  }

  public startExpedition(save: SaveDataV1): void {
    this.saveSnapshot = save;
    this.planet = getPlanet(save.selectedPlanetId);
    this.zone = getZone(save.selectedPlanetId, save.selectedZoneId);
    this.difficulty = getDifficulty(save.selectedDifficulty);

    // Performance profile tuning
    if (save.settings.performanceProfile === 'bajo') {
      this.profileCap = 32;
      this.maxParticles = 90;
    } else if (save.settings.performanceProfile === 'medio') {
      this.profileCap = 52;
      this.maxParticles = 160;
    } else {
      this.profileCap = 80;
      this.maxParticles = 260;
    }

    audio.configure(save.settings.muted, save.settings.sfxVolume);
    audio.unlock();

    // Resolve equipped weapons
    const primaryItem = save.inventory.find((i) => i.uid === save.equipped.arma_principal);
    const secondaryItem = save.inventory.find((i) => i.uid === save.equipped.arma_secundaria);
    this.weapons = [
      WEAPON_DEFS[primaryItem?.weaponFamily ?? 'fusil_asalto'],
      WEAPON_DEFS[secondaryItem?.weaponFamily ?? 'escopeta'],
    ];

    this.abilityLevels = {
      granada_plasma: 1,
      pulso_electrico: 1,
    };
    this.evolvedIds = [];
    this.activeSkillSlots = [
      { id: 'granada_plasma', cooldown: 0 },
      { id: 'pulso_electrico', cooldown: 0 },
    ];
    this.activeSynergies = getActiveSynergies(Object.keys(this.abilityLevels));
    this.recomputeStats();

    // Reset player at open center path
    this.player = {
      x: WORLD_SIZE / 2,
      y: WORLD_SIZE / 2,
      vx: 0,
      vy: 0,
      radius: 16,
      aimAngle: 0,
      walkDist: 0,
      hp: this.stats.maxHp,
      rallyHp: this.stats.maxHp,
      shield: this.stats.shieldMax,
      shieldRegenDelay: 0,
      invulnTimer: 1.0,
      hitFlash: 0,
      fireTimer: 0,
      activeWeaponIndex: 0,
      ammo: [this.weapons[0].magSize, this.weapons[1].magSize],
      reloading: false,
      reloadTimer: 0,
      xp: 0,
      level: 1,
      shieldSkillTimer: 0,
    };
    this.petPos = { x: this.player.x + 38, y: this.player.y - 24, fireTimer: 0.4, angle: 0 };
    this.camX = this.player.x;
    this.camY = this.player.y;
    this.trauma = 0;
    this.hitstop = 0;
    this.pendingDefeatTimer = 0;

    // Reset entities
    this.enemies = [];
    this.boss = null;
    this.bossSpawned = false;
    this.bossDefeated = false;
    this.nests = [];
    this.pickups = [];
    this.zones = [];
    this.drones = [];
    this.projectiles.forEach((p) => (p.active = false));
    this.particles.forEach((p) => (p.active = false));
    this.texts.forEach((t) => (t.active = false));

    // Reset expedition stats
    this.elapsedSec = 0;
    this.spawnTimer = 1.6;
    this.kills = 0;
    this.elitesKilled = 0;
    this.score = 0;
    this.damageDealt = 0;
    this.damageTaken = 0;
    this.objectives = createInitialObjectives(this.zone);
    this.tempLoot = { credits: 0, materials: createEmptyMaterials(), items: [], xp: 0 };
    this.activeEvent = null;
    this.dangerAlert = null;
    this.dangerAlertTimer = 0;

    this.extraction = {
      x: WORLD_SIZE / 2 + 540,
      y: WORLD_SIZE / 2 - 420,
      radius: 92,
      available: false,
      active: false,
      progressSec: 0,
      durationSec: 7.5,
    };

    this.buildArena();
    this.buildTerrainCache();
    this.spawnWorldObjectives();

    this.keys.clear();
    this.mouseDown = false;
    this.mode = 'playing';
    this.emitHud();
  }

  public setPaused(paused: boolean): void {
    if (this.mode === 'gameover' || this.mode === 'levelup') return;
    this.mode = paused ? 'paused' : 'playing';
    if (paused) this.onBlur();
  }

  public abortExpedition(): void {
    if (this.mode === 'idle' || this.mode === 'gameover') return;
    this.finishExpedition('aborted');
  }

  public applyUpgradeChoice(choice: UpgradeChoice): void {
    const def = ABILITY_DEFS.find((a) => a.id === choice.abilityId);
    if (!def) return;

    this.abilityLevels[def.id] = (this.abilityLevels[def.id] ?? 0) + 1;
    if (choice.kind === 'evolucion' && !this.evolvedIds.includes(def.id)) {
      this.evolvedIds.push(def.id);
      this.pushAlert(`Evolución activada: ${choice.name}`);
    }

    if (def.kind === 'activa' && !this.activeSkillSlots.some((s) => s.id === def.id) && this.activeSkillSlots.length < 3) {
      this.activeSkillSlots.push({ id: def.id, cooldown: 0 });
    }

    this.activeSynergies = getActiveSynergies(Object.keys(this.abilityLevels));
    this.recomputeStats();
    this.player.hp = Math.min(this.stats.maxHp, this.player.hp + 18);
    this.player.rallyHp = Math.max(this.player.rallyHp, this.player.hp);
    this.mode = 'playing';
    audio.playSkill('tech');
    this.emitHud();
  }

  public switchWeapon(): void {
    if (this.mode !== 'playing') return;
    this.player.activeWeaponIndex = this.player.activeWeaponIndex === 0 ? 1 : 0;
    this.player.reloading = false;
    this.player.reloadTimer = 0;
    audio.playUiClick();
  }

  public requestExtraction(): void {
    if (this.mode !== 'playing' || !this.extraction.available) return;
    this.extraction.active = true;
    this.pushAlert('Extracción activada · Mantente en la baliza ámbar');
    audio.playSkill('tech');
  }

  public triggerSkill(slotIdx: number): void {
    if (this.mode !== 'playing') return;
    const slot = this.activeSkillSlots[slotIdx];
    if (!slot || slot.cooldown > 0) return;
    const def = ABILITY_DEFS.find((a) => a.id === slot.id);
    if (!def) return;
    const lvl = this.abilityLevels[def.id] ?? 1;
    const evolved = this.evolvedIds.includes(def.id);
    const cdMult = Math.max(0.45, 1 - this.stats.cooldownReduction);
    slot.cooldown = (def.cooldown ?? 8) * cdMult * (1 - (lvl - 1) * 0.05);

    const dmgScale = (1 + (lvl - 1) * 0.28) * (evolved ? 1.45 : 1);

    if (def.id === 'granada_plasma') {
      const dist = Math.min(260, def.range ?? 280);
      const tx = this.player.x + Math.cos(this.player.aimAngle) * dist;
      const ty = this.player.y + Math.sin(this.player.aimAngle) * dist;
      this.spawnHazard(tx, ty, evolved ? 135 : 102, 2.2, 'plasma', (78 + this.stats.damage * 1.4) * dmgScale, true);
      this.spawnBurst(tx, ty, '#38bdf8', 22, 230);
      this.addTrauma(0.38);
      audio.playExplosion();
      if (evolved) {
        this.spawnHazard(tx + 46, ty - 28, 86, 1.8, 'thermal', (52 + this.stats.damage) * dmgScale, true);
      }
    } else if (def.id === 'pulso_electrico') {
      const rad = (def.range ?? 195) * (evolved ? 1.25 : 1);
      this.spawnBurst(this.player.x, this.player.y, '#67e8f9', 26, 260);
      this.addTrauma(0.28);
      audio.playSkill('tech');
      for (const e of this.enemies) {
        if (e.dyingTimer > 0) continue;
        if (Math.hypot(e.x - this.player.x, e.y - this.player.y) <= rad + e.radius) {
          this.damageEnemy(e, (52 + this.stats.damage * 1.1) * dmgScale, 'electrico', false);
          applyStatusEffect(e.statuses, evolved ? 'aturdimiento' : 'ralentizacion', 2.6, 0.55);
        }
      }
      if (this.boss && Math.hypot(this.boss.x - this.player.x, this.boss.y - this.player.y) <= rad + this.boss.radius) {
        this.damageBoss((65 + this.stats.damage * 1.2) * dmgScale, 'electrico');
      }
    } else if (def.id === 'escudo_energetico') {
      this.player.shieldSkillTimer = (def.duration ?? 4.5) + lvl * 0.5;
      this.player.shield = Math.min(this.stats.shieldMax + 40, this.player.shield + 50 * dmgScale);
      this.spawnBurst(this.player.x, this.player.y, '#60a5fa', 16, 140);
      audio.playSkill('heal');
      // Push close enemies back
      for (const e of this.enemies) {
        const dx = e.x - this.player.x;
        const dy = e.y - this.player.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < 150) {
          e.x += (dx / d) * 68;
          e.y += (dy / d) * 68;
        }
      }
    } else if (def.id === 'dron_combate') {
      const count = evolved ? 2 : 1;
      for (let i = 0; i < count; i++) {
        this.drones.push({
          x: this.player.x + (i === 0 ? -36 : 36),
          y: this.player.y - 34,
          angle: 0,
          life: (def.duration ?? 10) + lvl * 1.5,
          fireTimer: 0.2,
          electric: evolved || this.activeSynergies.includes('syn_elec_dron'),
        });
      }
      audio.playSkill('tech');
    } else if (def.id === 'campo_ralentizacion') {
      const tx = this.player.x + Math.cos(this.player.aimAngle) * 140;
      const ty = this.player.y + Math.sin(this.player.aimAngle) * 140;
      this.spawnHazard(tx, ty, 150 + lvl * 12, (def.duration ?? 5.5) + lvl * 0.5, 'stasis', 18 * dmgScale, true);
      audio.playSkill('tech');
    } else if (def.id === 'explosion_termica') {
      this.spawnHazard(this.player.x, this.player.y, 165 + lvl * 14, 1.4, 'thermal', (60 + this.stats.damage * 1.2) * dmgScale, true);
      this.spawnBurst(this.player.x, this.player.y, '#fb923c', 28, 250);
      this.addTrauma(0.4);
      audio.playExplosion();
    } else if (def.id === 'teletransporte_corto') {
      const dir = this.getMoveVector();
      const angle = Math.hypot(dir.x, dir.y) > 0.1 ? Math.atan2(dir.y, dir.x) : this.player.aimAngle;
      const dist = (def.range ?? 165) + lvl * 12;
      this.spawnBurst(this.player.x, this.player.y, '#a78bfa', 14, 120);
      const nx = Math.max(80, Math.min(WORLD_SIZE - 80, this.player.x + Math.cos(angle) * dist));
      const ny = Math.max(80, Math.min(WORLD_SIZE - 80, this.player.y + Math.sin(angle) * dist));
      this.player.x = nx;
      this.player.y = ny;
      this.resolveCircleObstacles(this.player);
      this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.45);
      this.spawnBurst(this.player.x, this.player.y, '#c4b5fd', 14, 130);
      audio.playSkill('dash');
    } else if (def.id === 'curacion_emergencia') {
      const heal = Math.round(this.stats.maxHp * (0.32 + lvl * 0.05));
      this.player.hp = Math.min(this.stats.maxHp, this.player.hp + heal);
      this.player.rallyHp = this.player.hp;
      this.spawnFloatingText(this.player.x, this.player.y - 24, `+${heal}`, '#10b981', true);
      this.spawnBurst(this.player.x, this.player.y, '#10b981', 18, 120);
      audio.playSkill('heal');
    }
  }

  private recomputeStats(): void {
    const activePet = this.saveSnapshot.pets.find((p) => p.id === this.saveSnapshot.activePetId) ?? null;
    const passiveBonuses: Array<Partial<StatBlock>> = [];
    for (const [id, lvl] of Object.entries(this.abilityLevels)) {
      const def = ABILITY_DEFS.find((a) => a.id === id);
      if (!def || def.kind !== 'pasiva' || !def.statBonuses) continue;
      const scaled: Partial<StatBlock> = {};
      for (const [k, v] of Object.entries(def.statBonuses)) {
        if (typeof v === 'number') (scaled as Record<string, number>)[k] = v * lvl;
      }
      passiveBonuses.push(scaled);
    }

    this.stats = aggregatePlayerStats({
      playerLevel: this.saveSnapshot.playerLevel,
      equipped: this.saveSnapshot.equipped,
      inventory: this.saveSnapshot.inventory,
      specializations: this.saveSnapshot.specializations,
      activePet,
      passiveBonuses,
      synergyIds: this.activeSynergies,
    });
  }

  private buildArena(): void {
    // Deterministic industrial cover layout leaving a wide open center spawn (>= 240px clear)
    this.obstacles = [
      { x: WORLD_SIZE / 2 - 360, y: WORLD_SIZE / 2 - 260, w: 120, h: 48, kind: 'bunker' },
      { x: WORLD_SIZE / 2 + 240, y: WORLD_SIZE / 2 - 260, w: 120, h: 48, kind: 'bunker' },
      { x: WORLD_SIZE / 2 - 360, y: WORLD_SIZE / 2 + 210, w: 120, h: 48, kind: 'bunker' },
      { x: WORLD_SIZE / 2 + 240, y: WORLD_SIZE / 2 + 210, w: 120, h: 48, kind: 'bunker' },
      { x: WORLD_SIZE / 2 - 680, y: WORLD_SIZE / 2 - 40, w: 68, h: 110, kind: 'crate' },
      { x: WORLD_SIZE / 2 + 610, y: WORLD_SIZE / 2 - 50, w: 68, h: 110, kind: 'crate' },
      { x: WORLD_SIZE / 2 - 50, y: WORLD_SIZE / 2 - 540, w: 140, h: 44, kind: 'pipe' },
      { x: WORLD_SIZE / 2 - 70, y: WORLD_SIZE / 2 + 490, w: 140, h: 44, kind: 'pipe' },
      { x: 420, y: 420, w: 130, h: 80, kind: 'bunker' },
      { x: WORLD_SIZE - 550, y: 420, w: 130, h: 80, kind: 'bunker' },
      { x: 420, y: WORLD_SIZE - 520, w: 130, h: 80, kind: 'bunker' },
      { x: WORLD_SIZE - 550, y: WORLD_SIZE - 520, w: 130, h: 80, kind: 'bunker' },
    ];
  }

  private buildTerrainCache(): void {
    const tile = document.createElement('canvas');
    tile.width = 512;
    tile.height = 512;
    const g = tile.getContext('2d');
    if (!g) return;

    g.fillStyle = this.planet.floorBase;
    g.fillRect(0, 0, 512, 512);

    // Subtle regolith craters / organic pits
    let seed = this.planet.id === 'luna' ? 11 : this.planet.id === 'marte' ? 29 : 47;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 16; i++) {
      const cx = rand() * 512;
      const cy = rand() * 512;
      const r = 14 + rand() * 38;
      g.fillStyle = 'rgba(0,0,0,0.19)';
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.045)';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(cx, cy, r, -Math.PI * 0.85, Math.PI * 0.1);
      g.stroke();
    }

    // Abandoned steel grating panel
    g.fillStyle = this.planet.floorPlate;
    g.globalAlpha = 0.4;
    g.fillRect(64, 64, 160, 128);
    g.fillRect(320, 310, 128, 128);
    g.globalAlpha = 1;

    // Subtle grid seams
    g.strokeStyle = this.planet.floorGrid;
    g.lineWidth = 1;
    for (let p = 0; p <= 512; p += 128) {
      g.beginPath();
      g.moveTo(p, 0);
      g.lineTo(p, 512);
      g.stroke();
      g.beginPath();
      g.moveTo(0, p);
      g.lineTo(512, p);
      g.stroke();
    }

    // Dust speckles
    for (let i = 0; i < 240; i++) {
      const sx = rand() * 512;
      const sy = rand() * 512;
      g.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.16)';
      g.fillRect(sx, sy, 2, 2);
    }

    this.terrainCanvas = tile;
  }

  private spawnWorldObjectives(): void {
    // Bio samples scattered around navigable sectors
    for (let i = 0; i < this.zone.targetSamples; i++) {
      const angle = (Math.PI * 2 * i) / this.zone.targetSamples + 0.4;
      const dist = 360 + (i % 2) * 190;
      this.pickups.push({
        id: this.nextEntityId++,
        kind: 'sample',
        x: Math.max(120, Math.min(WORLD_SIZE - 120, WORLD_SIZE / 2 + Math.cos(angle) * dist)),
        y: Math.max(120, Math.min(WORLD_SIZE - 120, WORLD_SIZE / 2 + Math.sin(angle) * dist)),
        value: 1,
        bob: i * 1.1,
      });
    }

    // Alien nests to destroy
    for (let i = 0; i < this.zone.targetNests; i++) {
      const angle = Math.PI * 0.25 + (Math.PI * 2 * i) / this.zone.targetNests;
      const dist = 540;
      this.nests.push({
        id: this.nextEntityId++,
        x: Math.max(180, Math.min(WORLD_SIZE - 180, WORLD_SIZE / 2 + Math.cos(angle) * dist)),
        y: Math.max(180, Math.min(WORLD_SIZE - 180, WORLD_SIZE / 2 + Math.sin(angle) * dist)),
        radius: 34,
        hp: Math.round(320 * this.difficulty.enemyHpMult),
        maxHp: Math.round(320 * this.difficulty.enemyHpMult),
        hitFlash: 0,
        spawnTimer: 6 + i * 2,
        pulse: i,
      });
    }
  }

  private getMoveVector(): { x: number; y: number } {
    let x = 0;
    let y = 0;
    if (this.moveJoystick.active) {
      x = this.moveJoystick.x;
      y = this.moveJoystick.y;
    } else {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
      const len = Math.hypot(x, y);
      if (len > 1) {
        x /= len;
        y /= len;
      }
    }
    return { x, y };
  }

  private loop = (ts: number): void => {
    const rawDt = (ts - this.lastTs) / 1000;
    this.lastTs = ts;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    if (this.mode === 'playing') {
      this.update(dt);
    }
    this.render();

    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number): void {
    // Trauma & screen shake decay in real dt
    this.trauma = Math.max(0, this.trauma - dt * 1.9);
    if (this.dangerAlertTimer > 0) {
      this.dangerAlertTimer -= dt;
      if (this.dangerAlertTimer <= 0) this.dangerAlert = null;
    }

    if (this.pendingDefeatTimer > 0) {
      this.pendingDefeatTimer -= dt;
      this.updateParticlesAndTexts(dt);
      if (this.pendingDefeatTimer <= 0) {
        this.finishExpedition('defeat');
      }
      return;
    }

    if (this.hitstop > 0) {
      this.hitstop -= dt;
      this.updateParticlesAndTexts(dt * 0.35);
      return;
    }

    this.elapsedSec += dt;

    // 1. Player movement & aiming
    const move = this.getMoveVector();
    this.player.vx = move.x * this.stats.moveSpeed;
    this.player.vy = move.y * this.stats.moveSpeed;
    this.player.x = Math.max(this.player.radius + 16, Math.min(WORLD_SIZE - this.player.radius - 16, this.player.x + this.player.vx * dt));
    this.player.y = Math.max(this.player.radius + 16, Math.min(WORLD_SIZE - this.player.radius - 16, this.player.y + this.player.vy * dt));
    this.resolveCircleObstacles(this.player);
    this.player.walkDist += Math.hypot(this.player.vx * dt, this.player.vy * dt);

    this.updateAimAngle();

    // Smooth camera tracking
    const camSmooth = 1 - Math.exp(-9 * (1 - this.saveSnapshot.settings.cameraSmoothing * 0.5) * dt);
    this.camX += (this.player.x - this.camX) * camSmooth;
    this.camY += (this.player.y - this.camY) * camSmooth;

    // Player timers & regen
    if (this.player.invulnTimer > 0) this.player.invulnTimer -= dt;
    if (this.player.hitFlash > 0) this.player.hitFlash -= dt;
    if (this.player.shieldSkillTimer > 0) {
      this.player.shieldSkillTimer -= dt;
      if (this.evolvedIds.includes('escudo_energetico')) {
        this.player.hp = Math.min(this.stats.maxHp, this.player.hp + 9 * dt);
      }
    }
    this.player.hp = Math.min(this.stats.maxHp, this.player.hp + this.stats.regen * dt);
    if (this.player.rallyHp > this.player.hp) {
      this.player.rallyHp = Math.max(this.player.hp, this.player.rallyHp - 55 * dt);
    } else {
      this.player.rallyHp = this.player.hp;
    }

    if (this.player.shieldRegenDelay > 0) {
      this.player.shieldRegenDelay -= dt;
    } else if (this.player.shield < this.stats.shieldMax) {
      this.player.shield = Math.min(this.stats.shieldMax, this.player.shield + 8 * dt);
    }

    // Active skill cooldowns
    for (const s of this.activeSkillSlots) {
      if (s.cooldown > 0) s.cooldown = Math.max(0, s.cooldown - dt);
    }

    // 2. Auto-firing weapon system
    this.updateWeapon(dt);

    // 3. Pet & Combat drones
    this.updatePet(dt);
    this.updateDrones(dt);

    // 4. Horde Director & Events
    this.updateHordeDirector(dt);

    // 5. Enemies, Nests, Boss
    this.updateNests(dt);
    this.updateEnemies(dt);
    if (this.boss) this.updateBoss(dt);

    // 6. Projectiles, Hazards, Pickups, Extraction
    this.updateProjectiles(dt);
    this.updateHazards(dt);
    this.updatePickups(dt);
    this.updateExtraction(dt);
    this.updateParticlesAndTexts(dt);

    // Check objective completion -> unlock extraction & spawn Boss
    this.checkObjectivesAndBoss();

    // Throttled HUD snapshots (~15Hz) to avoid React 60Hz reconciliation
    this.hudTimer += dt;
    if (this.hudTimer >= 0.065) {
      this.hudTimer = 0;
      this.emitHud();
    }
  }

  private updateAimAngle(): void {
    let desired = this.player.aimAngle;
    if (this.aimJoystick.active) {
      desired = Math.atan2(this.aimJoystick.y, this.aimJoystick.x);
    } else if (this.hasMouseMoved) {
      const worldX = this.mouseScreenX + (this.camX - this.viewW / 2);
      const worldY = this.mouseScreenY + (this.camY - this.viewH / 2);
      desired = Math.atan2(worldY - this.player.y, worldX - this.player.x);
    } else {
      // Cuando no se apunta manualmente, orientar suavemente hacia la dirección de movimiento
      const move = this.getMoveVector();
      if (Math.hypot(move.x, move.y) > 0.15) {
        desired = Math.atan2(move.y, move.x);
      }
    }

    // Asistencia de apuntado sutil opcional (solo cuando el jugador está apuntando activamente)
    const assist = this.saveSnapshot.settings.aimAssist;
    if (assist > 0 && (this.aimJoystick.active || this.hasMouseMoved)) {
      let bestTarget: { x: number; y: number } | null = null;
      let bestDot = 0.94 - assist * 0.08;
      for (const e of this.enemies) {
        if (e.dyingTimer > 0) continue;
        const dx = e.x - this.player.x;
        const dy = e.y - this.player.y;
        const d = Math.hypot(dx, dy);
        if (d > 450 || d < 12) continue;
        const dot = (dx / d) * Math.cos(desired) + (dy / d) * Math.sin(desired);
        if (dot > bestDot) {
          bestDot = dot;
          bestTarget = e;
        }
      }
      if (!bestTarget && this.boss) {
        const dx = this.boss.x - this.player.x;
        const dy = this.boss.y - this.player.y;
        const d = Math.hypot(dx, dy);
        if (d < 500) {
          const dot = (dx / d) * Math.cos(desired) + (dy / d) * Math.sin(desired);
          if (dot > bestDot) bestTarget = this.boss;
        }
      }
      if (bestTarget) {
        const toAngle = Math.atan2(bestTarget.y - this.player.y, bestTarget.x - this.player.x);
        const diff = Math.atan2(Math.sin(toAngle - desired), Math.cos(toAngle - desired));
        desired += diff * assist * 0.25;
      }
    }

    this.player.aimAngle = desired;
  }

  private updateWeapon(dt: number): void {
    const weapon = this.weapons[this.player.activeWeaponIndex];
    const idx = this.player.activeWeaponIndex;

    if (this.player.reloading) {
      this.player.reloadTimer -= dt * this.stats.reloadSpeed;
      if (this.player.reloadTimer <= 0) {
        this.player.reloading = false;
        this.player.ammo[idx] = weapon.magSize;
      }
      return;
    }

    if (this.player.fireTimer > 0) this.player.fireTimer -= dt;
    if (this.player.fireTimer > 0) return;

    // Disparo manual Twin-Stick: Solo dispara cuando se apunta con el joystick derecho
    // o se pulsa el ratón / barra espaciadora en PC. Se elimina el autodisparo descontrolado.
    const isAimFiring = this.aimJoystick.active && Math.hypot(this.aimJoystick.x, this.aimJoystick.y) >= 0.22;
    const wantsToShoot = isAimFiring || this.mouseDown || this.keys.has('Space');
    if (!wantsToShoot) return;

    if (this.player.ammo[idx] <= 0) {
      this.player.reloading = true;
      this.player.reloadTimer = weapon.reloadTime;
      return;
    }

    // Fire shot
    this.player.ammo[idx]--;
    this.player.fireTimer = 1 / (weapon.fireRate * this.stats.attackSpeed);
    const range = weapon.range * this.stats.range;
    const dmgBase = (weapon.baseDamage + this.stats.damage * 0.72);
    const isManualCritRoll = Math.random();

    for (let i = 0; i < weapon.projectilesPerShot; i++) {
      const spread = (Math.random() - 0.5) * weapon.spreadRad;
      const angle = this.player.aimAngle + spread;
      this.spawnProjectile({
        fromPlayer: true,
        x: this.player.x + Math.cos(this.player.aimAngle) * 20,
        y: this.player.y + Math.sin(this.player.aimAngle) * 20,
        vx: Math.cos(angle) * weapon.projectileSpeed,
        vy: Math.sin(angle) * weapon.projectileSpeed,
        maxLife: range / weapon.projectileSpeed,
        damage: dmgBase,
        damageType: weapon.damageType,
        radius: weapon.family === 'rifle_plasma' ? 6 : weapon.family === 'arma_electrica' ? 5 : 4,
        pierceLeft: weapon.pierce,
        chainLeft: weapon.chainCount,
        color: weapon.color,
        statusEffect: weapon.statusEffect,
        statusChance: weapon.statusChance,
        isCrit: isManualCritRoll < this.stats.critChance,
      });
    }

    // Muzzle burst
    this.spawnBurst(
      this.player.x + Math.cos(this.player.aimAngle) * 24,
      this.player.y + Math.sin(this.player.aimAngle) * 24,
      weapon.color,
      3,
      90
    );
    audio.playShoot(weapon.family);

    if (this.player.ammo[idx] <= 0) {
      this.player.reloading = true;
      this.player.reloadTimer = weapon.reloadTime;
    }
  }

  private updatePet(dt: number): void {
    const pet = this.saveSnapshot.pets.find((p) => p.id === this.saveSnapshot.activePetId);
    if (!pet || !pet.unlocked) return;

    const targetX = this.player.x + Math.cos(this.elapsedSec * 1.4) * 48;
    const targetY = this.player.y + Math.sin(this.elapsedSec * 1.4) * 48;
    this.petPos.x += (targetX - this.petPos.x) * Math.min(1, dt * 5);
    this.petPos.y += (targetY - this.petPos.y) * Math.min(1, dt * 5);
    this.petPos.fireTimer -= dt;

    if (pet.type === 'dron_ataque' || pet.type === 'organismo_mutante') {
      const target = this.findNearestTarget(this.petPos.x, this.petPos.y, 380);
      if (target) {
        this.petPos.angle = Math.atan2(target.y - this.petPos.y, target.x - this.petPos.x);
        if (this.petPos.fireTimer <= 0) {
          this.petPos.fireTimer = pet.type === 'organismo_mutante' ? 1.05 : 0.72;
          this.spawnProjectile({
            fromPlayer: true,
            x: this.petPos.x,
            y: this.petPos.y,
            vx: Math.cos(this.petPos.angle) * 560,
            vy: Math.sin(this.petPos.angle) * 560,
            maxLife: 0.75,
            damage: pet.powerStat * this.stats.dronePower * (1 + (pet.level - 1) * 0.14),
            damageType: pet.type === 'organismo_mutante' ? 'biologico' : 'energetico',
            radius: 4,
            pierceLeft: 0,
            chainLeft: this.activeSynergies.includes('syn_elec_dron') ? 2 : 0,
            color: pet.type === 'organismo_mutante' ? '#10b981' : '#f59e0b',
            statusEffect: pet.type === 'organismo_mutante' ? 'veneno' : undefined,
            statusChance: 0.6,
          });
        }
      }
    }
  }

  private updateDrones(dt: number): void {
    for (let i = this.drones.length - 1; i >= 0; i--) {
      const d = this.drones[i];
      d.life -= dt;
      if (d.life <= 0) {
        this.drones.splice(i, 1);
        continue;
      }
      const ox = this.player.x + Math.cos(this.elapsedSec * 2.2 + i * Math.PI) * 62;
      const oy = this.player.y + Math.sin(this.elapsedSec * 2.2 + i * Math.PI) * 62;
      d.x += (ox - d.x) * Math.min(1, dt * 6);
      d.y += (oy - d.y) * Math.min(1, dt * 6);
      d.fireTimer -= dt;
      const target = this.findNearestTarget(d.x, d.y, 400);
      if (target && d.fireTimer <= 0) {
        d.angle = Math.atan2(target.y - d.y, target.x - d.x);
        d.fireTimer = 0.42;
        this.spawnProjectile({
          fromPlayer: true,
          x: d.x,
          y: d.y,
          vx: Math.cos(d.angle) * 620,
          vy: Math.sin(d.angle) * 620,
          maxLife: 0.72,
          damage: (20 + this.stats.damage * 0.45) * this.stats.dronePower,
          damageType: d.electric ? 'electrico' : 'cinetico',
          radius: 4,
          pierceLeft: 0,
          chainLeft: d.electric ? 2 : 0,
          color: d.electric ? '#67e8f9' : '#fbbf24',
        });
      }
    }
  }

  private updateHordeDirector(dt: number): void {
    const objDone = this.objectives.filter((o) => o.completed).length;
    const activeLiving = this.enemies.filter((e) => e.dyingTimer <= 0).length;
    const plan = computeHordePlan({
      elapsedSec: this.elapsedSec,
      playerLevel: this.player.level,
      objectivesCompleted: objDone,
      activeEnemies: activeLiving,
      difficulty: this.difficulty,
      profileCap: this.profileCap,
      zoneEnemies: this.zone.enemies,
    });

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && plan.canSpawn) {
      this.spawnTimer = plan.spawnIntervalSec;
      for (let i = 0; i < plan.batchSize; i++) {
        if (this.enemies.length >= plan.effectiveCap) break;
        const archetype = pickEnemyArchetype(this.zone.enemies, this.elapsedSec);
        const isElite = Math.random() < plan.eliteChance;
        this.spawnEnemyAroundPlayer(archetype, isElite);
      }
    }

    // Periodic special survival event after 45s
    if (!this.activeEvent && this.elapsedSec > 48 && Math.floor(this.elapsedSec) % 75 === 0) {
      this.activeEvent = {
        label: 'Oleada de contención',
        timer: 0,
        duration: 15,
        rewardDone: false,
      };
      this.pushAlert('Evento activo: Oleada de contención');
      for (let i = 0; i < 4; i++) {
        this.spawnEnemyAroundPlayer(i === 0 ? 'tanque' : 'corredor', i === 0);
      }
    }

    if (this.activeEvent) {
      this.activeEvent.timer += dt;
      if (this.activeEvent.timer >= this.activeEvent.duration) {
        if (!this.activeEvent.rewardDone) {
          this.activeEvent.rewardDone = true;
          this.tempLoot.credits += Math.round(95 * this.difficulty.rewardMult);
          this.tempLoot.materials.nucleo_energetico += 1;
          this.spawnFloatingText(this.player.x, this.player.y - 30, '+Recompensa de evento', '#f59e0b', true);
          audio.playPickup();
        }
        this.activeEvent = null;
      }
    }
  }

  private spawnEnemyAroundPlayer(archetype: EnemyArchetype, isElite: boolean): void {
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.max(this.viewW, this.viewH) * 0.56 + 60 + Math.random() * 140;
    const x = Math.max(60, Math.min(WORLD_SIZE - 60, this.player.x + Math.cos(angle) * dist));
    const y = Math.max(60, Math.min(WORLD_SIZE - 60, this.player.y + Math.sin(angle) * dist));
    this.spawnEnemy(archetype, x, y, isElite);
  }

  private spawnEnemy(archetype: EnemyArchetype, x: number, y: number, isElite: boolean): void {
    const def = ENEMY_DEFS[archetype];
    const hpScale = this.difficulty.enemyHpMult * (isElite ? 2.4 : 1) * (1 + this.elapsedSec / 340);
    const dmgScale = this.difficulty.enemyDmgMult * (isElite ? 1.3 : 1);
    this.enemies.push({
      id: this.nextEntityId++,
      archetype,
      isElite,
      x,
      y,
      vx: 0,
      vy: 0,
      radius: isElite ? Math.round(def.radius * 1.25) : def.radius,
      hp: Math.round(def.hp * hpScale),
      maxHp: Math.round(def.hp * hpScale),
      damage: Math.round(def.damage * dmgScale),
      speed: def.speed * this.difficulty.enemySpeedMult * (isElite ? 1.06 : 1),
      angle: 0,
      hitFlash: 0,
      attackCooldown: 0.6 + Math.random() * 0.8,
      windupTimer: 0,
      windupType: 'none',
      dashDirX: 0,
      dashDirY: 0,
      dashTimer: 0,
      aiTick: Math.random() * 0.25,
      dyingTimer: 0,
      statuses: [],
      strafeSign: Math.random() < 0.5 ? 1 : -1,
    });
  }

  private updateNests(dt: number): void {
    for (let i = this.nests.length - 1; i >= 0; i--) {
      const n = this.nests[i];
      n.pulse += dt * 3;
      if (n.hitFlash > 0) n.hitFlash -= dt;
      n.spawnTimer -= dt;
      const dToPlayer = Math.hypot(this.player.x - n.x, this.player.y - n.y);
      if (n.spawnTimer <= 0 && dToPlayer < 750 && this.enemies.length < this.profileCap) {
        n.spawnTimer = 8.5;
        this.spawnEnemy('corredor', n.x + (Math.random() - 0.5) * 40, n.y + (Math.random() - 0.5) * 40, false);
      }
      if (n.hp <= 0) {
        this.spawnBurst(n.x, n.y, '#10b981', 26, 220);
        this.addTrauma(0.35);
        audio.playExplosion();
        this.tempLoot.materials.biomasa += 3;
        this.tempLoot.credits += Math.round(55 * this.difficulty.rewardMult);
        this.score += 180;
        const obj = this.objectives.find((o) => o.type === 'nests');
        if (obj && !obj.completed) {
          obj.current = Math.min(obj.target, obj.current + 1);
          if (obj.current >= obj.target) obj.completed = true;
        }
        this.nests.splice(i, 1);
      }
    }
  }

  private updateEnemies(dt: number): void {
    let activeAttackTokens = 0;
    for (const e of this.enemies) {
      if (e.windupType !== 'none') activeAttackTokens++;
    }
    const maxTokens = 4;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.dyingTimer > 0) {
        e.dyingTimer -= dt;
        if (e.dyingTimer <= 0) this.enemies.splice(i, 1);
        continue;
      }

      // Status effects
      let speedMult = 1;
      let stunned = false;
      for (let sIdx = e.statuses.length - 1; sIdx >= 0; sIdx--) {
        const st = e.statuses[sIdx];
        st.duration -= dt;
        if (st.type === 'ralentizacion') speedMult *= 0.58;
        if (st.type === 'aturdimiento') stunned = true;
        if (st.type === 'quemadura' || st.type === 'veneno' || st.type === 'infeccion') {
          e.hp -= st.magnitude * st.stacks * dt;
        }
        if (st.duration <= 0) e.statuses.splice(sIdx, 1);
      }
      if (e.hp <= 0) {
        this.killEnemy(e);
        continue;
      }

      if (stunned) continue;

      const dx = this.player.x - e.x;
      const dy = this.player.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = dx / dist;
      const ny = dy / dist;
      e.angle = Math.atan2(dy, dx);

      // Staggered AI frequency for far enemies (performance optimization per spec)
      const isFar = dist > 620;
      e.aiTick -= dt;
      if (e.attackCooldown > 0) e.attackCooldown -= dt;

      // Active windup handling (telegraphs!)
      if (e.windupTimer > 0) {
        e.windupTimer -= dt;
        if (e.windupTimer <= 0) {
          if (e.windupType === 'explode') {
            this.spawnBurst(e.x, e.y, '#f59e0b', 24, 240);
            this.addTrauma(0.32);
            audio.playExplosion();
            if (Math.hypot(this.player.x - e.x, this.player.y - e.y) <= 95 + this.player.radius) {
              this.damagePlayer(e.damage);
            }
            this.killEnemy(e);
            continue;
          } else if (e.windupType === 'shoot') {
            this.spawnProjectile({
              fromPlayer: false,
              x: e.x + nx * (e.radius + 6),
              y: e.y + ny * (e.radius + 6),
              vx: nx * 310,
              vy: ny * 310,
              maxLife: 1.9,
              damage: e.damage,
              damageType: 'energetico',
              radius: 6,
              pierceLeft: 0,
              chainLeft: 0,
              color: e.archetype === 'volador' ? '#2dd4bf' : '#ef4444',
            });
            e.attackCooldown = ENEMY_DEFS[e.archetype].attackCooldown;
          } else if (e.windupType === 'dash') {
            e.dashTimer = 0.28;
            e.attackCooldown = 2.6;
          } else if (e.windupType === 'slam') {
            this.spawnBurst(e.x, e.y, '#f97316', 16, 150);
            if (Math.hypot(this.player.x - e.x, this.player.y - e.y) <= 82 + this.player.radius) {
              this.damagePlayer(e.damage);
            }
            e.attackCooldown = 1.9;
          }
          e.windupType = 'none';
        }
        continue;
      }

      if (e.dashTimer > 0) {
        e.dashTimer -= dt;
        e.x += e.dashDirX * e.speed * 2.55 * dt;
        e.y += e.dashDirY * e.speed * 2.55 * dt;
        if (Math.hypot(this.player.x - e.x, this.player.y - e.y) < e.radius + this.player.radius + 2) {
          this.damagePlayer(e.damage);
          e.dashTimer = 0;
        }
        this.resolveCircleObstacles(e);
        continue;
      }

      // Movement policies per archetype
      let moveX = nx;
      let moveY = ny;

      if (e.archetype === 'artillero') {
        if (dist < 185) {
          moveX = -nx * 0.65;
          moveY = -ny * 0.65;
        } else if (dist < 290) {
          moveX = -ny * e.strafeSign * 0.6;
          moveY = nx * e.strafeSign * 0.6;
        }
        if (dist < 350 && e.attackCooldown <= 0 && activeAttackTokens < maxTokens) {
          e.windupType = 'shoot';
          e.windupTimer = 0.55;
          activeAttackTokens++;
        }
      } else if (e.archetype === 'volador') {
        const wave = Math.sin(this.elapsedSec * 2.4 + e.id) * 0.65;
        moveX = nx * 0.72 - ny * wave;
        moveY = ny * 0.72 + nx * wave;
        if (dist < 250 && e.attackCooldown <= 0 && activeAttackTokens < maxTokens) {
          e.windupType = 'shoot';
          e.windupTimer = 0.5;
          activeAttackTokens++;
        }
      } else if (e.archetype === 'acechador') {
        if (dist > 155) {
          moveX = nx * 0.85 - ny * e.strafeSign * 0.4;
          moveY = ny * 0.85 + nx * e.strafeSign * 0.4;
        } else if (e.attackCooldown <= 0 && activeAttackTokens < maxTokens) {
          e.windupType = 'dash';
          e.windupTimer = 0.46;
          e.dashDirX = nx;
          e.dashDirY = ny;
          activeAttackTokens++;
        }
      } else if (e.archetype === 'explosivo') {
        if (dist <= 78 && e.attackCooldown <= 0) {
          e.windupType = 'explode';
          e.windupTimer = 0.62;
          continue;
        }
      } else if (e.archetype === 'tanque') {
        if (dist <= 70 && e.attackCooldown <= 0 && activeAttackTokens < maxTokens) {
          e.windupType = 'slam';
          e.windupTimer = 0.58;
          activeAttackTokens++;
        }
      } else {
        // corredor slight swarm wobble
        const wobble = Math.sin(this.elapsedSec * 3.5 + e.id * 1.7) * 0.18;
        moveX = nx - ny * wobble;
        moveY = ny + nx * wobble;
      }

      const stepDt = isFar ? (e.aiTick <= 0 ? 0.14 : 0) : dt;
      if (isFar && e.aiTick <= 0) e.aiTick = 0.14;

      if (stepDt > 0) {
        const mLen = Math.hypot(moveX, moveY) || 1;
        e.vx = (moveX / mLen) * e.speed * speedMult;
        e.vy = (moveY / mLen) * e.speed * speedMult;
        e.x = Math.max(e.radius + 10, Math.min(WORLD_SIZE - e.radius - 10, e.x + e.vx * stepDt));
        e.y = Math.max(e.radius + 10, Math.min(WORLD_SIZE - e.radius - 10, e.y + e.vy * stepDt));
      }

      // Ground enemies collide with cover; flyers soar over obstacles
      if (e.archetype !== 'volador') {
        this.resolveCircleObstacles(e);
      }

      // Contact melee damage (for corredor/tanque/acechador)
      if (dist < e.radius + this.player.radius + 3 && e.attackCooldown <= 0 && e.archetype !== 'explosivo') {
        this.damagePlayer(e.damage);
        e.attackCooldown = ENEMY_DEFS[e.archetype].attackCooldown;
      }
    }

    // Soft enemy separation so hordas stay crisp and never stack into a single pixel
    const len = this.enemies.length;
    for (let i = 0; i < len; i++) {
      const a = this.enemies[i];
      if (a.dyingTimer > 0) continue;
      for (let j = i + 1; j < len && j < i + 10; j++) {
        const b = this.enemies[j];
        if (b.dyingTimer > 0) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minDist = a.radius + b.radius + 1;
        const dSq = dx * dx + dy * dy;
        if (dSq > 0.01 && dSq < minDist * minDist) {
          const d = Math.sqrt(dSq);
          const push = (minDist - d) * 0.45;
          const px = (dx / d) * push;
          const py = (dy / d) * push;
          a.x -= px;
          a.y -= py;
          b.x += px;
          b.y += py;
        }
      }
    }
  }

  private updateBoss(dt: number): void {
    const b = this.boss!;
    if (b.hitFlash > 0) b.hitFlash -= dt;
    if (b.barrierTimer > 0) b.barrierTimer -= dt;

    // Phase 2 transition at 50% HP
    if (b.phase === 1 && b.hp <= b.maxHp * 0.5) {
      b.phase = 2;
      this.hitstop = 0.08;
      this.addTrauma(0.55);
      this.pushAlert(`${b.name} entra en Fase 2`);
      audio.playBossWarning();
      if (b.bossId === 'guardian_nucleo') b.barrierTimer = 3.0;
      else {
        for (let i = 0; i < 3; i++) {
          this.spawnEnemy('corredor', b.x + Math.cos(i * 2.1) * 70, b.y + Math.sin(i * 2.1) * 70, false);
        }
      }
    }

    const dx = this.player.x - b.x;
    const dy = this.player.y - b.y;
    const dist = Math.hypot(dx, dy) || 1;
    const angle = Math.atan2(dy, dx);

    if (b.chargeActive > 0) {
      b.chargeActive -= dt;
      b.x = Math.max(b.radius + 20, Math.min(WORLD_SIZE - b.radius - 20, b.x + Math.cos(b.telegraphAngle) * b.speed * 3.1 * dt));
      b.y = Math.max(b.radius + 20, Math.min(WORLD_SIZE - b.radius - 20, b.y + Math.sin(b.telegraphAngle) * b.speed * 3.1 * dt));
      if (dist < b.radius + this.player.radius + 4) {
        this.damagePlayer(Math.round(b.damage * 1.15));
        b.chargeActive = 0;
      }
      this.resolveCircleObstacles(b);
      return;
    }

    if (b.telegraphTimer > 0) {
      b.telegraphTimer -= dt;
      if (b.telegraphTimer <= 0) {
        if (b.telegraphKind === 'charge') {
          b.chargeActive = 0.52;
        } else if (b.telegraphKind === 'slam') {
          this.spawnBurst(b.x, b.y, '#ef4444', 32, 270);
          this.addTrauma(0.5);
          audio.playExplosion();
          if (dist < 155 + this.player.radius) this.damagePlayer(b.damage);
        } else if (b.telegraphKind === 'barrage') {
          const count = b.phase === 2 ? 12 : 8;
          for (let i = 0; i < count; i++) {
            const a = (Math.PI * 2 * i) / count + this.elapsedSec * 0.6;
            this.spawnProjectile({
              fromPlayer: false,
              x: b.x,
              y: b.y,
              vx: Math.cos(a) * (b.phase === 2 ? 320 : 265),
              vy: Math.sin(a) * (b.phase === 2 ? 320 : 265),
              maxLife: 2.6,
              damage: Math.round(b.damage * 0.72),
              damageType: 'energetico',
              radius: 8,
              pierceLeft: 0,
              chainLeft: 0,
              color: b.bossId === 'guardian_nucleo' ? '#38bdf8' : '#fb7185',
            });
          }
          audio.playSkill('tech');
        }
        b.telegraphKind = 'none';
        b.attackTimer = b.phase === 2 ? 2.1 : 2.9;
      }
      return;
    }

    // Smooth pursuit
    b.x += (dx / dist) * b.speed * (b.phase === 2 ? 1.2 : 1) * dt;
    b.y += (dy / dist) * b.speed * (b.phase === 2 ? 1.2 : 1) * dt;
    this.resolveCircleObstacles(b);

    b.attackTimer -= dt;
    if (b.attackTimer <= 0) {
      b.patternIdx = (b.patternIdx + 1) % 3;
      b.telegraphAngle = angle;
      if (b.bossId === 'coloso_colmena') {
        if (b.patternIdx === 0) {
          b.telegraphKind = 'charge';
          b.telegraphTimer = 0.7;
        } else if (b.patternIdx === 1) {
          b.telegraphKind = 'slam';
          b.telegraphTimer = 0.8;
        } else {
          b.telegraphKind = 'barrage';
          b.telegraphTimer = 0.65;
        }
      } else {
        if (b.patternIdx === 0 || b.patternIdx === 2) {
          b.telegraphKind = 'barrage';
          b.telegraphTimer = 0.62;
        } else {
          this.spawnHazard(this.player.x, this.player.y, 108, 1.5, 'boss_blast', Math.round(b.damage * 0.9), false);
          b.attackTimer = b.phase === 2 ? 1.9 : 2.6;
        }
      }
    }

    if (dist < b.radius + this.player.radius + 4) {
      this.damagePlayer(Math.round(b.damage * 0.65));
    }
  }

  private updateProjectiles(dt: number): void {
    for (const p of this.projectiles) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.x < 0 || p.y < 0 || p.x > WORLD_SIZE || p.y > WORLD_SIZE) {
        p.active = false;
        continue;
      }

      // Obstacle hit
      let hitWall = false;
      for (const o of this.obstacles) {
        if (p.x + p.radius > o.x && p.x - p.radius < o.x + o.w && p.y + p.radius > o.y && p.y - p.radius < o.y + o.h) {
          hitWall = true;
          break;
        }
      }
      if (hitWall) {
        this.spawnBurst(p.x, p.y, p.color, 3, 75);
        p.active = false;
        continue;
      }

      if (p.fromPlayer) {
        // Nests
        for (const n of this.nests) {
          if (Math.hypot(p.x - n.x, p.y - n.y) <= n.radius + p.radius) {
            n.hp -= p.damage;
            n.hitFlash = 0.08;
            this.damageDealt += p.damage;
            this.spawnBurst(p.x, p.y, '#34d399', 4, 80);
            p.active = false;
            break;
          }
        }
        if (!p.active) continue;

        // Boss
        if (this.boss && !p.hitIds.includes(this.boss.id)) {
          if (Math.hypot(p.x - this.boss.x, p.y - this.boss.y) <= this.boss.radius + p.radius) {
            this.damageBoss(p.damage, p.damageType);
            if (this.boss) {
              p.hitIds.push(this.boss.id);
            }
            if (p.pierceLeft > 0) p.pierceLeft--;
            else p.active = false;
          }
        }
        if (!p.active) continue;

        // Enemies
        for (const e of this.enemies) {
          if (!e || e.dyingTimer > 0 || p.hitIds.includes(e.id)) continue;
          if (Math.hypot(p.x - e.x, p.y - e.y) <= e.radius + p.radius) {
            p.hitIds.push(e.id);
            const killed = this.damageEnemy(e, p.damage, p.damageType, Boolean(p.isCrit));
            if (p.statusEffect && (!p.statusChance || Math.random() < p.statusChance)) {
              applyStatusEffect(e.statuses, p.statusEffect, 2.5, p.statusEffect === 'quemadura' ? 9 : 0.45);
            }
            if (p.isCrit && this.activeSynergies.includes('syn_plasma_crit')) {
              this.spawnBurst(e.x, e.y, '#38bdf8', 9, 130);
            }
            if (p.chainLeft > 0 && !killed) {
              p.chainLeft--;
              const next = this.enemies.find(
                (other) => other.dyingTimer <= 0 && !p.hitIds.includes(other.id) && Math.hypot(other.x - e.x, other.y - e.y) < 165
              );
              if (next) {
                this.damageEnemy(next, p.damage * 0.65, 'electrico', false);
                p.hitIds.push(next.id);
              }
            }
            if (p.pierceLeft > 0) p.pierceLeft--;
            else {
              p.active = false;
              break;
            }
          }
        }
      } else {
        // Enemy projectile hits player
        if (Math.hypot(p.x - this.player.x, p.y - this.player.y) <= this.player.radius + p.radius) {
          this.damagePlayer(p.damage);
          p.active = false;
        }
      }
    }
  }

  private updateHazards(dt: number): void {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      z.life += dt;
      z.tickTimer -= dt;
      if (z.life >= z.maxLife) {
        if (z.kind === 'boss_blast' && !z.fromPlayer) {
          this.spawnBurst(z.x, z.y, '#ef4444', 20, 210);
          if (Math.hypot(this.player.x - z.x, this.player.y - z.y) <= z.radius + this.player.radius) {
            this.damagePlayer(z.damage);
          }
        }
        this.zones.splice(i, 1);
        continue;
      }

      if (z.fromPlayer && z.tickTimer <= 0) {
        z.tickTimer = 0.35;
        for (const e of this.enemies) {
          if (e.dyingTimer > 0) continue;
          if (Math.hypot(e.x - z.x, e.y - z.y) <= z.radius + e.radius) {
            const type = z.kind === 'thermal' ? 'termico' : z.kind === 'bio_cloud' ? 'biologico' : z.kind === 'stasis' ? 'electrico' : 'energetico';
            this.damageEnemy(e, z.damage * 0.42, type, false);
            if (z.kind === 'stasis') applyStatusEffect(e.statuses, 'ralentizacion', 1.2, 0.55);
            if (z.kind === 'thermal') applyStatusEffect(e.statuses, 'quemadura', 2.0, 12);
          }
        }
        if (this.boss && Math.hypot(this.boss.x - z.x, this.boss.y - z.y) <= z.radius + this.boss.radius) {
          this.damageBoss(z.damage * 0.38, 'energetico');
        }
      }
    }
  }

  private updatePickups(dt: number): void {
    const magnetRange = 135;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.bob += dt * 4;
      const dx = this.player.x - p.x;
      const dy = this.player.y - p.y;
      const dist = Math.hypot(dx, dy);

      if (p.kind !== 'sample' && dist < magnetRange) {
        const pull = 360 * dt;
        p.x += (dx / Math.max(1, dist)) * pull;
        p.y += (dy / Math.max(1, dist)) * pull;
      }

      if (dist <= this.player.radius + 18) {
        if (p.kind === 'xp') {
          this.gainXp(p.value);
        } else if (p.kind === 'credits') {
          this.tempLoot.credits += p.value;
          audio.playPickup();
        } else if (p.kind === 'heal') {
          this.player.hp = Math.min(this.stats.maxHp, this.player.hp + p.value);
          this.spawnFloatingText(this.player.x, this.player.y - 20, `+${p.value}`, '#10b981', false);
          audio.playPickup();
        } else if (p.kind === 'material' && p.materialId) {
          this.tempLoot.materials[p.materialId] += p.value;
          audio.playPickup();
        } else if (p.kind === 'sample') {
          this.tempLoot.materials.biomasa += 2;
          this.score += 120;
          const obj = this.objectives.find((o) => o.type === 'samples');
          if (obj && !obj.completed) {
            obj.current = Math.min(obj.target, obj.current + 1);
            if (obj.current >= obj.target) obj.completed = true;
          }
          this.spawnFloatingText(this.player.x, this.player.y - 28, 'Muestra recuperada', '#2dd4bf', true);
          audio.playPickup();
        }
        this.pickups.splice(i, 1);
      }
    }
  }

  private updateExtraction(dt: number): void {
    if (!this.extraction.available) return;
    const dist = Math.hypot(this.player.x - this.extraction.x, this.player.y - this.extraction.y);
    if (dist <= this.extraction.radius) {
      this.extraction.active = true;
      this.extraction.progressSec += dt;
      if (this.extraction.progressSec >= this.extraction.durationSec) {
        this.finishExpedition('extracted');
      }
    } else if (this.extraction.progressSec > 0) {
      this.extraction.progressSec = Math.max(0, this.extraction.progressSec - dt * 0.4);
    }
  }

  private checkObjectivesAndBoss(): void {
    const coreDone = this.objectives.every((o) => o.completed);
    if (coreDone && !this.extraction.available) {
      this.extraction.available = true;
      this.pushAlert('Extracción disponible · Alcanza la baliza o enfrenta al jefe');
    }

    // Spawn boss once 2/3 objectives done OR 95 seconds elapsed
    const doneCount = this.objectives.filter((o) => o.completed).length;
    if (!this.bossSpawned && (doneCount >= 2 || this.elapsedSec >= 95)) {
      this.bossSpawned = true;
      const bDef = BOSS_DEFS[this.zone.bossId];
      const hpScaled = Math.round(bDef.hp * this.difficulty.enemyHpMult);
      this.boss = {
        id: this.nextEntityId++,
        bossId: bDef.id,
        name: bDef.name,
        title: bDef.title,
        x: Math.max(180, Math.min(WORLD_SIZE - 180, this.player.x + 420)),
        y: Math.max(180, Math.min(WORLD_SIZE - 180, this.player.y - 240)),
        vx: 0,
        vy: 0,
        radius: bDef.radius,
        hp: hpScaled,
        maxHp: hpScaled,
        damage: Math.round(bDef.damage * this.difficulty.enemyDmgMult),
        speed: bDef.speed * this.difficulty.enemySpeedMult,
        phase: 1,
        hitFlash: 0,
        attackTimer: 2.2,
        patternIdx: 0,
        telegraphTimer: 0,
        telegraphKind: 'none',
        telegraphAngle: 0,
        chargeActive: 0,
        barrierTimer: 0,
        statuses: [],
      };
      this.pushAlert(`Amenaza jefe detectada: ${bDef.name}`);
      audio.playBossWarning();
    }
  }

  private damageEnemy(
    e: EnemyEntity,
    rawDamage: number,
    damageType: WeaponDef['damageType'],
    forceCrit: boolean
  ): boolean {
    const def = ENEMY_DEFS[e.archetype];
    const result = calculateDamage({
      baseDamage: rawDamage,
      damageType,
      energyDamageBonus: this.stats.energyDamage,
      bioDamageBonus: this.stats.bioDamage,
      critChance: forceCrit ? 1 : this.stats.critChance,
      critDamage: this.stats.critDamage,
      targetDefense: e.isElite ? 16 : 6,
      targetWeakness: def.weakness,
      targetResistance: def.resistance,
      targetVulnerable: e.statuses.some((s) => s.type === 'vulnerabilidad'),
      isEliteOrBoss: e.isElite,
      eliteDamageBonus: this.stats.eliteDamage,
    });

    e.hp -= result.amount;
    e.hitFlash = 0.065;
    this.damageDealt += result.amount;
    if (result.isCrit) {
      this.hitstop = Math.max(this.hitstop, 0.022);
      this.spawnFloatingText(e.x, e.y - e.radius, `${result.amount}!`, '#f59e0b', true);
    } else if (Math.random() < 0.45) {
      this.spawnFloatingText(e.x, e.y - e.radius, `${result.amount}`, '#e2e8f0', false);
    }
    this.spawnBurst(e.x, e.y, result.isCrit ? '#f59e0b' : def.accent, 4, 95);
    audio.playHit(result.isCrit);

    if (e.hp <= 0) {
      this.killEnemy(e);
      return true;
    }
    return false;
  }

  private damageBoss(rawDamage: number, damageType: WeaponDef['damageType']): void {
    if (!this.boss) return;
    const b = this.boss;
    const mult = b.barrierTimer > 0 ? 0.45 : 1;
    const result = calculateDamage({
      baseDamage: rawDamage * mult,
      damageType,
      energyDamageBonus: this.stats.energyDamage,
      bioDamageBonus: this.stats.bioDamage,
      critChance: this.stats.critChance,
      critDamage: this.stats.critDamage,
      targetDefense: 22,
      isEliteOrBoss: true,
      eliteDamageBonus: this.stats.eliteDamage,
    });

    b.hp -= result.amount;
    b.hitFlash = 0.06;
    this.damageDealt += result.amount;
    this.spawnFloatingText(b.x + (Math.random() - 0.5) * 30, b.y - b.radius, `${result.amount}`, result.isCrit ? '#f59e0b' : '#e2e8f0', result.isCrit);

    if (b.hp <= 0) {
      this.spawnBurst(b.x, b.y, '#f59e0b', 42, 320);
      this.addTrauma(0.75);
      this.hitstop = 0.1;
      audio.playExplosion();
      this.bossDefeated = true;
      this.boss = null;
      this.extraction.available = true;
      this.score += 1200;
      this.tempLoot.credits += Math.round(320 * this.difficulty.rewardMult);
      this.tempLoot.materials.cristal_evolucion += 2;
      this.tempLoot.materials.adn_mutante += 1;
      this.tempLoot.materials.nucleo_energetico += 3;
      const bossItemRarity: Rarity = this.difficulty.id === 'pesadilla' ? 'legendario' : this.difficulty.id === 'dificil' ? 'epico' : 'raro';
      this.tempLoot.items.push(generateLootItem(bossItemRarity, this.saveSnapshot.playerLevel + 1));
      this.gainXp(BOSS_DEFS[this.zone.bossId].xpValue);
      this.pushAlert('Jefe eliminado · Extracción lista y botín raro asegurado');
    }
  }

  private killEnemy(e: EnemyEntity): void {
    if (e.dyingTimer > 0) return;
    e.dyingTimer = 0.28;
    const def = ENEMY_DEFS[e.archetype];
    this.kills++;
    if (e.isElite) this.elitesKilled++;
    this.score += def.scoreValue * (e.isElite ? 3 : 1);

    const obj = this.objectives.find((o) => o.type === 'kills');
    if (obj && !obj.completed) {
      obj.current = Math.min(obj.target, obj.current + 1);
      if (obj.current >= obj.target) obj.completed = true;
    }

    this.spawnBurst(e.x, e.y, def.accent, e.isElite ? 22 : 10, e.isElite ? 210 : 140);
    if (e.isElite) {
      this.addTrauma(0.3);
      this.hitstop = 0.04;
    }
    audio.playKill(e.isElite);

    if (this.activeSynergies.includes('syn_biomasa_bio')) {
      this.spawnHazard(e.x, e.y, 62, 1.8, 'bio_cloud', 16, true);
    }

    // Loot drops
    this.pickups.push({
      id: this.nextEntityId++,
      kind: 'xp',
      x: e.x,
      y: e.y,
      value: Math.round(def.xpValue * (e.isElite ? 2.5 : 1)),
      bob: Math.random() * 5,
    });
    if (e.isElite || Math.random() < 0.32) {
      this.pickups.push({
        id: this.nextEntityId++,
        kind: 'credits',
        x: e.x + 8,
        y: e.y - 6,
        value: Math.round((e.isElite ? 42 : 12) * this.difficulty.rewardMult * this.zone.rewardMultiplier),
        bob: Math.random() * 5,
      });
    }
    if (e.isElite || Math.random() < 0.14) {
      const matRoll = Math.random();
      const mat: MaterialId = matRoll < 0.5 ? 'aleacion_lunar' : matRoll < 0.8 ? 'biomasa' : 'nucleo_energetico';
      this.pickups.push({
        id: this.nextEntityId++,
        kind: 'material',
        materialId: mat,
        x: e.x - 10,
        y: e.y + 8,
        value: e.isElite ? 2 : 1,
        bob: Math.random() * 5,
      });
    }
    if (Math.random() < 0.07) {
      this.pickups.push({
        id: this.nextEntityId++,
        kind: 'heal',
        x: e.x,
        y: e.y + 12,
        value: 22,
        bob: 0,
      });
    }
    if (e.isElite && Math.random() < 0.55) {
      const roll = Math.random();
      const rarity: Rarity =
        roll > 0.92 ? 'epico' : roll > 0.65 ? 'raro' : roll > 0.28 ? 'poco_comun' : 'comun';
      this.tempLoot.items.push(generateLootItem(rarity, this.saveSnapshot.playerLevel));
      this.spawnFloatingText(e.x, e.y - 26, `Botín ${RARITY_META[rarity].label}`, RARITY_META[rarity].color, true);
    }
  }

  private damagePlayer(rawAmount: number): void {
    if (this.player.invulnTimer > 0 || this.pendingDefeatTimer > 0) return;
    if (Math.random() < this.stats.dodgeChance) {
      this.spawnFloatingText(this.player.x, this.player.y - 22, 'Esquiva', '#a78bfa', false);
      return;
    }

    const mit = this.stats.defense / (this.stats.defense + 90);
    let dmg = Math.max(2, Math.round(rawAmount * (1 - mit)));
    if (this.player.shieldSkillTimer > 0) dmg = Math.round(dmg * 0.5);

    this.damageTaken += dmg;
    this.player.invulnTimer = 0.42;
    this.player.hitFlash = 0.14;
    this.player.shieldRegenDelay = 3.2;
    this.addTrauma(0.36);
    audio.playPlayerHurt();

    if (this.player.shield > 0) {
      const absorbed = Math.min(this.player.shield, dmg);
      this.player.shield -= absorbed;
      dmg -= absorbed;
    }
    if (dmg > 0) {
      this.player.hp = Math.max(0, this.player.hp - dmg);
      this.spawnFloatingText(this.player.x, this.player.y - 22, `-${dmg}`, '#ef4444', true);
    }

    if (this.player.hp <= 0) {
      this.spawnBurst(this.player.x, this.player.y, '#ef4444', 30, 220);
      audio.playDefeat();
      this.pendingDefeatTimer = 0.55;
    }
  }

  private gainXp(amount: number): void {
    this.player.xp += amount;
    this.tempLoot.xp += amount;
    const needed = xpForLevel(this.player.level);
    if (this.player.xp >= needed) {
      this.player.xp -= needed;
      this.player.level++;
      audio.playLevelUp();
      const choices = pickUpgradeChoices(
        this.abilityLevels,
        this.activeSkillSlots.map((s) => s.id),
        this.evolvedIds,
        3
      );
      if (choices.length > 0) {
        this.mode = 'levelup';
        this.onBlur();
        this.callbacks.onLevelUp(choices);
      }
    }
  }

  private finishExpedition(outcome: 'extracted' | 'defeat' | 'aborted'): void {
    this.mode = 'gameover';
    this.onBlur();

    let secured = this.tempLoot;
    let lost: LootBundle = { credits: 0, materials: createEmptyMaterials(), items: [], xp: 0 };
    let lostItemsCount = 0;

    if (outcome === 'defeat') {
      const split = splitDeathLoot(this.tempLoot, this.difficulty.deathLootLossPct);
      secured = split.secured;
      lost = split.lost;
      lostItemsCount = split.lostItemsCount;
    } else if (outcome === 'aborted') {
      // Aborting forfeits unsecured temporary loot
      secured = { credits: 0, materials: createEmptyMaterials(), items: [], xp: Math.round(this.tempLoot.xp * 0.25) };
      lost = this.tempLoot;
      lostItemsCount = this.tempLoot.items.length;
    } else {
      audio.playExtractComplete();
      // Bonus extraction multiplier
      secured = {
        ...this.tempLoot,
        credits: Math.round(this.tempLoot.credits * 1.25 * this.zone.rewardMultiplier),
        xp: Math.round(this.tempLoot.xp * 1.2),
      };
    }

    const bestScore = Math.max(this.saveSnapshot.highScore, this.score);
    const bossHpPct = this.boss ? Math.round((this.boss.hp / Math.max(1, this.boss.maxHp)) * 100) : 0;

    const snapshot: ExpeditionResultSnapshot = {
      outcome,
      planetName: this.planet.name,
      zoneName: this.zone.name,
      difficultyName: this.difficulty.name,
      timeSec: Math.round(this.elapsedSec),
      levelReached: this.player.level,
      enemiesKilled: this.kills,
      elitesKilled: this.elitesKilled,
      bossName: BOSS_DEFS[this.zone.bossId].name,
      bossDefeated: this.bossDefeated,
      bossHpRemainingPct: bossHpPct,
      damageDealt: Math.round(this.damageDealt),
      damageTaken: Math.round(this.damageTaken),
      objectivesCompleted: this.objectives.filter((o) => o.completed).length,
      objectivesTotal: this.objectives.length,
      score: Math.round(this.score),
      bestScore: Math.round(bestScore),
      securedCredits: secured.credits,
      lostCredits: lost.credits,
      securedMaterials: secured.materials,
      lostMaterials: lost.materials,
      securedItems: secured.items,
      lostItemsCount,
      xpGained: secured.xp,
      deathLossPct: Math.round(this.difficulty.deathLootLossPct * 100),
      newUnlocks: [],
    };

    this.callbacks.onFinish(snapshot);
  }

  private resolveCircleObstacles(ent: { x: number; y: number; radius: number }): void {
    for (const o of this.obstacles) {
      const closestX = Math.max(o.x, Math.min(ent.x, o.x + o.w));
      const closestY = Math.max(o.y, Math.min(ent.y, o.y + o.h));
      const dx = ent.x - closestX;
      const dy = ent.y - closestY;
      const distSq = dx * dx + dy * dy;
      if (distSq < ent.radius * ent.radius) {
        const dist = Math.sqrt(distSq) || 0.001;
        const push = ent.radius - dist;
        ent.x += (dx / dist) * push;
        ent.y += (dy / dist) * push;
      }
    }
  }

  private findNearestTarget(x: number, y: number, maxDist: number): { x: number; y: number } | null {
    let best: { x: number; y: number } | null = null;
    let bestD = maxDist;
    for (const e of this.enemies) {
      if (e.dyingTimer > 0) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    if (this.boss) {
      const d = Math.hypot(this.boss.x - x, this.boss.y - y);
      if (d < bestD) {
        bestD = d;
        best = this.boss;
      }
    }
    for (const n of this.nests) {
      const d = Math.hypot(n.x - x, n.y - y);
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    return best;
  }

  private hasTargetInRange(range: number): boolean {
    if (this.boss && Math.hypot(this.boss.x - this.player.x, this.boss.y - this.player.y) <= range + this.boss.radius) return true;
    for (const e of this.enemies) {
      if (e.dyingTimer <= 0 && Math.hypot(e.x - this.player.x, e.y - this.player.y) <= range + e.radius) return true;
    }
    for (const n of this.nests) {
      if (Math.hypot(n.x - this.player.x, n.y - this.player.y) <= range + n.radius) return true;
    }
    return false;
  }

  private spawnProjectile(data: Omit<Projectile, 'active' | 'life' | 'hitIds'>): void {
    const slot = this.projectiles.find((p) => !p.active);
    if (!slot) return;
    slot.active = true;
    slot.life = 0;
    slot.hitIds.length = 0;
    Object.assign(slot, data);
  }

  private spawnHazard(
    x: number,
    y: number,
    radius: number,
    maxLife: number,
    kind: HazardZone['kind'],
    damage: number,
    fromPlayer: boolean
  ): void {
    this.zones.push({ x, y, radius, life: 0, maxLife, kind, damage, fromPlayer, tickTimer: 0 });
  }

  private spawnBurst(x: number, y: number, color: string, count: number, speed: number): void {
    let spawned = 0;
    for (const p of this.particles) {
      if (p.active) continue;
      const a = Math.random() * Math.PI * 2;
      const s = (0.3 + Math.random() * 0.7) * speed;
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(a) * s;
      p.vy = Math.sin(a) * s;
      p.size = 2 + Math.random() * 4;
      p.life = 0;
      p.maxLife = 0.24 + Math.random() * 0.28;
      p.color = color;
      spawned++;
      if (spawned >= count || spawned >= this.maxParticles / 4) break;
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string, isCrit: boolean): void {
    const t = this.texts.find((ft) => !ft.active);
    if (!t) return;
    t.active = true;
    t.x = x + (Math.random() - 0.5) * 14;
    t.y = y;
    t.vy = isCrit ? -52 : -36;
    t.text = text;
    t.color = color;
    t.life = 0;
    t.maxLife = isCrit ? 0.85 : 0.58;
    t.isCrit = isCrit;
  }

  private updateParticlesAndTexts(dt: number): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
    }
    for (const t of this.texts) {
      if (!t.active) continue;
      t.life += dt;
      if (t.life >= t.maxLife) {
        t.active = false;
        continue;
      }
      t.y += t.vy * dt;
    }
  }

  private addTrauma(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  private pushAlert(msg: string): void {
    this.dangerAlert = msg;
    this.dangerAlertTimer = 3.5;
  }

  private emitHud(): void {
    const weapon = this.weapons[this.player.activeWeaponIndex];
    const secondary = this.weapons[this.player.activeWeaponIndex === 0 ? 1 : 0];
    const activePet = this.saveSnapshot.pets.find((p) => p.id === this.saveSnapshot.activePetId) ?? null;
    const plan = computeHordePlan({
      elapsedSec: this.elapsedSec,
      playerLevel: this.player.level,
      objectivesCompleted: this.objectives.filter((o) => o.completed).length,
      activeEnemies: this.enemies.length,
      difficulty: this.difficulty,
      profileCap: this.profileCap,
      zoneEnemies: this.zone.enemies,
    });
    const keys = ['Q', 'E', 'R'];
    const totalMats = Object.values(this.tempLoot.materials).reduce((a, b) => a + b, 0);

    this.callbacks.onHudUpdate({
      hp: Math.round(this.player.hp),
      maxHp: this.stats.maxHp,
      rallyHp: Math.round(this.player.rallyHp),
      shield: Math.round(this.player.shield),
      maxShield: this.stats.shieldMax,
      xp: Math.round(this.player.xp),
      xpToNext: xpForLevel(this.player.level),
      level: this.player.level,
      score: Math.round(this.score),
      ammo: this.player.ammo[this.player.activeWeaponIndex],
      maxAmmo: weapon.magSize,
      reloading: this.player.reloading,
      reloadPct: this.player.reloading ? 1 - Math.max(0, this.player.reloadTimer / weapon.reloadTime) : 1,
      weaponName: weapon.name,
      secondaryName: secondary.name,
      activeWeaponIndex: this.player.activeWeaponIndex,
      elapsedSec: this.elapsedSec,
      kills: this.kills,
      elitesKilled: this.elitesKilled,
      activeEnemies: this.enemies.filter((e) => e.dyingTimer <= 0).length,
      intensityLabel: plan.intensityLabel,
      dangerAlert: this.dangerAlert,
      tempCredits: this.tempLoot.credits,
      tempMaterialsTotal: totalMats,
      tempItemsCount: this.tempLoot.items.length,
      objectives: this.objectives.map((o) => ({ ...o })),
      boss: this.boss
        ? {
            name: this.boss.name,
            title: this.boss.title,
            hp: Math.max(0, Math.round(this.boss.hp)),
            maxHp: this.boss.maxHp,
            phase: this.boss.phase,
          }
        : null,
      extraction: {
        available: this.extraction.available,
        active: this.extraction.active,
        progressPct: Math.min(100, (this.extraction.progressSec / this.extraction.durationSec) * 100),
        distanceMeters: Math.round(Math.hypot(this.extraction.x - this.player.x, this.extraction.y - this.player.y) / 14),
        timeRemainingSec: Math.max(0, this.extraction.durationSec - this.extraction.progressSec),
      },
      activeSkills: this.activeSkillSlots.map((slot, idx) => {
        const def = ABILITY_DEFS.find((a) => a.id === slot.id)!;
        const evolved = this.evolvedIds.includes(def.id);
        return {
          slot: idx,
          id: def.id,
          name: evolved && def.evolvesInto ? def.evolvesInto.name : def.name,
          keyLabel: keys[idx] ?? `${idx + 1}`,
          level: this.abilityLevels[def.id] ?? 1,
          evolved,
          cooldownRemaining: slot.cooldown,
          cooldownMax: def.cooldown ?? 8,
          color: evolved ? '#f59e0b' : def.color,
        };
      }),
      synergiesActive: this.activeSynergies,
      petName: activePet?.unlocked ? activePet.name : null,
      lowHp: this.player.hp / Math.max(1, this.stats.maxHp) < 0.3,
      activeEvent: this.activeEvent
        ? {
            label: this.activeEvent.label,
            progressPct: Math.min(100, (this.activeEvent.timer / this.activeEvent.duration) * 100),
          }
        : null,
      isTouchDevice: this.isTouchDevice,
    });
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.fillStyle = '#090d12';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    if (!this.planet) return;

    const shake = this.trauma * this.trauma * 12;
    const shakeX = (Math.random() * 2 - 1) * shake;
    const shakeY = (Math.random() * 2 - 1) * shake;
    const offsetX = Math.round(this.viewW / 2 - this.camX + shakeX);
    const offsetY = Math.round(this.viewH / 2 - this.camY + shakeY);

    ctx.save();
    ctx.translate(offsetX, offsetY);

    // 1. Cached Planetary Terrain
    if (this.terrainCanvas) {
      const pattern = ctx.createPattern(this.terrainCanvas, 'repeat');
      if (pattern) {
        ctx.fillStyle = pattern;
        ctx.fillRect(0, 0, WORLD_SIZE, WORLD_SIZE);
      }
    }

    // World perimeter hazard border
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, WORLD_SIZE - 20, WORLD_SIZE - 20);

    // 2. Extraction Zone
    if (this.extraction.available) {
      const ex = this.extraction;
      const pct = Math.min(1, ex.progressSec / ex.durationSec);
      ctx.save();
      ctx.translate(ex.x, ex.y);
      ctx.fillStyle = 'rgba(245, 158, 11, 0.1)';
      ctx.beginPath();
      ctx.arc(0, 0, ex.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, ex.radius, this.elapsedSec * 0.4, this.elapsedSec * 0.4 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      if (pct > 0) {
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(0, 0, ex.radius - 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
        ctx.stroke();
      }
      ctx.fillStyle = '#fde68a';
      ctx.font = '600 13px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('EXTRACCIÓN', 0, 4);
      ctx.restore();
    }

    // 3. Hazard Zones
    for (const z of this.zones) {
      const progress = z.life / z.maxLife;
      ctx.save();
      ctx.translate(z.x, z.y);
      const col =
        z.kind === 'plasma'
          ? '56, 189, 248'
          : z.kind === 'stasis'
            ? '147, 197, 253'
            : z.kind === 'thermal'
              ? '251, 146, 60'
              : z.kind === 'bio_cloud'
                ? '16, 185, 129'
                : '239, 68, 68';
      ctx.fillStyle = `rgba(${col}, ${z.kind === 'boss_blast' ? 0.16 + progress * 0.2 : 0.18 * (1 - progress * 0.5)})`;
      ctx.beginPath();
      ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(${col}, 0.78)`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, z.kind === 'boss_blast' ? z.radius * progress : z.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Industrial Obstacles
    for (const o of this.obstacles) {
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(o.x + 6, o.y + 8, o.w, o.h);
      ctx.fillStyle = o.kind === 'bunker' ? '#2c3643' : o.kind === 'crate' ? '#3a424d' : '#2f3d48';
      ctx.fillRect(o.x, o.y, o.w, o.h);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(o.x, o.y, o.w, o.h);
      // Hazard accent stripe
      ctx.fillStyle = 'rgba(245, 158, 11, 0.55)';
      ctx.fillRect(o.x + 6, o.y + 6, Math.min(28, o.w - 12), 4);
    }

    // 5. Pickups
    for (const p of this.pickups) {
      const by = Math.sin(p.bob) * 3;
      ctx.save();
      ctx.translate(p.x, p.y + by);
      if (p.kind === 'xp') {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(0, -6);
        ctx.lineTo(5, 0);
        ctx.lineTo(0, 6);
        ctx.lineTo(-5, 0);
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === 'sample') {
        ctx.fillStyle = 'rgba(45, 212, 191, 0.2)';
        ctx.beginPath();
        ctx.arc(0, 0, 18 + Math.sin(p.bob) * 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2dd4bf';
        ctx.fillRect(-6, -10, 12, 20);
        ctx.strokeStyle = '#ccfbf1';
        ctx.lineWidth = 2;
        ctx.strokeRect(-6, -10, 12, 20);
      } else if (p.kind === 'credits') {
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'heal') {
        ctx.fillStyle = '#10b981';
        ctx.fillRect(-3, -8, 6, 16);
        ctx.fillRect(-8, -3, 16, 6);
      } else if (p.kind === 'material') {
        ctx.fillStyle = '#c084fc';
        ctx.beginPath();
        ctx.arc(0, 0, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#f3e8ff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.restore();
    }

    // 6. Alien Nests
    for (const n of this.nests) {
      const r = n.radius + Math.sin(n.pulse) * 2.5;
      ctx.save();
      ctx.translate(n.x, n.y);
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.arc(4, 6, r + 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = n.hitFlash > 0 ? '#ffffff' : '#1b3833';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#34d399';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2);
      ctx.fill();
      // HP bar
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fillRect(-26, -r - 12, 52, 5);
      ctx.fillStyle = '#10b981';
      ctx.fillRect(-26, -r - 12, 52 * Math.max(0, n.hp / n.maxHp), 5);
      ctx.restore();
    }

    // 7. Enemies
    for (const e of this.enemies) {
      const def = ENEMY_DEFS[e.archetype];
      const alpha = e.dyingTimer > 0 ? e.dyingTimer / 0.28 : 1;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(e.x, e.y);

      // Telegraphs
      if (e.windupType === 'explode') {
        ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
        ctx.beginPath();
        ctx.arc(0, 0, 95, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (e.windupType === 'slam') {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.2)';
        ctx.beginPath();
        ctx.arc(0, 0, 82, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (e.windupType === 'dash') {
        ctx.strokeStyle = 'rgba(168, 85, 247, 0.85)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(e.dashDirX * 140, e.dashDirY * 140);
        ctx.stroke();
      } else if (e.windupType === 'shoot') {
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.65)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(e.angle) * 210, Math.sin(e.angle) * 210);
        ctx.stroke();
      }

      // Contact shadow
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath();
      ctx.ellipse(2, e.archetype === 'volador' ? 14 : 6, e.radius * 0.9, e.radius * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(e.angle);
      ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : def.color;
      ctx.strokeStyle = e.isElite ? '#f59e0b' : def.accent;
      ctx.lineWidth = e.isElite ? 3 : 1.8;

      if (e.archetype === 'corredor') {
        ctx.beginPath();
        ctx.moveTo(e.radius + 4, 0);
        ctx.lineTo(-e.radius, -e.radius * 0.78);
        ctx.lineTo(-e.radius * 0.45, 0);
        ctx.lineTo(-e.radius, e.radius * 0.78);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (e.archetype === 'tanque') {
        ctx.fillRect(-e.radius, -e.radius * 0.85, e.radius * 2, e.radius * 1.7);
        ctx.strokeRect(-e.radius, -e.radius * 0.85, e.radius * 2, e.radius * 1.7);
      } else if (e.archetype === 'volador') {
        ctx.beginPath();
        ctx.moveTo(e.radius + 3, 0);
        ctx.lineTo(-e.radius * 0.4, -e.radius * 1.2);
        ctx.lineTo(-e.radius * 0.9, 0);
        ctx.lineTo(-e.radius * 0.4, e.radius * 1.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Glowing core eye
      ctx.fillStyle = def.accent;
      ctx.beginPath();
      ctx.arc(e.radius * 0.45, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Health bar for damaged or elite enemies
      if (e.dyingTimer <= 0 && (e.hp < e.maxHp || e.isElite)) {
        const bw = e.isElite ? 42 : 28;
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillRect(e.x - bw / 2, e.y - e.radius - 10, bw, 4);
        ctx.fillStyle = e.isElite ? '#f59e0b' : '#ef4444';
        ctx.fillRect(e.x - bw / 2, e.y - e.radius - 10, bw * Math.max(0, e.hp / e.maxHp), 4);
      }
    }

    // 8. Boss
    if (this.boss) {
      const b = this.boss;
      const bDef = BOSS_DEFS[b.bossId];
      ctx.save();
      ctx.translate(b.x, b.y);

      if (b.telegraphKind === 'charge') {
        ctx.save();
        ctx.rotate(b.telegraphAngle);
        ctx.fillStyle = 'rgba(239, 68, 68, 0.16)';
        ctx.fillRect(0, -b.radius * 0.85, 340, b.radius * 1.7);
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.strokeRect(0, -b.radius * 0.85, 340, b.radius * 1.7);
        ctx.restore();
      } else if (b.telegraphKind === 'slam') {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.2)';
        ctx.beginPath();
        ctx.arc(0, 0, 155, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      if (b.barrierTimer > 0) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.8)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, b.radius + 14, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = 'rgba(0,0,0,0.48)';
      ctx.beginPath();
      ctx.ellipse(4, 10, b.radius * 1.05, b.radius * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = b.hitFlash > 0 ? '#ffffff' : bDef.color;
      ctx.strokeStyle = b.phase === 2 ? '#f59e0b' : bDef.accent;
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8 + this.elapsedSec * 0.3;
        const rr = i % 2 === 0 ? b.radius : b.radius * 0.78;
        if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = b.phase === 2 ? '#fbbf24' : bDef.accent;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 9. Player Pet & Drones
    const activePet = this.saveSnapshot.pets.find((p) => p.id === this.saveSnapshot.activePetId);
    if (activePet?.unlocked) {
      ctx.save();
      ctx.translate(this.petPos.x, this.petPos.y);
      ctx.fillStyle = activePet.type === 'organismo_mutante' ? '#10b981' : '#f59e0b';
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    for (const d of this.drones) {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.angle);
      ctx.fillStyle = d.electric ? '#67e8f9' : '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(-7, -7);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-7, 7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 10. Player Avatar
    ctx.save();
    ctx.translate(this.player.x, this.player.y);
    // Shield ring
    if (this.player.shieldSkillTimer > 0 || this.player.shield > 0) {
      ctx.strokeStyle = this.player.shieldSkillTimer > 0 ? 'rgba(96, 165, 250, 0.85)' : 'rgba(56, 189, 248, 0.25)';
      ctx.lineWidth = this.player.shieldSkillTimer > 0 ? 3 : 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, this.player.radius + 8, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(2, 7, 15, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft aim line
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(Math.cos(this.player.aimAngle) * 24, Math.sin(this.player.aimAngle) * 24);
    ctx.lineTo(Math.cos(this.player.aimAngle) * 110, Math.sin(this.player.aimAngle) * 110);
    ctx.stroke();
    ctx.setLineDash([]);

    const bob = Math.sin(this.player.walkDist * 0.14) * 1.4;
    ctx.rotate(this.player.aimAngle);
    // Shoulders / Tactical rig
    ctx.fillStyle = this.player.hitFlash > 0 ? '#ffffff' : '#1f2937';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-12, -14 + bob * 0.2, 22, 28, 8);
    ctx.fill();
    ctx.stroke();
    // Weapon barrel
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(6, 3, 18, 5);
    ctx.fillStyle = this.weapons[this.player.activeWeaponIndex].color;
    ctx.fillRect(19, 3.5, 5, 4);
    // Helmet visor
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(2, 0, 8, -0.8, 0.8);
    ctx.fill();
    ctx.restore();

    // 11. Projectiles
    for (const p of this.projectiles) {
      if (!p.active) continue;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      if (!p.fromPlayer) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    // 12. Particles
    for (const p of this.particles) {
      if (!p.active) continue;
      ctx.globalAlpha = Math.max(0, 1 - p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // 13. Floating damage numbers
    ctx.textAlign = 'center';
    for (const t of this.texts) {
      if (!t.active) continue;
      ctx.globalAlpha = Math.max(0, 1 - t.life / t.maxLife);
      ctx.font = t.isCrit ? '700 17px "Barlow Condensed", sans-serif' : '600 13px "JetBrains Mono", monospace';
      ctx.fillStyle = '#090d12';
      ctx.fillText(t.text, t.x + 1, t.y + 1);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // Corner offscreen chevrons pointing to objectives or extraction
    this.renderEdgeIndicators(ctx);

    // Subtle planet tint & low-HP peripheral vignette
    if (this.player.hp / Math.max(1, this.stats.maxHp) < 0.3) {
      const grad = ctx.createRadialGradient(
        this.viewW / 2,
        this.viewH / 2,
        this.viewH * 0.25,
        this.viewW / 2,
        this.viewH / 2,
        Math.max(this.viewW, this.viewH) * 0.65
      );
      grad.addColorStop(0, 'rgba(239,68,68,0)');
      grad.addColorStop(1, 'rgba(239,68,68,0.28)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }

    // Tactical Mini-map (top-right corner under utilities, showing real obstacles/nests/boss/extraction)
    this.renderMinimap(ctx);
  }

  private renderEdgeIndicators(ctx: CanvasRenderingContext2D): void {
    const targets: Array<{ x: number; y: number; color: string }> = [];
    if (this.extraction.available) {
      targets.push({ x: this.extraction.x, y: this.extraction.y, color: '#f59e0b' });
    }
    if (this.boss) {
      targets.push({ x: this.boss.x, y: this.boss.y, color: '#ef4444' });
    }
    for (const n of this.nests) {
      targets.push({ x: n.x, y: n.y, color: '#10b981' });
    }

    const halfW = this.viewW / 2 - 42;
    const halfH = this.viewH / 2 - 42;
    for (const t of targets) {
      const dx = t.x - this.camX;
      const dy = t.y - this.camY;
      if (Math.abs(dx) < halfW && Math.abs(dy) < halfH) continue;
      const angle = Math.atan2(dy, dx);
      const sx = this.viewW / 2 + Math.cos(angle) * Math.min(halfW, halfH) * 0.88;
      const sy = this.viewH / 2 + Math.sin(angle) * Math.min(halfW, halfH) * 0.88;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(angle);
      ctx.fillStyle = t.color;
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(-6, -6);
      ctx.lineTo(-6, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  private renderMinimap(ctx: CanvasRenderingContext2D): void {
    const size = Math.min(116, Math.max(84, this.viewW * 0.1));
    const mx = this.viewW - size - 16;
    const my = 62;
    const scale = size / WORLD_SIZE;

    ctx.save();
    ctx.fillStyle = 'rgba(10, 15, 22, 0.82)';
    ctx.fillRect(mx, my, size, size);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
    ctx.lineWidth = 1;
    ctx.strokeRect(mx, my, size, size);

    ctx.fillStyle = 'rgba(148, 163, 184, 0.3)';
    for (const o of this.obstacles) {
      ctx.fillRect(mx + o.x * scale, my + o.y * scale, Math.max(2, o.w * scale), Math.max(2, o.h * scale));
    }

    // Samples
    ctx.fillStyle = '#2dd4bf';
    for (const p of this.pickups) {
      if (p.kind !== 'sample') continue;
      ctx.fillRect(mx + p.x * scale - 1.5, my + p.y * scale - 1.5, 3, 3);
    }

    // Nests
    ctx.fillStyle = '#10b981';
    for (const n of this.nests) {
      ctx.beginPath();
      ctx.arc(mx + n.x * scale, my + n.y * scale, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Extraction
    if (this.extraction.available) {
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(mx + this.extraction.x * scale, my + this.extraction.y * scale, 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Enemies
    ctx.fillStyle = 'rgba(239, 68, 68, 0.72)';
    for (const e of this.enemies) {
      if (e.dyingTimer > 0) continue;
      ctx.fillRect(mx + e.x * scale - 1, my + e.y * scale - 1, 2, 2);
    }

    // Boss
    if (this.boss) {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(mx + this.boss.x * scale, my + this.boss.y * scale, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(mx + this.player.x * scale, my + this.player.y * scale, 2.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
