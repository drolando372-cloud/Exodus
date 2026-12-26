export type DamageType = 'cinetico' | 'energetico' | 'electrico' | 'termico' | 'biologico';

export type Rarity = 'comun' | 'poco_comun' | 'raro' | 'epico' | 'legendario';

export type EquipSlot =
  | 'arma_principal'
  | 'arma_secundaria'
  | 'casco'
  | 'armadura'
  | 'guantes'
  | 'botas'
  | 'accesorio'
  | 'nucleo';

export type WeaponFamily =
  | 'fusil_asalto'
  | 'escopeta'
  | 'rifle_plasma'
  | 'ametralladora'
  | 'arma_electrica';

export type MaterialId =
  | 'aleacion_lunar'
  | 'biomasa'
  | 'nucleo_energetico'
  | 'cristal_evolucion'
  | 'adn_mutante';

export type SpecializationId =
  | 'destructor'
  | 'superviviente'
  | 'ingeniero'
  | 'bioexterminador'
  | 'velocista';

export type PetType =
  | 'dron_ataque'
  | 'dron_defensivo'
  | 'unidad_medica'
  | 'rastreador'
  | 'organismo_mutante';

export type PlanetId = 'luna' | 'marte' | 'nemesis';

export type DifficultyId = 'normal' | 'dificil' | 'pesadilla';

export type EnemyArchetype =
  | 'corredor'
  | 'tanque'
  | 'acechador'
  | 'artillero'
  | 'explosivo'
  | 'volador';

export type BossId = 'coloso_colmena' | 'guardian_nucleo';

export type StatusEffectType =
  | 'quemadura'
  | 'veneno'
  | 'ralentizacion'
  | 'electrocucion'
  | 'aturdimiento'
  | 'vulnerabilidad'
  | 'infeccion';

export interface StatBlock {
  maxHp: number;
  damage: number;
  defense: number;
  moveSpeed: number;
  critChance: number;
  critDamage: number;
  attackSpeed: number;
  reloadSpeed: number;
  statusResist: number;
  regen: number;
  range: number;
  cooldownReduction: number;
  eliteDamage: number;
  dronePower: number;
  shieldMax: number;
  dodgeChance: number;
  energyDamage: number;
  bioDamage: number;
}

export interface WeaponDef {
  id: string;
  family: WeaponFamily;
  name: string;
  description: string;
  damageType: DamageType;
  baseDamage: number;
  fireRate: number; // shots per second
  range: number;
  projectileSpeed: number;
  spreadRad: number;
  projectilesPerShot: number;
  magSize: number;
  reloadTime: number;
  pierce: number;
  chainCount: number;
  statusEffect?: StatusEffectType;
  statusChance?: number;
  color: string;
}

export interface EquipmentItem {
  uid: string;
  templateId: string;
  name: string;
  description: string;
  slot: EquipSlot;
  rarity: Rarity;
  level: number;
  upgradeLevel: number;
  maxUpgradeLevel: number;
  locked: boolean;
  weaponFamily?: WeaponFamily;
  stats: Partial<StatBlock>;
  evolutionTier?: number;
  evolvesTo?: string;
  specialEffect?: string;
}

export interface AbilityDef {
  id: string;
  name: string;
  description: string;
  kind: 'activa' | 'pasiva';
  maxLevel: number;
  cooldown?: number;
  duration?: number;
  range?: number;
  damageType?: DamageType;
  tags: string[];
  color: string;
  statBonuses?: Partial<StatBlock>;
  evolvesInto?: {
    requiredLevel: number;
    requiresTag?: string;
    requiresAbility?: string;
    name: string;
    description: string;
    effectKey: string;
  };
}

export interface SynergyDef {
  id: string;
  name: string;
  description: string;
  requiresTags: [string, string];
  effectKey: string;
  bonuses: Partial<StatBlock>;
}

export interface PetInstance {
  id: string;
  type: PetType;
  name: string;
  description: string;
  rarity: Rarity;
  level: number;
  xp: number;
  evolutionTier: number;
  synergySpec: SpecializationId;
  powerStat: number;
  unlocked: boolean;
}

export interface EnemyDef {
  archetype: EnemyArchetype;
  name: string;
  description: string;
  hp: number;
  damage: number;
  speed: number;
  radius: number;
  xpValue: number;
  scoreValue: number;
  color: string;
  accent: string;
  weakness: DamageType;
  resistance: DamageType;
  attackRange: number;
  attackCooldown: number;
  threatCost: number;
}

export interface BossDef {
  id: BossId;
  name: string;
  title: string;
  hp: number;
  damage: number;
  speed: number;
  radius: number;
  color: string;
  accent: string;
  xpValue: number;
}

export interface ZoneDef {
  id: string;
  planetId: PlanetId;
  name: string;
  description: string;
  bossId: BossId;
  enemies: EnemyArchetype[];
  targetKills: number;
  targetSamples: number;
  targetNests: number;
  rewardMultiplier: number;
  unlockRequirement?: string;
  requiredExtractions?: number;
  requiredBossDefeated?: BossId;
}

export interface PlanetDef {
  id: PlanetId;
  name: string;
  subtitle: string;
  description: string;
  image: string;
  floorBase: string;
  floorPlate: string;
  floorGrid: string;
  accent: string;
  ambientGlow: string;
  unlockText: string;
  requiredExtractions: number;
  zones: ZoneDef[];
}

export interface DifficultyDef {
  id: DifficultyId;
  name: string;
  description: string;
  enemyHpMult: number;
  enemyDmgMult: number;
  spawnRateMult: number;
  eliteChanceBonus: number;
  enemySpeedMult: number;
  rewardMult: number;
  deathLootLossPct: number;
  maxActiveEnemies: number;
}

export interface RecipeDef {
  id: string;
  name: string;
  description: string;
  slot: EquipSlot;
  rarity: Rarity;
  templateId: string;
  weaponFamily?: WeaponFamily;
  creditsCost: number;
  materials: Partial<Record<MaterialId, number>>;
  baseStats: Partial<StatBlock>;
  unlockText?: string;
  requiredLevel?: number;
}

export interface MissionDef {
  id: string;
  title: string;
  description: string;
  category: 'principal' | 'diaria' | 'semanal';
  statKey:
    | 'enemiesKilled'
    | 'expeditionsExtracted'
    | 'bossesDefeated'
    | 'samplesCollected'
    | 'upgradesDone'
    | 'craftedItems'
    | 'damageDealt';
  target: number;
  rewardCredits: number;
  rewardMaterials: Partial<Record<MaterialId, number>>;
}

export interface LootBundle {
  credits: number;
  materials: Record<MaterialId, number>;
  items: EquipmentItem[];
  xp: number;
}

export interface ExpeditionObjective {
  id: string;
  label: string;
  type: 'kills' | 'samples' | 'nests' | 'boss';
  current: number;
  target: number;
  completed: boolean;
}

export interface PlayerStats {
  expeditionsStarted: number;
  expeditionsCompleted: number;
  extractions: number;
  deaths: number;
  enemiesKilled: number;
  bossesDefeated: number;
  timeSurvivedSec: number;
  damageDealt: number;
  damageTaken: number;
  lootSecuredCredits: number;
  lootLostCredits: number;
  objectivesCompleted: number;
  samplesCollected: number;
  upgradesDone: number;
  craftedItems: number;
  defeatedBossIds: BossId[];
}

export type PerformanceProfile = 'bajo' | 'medio' | 'alto';

export interface GameSettings {
  muted: boolean;
  sfxVolume: number;
  aimAssist: number; // 0 to 1
  touchControlsMode: 'auto' | 'siempre' | 'oculto';
  joystickDeadzone: number;
  performanceProfile: PerformanceProfile;
  cameraSmoothing: number;
}

export interface SaveDataV1 {
  schemaVersion: 1;
  createdAt: string;
  updatedAt: string;
  playerLevel: number;
  playerXp: number;
  credits: number;
  materials: Record<MaterialId, number>;
  equipped: Record<EquipSlot, string | null>;
  inventory: EquipmentItem[];
  pets: PetInstance[];
  activePetId: string | null;
  specializations: Record<SpecializationId, number>;
  specializationPoints: number;
  selectedPlanetId: PlanetId;
  selectedZoneId: string;
  selectedDifficulty: DifficultyId;
  claimedMissionIds: string[];
  dailyResetKey: string;
  dailyMissionProgress: Record<string, number>;
  dailyMissionClaimed: string[];
  loginStreak: number;
  lastDailyClaimDate: string | null;
  stats: PlayerStats;
  settings: GameSettings;
  highScore: number;
}

export interface UpgradeChoice {
  id: string;
  abilityId: string;
  name: string;
  description: string;
  kind: 'activa' | 'pasiva' | 'evolucion' | 'sinergia';
  nextLevel: number;
  maxLevel: number;
  color: string;
  slotIndex?: number;
  tagHint: string;
}

export interface ExpeditionResultSnapshot {
  outcome: 'extracted' | 'defeat' | 'aborted';
  planetName: string;
  zoneName: string;
  difficultyName: string;
  timeSec: number;
  levelReached: number;
  enemiesKilled: number;
  elitesKilled: number;
  bossName: string;
  bossDefeated: boolean;
  bossHpRemainingPct: number;
  damageDealt: number;
  damageTaken: number;
  objectivesCompleted: number;
  objectivesTotal: number;
  score: number;
  bestScore: number;
  securedCredits: number;
  lostCredits: number;
  securedMaterials: Record<MaterialId, number>;
  lostMaterials: Record<MaterialId, number>;
  securedItems: EquipmentItem[];
  lostItemsCount: number;
  xpGained: number;
  deathLossPct: number;
  newUnlocks: string[];
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  rallyHp: number;
  shield: number;
  maxShield: number;
  xp: number;
  xpToNext: number;
  level: number;
  score: number;
  ammo: number;
  maxAmmo: number;
  reloading: boolean;
  reloadPct: number;
  weaponName: string;
  secondaryName: string;
  activeWeaponIndex: 0 | 1;
  elapsedSec: number;
  kills: number;
  elitesKilled: number;
  activeEnemies: number;
  intensityLabel: string;
  dangerAlert: string | null;
  tempCredits: number;
  tempMaterialsTotal: number;
  tempItemsCount: number;
  objectives: ExpeditionObjective[];
  boss: {
    name: string;
    title: string;
    hp: number;
    maxHp: number;
    phase: number;
  } | null;
  extraction: {
    available: boolean;
    active: boolean;
    progressPct: number;
    distanceMeters: number;
    timeRemainingSec: number;
  };
  activeSkills: Array<{
    slot: number;
    id: string;
    name: string;
    keyLabel: string;
    level: number;
    evolved: boolean;
    cooldownRemaining: number;
    cooldownMax: number;
    color: string;
  }>;
  synergiesActive: string[];
  petName: string | null;
  lowHp: boolean;
  activeEvent: {
    label: string;
    progressPct: number;
  } | null;
  isTouchDevice: boolean;
}
