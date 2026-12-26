import {
  INITIAL_PETS,
  MISSIONS,
  createStarterInventory,
} from './data/catalog';
import { createEmptyMaterials, getZone } from './expeditionRules';
import type { SaveDataV1 } from './types';

export const SAVE_STORAGE_KEY = 'exodus_save_v1';
export const SAVE_BACKUP_KEY = 'exodus_save_v1_backup';

export function getTodayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createDefaultSave(now = new Date()): SaveDataV1 {
  const starter = createStarterInventory();
  const iso = now.toISOString();
  return {
    schemaVersion: 1,
    createdAt: iso,
    updatedAt: iso,
    playerLevel: 1,
    playerXp: 0,
    credits: 350,
    materials: {
      aleacion_lunar: 22,
      biomasa: 6,
      nucleo_energetico: 4,
      cristal_evolucion: 1,
      adn_mutante: 0,
    },
    equipped: {
      arma_principal: starter[0].uid,
      arma_secundaria: starter[1].uid,
      casco: starter[2].uid,
      armadura: starter[3].uid,
      guantes: starter[4].uid,
      botas: starter[5].uid,
      accesorio: starter[6].uid,
      nucleo: starter[7].uid,
    },
    inventory: starter,
    pets: INITIAL_PETS.map((p) => ({ ...p })),
    activePetId: 'pet_dron_ataque',
    specializations: {
      destructor: 0,
      superviviente: 0,
      ingeniero: 0,
      bioexterminador: 0,
      velocista: 0,
    },
    specializationPoints: 2,
    selectedPlanetId: 'luna',
    selectedZoneId: 'luna_mina',
    selectedDifficulty: 'normal',
    claimedMissionIds: [],
    dailyResetKey: getTodayKey(now),
    dailyMissionProgress: {},
    dailyMissionClaimed: [],
    loginStreak: 0,
    lastDailyClaimDate: null,
    stats: {
      expeditionsStarted: 0,
      expeditionsCompleted: 0,
      extractions: 0,
      deaths: 0,
      enemiesKilled: 0,
      bossesDefeated: 0,
      timeSurvivedSec: 0,
      damageDealt: 0,
      damageTaken: 0,
      lootSecuredCredits: 0,
      lootLostCredits: 0,
      objectivesCompleted: 0,
      samplesCollected: 0,
      upgradesDone: 0,
      craftedItems: 0,
      defeatedBossIds: [],
    },
    settings: {
      muted: false,
      sfxVolume: 0.55,
      aimAssist: 0.35,
      touchControlsMode: 'auto',
      joystickDeadzone: 0.14,
      performanceProfile: 'alto',
      cameraSmoothing: 0.14,
    },
    highScore: 0,
  };
}

export function validateAndMigrateSave(raw: unknown, now = new Date()): SaveDataV1 {
  const base = createDefaultSave(now);
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Partial<SaveDataV1>;

  const merged: SaveDataV1 = {
    ...base,
    ...obj,
    schemaVersion: 1,
    updatedAt: now.toISOString(),
    materials: {
      ...createEmptyMaterials(),
      ...(base.materials ?? {}),
      ...(obj.materials && typeof obj.materials === 'object' ? obj.materials : {}),
    },
    equipped: {
      ...base.equipped,
      ...(obj.equipped && typeof obj.equipped === 'object' ? obj.equipped : {}),
    },
    inventory: Array.isArray(obj.inventory) && obj.inventory.length > 0 ? obj.inventory : base.inventory,
    pets: Array.isArray(obj.pets) && obj.pets.length > 0 ? obj.pets : base.pets,
    specializations: {
      ...base.specializations,
      ...(obj.specializations && typeof obj.specializations === 'object' ? obj.specializations : {}),
    },
    stats: {
      ...base.stats,
      ...(obj.stats && typeof obj.stats === 'object' ? obj.stats : {}),
      defeatedBossIds: Array.isArray(obj.stats?.defeatedBossIds) ? obj.stats!.defeatedBossIds : [],
    },
    settings: {
      ...base.settings,
      ...(obj.settings && typeof obj.settings === 'object' ? obj.settings : {}),
    },
    claimedMissionIds: Array.isArray(obj.claimedMissionIds) ? obj.claimedMissionIds : [],
    dailyMissionProgress:
      obj.dailyMissionProgress && typeof obj.dailyMissionProgress === 'object'
        ? obj.dailyMissionProgress
        : {},
    dailyMissionClaimed: Array.isArray(obj.dailyMissionClaimed) ? obj.dailyMissionClaimed : [],
  };

  // Daily reset check
  const today = getTodayKey(now);
  if (merged.dailyResetKey !== today) {
    merged.dailyResetKey = today;
    merged.dailyMissionProgress = {};
    merged.dailyMissionClaimed = [];
  }

  // Ensure selected zone matches planet
  const validZone = getZone(merged.selectedPlanetId, merged.selectedZoneId);
  merged.selectedPlanetId = validZone.planetId;
  merged.selectedZoneId = validZone.id;

  // Ensure numeric integrity
  merged.credits = Math.max(0, Math.floor(Number(merged.credits) || 0));
  merged.playerLevel = Math.max(1, Math.floor(Number(merged.playerLevel) || 1));
  merged.playerXp = Math.max(0, Math.floor(Number(merged.playerXp) || 0));
  merged.specializationPoints = Math.max(0, Math.floor(Number(merged.specializationPoints) || 0));
  merged.highScore = Math.max(0, Math.floor(Number(merged.highScore) || 0));

  return merged;
}

export function loadSave(): SaveDataV1 {
  try {
    const raw = localStorage.getItem(SAVE_STORAGE_KEY);
    if (raw) {
      return validateAndMigrateSave(JSON.parse(raw));
    }
    const backup = localStorage.getItem(SAVE_BACKUP_KEY);
    if (backup) {
      return validateAndMigrateSave(JSON.parse(backup));
    }
  } catch {
    try {
      const backup = localStorage.getItem(SAVE_BACKUP_KEY);
      if (backup) return validateAndMigrateSave(JSON.parse(backup));
    } catch {
      // Fall through to clean default
    }
  }
  return createDefaultSave();
}

export function persistSave(save: SaveDataV1): boolean {
  try {
    const current = localStorage.getItem(SAVE_STORAGE_KEY);
    if (current) {
      localStorage.setItem(SAVE_BACKUP_KEY, current);
    }
    const payload = JSON.stringify({
      ...save,
      updatedAt: new Date().toISOString(),
    });
    localStorage.setItem(SAVE_STORAGE_KEY, payload);
    return true;
  } catch {
    return false;
  }
}

export function resetSave(): SaveDataV1 {
  const fresh = createDefaultSave();
  persistSave(fresh);
  return fresh;
}

export function claimDailyLoginReward(
  save: SaveDataV1,
  now = new Date()
): { updated: SaveDataV1; claimed: boolean; rewardCredits: number; rewardAlloy: number; rewardCores: number } {
  const today = getTodayKey(now);
  if (save.lastDailyClaimDate === today) {
    return { updated: save, claimed: false, rewardCredits: 0, rewardAlloy: 0, rewardCores: 0 };
  }

  let nextStreak = 1;
  if (save.lastDailyClaimDate) {
    const prev = new Date(`${save.lastDailyClaimDate}T00:00:00`);
    const cur = new Date(`${today}T00:00:00`);
    const diffDays = Math.round((cur.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays === 1) {
      nextStreak = Math.min(7, save.loginStreak + 1);
    }
  }

  const rewardCredits = 120 + nextStreak * 40;
  const rewardAlloy = 6 + nextStreak * 2;
  const rewardCores = nextStreak >= 3 ? 2 : 1;

  const updated: SaveDataV1 = {
    ...save,
    credits: save.credits + rewardCredits,
    materials: {
      ...save.materials,
      aleacion_lunar: save.materials.aleacion_lunar + rewardAlloy,
      nucleo_energetico: save.materials.nucleo_energetico + rewardCores,
    },
    loginStreak: nextStreak,
    lastDailyClaimDate: today,
  };
  return { updated, claimed: true, rewardCredits, rewardAlloy, rewardCores };
}

export function getMissionProgress(save: SaveDataV1, missionId: string): number {
  const def = MISSIONS.find((m) => m.id === missionId);
  if (!def) return 0;
  if (def.category === 'diaria') {
    return save.dailyMissionProgress[def.statKey] ?? 0;
  }
  if (def.statKey === 'expeditionsExtracted') {
    return save.stats.extractions;
  }
  return Number(save.stats[def.statKey] ?? 0);
}
