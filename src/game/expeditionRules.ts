import {
  ABILITY_DEFS,
  DIFFICULTIES,
  ENEMY_DEFS,
  MATERIAL_META,
  PLANETS,
  RARITY_META,
  SYNERGY_DEFS,
} from './data/catalog';
import type {
  DifficultyDef,
  EnemyArchetype,
  EquipmentItem,
  ExpeditionObjective,
  LootBundle,
  MaterialId,
  PlanetDef,
  SaveDataV1,
  UpgradeChoice,
  ZoneDef,
} from './types';

export function getPlanet(id: string): PlanetDef {
  return PLANETS.find((p) => p.id === id) ?? PLANETS[0];
}

export function getZone(planetId: string, zoneId: string): ZoneDef {
  const planet = getPlanet(planetId);
  return planet.zones.find((z) => z.id === zoneId) ?? planet.zones[0];
}

export function getDifficulty(id: string): DifficultyDef {
  return DIFFICULTIES.find((d) => d.id === id) ?? DIFFICULTIES[0];
}

export function isPlanetUnlocked(planet: PlanetDef, save: SaveDataV1): boolean {
  if (save.stats.extractions < planet.requiredExtractions) return false;
  if (planet.id === 'nemesis' && !save.stats.defeatedBossIds.includes('guardian_nucleo')) {
    return false;
  }
  return true;
}

export function isZoneUnlocked(zone: ZoneDef, save: SaveDataV1): boolean {
  const planet = getPlanet(zone.planetId);
  if (!isPlanetUnlocked(planet, save)) return false;
  if (zone.requiredExtractions && save.stats.extractions < zone.requiredExtractions) return false;
  if (zone.requiredBossDefeated && !save.stats.defeatedBossIds.includes(zone.requiredBossDefeated)) {
    return false;
  }
  return true;
}

export function createInitialObjectives(zone: ZoneDef): ExpeditionObjective[] {
  return [
    {
      id: 'obj_kills',
      label: 'Eliminar amenazas',
      type: 'kills',
      current: 0,
      target: zone.targetKills,
      completed: false,
    },
    {
      id: 'obj_samples',
      label: 'Recuperar muestras',
      type: 'samples',
      current: 0,
      target: zone.targetSamples,
      completed: false,
    },
    {
      id: 'obj_nests',
      label: 'Destruir nidos alienígenas',
      type: 'nests',
      current: 0,
      target: zone.targetNests,
      completed: false,
    },
  ];
}

export interface HordeDirectorInput {
  elapsedSec: number;
  playerLevel: number;
  objectivesCompleted: number;
  activeEnemies: number;
  difficulty: DifficultyDef;
  profileCap: number;
  zoneEnemies: EnemyArchetype[];
}

export interface HordeDirectorPlan {
  intensity: number;
  intensityLabel: string;
  spawnIntervalSec: number;
  batchSize: number;
  canSpawn: boolean;
  eliteChance: number;
  effectiveCap: number;
}

export function computeHordePlan(input: HordeDirectorInput): HordeDirectorPlan {
  const timeFactor = input.elapsedSec / 95;
  const levelFactor = Math.max(0, input.playerLevel - 1) * 0.16;
  const objFactor = input.objectivesCompleted * 0.35;
  const intensity = Math.max(0.4, (0.55 + timeFactor + levelFactor + objFactor) * input.difficulty.spawnRateMult);

  let intensityLabel = 'Baja';
  if (intensity >= 3.2) intensityLabel = 'Extrema';
  else if (intensity >= 2.15) intensityLabel = 'Alta';
  else if (intensity >= 1.25) intensityLabel = 'Media';

  const effectiveCap = Math.min(input.difficulty.maxActiveEnemies, input.profileCap);
  const canSpawn = input.activeEnemies < effectiveCap;

  // Opening 10 seconds stay approachable
  const baseInterval = input.elapsedSec < 12 ? 1.85 : Math.max(0.58, 1.55 - intensity * 0.24);
  const batchSize =
    input.elapsedSec < 14
      ? 1
      : Math.min(6, Math.max(1, Math.floor(1 + intensity * 0.9)));
  const eliteChance = Math.min(
    0.45,
    (input.elapsedSec < 22 ? 0 : 0.06 + intensity * 0.03) + input.difficulty.eliteChanceBonus
  );

  return {
    intensity: Number(intensity.toFixed(2)),
    intensityLabel,
    spawnIntervalSec: Number(baseInterval.toFixed(2)),
    batchSize,
    canSpawn,
    eliteChance: Number(eliteChance.toFixed(2)),
    effectiveCap,
  };
}

export function pickEnemyArchetype(
  zoneEnemies: EnemyArchetype[],
  elapsedSec: number,
  roll = Math.random()
): EnemyArchetype {
  // Early seconds favor runners so the player warms up fairly
  if (elapsedSec < 16 && zoneEnemies.includes('corredor')) {
    return roll < 0.78 ? 'corredor' : zoneEnemies[Math.min(1, zoneEnemies.length - 1)];
  }
  const weighted: Array<{ type: EnemyArchetype; weight: number }> = zoneEnemies.map((type) => {
    const def = ENEMY_DEFS[type];
    let weight = 10 / Math.max(1, def.threatCost);
    if (elapsedSec > 60 && type === 'tanque') weight *= 1.4;
    if (elapsedSec > 40 && (type === 'artillero' || type === 'explosivo')) weight *= 1.25;
    return { type, weight };
  });
  const total = weighted.reduce((acc, w) => acc + w.weight, 0);
  let cursor = roll * total;
  for (const w of weighted) {
    cursor -= w.weight;
    if (cursor <= 0) return w.type;
  }
  return zoneEnemies[0];
}

export function createEmptyMaterials(): Record<MaterialId, number> {
  return {
    aleacion_lunar: 0,
    biomasa: 0,
    nucleo_energetico: 0,
    cristal_evolucion: 0,
    adn_mutante: 0,
  };
}

export function splitDeathLoot(
  tempLoot: LootBundle,
  lossPct: number
): { secured: LootBundle; lost: LootBundle; lostItemsCount: number } {
  const clamped = Math.max(0, Math.min(0.9, lossPct));
  const keepRatio = 1 - clamped;

  const securedCredits = Math.floor(tempLoot.credits * keepRatio);
  const lostCredits = Math.max(0, tempLoot.credits - securedCredits);

  const securedMaterials = createEmptyMaterials();
  const lostMaterials = createEmptyMaterials();
  for (const key of Object.keys(MATERIAL_META) as MaterialId[]) {
    const total = tempLoot.materials[key] ?? 0;
    const keep = Math.floor(total * keepRatio);
    securedMaterials[key] = keep;
    lostMaterials[key] = Math.max(0, total - keep);
  }

  // Keep rare/legendary or roll per-item loss; never touch equipped permanent items
  const securedItems: EquipmentItem[] = [];
  let lostItemsCount = 0;
  tempLoot.items.forEach((item, idx) => {
    const keep = idx === 0 && tempLoot.items.length > 0 ? true : (idx + 1) / Math.max(1, tempLoot.items.length) <= keepRatio + 0.15;
    if (keep) securedItems.push(item);
    else lostItemsCount++;
  });

  return {
    secured: {
      credits: securedCredits,
      materials: securedMaterials,
      items: securedItems,
      xp: Math.round(tempLoot.xp * Math.max(0.6, keepRatio)),
    },
    lost: {
      credits: lostCredits,
      materials: lostMaterials,
      items: [],
      xp: 0,
    },
    lostItemsCount,
  };
}

export function getActiveSynergies(acquiredAbilityIds: string[]): string[] {
  const tagSet = new Set<string>();
  for (const id of acquiredAbilityIds) {
    const def = ABILITY_DEFS.find((a) => a.id === id);
    if (!def) continue;
    for (const tag of def.tags) tagSet.add(tag);
  }
  const active: string[] = [];
  for (const syn of SYNERGY_DEFS) {
    if (tagSet.has(syn.requiresTags[0]) && tagSet.has(syn.requiresTags[1])) {
      active.push(syn.id);
    }
  }
  return active;
}

export function pickUpgradeChoices(
  acquiredLevels: Record<string, number>,
  activeSkillIds: string[],
  evolvedIds: string[],
  count = 3
): UpgradeChoice[] {
  const tagSet = new Set<string>();
  for (const id of Object.keys(acquiredLevels)) {
    const def = ABILITY_DEFS.find((a) => a.id === id);
    def?.tags.forEach((t) => tagSet.add(t));
  }

  const candidates: Array<{ choice: UpgradeChoice; weight: number }> = [];

  for (const def of ABILITY_DEFS) {
    const currentLvl = acquiredLevels[def.id] ?? 0;

    // Evolution check takes top priority
    if (
      def.evolvesInto &&
      currentLvl >= def.evolvesInto.requiredLevel &&
      !evolvedIds.includes(def.id) &&
      (!def.evolvesInto.requiresTag || tagSet.has(def.evolvesInto.requiresTag))
    ) {
      candidates.push({
        weight: 10,
        choice: {
          id: `evo_${def.id}`,
          abilityId: def.id,
          name: def.evolvesInto.name,
          description: def.evolvesInto.description,
          kind: 'evolucion',
          nextLevel: currentLvl + 1,
          maxLevel: def.maxLevel,
          color: '#f59e0b',
          tagHint: `Evolución de ${def.name}`,
        },
      });
      continue;
    }

    if (currentLvl >= def.maxLevel) continue;
    if (def.kind === 'activa' && currentLvl === 0 && activeSkillIds.length >= 3) continue;

    // Prefer synergistic / already-owned abilities slightly so builds feel coherent
    let weight = 2;
    if (currentLvl > 0) weight += 2.2;
    if (def.tags.some((t) => tagSet.has(t))) weight += 1.6;
    if (def.kind === 'activa' && currentLvl === 0 && activeSkillIds.length < 3) weight += 1.2;

    candidates.push({
      weight,
      choice: {
        id: `ab_${def.id}_${currentLvl + 1}`,
        abilityId: def.id,
        name: def.name,
        description: def.description,
        kind: def.kind,
        nextLevel: currentLvl + 1,
        maxLevel: def.maxLevel,
        color: def.color,
        tagHint: def.kind === 'activa' ? 'Habilidad activa' : 'Pasiva',
      },
    });
  }

  const picked: UpgradeChoice[] = [];
  const pool = [...candidates];
  while (picked.length < count && pool.length > 0) {
    const total = pool.reduce((s, c) => s + c.weight, 0);
    let r = Math.random() * total;
    let chosenIdx = 0;
    for (let i = 0; i < pool.length; i++) {
      r -= pool[i].weight;
      if (r <= 0) {
        chosenIdx = i;
        break;
      }
    }
    picked.push(pool[chosenIdx].choice);
    pool.splice(chosenIdx, 1);
  }
  return picked;
}

export function getUpgradeCost(item: EquipmentItem): {
  credits: number;
  alloy: number;
  cores: number;
  crystals: number;
} {
  const mult = RARITY_META[item.rarity].mult;
  const lvl = item.upgradeLevel + 1;
  return {
    credits: Math.round(90 * lvl * mult),
    alloy: Math.round(6 * lvl * mult),
    cores: lvl >= 4 ? Math.ceil((lvl - 3) * 1.2) : 0,
    crystals: lvl >= 7 ? 1 : 0,
  };
}

export function getDismantlePreview(item: EquipmentItem): {
  credits: number;
  materials: Partial<Record<MaterialId, number>>;
} {
  const meta = RARITY_META[item.rarity];
  const bonus = item.upgradeLevel * 2;
  const mats: Partial<Record<MaterialId, number>> = {
    aleacion_lunar: meta.dismantleAlloy + bonus,
  };
  if (item.rarity === 'raro' || item.rarity === 'epico' || item.rarity === 'legendario') {
    mats.nucleo_energetico = item.rarity === 'legendario' ? 4 : item.rarity === 'epico' ? 2 : 1;
  }
  if (item.rarity === 'legendario') mats.cristal_evolucion = 1;
  return {
    credits: meta.dismantleCredits + item.upgradeLevel * 30,
    materials: mats,
  };
}
