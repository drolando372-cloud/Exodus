import {
  BASE_PLAYER_STATS,
  SPECIALIZATION_DEFS,
  SYNERGY_DEFS,
} from './data/catalog';
import type {
  DamageType,
  EquipSlot,
  EquipmentItem,
  PetInstance,
  SpecializationId,
  StatBlock,
  StatusEffectType,
} from './types';

export interface ActiveStatus {
  type: StatusEffectType;
  duration: number;
  stacks: number;
  magnitude: number;
}

export interface DamageInput {
  baseDamage: number;
  damageType: DamageType;
  attackerDamageBonus?: number;
  energyDamageBonus?: number;
  bioDamageBonus?: number;
  critChance: number;
  critDamage: number;
  targetDefense: number;
  targetWeakness?: DamageType;
  targetResistance?: DamageType;
  targetVulnerable?: boolean;
  isEliteOrBoss?: boolean;
  eliteDamageBonus?: number;
  randomRoll?: number; // deterministic injection for unit tests
}

export interface DamageResult {
  amount: number;
  isCrit: boolean;
  effectiveness: 'weak' | 'neutral' | 'resist';
}

const STAT_KEYS: Array<keyof StatBlock> = [
  'maxHp',
  'damage',
  'defense',
  'moveSpeed',
  'critChance',
  'critDamage',
  'attackSpeed',
  'reloadSpeed',
  'statusResist',
  'regen',
  'range',
  'cooldownReduction',
  'eliteDamage',
  'dronePower',
  'shieldMax',
  'dodgeChance',
  'energyDamage',
  'bioDamage',
];

export function getItemUpgradeMultiplier(upgradeLevel: number): number {
  return 1 + Math.max(0, upgradeLevel) * 0.12;
}

export function getEffectiveItemStats(item: EquipmentItem): Partial<StatBlock> {
  const mult = getItemUpgradeMultiplier(item.upgradeLevel);
  const out: Partial<StatBlock> = {};
  for (const key of STAT_KEYS) {
    const val = item.stats[key];
    if (typeof val === 'number') {
      out[key] =
        key === 'maxHp' || key === 'damage' || key === 'defense' || key === 'moveSpeed' || key === 'shieldMax'
          ? Math.round(val * mult)
          : Number((val * mult).toFixed(3));
    }
  }
  return out;
}

export function aggregatePlayerStats(params: {
  playerLevel: number;
  equipped: Record<EquipSlot, string | null>;
  inventory: EquipmentItem[];
  specializations: Record<SpecializationId, number>;
  activePet: PetInstance | null;
  passiveBonuses?: Array<Partial<StatBlock>>;
  synergyIds?: string[];
}): StatBlock {
  const total: StatBlock = { ...BASE_PLAYER_STATS };

  // Level scaling
  const lvlBonus = Math.max(0, params.playerLevel - 1);
  total.maxHp += lvlBonus * 8;
  total.damage += lvlBonus * 1.5;
  total.defense += lvlBonus * 0.8;

  // Equipment
  const byId = new Map<string, EquipmentItem>();
  for (const item of params.inventory) byId.set(item.uid, item);
  for (const uid of Object.values(params.equipped)) {
    if (!uid) continue;
    const item = byId.get(uid);
    if (!item) continue;
    const stats = getEffectiveItemStats(item);
    for (const key of STAT_KEYS) {
      if (typeof stats[key] === 'number') total[key] += stats[key]!;
    }
  }

  // Specializations
  for (const spec of SPECIALIZATION_DEFS) {
    const rank = params.specializations[spec.id] ?? 0;
    if (rank <= 0) continue;
    for (const key of STAT_KEYS) {
      if (typeof spec.perLevel[key] === 'number') {
        total[key] += spec.perLevel[key]! * rank;
      }
    }
  }

  // Active Pet + synergy with specialization
  if (params.activePet && params.activePet.unlocked) {
    const pet = params.activePet;
    const specRank = params.specializations[pet.synergySpec] ?? 0;
    const petMult = 1 + (pet.level - 1) * 0.1 + (specRank > 0 ? 0.2 : 0);
    if (pet.type === 'dron_defensivo') {
      total.shieldMax += Math.round(pet.powerStat * petMult);
      total.defense += Math.round(4 * petMult);
    } else if (pet.type === 'unidad_medica') {
      total.regen += Number((pet.powerStat * petMult).toFixed(2));
    } else if (pet.type === 'rastreador') {
      total.moveSpeed += Math.round(pet.powerStat * petMult);
      total.critChance += 0.04;
    } else if (pet.type === 'organismo_mutante') {
      total.bioDamage += 0.14 * petMult;
    } else {
      total.dronePower += 0.12 * petMult;
    }
  }

  // In-run passives
  if (params.passiveBonuses) {
    for (const bonus of params.passiveBonuses) {
      for (const key of STAT_KEYS) {
        if (typeof bonus[key] === 'number') total[key] += bonus[key]!;
      }
    }
  }

  // Synergies
  if (params.synergyIds) {
    for (const synId of params.synergyIds) {
      const def = SYNERGY_DEFS.find((s) => s.id === synId);
      if (!def) continue;
      for (const key of STAT_KEYS) {
        if (typeof def.bonuses[key] === 'number') total[key] += def.bonuses[key]!;
      }
    }
  }

  // Clamp sensible bounds
  total.maxHp = Math.max(60, Math.round(total.maxHp));
  total.damage = Math.max(6, Math.round(total.damage));
  total.defense = Math.max(0, Math.round(total.defense));
  total.moveSpeed = Math.max(150, Math.min(410, Math.round(total.moveSpeed)));
  total.critChance = Math.max(0, Math.min(0.85, Number(total.critChance.toFixed(3))));
  total.critDamage = Math.max(1.2, Math.min(3.5, Number(total.critDamage.toFixed(2))));
  total.attackSpeed = Math.max(0.5, Math.min(3.0, Number(total.attackSpeed.toFixed(2))));
  total.reloadSpeed = Math.max(0.5, Math.min(3.0, Number(total.reloadSpeed.toFixed(2))));
  total.statusResist = Math.max(0, Math.min(0.75, Number(total.statusResist.toFixed(2))));
  total.cooldownReduction = Math.max(0, Math.min(0.55, Number(total.cooldownReduction.toFixed(2))));
  total.dodgeChance = Math.max(0, Math.min(0.5, Number(total.dodgeChance.toFixed(2))));
  total.shieldMax = Math.max(0, Math.round(total.shieldMax));
  return total;
}

export function calculateDamage(input: DamageInput): DamageResult {
  let dmg = Math.max(1, input.baseDamage);
  if (input.attackerDamageBonus) dmg *= 1 + input.attackerDamageBonus;

  if (input.damageType === 'energetico' || input.damageType === 'electrico' || input.damageType === 'termico') {
    if (input.energyDamageBonus) dmg *= 1 + input.energyDamageBonus;
  }
  if (input.damageType === 'biologico' && input.bioDamageBonus) {
    dmg *= 1 + input.bioDamageBonus;
  }

  if (input.isEliteOrBoss && input.eliteDamageBonus) {
    dmg *= 1 + input.eliteDamageBonus;
  }

  let effectiveness: 'weak' | 'neutral' | 'resist' = 'neutral';
  if (input.targetWeakness && input.targetWeakness === input.damageType) {
    dmg *= 1.25;
    effectiveness = 'weak';
  } else if (input.targetResistance && input.targetResistance === input.damageType) {
    dmg *= 0.8;
    effectiveness = 'resist';
  }

  if (input.targetVulnerable) {
    dmg *= 1.22;
  }

  const roll = input.randomRoll ?? Math.random();
  const isCrit = roll < input.critChance;
  if (isCrit) {
    dmg *= input.critDamage;
  }

  const mitigation = input.targetDefense / (input.targetDefense + 85);
  dmg *= 1 - mitigation;

  return {
    amount: Math.max(1, Math.round(dmg)),
    isCrit,
    effectiveness,
  };
}

export function applyStatusEffect(
  list: ActiveStatus[],
  type: StatusEffectType,
  duration: number,
  magnitude: number,
  maxStacks = 4
): ActiveStatus[] {
  const existing = list.find((s) => s.type === type);
  if (existing) {
    existing.duration = Math.max(existing.duration, duration);
    existing.stacks = Math.min(maxStacks, existing.stacks + 1);
    existing.magnitude = Math.max(existing.magnitude, magnitude);
    return list;
  }
  if (list.length >= 6) return list;
  list.push({ type, duration, stacks: 1, magnitude });
  return list;
}

export function xpForLevel(level: number): number {
  return Math.round(55 + (level - 1) * 32 + Math.pow(Math.max(0, level - 1), 1.35) * 14);
}
