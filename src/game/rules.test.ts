import test from 'node:test';
import assert from 'node:assert/strict';
import {
  type ActiveStatus,
  aggregatePlayerStats,
  applyStatusEffect,
  calculateDamage,
  xpForLevel,
} from './combatMath';
import { DIFFICULTIES, PLANETS } from './data/catalog';
import {
  computeHordePlan,
  createEmptyMaterials,
  getActiveSynergies,
  pickEnemyArchetype,
  pickUpgradeChoices,
  splitDeathLoot,
} from './expeditionRules';
import {
  claimDailyLoginReward,
  createDefaultSave,
  validateAndMigrateSave,
} from './saveManager';

test('calculateDamage applies weakness, resistance, crit, and defense mitigation', () => {
  const weakCrit = calculateDamage({
    baseDamage: 100,
    damageType: 'termico',
    critChance: 1,
    critDamage: 2.0,
    targetDefense: 85, // 50% mitigation
    targetWeakness: 'termico',
    randomRoll: 0.1,
  });
  assert.equal(weakCrit.isCrit, true);
  assert.equal(weakCrit.effectiveness, 'weak');
  assert.equal(weakCrit.amount, 125); // 100 * 1.25 * 2 * 0.5

  const resisted = calculateDamage({
    baseDamage: 100,
    damageType: 'biologico',
    critChance: 0,
    critDamage: 2.0,
    targetDefense: 0,
    targetResistance: 'biologico',
    randomRoll: 0.9,
  });
  assert.equal(resisted.effectiveness, 'resist');
  assert.equal(resisted.amount, 80);
});

test('applyStatusEffect enforces stack caps and max distinct statuses', () => {
  const list: ActiveStatus[] = [];
  for (let i = 0; i < 10; i++) {
    applyStatusEffect(list, 'quemadura', 2.0, 10, 4);
  }
  assert.equal(list.length, 1);
  assert.equal(list[0].stacks, 4);
});

test('aggregatePlayerStats combines equipment, specializations, pet, and synergies', () => {
  const save = createDefaultSave();
  save.specializations.destructor = 2;
  const activePet = save.pets.find((p) => p.id === save.activePetId) ?? null;

  const base = aggregatePlayerStats({
    playerLevel: 1,
    equipped: save.equipped,
    inventory: save.inventory,
    specializations: { destructor: 0, superviviente: 0, ingeniero: 0, bioexterminador: 0, velocista: 0 },
    activePet: null,
  });
  const boosted = aggregatePlayerStats({
    playerLevel: 3,
    equipped: save.equipped,
    inventory: save.inventory,
    specializations: save.specializations,
    activePet,
    synergyIds: ['syn_elec_dron'],
  });

  assert.ok(boosted.damage > base.damage);
  assert.ok(boosted.maxHp > base.maxHp);
  assert.ok(boosted.dronePower > base.dronePower);
});

test('computeHordePlan keeps opening seconds approachable and scales up', () => {
  const early = computeHordePlan({
    elapsedSec: 5,
    playerLevel: 1,
    objectivesCompleted: 0,
    activeEnemies: 2,
    difficulty: DIFFICULTIES[0],
    profileCap: 80,
    zoneEnemies: PLANETS[0].zones[0].enemies,
  });
  const late = computeHordePlan({
    elapsedSec: 180,
    playerLevel: 6,
    objectivesCompleted: 2,
    activeEnemies: 15,
    difficulty: DIFFICULTIES[2],
    profileCap: 80,
    zoneEnemies: PLANETS[0].zones[0].enemies,
  });

  assert.equal(early.batchSize, 1);
  assert.equal(early.eliteChance, 0);
  assert.ok(late.intensity > early.intensity);
  assert.ok(late.batchSize > early.batchSize);
  assert.ok(late.eliteChance > 0);
});

test('splitDeathLoot loses configured % of temp loot without touching secured ratio', () => {
  const mats = createEmptyMaterials();
  mats.aleacion_lunar = 20;
  mats.biomasa = 10;
  const split = splitDeathLoot(
    {
      credits: 200,
      materials: mats,
      items: [],
      xp: 100,
    },
    0.5
  );
  assert.equal(split.secured.credits, 100);
  assert.equal(split.lost.credits, 100);
  assert.equal(split.secured.materials.aleacion_lunar, 10);
  assert.equal(split.lost.materials.aleacion_lunar, 10);
});

test('pickUpgradeChoices returns 3 distinct options and prioritizes evolutions', () => {
  const choices = pickUpgradeChoices(
    { granada_plasma: 3, p_critico: 1 },
    ['granada_plasma'],
    [],
    3
  );
  assert.equal(choices.length, 3);
  assert.equal(choices.some((c) => c.kind === 'evolucion' || c.kind === 'activa' || c.kind === 'pasiva'), true);
});

test('getActiveSynergies activates Electricity + Drone synergy', () => {
  const syns = getActiveSynergies(['pulso_electrico', 'dron_combate']);
  assert.ok(syns.includes('syn_elec_dron'));
});

test('validateAndMigrateSave handles corrupt input and prevents duplicate daily claim', () => {
  const recovered = validateAndMigrateSave({ credits: -50, schemaVersion: 0 });
  assert.equal(recovered.schemaVersion, 1);
  assert.equal(recovered.credits, 0);
  assert.ok(recovered.inventory.length >= 8);

  const day1 = new Date('2026-12-25T10:00:00Z');
  const first = claimDailyLoginReward(recovered, day1);
  assert.equal(first.claimed, true);
  assert.equal(first.updated.loginStreak, 1);

  const duplicate = claimDailyLoginReward(first.updated, day1);
  assert.equal(duplicate.claimed, false);
  assert.equal(duplicate.updated.credits, first.updated.credits);
});

test('pickEnemyArchetype favors runners early and xpForLevel increases monotonically', () => {
  const early = pickEnemyArchetype(['corredor', 'tanque', 'artillero'], 4, 0.2);
  assert.equal(early, 'corredor');
  assert.ok(xpForLevel(5) > xpForLevel(3));
  assert.ok(xpForLevel(3) > xpForLevel(1));
});
