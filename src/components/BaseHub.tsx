import {
  Lock,
  Unlock,
  ShieldAlert,
  Check,
  ArrowLeft,
  Trash2,
  Download,
  FileCode,
  Terminal,
  CheckCircle2,
  Maximize2,
  Smartphone,
  Copy,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { aggregatePlayerStats, getEffectiveItemStats } from '../game/combatMath';
import {
  DIFFICULTIES,
  MATERIAL_META,
  MISSIONS,
  PLANETS,
  RARITY_META,
  RECIPES,
  SLOT_LABELS,
  SPECIALIZATION_DEFS,
} from '../game/data/catalog';
import {
  getDismantlePreview,
  getDifficulty,
  getPlanet,
  getUpgradeCost,
  getZone,
  isPlanetUnlocked,
  isZoneUnlocked,
} from '../game/expeditionRules';
import {
  claimDailyLoginReward,
  getMissionProgress,
  getTodayKey,
} from '../game/saveManager';
import {
  BUILD_INSTRUCTIONS,
  EXPORT_PRESETS_FILE,
  GITHUB_WORKFLOW_FILE,
  GODOT_PROJECT_FILE,
  LOCAL_BUILD_SCRIPT,
  downloadAllExportFiles,
  downloadTextFile,
} from '../game/exportBundle';
import { enterImmersiveFullscreenLandscape, toggleFullscreen } from '../utils/fullscreen';
import type {
  EquipSlot,
  EquipmentItem,
  MaterialId,
  PerformanceProfile,
  Rarity,
  RecipeDef,
  SaveDataV1,
  SpecializationId,
} from '../game/types';
import { ItemIcon, MaterialIcon } from './ItemIcon';

type BaseTab =
  | 'expedicion'
  | 'equipo'
  | 'mascotas'
  | 'fabricacion'
  | 'misiones'
  | 'exportar'
  | 'estadisticas'
  | 'ajustes';

interface BaseHubProps {
  save: SaveDataV1;
  onUpdateSave: (next: SaveDataV1) => void;
  onLaunchExpedition: () => void;
  onBackTitle: () => void;
  onResetSave: () => void;
}

const SLOTS: EquipSlot[] = [
  'arma_principal',
  'arma_secundaria',
  'casco',
  'armadura',
  'guantes',
  'botas',
  'accesorio',
  'nucleo',
];

const RARITY_FILTERS: Array<{ id: Rarity | 'todas'; label: string }> = [
  { id: 'todas', label: 'Todas' },
  { id: 'comun', label: 'Común' },
  { id: 'poco_comun', label: 'Poco común' },
  { id: 'raro', label: 'Raro' },
  { id: 'epico', label: 'Épico' },
  { id: 'legendario', label: 'Legendario' },
];

function formatStatLabel(key: string, val: number): string {
  const labels: Record<string, (v: number) => string> = {
    maxHp: (v) => `+${v} PV`,
    damage: (v) => `+${v} Daño`,
    defense: (v) => `+${v} Def`,
    moveSpeed: (v) => `+${v} Vel`,
    critChance: (v) => `+${Math.round(v * 100)}% Crít`,
    critDamage: (v) => `+${Math.round(v * 100)}% D.Crít`,
    attackSpeed: (v) => `+${Math.round(v * 100)}% Cad.`,
    reloadSpeed: (v) => `+${Math.round(v * 100)}% Rec.`,
    statusResist: (v) => `+${Math.round(v * 100)}% Res.`,
    regen: (v) => `+${v}/s Reg`,
    dronePower: (v) => `+${Math.round(v * 100)}% Dron`,
    cooldownReduction: (v) => `-${Math.round(v * 100)}% CDR`,
    eliteDamage: (v) => `+${Math.round(v * 100)}% Élites`,
    shieldMax: (v) => `+${v} Esc.`,
    dodgeChance: (v) => `+${Math.round(v * 100)}% Esq`,
    energyDamage: (v) => `+${Math.round(v * 100)}% Ener.`,
    bioDamage: (v) => `+${Math.round(v * 100)}% Bio`,
  };
  return labels[key] ? labels[key](val) : `${key}: ${val}`;
}

export function BaseHub({
  save,
  onUpdateSave,
  onLaunchExpedition,
  onBackTitle,
  onResetSave,
}: BaseHubProps) {
  const [tab, setTab] = useState<BaseTab>('expedicion');
  const [rarityFilter, setRarityFilter] = useState<Rarity | 'todas'>('todas');
  const [selectedItemUid, setSelectedItemUid] = useState<string | null>(save.inventory[0]?.uid ?? null);
  const [confirmDismantle, setConfirmDismantle] = useState<EquipmentItem | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice((cur) => (cur === msg ? null : cur)), 2800);
  };

  const activePet = save.pets.find((p) => p.id === save.activePetId) ?? null;
  const computedStats = useMemo(
    () =>
      aggregatePlayerStats({
        playerLevel: save.playerLevel,
        equipped: save.equipped,
        inventory: save.inventory,
        specializations: save.specializations,
        activePet,
      }),
    [save.playerLevel, save.equipped, save.inventory, save.specializations, activePet]
  );

  const selectedPlanet = getPlanet(save.selectedPlanetId);
  const selectedZone = getZone(save.selectedPlanetId, save.selectedZoneId);
  const selectedDiff = getDifficulty(save.selectedDifficulty);

  const equippedSet = new Set(Object.values(save.equipped).filter(Boolean) as string[]);
  const filteredInventory = save.inventory.filter(
    (item) => rarityFilter === 'todas' || item.rarity === rarityFilter
  );
  const selectedItem =
    save.inventory.find((i) => i.uid === selectedItemUid) ?? filteredInventory[0] ?? null;

  const equipItem = (item: EquipmentItem) => {
    onUpdateSave({
      ...save,
      equipped: { ...save.equipped, [item.slot]: item.uid },
    });
    showNotice(`Equipado: ${item.name}`);
  };

  const toggleLock = (item: EquipmentItem) => {
    onUpdateSave({
      ...save,
      inventory: save.inventory.map((i) => (i.uid === item.uid ? { ...i, locked: !i.locked } : i)),
    });
  };

  const upgradeItem = (item: EquipmentItem) => {
    if (item.upgradeLevel >= item.maxUpgradeLevel) return;
    const cost = getUpgradeCost(item);
    if (
      save.credits < cost.credits ||
      save.materials.aleacion_lunar < cost.alloy ||
      save.materials.nucleo_energetico < cost.cores ||
      save.materials.cristal_evolucion < cost.crystals
    ) {
      showNotice('Recursos insuficientes para mejorar este objeto.');
      return;
    }
    onUpdateSave({
      ...save,
      credits: save.credits - cost.credits,
      materials: {
        ...save.materials,
        aleacion_lunar: save.materials.aleacion_lunar - cost.alloy,
        nucleo_energetico: save.materials.nucleo_energetico - cost.cores,
        cristal_evolucion: save.materials.cristal_evolucion - cost.crystals,
      },
      inventory: save.inventory.map((i) =>
        i.uid === item.uid ? { ...i, upgradeLevel: i.upgradeLevel + 1 } : i
      ),
      stats: { ...save.stats, upgradesDone: save.stats.upgradesDone + 1 },
    });
    showNotice(`${item.name} mejorado a +${item.upgradeLevel + 1}.`);
  };

  const performDismantle = (item: EquipmentItem) => {
    if (item.locked || equippedSet.has(item.uid)) return;
    const preview = getDismantlePreview(item);
    const nextMats = { ...save.materials };
    for (const [k, v] of Object.entries(preview.materials) as Array<[MaterialId, number]>) {
      nextMats[k] = (nextMats[k] ?? 0) + v;
    }
    onUpdateSave({
      ...save,
      credits: save.credits + preview.credits,
      materials: nextMats,
      inventory: save.inventory.filter((i) => i.uid !== item.uid),
    });
    setConfirmDismantle(null);
    setSelectedItemUid(null);
    showNotice(`Desmantelado: +${preview.credits} créditos.`);
  };

  const craftRecipe = (rec: RecipeDef) => {
    if (save.credits < rec.creditsCost) {
      showNotice('Créditos insuficientes.');
      return;
    }
    for (const [mKey, qty] of Object.entries(rec.materials) as Array<[MaterialId, number]>) {
      if ((save.materials[mKey] ?? 0) < qty) {
        showNotice(`Falta ${MATERIAL_META[mKey].name}.`);
        return;
      }
    }
    const nextMats = { ...save.materials };
    for (const [mKey, qty] of Object.entries(rec.materials) as Array<[MaterialId, number]>) {
      nextMats[mKey] -= qty;
    }
    const newItem: EquipmentItem = {
      uid: `craft_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      templateId: rec.templateId,
      name: rec.name,
      description: rec.description,
      slot: rec.slot,
      rarity: rec.rarity,
      level: save.playerLevel,
      upgradeLevel: 0,
      maxUpgradeLevel: RARITY_META[rec.rarity].maxUpgrade,
      locked: false,
      weaponFamily: rec.weaponFamily,
      stats: { ...rec.baseStats },
    };
    onUpdateSave({
      ...save,
      credits: save.credits - rec.creditsCost,
      materials: nextMats,
      inventory: [newItem, ...save.inventory],
      stats: {
        ...save.stats,
        craftedItems: save.stats.craftedItems + 1,
        upgradesDone: save.stats.upgradesDone + 1,
      },
    });
    showNotice(`Fabricado: ${newItem.name}.`);
  };

  const investSpec = (id: SpecializationId) => {
    if (save.specializationPoints <= 0) return;
    onUpdateSave({
      ...save,
      specializationPoints: save.specializationPoints - 1,
      specializations: {
        ...save.specializations,
        [id]: (save.specializations[id] ?? 0) + 1,
      },
    });
  };

  const unlockOrEquipPet = (petId: string) => {
    const pet = save.pets.find((p) => p.id === petId);
    if (!pet) return;
    if (pet.unlocked) {
      onUpdateSave({ ...save, activePetId: pet.id });
      showNotice(`Unidad de apoyo activa: ${pet.name}.`);
      return;
    }
    const costCredits = pet.rarity === 'epico' ? 680 : 320;
    const costMat: MaterialId = pet.type === 'organismo_mutante' ? 'biomasa' : 'nucleo_energetico';
    const costQty = pet.type === 'organismo_mutante' ? 12 : 5;
    if (save.credits < costCredits || save.materials[costMat] < costQty) {
      showNotice(`Requiere ${costCredits} cr y ${costQty} ${MATERIAL_META[costMat].short}.`);
      return;
    }
    onUpdateSave({
      ...save,
      credits: save.credits - costCredits,
      materials: { ...save.materials, [costMat]: save.materials[costMat] - costQty },
      pets: save.pets.map((p) => (p.id === pet.id ? { ...p, unlocked: true } : p)),
      activePetId: pet.id,
    });
    showNotice(`Desbloqueada: ${pet.name}.`);
  };

  const claimMission = (missionId: string) => {
    const def = MISSIONS.find((m) => m.id === missionId);
    if (!def) return;
    const isDaily = def.category === 'diaria';
    const already = isDaily
      ? save.dailyMissionClaimed.includes(def.id)
      : save.claimedMissionIds.includes(def.id);
    if (already) return;
    const prog = getMissionProgress(save, def.id);
    if (prog < def.target) return;

    const nextMats = { ...save.materials };
    for (const [k, v] of Object.entries(def.rewardMaterials) as Array<[MaterialId, number]>) {
      nextMats[k] = (nextMats[k] ?? 0) + v;
    }

    onUpdateSave({
      ...save,
      credits: save.credits + def.rewardCredits,
      materials: nextMats,
      claimedMissionIds: isDaily ? save.claimedMissionIds : [...save.claimedMissionIds, def.id],
      dailyMissionClaimed: isDaily ? [...save.dailyMissionClaimed, def.id] : save.dailyMissionClaimed,
    });
    showNotice(`Recompensa reclamada: +${def.rewardCredits} créditos.`);
  };

  const handleDailyClaim = () => {
    const res = claimDailyLoginReward(save);
    if (!res.claimed) {
      showNotice('Ya reclamaste la recompensa diaria de hoy.');
      return;
    }
    onUpdateSave(res.updated);
    showNotice(`Racha día ${res.updated.loginStreak}: +${res.rewardCredits} cr y +${res.rewardAlloy} Aleación.`);
  };

  const dailyClaimedToday = save.lastDailyClaimDate === getTodayKey();

  const navItems: Array<{ id: BaseTab; label: string }> = [
    { id: 'expedicion', label: 'Expedición' },
    { id: 'equipo', label: 'Equipo' },
    { id: 'mascotas', label: 'Mascotas' },
    { id: 'fabricacion', label: 'Fabricación' },
    { id: 'misiones', label: 'Misiones' },
    { id: 'exportar', label: 'Compilar APK' },
    { id: 'estadisticas', label: 'Estadísticas' },
    { id: 'ajustes', label: 'Ajustes' },
  ];

  return (
    <div className="w-full h-full bg-[#0b1016] text-slate-100 flex flex-col overflow-hidden">
      {/* Compact Top Bar */}
      <header className="shrink-0 flex items-center justify-between gap-4 px-4 sm:px-6 h-14 border-b border-slate-700/60 bg-[#0e151e]">
        <div className="flex items-center gap-4 min-w-0">
          <button
            type="button"
            onClick={onBackTitle}
            aria-label="Volver al título"
            className="w-9 h-9 rounded bg-slate-800/80 hover:bg-slate-700 flex items-center justify-center text-slate-200 shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <span className="font-display text-2xl font-bold tracking-widest uppercase text-slate-100 whitespace-nowrap shrink-0">
            EXODUS
          </span>
        </div>

        <nav className="hidden md:flex items-center gap-5 text-sm font-medium">
          {navItems.slice(0, 6).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                tab === item.id
                  ? 'border-amber-500 text-amber-400'
                  : 'border-transparent text-slate-400 hover:text-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-slate-800/90 hover:bg-slate-700 border border-slate-600/40 text-xs font-semibold text-slate-200"
            title="Alternar pantalla completa horizontal"
          >
            <Maximize2 className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden lg:inline">Pantalla Completa</span>
          </button>

          <button
            type="button"
            data-start="true"
            onClick={() => {
              void enterImmersiveFullscreenLandscape();
              onLaunchExpedition();
            }}
            className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-lg font-bold uppercase tracking-wider rounded whitespace-nowrap shrink-0 transition-colors"
          >
            Desplegar
          </button>
        </div>
      </header>

      {/* Sub-strip: Resource Wallet + Secondary Tabs */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-2 bg-[#0a0f15] border-b border-slate-800/80 text-xs tabular-nums">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="text-amber-400 font-mono font-semibold">{save.credits} cr</span>
          {(Object.keys(MATERIAL_META) as MaterialId[]).map((mId) => (
            <span key={mId} className="inline-flex items-center gap-1.5 text-slate-300">
              <MaterialIcon id={mId} color={MATERIAL_META[mId].color} className="w-3.5 h-3.5" />
              <span>{MATERIAL_META[mId].short}</span>
              <strong className="font-mono text-slate-100">{save.materials[mId] ?? 0}</strong>
            </span>
          ))}
        </div>
        <div className="flex items-center gap-3 overflow-x-auto">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`whitespace-nowrap shrink-0 text-xs py-0.5 ${
                tab === item.id ? 'text-amber-400 font-semibold' : 'text-slate-400 hover:text-slate-200'
              } ${['estadisticas', 'ajustes'].includes(item.id) ? '' : 'md:hidden'}`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <div className="shrink-0 px-6 py-2 bg-emerald-950/70 border-b border-emerald-500/40 text-xs text-emerald-200">
          {notice}
        </div>
      )}

      {/* Main Scrollable Content */}
      <main className="flex-1 overflow-y-auto exodus-scrollbar px-4 sm:px-6 lg:px-8 py-6 max-w-6xl w-full mx-auto">
        {/* TAB: EXPEDICIÓN */}
        {tab === 'expedicion' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {PLANETS.map((planet) => {
                const unlocked = isPlanetUnlocked(planet, save);
                const active = save.selectedPlanetId === planet.id;
                return (
                  <button
                    key={planet.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() =>
                      onUpdateSave({
                        ...save,
                        selectedPlanetId: planet.id,
                        selectedZoneId: planet.zones[0].id,
                      })
                    }
                    className={`group text-left rounded-md overflow-hidden border transition-colors ${
                      active
                        ? 'border-amber-500 bg-[#141d28]'
                        : unlocked
                          ? 'border-slate-700/70 hover:border-slate-500 bg-[#101720]'
                          : 'border-slate-800 bg-[#0d1218] opacity-60 cursor-not-allowed'
                    }`}
                  >
                    <div className="relative h-36 w-full overflow-hidden bg-slate-900">
                      <img
                        src={planet.image}
                        alt={planet.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0d131a] via-black/30 to-transparent" />
                      <div className="absolute bottom-2.5 left-3 right-3 flex items-baseline justify-between">
                        <h3 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
                          {planet.name}
                        </h3>
                        {!unlocked && <Lock className="w-4 h-4 text-slate-300" />}
                      </div>
                    </div>
                    <div className="p-3.5">
                      <p className="text-xs text-slate-300 leading-relaxed mb-1.5">
                        {planet.description}
                      </p>
                      <div className="text-[11px] text-slate-400">
                        {unlocked ? planet.subtitle : planet.unlockText}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Zones */}
              <section className="space-y-3">
                <h2 className="font-display text-xl font-semibold uppercase tracking-wide text-slate-200">
                  Zonas de {selectedPlanet.name}
                </h2>
                <div className="space-y-2.5">
                  {selectedPlanet.zones.map((z) => {
                    const unlocked = isZoneUnlocked(z, save);
                    const active = save.selectedZoneId === z.id;
                    return (
                      <button
                        key={z.id}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => onUpdateSave({ ...save, selectedZoneId: z.id })}
                        className={`w-full text-left p-3.5 rounded border transition-colors ${
                          active
                            ? 'bg-[#17222f] border-amber-500'
                            : unlocked
                              ? 'bg-[#101720] border-slate-700/60 hover:border-slate-500'
                              : 'bg-[#0d1218] border-slate-800 opacity-60 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-semibold text-slate-100">{z.name}</span>
                          <span className="text-xs font-mono text-amber-400 tabular-nums">
                            ×{z.rewardMultiplier.toFixed(2)} botín
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mb-1.5">{z.description}</p>
                        <div className="text-[11px] text-slate-500">
                          {unlocked
                            ? `Objetivos: ${z.targetKills} bajas · ${z.targetSamples} muestras · ${z.targetNests} nidos`
                            : z.unlockRequirement ?? 'Bloqueada'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Difficulty & Risk Rules */}
              <section className="space-y-3">
                <h2 className="font-display text-xl font-semibold uppercase tracking-wide text-slate-200">
                  Dificultad y reglas de riesgo
                </h2>
                <div className="grid grid-cols-3 gap-2">
                  {DIFFICULTIES.map((diff) => {
                    const active = save.selectedDifficulty === diff.id;
                    return (
                      <button
                        key={diff.id}
                        type="button"
                        onClick={() => onUpdateSave({ ...save, selectedDifficulty: diff.id })}
                        className={`p-3 rounded border text-left transition-colors ${
                          active
                            ? 'bg-[#1b2736] border-amber-500 text-amber-300'
                            : 'bg-[#101720] border-slate-700/60 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        <div className="font-display text-lg font-bold uppercase">{diff.name}</div>
                        <div className="text-[11px] text-slate-400 tabular-nums">
                          ×{diff.rewardMult.toFixed(1)} recompensa
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="p-4 rounded bg-[#101720] border border-slate-700/60 text-sm space-y-2">
                  <p className="text-slate-300 text-xs">{selectedDiff.description}</p>
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800 text-xs tabular-nums">
                    <div>
                      <span className="text-slate-400">Pérdida al morir:</span>{' '}
                      <strong className="text-red-400">{Math.round(selectedDiff.deathLootLossPct * 100)}% temporal</strong>
                    </div>
                    <div>
                      <span className="text-slate-400">Equipo equipado:</span>{' '}
                      <strong className="text-emerald-400">Siempre protegido</strong>
                    </div>
                  </div>
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={onLaunchExpedition}
                      className="w-full py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-xl font-bold uppercase tracking-wider rounded transition-colors"
                    >
                      Iniciar en {selectedPlanet.name} · {selectedZone.name}
                    </button>
                  </div>
                </div>
              </section>
            </div>
          </div>
        )}

        {/* TAB: EQUIPO E INVENTARIO */}
        {tab === 'equipo' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: 8 Equipment Slots + Stats */}
            <div className="lg:col-span-5 space-y-5">
              <div className="grid grid-cols-2 gap-2.5">
                {SLOTS.map((slot) => {
                  const uid = save.equipped[slot];
                  const item = save.inventory.find((i) => i.uid === uid) ?? null;
                  const meta = item ? RARITY_META[item.rarity] : null;
                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => item && setSelectedItemUid(item.uid)}
                      className="text-left p-2.5 rounded bg-[#111822] border hover:border-slate-400 transition-colors flex items-center gap-2.5"
                      style={{ borderColor: meta ? `${meta.color}66` : 'rgba(71,85,105,0.4)' }}
                    >
                      <div className="w-9 h-9 rounded bg-slate-900/90 flex items-center justify-center shrink-0">
                        <ItemIcon slot={slot} color={meta?.color ?? '#64748b'} className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] text-slate-400 truncate">{SLOT_LABELS[slot]}</div>
                        <div className="text-xs font-medium text-slate-100 truncate">
                          {item ? `${item.name}${item.upgradeLevel > 0 ? ` +${item.upgradeLevel}` : ''}` : 'Vacío'}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="p-4 rounded bg-[#101720] border border-slate-700/60">
                <h3 className="font-display text-lg font-semibold uppercase tracking-wide text-slate-200 mb-3">
                  Atributos totales · Nivel {save.playerLevel}
                </h3>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs tabular-nums">
                  <div className="flex justify-between"><span className="text-slate-400">Vida máx.</span><span className="font-mono">{computedStats.maxHp}</span></div>
                  <div className="flex justify-between"><span className="text-slate-400">Escudo</span><span className="font-mono">{computedStats.shieldMax}</span></div>
                  <div className="flex justify-between"><span className="text-slate-400">Daño</span><span className="font-mono">{computedStats.damage}</span></div>
                  <div className="flex justify-between"><span className="text-slate-400">Defensa</span><span className="font-mono">{computedStats.defense}</span></div>
                  <div className="flex justify-between"><span className="text-slate-400">Crítico</span><span className="font-mono">{Math.round(computedStats.critChance * 100)}%</span></div>
                  <div className="flex justify-between"><span className="text-slate-400">Mult. Crít.</span><span className="font-mono">{computedStats.critDamage}×</span></div>
                  <div className="flex justify-between"><span className="text-slate-400">Velocidad</span><span className="font-mono">{computedStats.moveSpeed}</span></div>
                  <div className="flex justify-between"><span className="text-slate-400">Regeneración</span><span className="font-mono">{computedStats.regen}/s</span></div>
                  <div className="flex justify-between"><span className="text-slate-400">Drones</span><span className="font-mono">{Math.round(computedStats.dronePower * 100)}%</span></div>
                  <div className="flex justify-between"><span className="text-slate-400">Red. recarga</span><span className="font-mono">{Math.round(computedStats.cooldownReduction * 100)}%</span></div>
                </div>
              </div>
            </div>

            {/* Right: Inventory Filter, List & Item Inspector */}
            <div className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center gap-1.5">
                {RARITY_FILTERS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setRarityFilter(f.id)}
                    className={`px-3 py-1.5 rounded text-xs font-medium whitespace-nowrap transition-colors ${
                      rarityFilter === f.id
                        ? 'bg-amber-500 text-slate-950 font-semibold'
                        : 'bg-[#121a24] text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-72 overflow-y-auto exodus-scrollbar pr-1">
                {filteredInventory.map((item) => {
                  const meta = RARITY_META[item.rarity];
                  const isEq = equippedSet.has(item.uid);
                  const isSel = selectedItem?.uid === item.uid;
                  return (
                    <button
                      key={item.uid}
                      type="button"
                      onClick={() => setSelectedItemUid(item.uid)}
                      className={`text-left p-3 rounded border transition-colors flex items-start gap-3 ${
                        isSel ? 'bg-[#182330] border-amber-500' : 'bg-[#101720] border-slate-700/50 hover:border-slate-500'
                      }`}
                    >
                      <ItemIcon slot={item.slot} color={meta.color} className="w-6 h-6 shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold truncate" style={{ color: meta.color }}>
                            {item.name} {item.upgradeLevel > 0 ? `+${item.upgradeLevel}` : ''}
                          </span>
                          {item.locked && <Lock className="w-3 h-3 text-slate-400 shrink-0" />}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {SLOT_LABELS[item.slot]} · {meta.label}{isEq ? ' · Equipado' : ''}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {selectedItem && (
                <div className="p-4 rounded bg-[#111923] border border-slate-700/70 space-y-3">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="text-xs font-medium" style={{ color: RARITY_META[selectedItem.rarity].color }}>
                        {RARITY_META[selectedItem.rarity].label} · {SLOT_LABELS[selectedItem.slot]} · Nivel {selectedItem.level}
                      </div>
                      <h4 className="font-display text-2xl font-bold text-slate-100">
                        {selectedItem.name} {selectedItem.upgradeLevel > 0 ? `+${selectedItem.upgradeLevel}` : ''}
                      </h4>
                      <p className="text-xs text-slate-400 mt-0.5">{selectedItem.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleLock(selectedItem)}
                      aria-label={selectedItem.locked ? 'Desbloquear objeto' : 'Proteger objeto'}
                      className="p-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 shrink-0"
                    >
                      {selectedItem.locked ? <Lock className="w-4 h-4 text-amber-400" /> : <Unlock className="w-4 h-4" />}
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-mono text-emerald-300 tabular-nums">
                    {Object.entries(getEffectiveItemStats(selectedItem)).map(([k, v]) => (
                      <span key={k}>{formatStatLabel(k, v as number)}</span>
                    ))}
                  </div>

                  {(() => {
                    const isEq = equippedSet.has(selectedItem.uid);
                    const cost = getUpgradeCost(selectedItem);
                    const canUp = selectedItem.upgradeLevel < selectedItem.maxUpgradeLevel;
                    return (
                      <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-800">
                        {!isEq && (
                          <button
                            type="button"
                            onClick={() => equipItem(selectedItem)}
                            className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs uppercase tracking-wider rounded"
                          >
                            Equipar
                          </button>
                        )}
                        {canUp && (
                          <button
                            type="button"
                            onClick={() => upgradeItem(selectedItem)}
                            className="px-4 py-2 bg-[#1a2736] hover:bg-[#23354a] border border-sky-500/45 text-sky-200 font-medium text-xs rounded tabular-nums"
                          >
                            Mejorar ({cost.credits} cr · {cost.alloy} Aleación
                            {cost.cores > 0 ? ` · ${cost.cores} Núcleos` : ''}
                            {cost.crystals > 0 ? ` · ${cost.crystals} Cristal` : ''})
                          </button>
                        )}
                        {!isEq && !selectedItem.locked && (
                          <button
                            type="button"
                            onClick={() => setConfirmDismantle(selectedItem)}
                            className="px-3 py-2 bg-red-950/50 hover:bg-red-900/60 border border-red-500/35 text-red-200 text-xs rounded inline-flex items-center gap-1.5"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Desmantelar
                          </button>
                        )}
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB: MASCOTAS Y ESPECIALIZACIONES */}
        {tab === 'mascotas' && (
          <div className="space-y-8">
            <section className="space-y-3">
              <div className="flex items-baseline justify-between">
                <h2 className="font-display text-2xl font-bold uppercase text-slate-100">
                  Unidades de apoyo
                </h2>
                <span className="text-xs text-slate-400">
                  Sinergia automática al combinar con la especialización afin.
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {save.pets.map((pet) => {
                  const isActive = save.activePetId === pet.id;
                  const meta = RARITY_META[pet.rarity];
                  const costCredits = pet.rarity === 'epico' ? 680 : 320;
                  const costMat: MaterialId = pet.type === 'organismo_mutante' ? 'biomasa' : 'nucleo_energetico';
                  const costQty = pet.type === 'organismo_mutante' ? 12 : 5;
                  return (
                    <div
                      key={pet.id}
                      className={`p-4 rounded border flex flex-col justify-between gap-3 ${
                        isActive ? 'bg-[#162230] border-amber-500' : 'bg-[#101720] border-slate-700/60'
                      }`}
                    >
                      <div>
                        <div className="text-xs mb-1" style={{ color: meta.color }}>
                          {meta.label} · Sinergia: {pet.synergySpec}
                        </div>
                        <h3 className="font-display text-xl font-bold text-slate-100">{pet.name}</h3>
                        <p className="text-xs text-slate-400 mt-1">{pet.description}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => unlockOrEquipPet(pet.id)}
                        className={`w-full py-2 text-xs font-semibold uppercase tracking-wider rounded ${
                          isActive
                            ? 'bg-emerald-900/50 text-emerald-200 border border-emerald-500/40'
                            : pet.unlocked
                              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                              : 'bg-[#1b2736] hover:bg-[#253548] text-slate-200 border border-slate-600/50'
                        }`}
                      >
                        {isActive
                          ? 'Activa'
                          : pet.unlocked
                            ? 'Seleccionar'
                            : `Desbloquear (${costCredits} cr · ${costQty} ${MATERIAL_META[costMat].short})`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="space-y-3">
              <div className="flex items-baseline justify-between">
                <h2 className="font-display text-2xl font-bold uppercase text-slate-100">
                  Especializaciones combinables
                </h2>
                <span className="font-mono text-sm text-amber-400 tabular-nums">
                  Puntos disponibles: {save.specializationPoints}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {SPECIALIZATION_DEFS.map((spec) => {
                  const rank = save.specializations[spec.id] ?? 0;
                  return (
                    <div
                      key={spec.id}
                      className="p-4 rounded bg-[#101720] border border-slate-700/60 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <h3 className="font-display text-xl font-bold" style={{ color: spec.color }}>
                            {spec.name}
                          </h3>
                          <span className="font-mono text-xs text-slate-300 tabular-nums">Rango {rank}</span>
                        </div>
                        <p className="text-xs text-slate-400 mb-1.5">{spec.description}</p>
                        <div className="text-[11px] font-mono text-slate-300">{spec.perLevelLabel}</div>
                      </div>
                      <button
                        type="button"
                        disabled={save.specializationPoints <= 0}
                        onClick={() => investSpec(spec.id)}
                        className="py-2 rounded text-xs font-semibold uppercase tracking-wider bg-[#1b2736] hover:bg-amber-500 hover:text-slate-950 disabled:opacity-40 disabled:cursor-not-allowed text-slate-100 transition-colors"
                      >
                        Invertir 1 punto
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* TAB: FABRICACIÓN */}
        {tab === 'fabricacion' && (
          <div className="space-y-4">
            <h2 className="font-display text-2xl font-bold uppercase text-slate-100">
              Taller de fabricación
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {RECIPES.map((rec) => {
                const meta = RARITY_META[rec.rarity];
                return (
                  <div
                    key={rec.id}
                    className="p-4 rounded bg-[#101720] border border-slate-700/60 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-11 h-11 rounded bg-slate-900 flex items-center justify-center shrink-0">
                        <ItemIcon slot={rec.slot} color={meta.color} className="w-6 h-6" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs" style={{ color: meta.color }}>
                          {meta.label} · {SLOT_LABELS[rec.slot]}
                        </div>
                        <h3 className="font-display text-xl font-bold text-slate-100">{rec.name}</h3>
                        <p className="text-xs text-slate-400 mt-0.5">{rec.description}</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs font-mono text-slate-300 tabular-nums pt-2 border-t border-slate-800">
                      <span className="text-amber-400">{rec.creditsCost} cr</span>
                      {(Object.entries(rec.materials) as Array<[MaterialId, number]>).map(([mId, qty]) => (
                        <span
                          key={mId}
                          className={(save.materials[mId] ?? 0) >= qty ? 'text-emerald-300' : 'text-red-400'}
                        >
                          {MATERIAL_META[mId].short}: {save.materials[mId] ?? 0}/{qty}
                        </span>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => craftRecipe(rec)}
                      className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-lg font-bold uppercase tracking-wider rounded transition-colors"
                    >
                      Fabricar
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB: MISIONES Y DIARIAS */}
        {tab === 'misiones' && (
          <div className="space-y-6">
            <div className="p-4 rounded bg-[#121c26] border border-amber-500/35 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold uppercase text-amber-300">
                  Recompensa diaria · Racha {save.loginStreak}/7
                </h2>
                <p className="text-xs text-slate-300">
                  Complementa tu progreso activo con créditos y aleación lunar cada día. Sin generación automática offline.
                </p>
              </div>
              <button
                type="button"
                disabled={dailyClaimedToday}
                onClick={handleDailyClaim}
                className="px-5 py-2.5 rounded font-display text-lg font-bold uppercase tracking-wider bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-400 text-slate-950 whitespace-nowrap"
              >
                {dailyClaimedToday ? 'Reclamada hoy' : 'Reclamar recompensa'}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {MISSIONS.map((m) => {
                const prog = getMissionProgress(save, m.id);
                const done = prog >= m.target;
                const claimed =
                  m.category === 'diaria'
                    ? save.dailyMissionClaimed.includes(m.id)
                    : save.claimedMissionIds.includes(m.id);
                return (
                  <div
                    key={m.id}
                    className="p-4 rounded bg-[#101720] border border-slate-700/60 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="text-[11px] uppercase tracking-wider text-slate-400 mb-0.5">
                        {m.category}
                      </div>
                      <h3 className="font-display text-xl font-bold text-slate-100">{m.title}</h3>
                      <p className="text-xs text-slate-400 mt-0.5">{m.description}</p>
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs font-mono tabular-nums">
                        <span className="text-slate-400">
                          Progreso {Math.min(prog, m.target)}/{m.target}
                        </span>
                        <span className="text-amber-400">+{m.rewardCredits} cr</span>
                      </div>
                      <div className="h-1.5 bg-slate-800 rounded overflow-hidden">
                        <div
                          className="h-full bg-amber-500"
                          style={{ width: `${Math.min(100, (prog / m.target) * 100)}%` }}
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!done || claimed}
                      onClick={() => claimMission(m.id)}
                      className={`py-2 rounded text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5 ${
                        claimed
                          ? 'bg-emerald-950/50 text-emerald-300 border border-emerald-500/30'
                          : done
                            ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {claimed && <Check className="w-3.5 h-3.5" />}
                      {claimed ? 'Completada' : done ? 'Reclamar' : 'En progreso'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB: ESTADÍSTICAS */}
        {tab === 'estadisticas' && (
          <div className="space-y-4">
            <h2 className="font-display text-2xl font-bold uppercase text-slate-100">
              Registro de expediciones
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 tabular-nums">
              {[
                ['Expediciones iniciadas', save.stats.expeditionsStarted],
                ['Extracciones exitosas', save.stats.extractions],
                ['Derrotas', save.stats.deaths],
                ['Enemigos eliminados', save.stats.enemiesKilled],
                ['Jefes derrotados', save.stats.bossesDefeated],
                ['Tiempo sobrevivido', `${Math.floor(save.stats.timeSurvivedSec / 60)}m ${save.stats.timeSurvivedSec % 60}s`],
                ['Daño infligido', save.stats.damageDealt],
                ['Daño recibido', save.stats.damageTaken],
                ['Créditos asegurados', save.stats.lootSecuredCredits],
                ['Créditos perdidos', save.stats.lootLostCredits],
                ['Objetos fabricados', save.stats.craftedItems],
                ['Puntuación máxima', save.highScore],
              ].map(([label, val]) => (
                <div key={String(label)} className="p-3.5 rounded bg-[#101720] border border-slate-700/60">
                  <div className="text-xs text-slate-400 mb-1">{label}</div>
                  <div className="font-display text-2xl font-bold text-slate-100">{val}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB: COMPILAR APK / EXPORTAR */}
        {tab === 'exportar' && (
          <div className="space-y-6 max-w-4xl">
            <div className="p-5 rounded-md bg-[#121c27] border border-amber-500/40 shadow-lg">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Smartphone className="w-5 h-5 text-amber-400" />
                    <h2 className="font-display text-2xl font-bold uppercase tracking-wide text-amber-300">
                      Compilación y Descarga del APK para Android
                    </h2>
                  </div>
                  <p className="text-sm text-slate-300 leading-relaxed max-w-2xl">
                    Descarga los archivos de configuración listos para Godot 4.7 y el workflow de GitHub Actions que compila automáticamente el archivo <strong>.apk</strong> para tu celular.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    downloadAllExportFiles();
                    showNotice('Descargando todos los archivos de configuración...');
                  }}
                  className="px-6 py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-display text-lg font-bold uppercase tracking-wider rounded flex items-center gap-2 shrink-0 shadow-[0_4px_16px_rgba(245,158,11,0.3)]"
                >
                  <Download className="w-5 h-5" />
                  <span>Descargar Todo el Paquete</span>
                </button>
              </div>
            </div>

            {/* Instructions for GitHub Actions */}
            <div className="p-4 rounded-md bg-sky-950/40 border border-sky-500/40 text-xs text-slate-300 space-y-2">
              <div className="font-semibold text-sky-300 flex items-center gap-2 text-sm">
                <span>¿Ves la pantalla "Get started with GitHub Actions" en GitHub?</span>
              </div>
              <p>
                GitHub muestra esa pantalla cuando el archivo de compilación aún no está confirmado en la carpeta <code className="text-amber-300 bg-slate-900 px-1 py-0.5 rounded">.github/workflows/</code> de tu repositorio. Tienes 2 opciones rápidas:
              </p>
              <ol className="list-decimal list-inside space-y-1 text-slate-300 pl-1">
                <li>
                  <strong>Desde tu celular:</strong> En esa pantalla de GitHub, pulsa el enlace azul <strong className="text-sky-300">"set up a workflow yourself -&gt;"</strong>, nombra el archivo <code className="text-amber-300">.github/workflows/android_build.yml</code>, pega el código YAML copiado abajo y pulsa <strong>"Commit changes..."</strong>.
                </li>
                <li>
                  <strong>Desde AI Studio:</strong> Usa el botón de GitHub en el chat para sincronizar los archivos (ya están creados en tu proyecto local).
                </li>
              </ol>
            </div>

            {/* Individual File Downloads */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded bg-[#101720] border border-slate-700/60 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-2">
                      <FileCode className="w-4 h-4 text-sky-400" />
                      <h3 className="font-semibold text-slate-100">android_build.yml</h3>
                    </div>
                    <span className="text-[11px] font-mono text-slate-400">GitHub Actions</span>
                  </div>
                  <p className="text-xs text-slate-400">
                    Workflow de integración continua para compilar el APK automáticamente en la nube sin instalar nada en tu PC.
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      downloadTextFile('android_build.yml', GITHUB_WORKFLOW_FILE, 'text/yaml');
                      showNotice('Descargado: android_build.yml');
                    }}
                    className="flex-1 py-2 px-3 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600/50 text-xs font-semibold uppercase tracking-wider text-slate-200 flex items-center justify-center gap-2"
                  >
                    <Download className="w-3.5 h-3.5 text-amber-400" />
                    Descargar (.yml)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(GITHUB_WORKFLOW_FILE);
                      showNotice('¡Código YAML copiado al portapapeles!');
                    }}
                    className="py-2 px-3 rounded bg-sky-900/60 hover:bg-sky-800 border border-sky-500/50 text-xs font-semibold uppercase tracking-wider text-sky-200 flex items-center justify-center gap-2"
                    title="Copiar código YAML para pegar en GitHub"
                  >
                    <Copy className="w-3.5 h-3.5 text-sky-300" />
                    Copiar YAML
                  </button>
                </div>
              </div>

              <div className="p-4 rounded bg-[#101720] border border-slate-700/60 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-2">
                      <FileCode className="w-4 h-4 text-emerald-400" />
                      <h3 className="font-semibold text-slate-100">project.godot</h3>
                    </div>
                    <span className="text-[11px] font-mono text-slate-400">Godot 4.7</span>
                  </div>
                  <p className="text-xs text-slate-400">
                    Definición del proyecto configurado en modo Fullscreen (modo 3) y orientación horizontal forzada (Sensor Landscape).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    downloadTextFile('project.godot', GODOT_PROJECT_FILE, 'text/plain');
                    showNotice('Descargado: project.godot');
                  }}
                  className="py-2 px-3 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600/50 text-xs font-semibold uppercase tracking-wider text-slate-200 flex items-center justify-center gap-2"
                >
                  <Download className="w-3.5 h-3.5 text-amber-400" />
                  Descargar project.godot
                </button>
              </div>

              <div className="p-4 rounded bg-[#101720] border border-slate-700/60 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-2">
                      <FileCode className="w-4 h-4 text-amber-400" />
                      <h3 className="font-semibold text-slate-100">export_presets.cfg</h3>
                    </div>
                    <span className="text-[11px] font-mono text-slate-400">Android Preset</span>
                  </div>
                  <p className="text-xs text-slate-400">
                    Preset de exportación con Target SDK 34, paquete com.exodus.game y modo inmersivo activo (oculta los 3 botones inferiores).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    downloadTextFile('export_presets.cfg', EXPORT_PRESETS_FILE, 'text/plain');
                    showNotice('Descargado: export_presets.cfg');
                  }}
                  className="py-2 px-3 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600/50 text-xs font-semibold uppercase tracking-wider text-slate-200 flex items-center justify-center gap-2"
                >
                  <Download className="w-3.5 h-3.5 text-amber-400" />
                  Descargar export_presets.cfg
                </button>
              </div>

              <div className="p-4 rounded bg-[#101720] border border-slate-700/60 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-2">
                      <Terminal className="w-4 h-4 text-purple-400" />
                      <h3 className="font-semibold text-slate-100">build_apk.sh</h3>
                    </div>
                    <span className="text-[11px] font-mono text-slate-400">Script Bash</span>
                  </div>
                  <p className="text-xs text-slate-400">
                    Comando de una línea para compilar localmente con Godot 4.7 headless y generar build/android/exodus.apk.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    downloadTextFile('build_apk.sh', LOCAL_BUILD_SCRIPT, 'application/x-sh');
                    showNotice('Descargado: build_apk.sh');
                  }}
                  className="py-2 px-3 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600/50 text-xs font-semibold uppercase tracking-wider text-slate-200 flex items-center justify-center gap-2"
                >
                  <Download className="w-3.5 h-3.5 text-amber-400" />
                  Descargar build_apk.sh
                </button>
              </div>
            </div>

            {/* Immersive Fullscreen and Android navigation bar settings */}
            <div className="p-5 rounded-md bg-[#101720] border border-slate-700/60 space-y-3">
              <h3 className="font-display text-xl font-bold uppercase tracking-wide text-slate-100">
                Pantalla Completa Inmersiva y Modo Horizontal
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                En celulares Android, la barra inferior de tres botones (Atrás, Inicio, Apps recientes) se oculta automáticamente activando el <strong>modo inmersivo</strong>. En el navegador web esto se logra mediante <code className="text-amber-400 font-mono">requestFullscreen({'{ navigationUI: "hide" }'})</code> y en el APK nativo mediante la propiedad <code className="text-amber-400 font-mono">screen/immersive_mode=true</code> en <code className="text-slate-300 font-mono">export_presets.cfg</code>.
              </p>
              <div className="pt-2 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    void enterImmersiveFullscreenLandscape();
                    showNotice('Pantalla completa inmersiva activada.');
                  }}
                  className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 border border-amber-500/40 text-amber-300 text-xs font-semibold uppercase tracking-wider rounded inline-flex items-center gap-2"
                >
                  <Maximize2 className="w-4 h-4" />
                  Activar Pantalla Completa Inmersiva Ahora
                </button>

                <button
                  type="button"
                  onClick={() => {
                    downloadTextFile('INSTRUCCIONES_APK.md', BUILD_INSTRUCTIONS, 'text/markdown');
                    showNotice('Descargada guía paso a paso.');
                  }}
                  className="px-4 py-2.5 bg-slate-800/80 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-medium rounded"
                >
                  Ver Guía de Compilación (.md)
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB: AJUSTES */}
        {tab === 'ajustes' && (
          <div className="max-w-xl space-y-5">
            <h2 className="font-display text-2xl font-bold uppercase text-slate-100">
              Ajustes y rendimiento
            </h2>

            {/* Quick banner to Compilar APK */}
            <div className="p-3.5 rounded bg-[#131c26] border border-amber-500/40 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-amber-300 uppercase">¿Quieres compilar el APK para Android?</div>
                <div className="text-[11px] text-slate-300">Descarga los archivos de exportación y workflow de GitHub Actions.</div>
              </div>
              <button
                type="button"
                onClick={() => setTab('exportar')}
                className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs rounded uppercase tracking-wider shrink-0"
              >
                Compilar APK
              </button>
            </div>

            <div className="p-4 rounded bg-[#101720] border border-slate-700/60 space-y-4 text-sm">
              <div>
                <div className="text-xs text-slate-400 mb-2">Visualización de pantalla en celular</div>
                <button
                  type="button"
                  onClick={() => {
                    void enterImmersiveFullscreenLandscape();
                    showNotice('Pantalla completa inmersiva activada.');
                  }}
                  className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 border border-amber-500/45 text-amber-300 font-semibold text-xs uppercase tracking-wider rounded flex items-center justify-center gap-2"
                >
                  <Maximize2 className="w-4 h-4" />
                  Fijar Pantalla Completa Inmersiva (Ocultar botones inferiores)
                </button>
              </div>

              <div>
                <div className="text-xs text-slate-400 mb-2">Perfil de rendimiento (límites de horda y partículas)</div>
                <div className="grid grid-cols-3 gap-2">
                  {(['bajo', 'medio', 'alto'] as PerformanceProfile[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() =>
                        onUpdateSave({
                          ...save,
                          settings: { ...save.settings, performanceProfile: p },
                        })
                      }
                      className={`py-2 rounded text-xs font-semibold uppercase ${
                        save.settings.performanceProfile === p
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs text-slate-400 mb-2">Controles táctiles (doble joystick)</div>
                <div className="grid grid-cols-3 gap-2">
                  {(['auto', 'siempre', 'oculto'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() =>
                        onUpdateSave({
                          ...save,
                          settings: { ...save.settings, touchControlsMode: mode },
                        })
                      }
                      className={`py-2 rounded text-xs font-semibold uppercase ${
                        save.settings.touchControlsMode === mode
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block">
                <div className="flex justify-between text-xs text-slate-400 mb-1 tabular-nums">
                  <span>Asistencia de apuntado opcional</span>
                  <span>{Math.round(save.settings.aimAssist * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={save.settings.aimAssist}
                  onChange={(e) =>
                    onUpdateSave({
                      ...save,
                      settings: { ...save.settings, aimAssist: Number(e.target.value) },
                    })
                  }
                  className="w-full accent-amber-500"
                />
              </label>

              <label className="block">
                <div className="flex justify-between text-xs text-slate-400 mb-1 tabular-nums">
                  <span>Volumen de efectos</span>
                  <span>{Math.round(save.settings.sfxVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={save.settings.sfxVolume}
                  onChange={(e) =>
                    onUpdateSave({
                      ...save,
                      settings: { ...save.settings, sfxVolume: Number(e.target.value), muted: false },
                    })
                  }
                  className="w-full accent-amber-500"
                />
              </label>

              <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
                <div className="text-xs text-slate-400">
                  Guardado local versionado (esquema v{save.schemaVersion}).
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="px-3 py-1.5 rounded bg-red-950/60 hover:bg-red-900 border border-red-500/40 text-red-200 text-xs"
                >
                  Reiniciar progreso
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Dismantle confirmation dialog */}
      {confirmDismantle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div role="dialog" aria-modal="true" className="w-full max-w-sm bg-[#0f161f] border border-red-500/45 rounded p-5 space-y-4">
            <div className="flex items-center gap-2 text-red-300 font-display text-xl font-bold uppercase">
              <ShieldAlert className="w-5 h-5" />
              Confirmar desmantelamiento
            </div>
            <p className="text-sm text-slate-300">
              ¿Desmantelar <strong>{confirmDismantle.name}</strong>? Recibirás{' '}
              {getDismantlePreview(confirmDismantle).credits} cr y{' '}
              {getDismantlePreview(confirmDismantle).materials.aleacion_lunar} Aleación lunar.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDismantle(null)}
                className="px-4 py-2 rounded bg-slate-800 text-slate-200 text-xs"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => performDismantle(confirmDismantle)}
                className="px-4 py-2 rounded bg-red-600 hover:bg-red-500 text-white text-xs font-semibold"
              >
                Desmantelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset save confirmation dialog */}
      {confirmReset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div role="dialog" aria-modal="true" className="w-full max-w-sm bg-[#0f161f] border border-red-500/45 rounded p-5 space-y-4">
            <h3 className="font-display text-2xl font-bold uppercase text-red-300">
              Reiniciar partida guardada
            </h3>
            <p className="text-sm text-slate-300">
              Esto restaurará tu nivel, inventario, créditos y estadísticas a los valores iniciales.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-4 py-2 rounded bg-slate-800 text-slate-200 text-xs"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetSave();
                  setConfirmReset(false);
                  showNotice('Progreso reiniciado.');
                }}
                className="px-4 py-2 rounded bg-red-600 hover:bg-red-500 text-white text-xs font-semibold"
              >
                Confirmar reinicio
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
