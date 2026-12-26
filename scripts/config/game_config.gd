extends Node
## Centralized configuration and balance repository for EXODUS (Autoload: GameConfig).
## All weapons, enemies, abilities, difficulties, planets, rarities, and LOD constants live here.

const WORLD_SIZE: float = 3600.0
const HALF_WORLD: float = 1800.0

# Massive horde capacity and LOD ring thresholds
const MAX_ENEMY_POOL: int = 10000
const MAX_PROJECTILE_POOL: int = 2048
const MAX_PICKUP_POOL: int = 1536
const MAX_PARTICLE_POOL: int = 2048

const LOD_NEAR_RADIUS: float = 560.0
const LOD_MID_RADIUS: float = 1150.0
const LOD_MID_TICK_STRIDE: int = 2
const LOD_FAR_TICK_STRIDE: int = 4

const BENCHMARK_PRESETS: Array[int] = [100, 250, 500, 1000, 2500, 5000, 10000]

const ARENA_OBSTACLES: Array[Rect2] = [
	Rect2(-640, -520, 190, 96),
	Rect2(450, -520, 190, 96),
	Rect2(-640, 420, 190, 96),
	Rect2(450, 420, 190, 96),
	Rect2(-1150, -140, 110, 280),
	Rect2(1040, -140, 110, 280),
	Rect2(-140, -1080, 280, 100),
	Rect2(-140, 980, 280, 100),
]

const RARITY_COLORS: Dictionary = {
	"comun": Color(0.580, 0.639, 0.722, 1.0),
	"poco_comun": Color(0.133, 0.773, 0.369, 1.0),
	"raro": Color(0.220, 0.741, 0.973, 1.0),
	"epico": Color(0.659, 0.333, 0.969, 1.0),
	"legendario": Color(0.961, 0.620, 0.043, 1.0),
}

const BASE_PLAYER_STATS: Dictionary = {
	"max_hp": 180.0,
	"damage": 18.0,
	"defense": 12.0,
	"move_speed": 265.0,
	"crit_chance": 0.10,
	"crit_damage": 1.65,
	"attack_speed": 1.0,
	"reload_speed": 1.0,
	"status_resist": 0.05,
	"regen": 0.6,
	"range_mult": 1.0,
	"cooldown_reduction": 0.0,
	"elite_damage": 0.0,
	"drone_power": 1.0,
	"shield_max": 45.0,
	"dodge_chance": 0.05,
	"energy_damage": 0.0,
	"bio_damage": 0.0,
}

# Order matches EnemyPool MultiMeshInstance2D indices (0..5)
const ENEMY_ORDER: Array[String] = [
	"corredor",
	"tanque",
	"acechador",
	"artillero",
	"explosivo",
	"volador",
]

const ENEMY_DEFS: Dictionary = {
	"corredor": {
		"index": 0,
		"name": "Corredor",
		"shape": "triangle",
		"hp": 42.0,
		"damage": 11.0,
		"speed": 146.0,
		"radius": 13.0,
		"xp": 11,
		"score": 25,
		"color": Color(0.937, 0.267, 0.267, 1.0),
		"weakness": "termico",
		"resistance": "biologico",
		"attack_range": 26.0,
		"attack_cd": 0.75,
		"threat_cost": 1.0,
	},
	"tanque": {
		"index": 1,
		"name": "Tanque",
		"shape": "square",
		"hp": 155.0,
		"damage": 24.0,
		"speed": 78.0,
		"radius": 22.0,
		"xp": 28,
		"score": 75,
		"color": Color(0.976, 0.451, 0.086, 1.0),
		"weakness": "energetico",
		"resistance": "cinetico",
		"attack_range": 38.0,
		"attack_cd": 1.30,
		"threat_cost": 3.0,
	},
	"acechador": {
		"index": 2,
		"name": "Acechador",
		"shape": "diamond",
		"hp": 68.0,
		"damage": 18.0,
		"speed": 162.0,
		"radius": 14.0,
		"xp": 20,
		"score": 55,
		"color": Color(0.659, 0.333, 0.969, 1.0),
		"weakness": "electrico",
		"resistance": "energetico",
		"attack_range": 160.0,
		"attack_cd": 2.20,
		"threat_cost": 2.0,
	},
	"artillero": {
		"index": 3,
		"name": "Artillero",
		"shape": "hex",
		"hp": 76.0,
		"damage": 16.0,
		"speed": 96.0,
		"radius": 15.0,
		"xp": 24,
		"score": 65,
		"color": Color(0.220, 0.741, 0.973, 1.0),
		"weakness": "cinetico",
		"resistance": "electrico",
		"attack_range": 340.0,
		"attack_cd": 2.40,
		"threat_cost": 2.0,
	},
	"explosivo": {
		"index": 4,
		"name": "Explosivo",
		"shape": "circle",
		"hp": 58.0,
		"damage": 34.0,
		"speed": 132.0,
		"radius": 15.0,
		"xp": 22,
		"score": 60,
		"color": Color(0.984, 0.749, 0.141, 1.0),
		"weakness": "cinetico",
		"resistance": "termico",
		"attack_range": 74.0,
		"attack_cd": 1.00,
		"threat_cost": 2.0,
	},
	"volador": {
		"index": 5,
		"name": "Volador",
		"shape": "diamond",
		"hp": 62.0,
		"damage": 14.0,
		"speed": 150.0,
		"radius": 13.0,
		"xp": 21,
		"score": 58,
		"color": Color(0.176, 0.831, 0.749, 1.0),
		"weakness": "electrico",
		"resistance": "biologico",
		"attack_range": 210.0,
		"attack_cd": 2.50,
		"threat_cost": 2.0,
	},
}

const WEAPON_DEFS: Dictionary = {
	"fusil_asalto": {
		"id": "fusil_asalto",
		"name": "Fusil de asalto VX-7",
		"damage_type": "cinetico",
		"base_damage": 22.0,
		"fire_rate": 6.2,
		"range": 520.0,
		"projectile_speed": 820.0,
		"spread_rad": 0.045,
		"projectiles_per_shot": 1,
		"mag_size": 28,
		"reload_time": 1.25,
		"pierce": 0,
		"chain_count": 0,
		"status_effect": "",
		"status_chance": 0.0,
		"color": Color(0.984, 0.749, 0.141, 1.0),
	},
	"escopeta": {
		"id": "escopeta",
		"name": "Escopeta tactica Breacher",
		"damage_type": "cinetico",
		"base_damage": 16.0,
		"fire_rate": 1.75,
		"range": 300.0,
		"projectile_speed": 690.0,
		"spread_rad": 0.36,
		"projectiles_per_shot": 6,
		"mag_size": 8,
		"reload_time": 1.50,
		"pierce": 0,
		"chain_count": 0,
		"status_effect": "",
		"status_chance": 0.0,
		"color": Color(0.984, 0.573, 0.235, 1.0),
	},
	"rifle_plasma": {
		"id": "rifle_plasma",
		"name": "Rifle de plasma Helio",
		"damage_type": "energetico",
		"base_damage": 38.0,
		"fire_rate": 3.0,
		"range": 560.0,
		"projectile_speed": 740.0,
		"spread_rad": 0.025,
		"projectiles_per_shot": 1,
		"mag_size": 16,
		"reload_time": 1.40,
		"pierce": 2,
		"chain_count": 0,
		"status_effect": "quemadura",
		"status_chance": 0.25,
		"color": Color(0.220, 0.741, 0.973, 1.0),
	},
	"ametralladora": {
		"id": "ametralladora",
		"name": "Ametralladora Bastion",
		"damage_type": "cinetico",
		"base_damage": 16.0,
		"fire_rate": 10.0,
		"range": 470.0,
		"projectile_speed": 780.0,
		"spread_rad": 0.11,
		"projectiles_per_shot": 1,
		"mag_size": 60,
		"reload_time": 2.10,
		"pierce": 0,
		"chain_count": 0,
		"status_effect": "",
		"status_chance": 0.0,
		"color": Color(0.886, 0.910, 0.941, 1.0),
	},
	"arma_electrica": {
		"id": "arma_electrica",
		"name": "Lanzador voltaico Arc-9",
		"damage_type": "electrico",
		"base_damage": 24.0,
		"fire_rate": 3.6,
		"range": 440.0,
		"projectile_speed": 860.0,
		"spread_rad": 0.04,
		"projectiles_per_shot": 1,
		"mag_size": 18,
		"reload_time": 1.35,
		"pierce": 0,
		"chain_count": 3,
		"status_effect": "ralentizacion",
		"status_chance": 0.45,
		"color": Color(0.404, 0.910, 0.976, 1.0),
	},
}

const ABILITY_DEFS: Array[Dictionary] = [
	{
		"id": "granada_plasma",
		"name": "Granada de plasma",
		"short": "Granada",
		"desc": "Detona un area de energia en la direccion apuntada.",
		"kind": "activa",
		"max_level": 5,
		"cooldown": 6.5,
		"range": 260.0,
		"radius": 115.0,
		"damage": 85.0,
		"damage_type": "energetico",
		"color": Color(0.220, 0.741, 0.973, 1.0),
	},
	{
		"id": "pulso_electrico",
		"name": "Pulso electrico",
		"short": "Pulso",
		"desc": "Descarga circular que aturde y ralentiza enemigos cercanos.",
		"kind": "activa",
		"max_level": 5,
		"cooldown": 8.0,
		"range": 0.0,
		"radius": 210.0,
		"damage": 62.0,
		"damage_type": "electrico",
		"color": Color(0.404, 0.910, 0.976, 1.0),
	},
	{
		"id": "escudo_energetico",
		"name": "Escudo energetico",
		"short": "Escudo",
		"desc": "Restaura escudo y empuja lejos a los enemigos proximos.",
		"kind": "activa",
		"max_level": 5,
		"cooldown": 10.5,
		"range": 0.0,
		"radius": 165.0,
		"damage": 0.0,
		"damage_type": "energetico",
		"color": Color(0.376, 0.647, 0.980, 1.0),
	},
	{
		"id": "pas_danio",
		"name": "Municion perforante",
		"short": "Dano+",
		"desc": "+12 dano base por nivel.",
		"kind": "pasiva",
		"max_level": 5,
		"stat": "damage",
		"bonus": 12.0,
		"color": Color(0.961, 0.620, 0.043, 1.0),
	},
	{
		"id": "pas_cadencia",
		"name": "Gatillo asistido",
		"short": "Cad+",
		"desc": "+14% velocidad de ataque y +10% recarga.",
		"kind": "pasiva",
		"max_level": 5,
		"stat": "attack_speed",
		"bonus": 0.14,
		"color": Color(0.984, 0.573, 0.235, 1.0),
	},
	{
		"id": "pas_vitalidad",
		"name": "Blindaje reactivo",
		"short": "PV+",
		"desc": "+36 vida maxima y +5 defensa.",
		"kind": "pasiva",
		"max_level": 5,
		"stat": "max_hp",
		"bonus": 36.0,
		"color": Color(0.133, 0.773, 0.369, 1.0),
	},
	{
		"id": "pas_velocidad",
		"name": "Servomotores ligeros",
		"short": "Vel+",
		"desc": "+22 velocidad de movimiento y +3% esquiva.",
		"kind": "pasiva",
		"max_level": 5,
		"stat": "move_speed",
		"bonus": 22.0,
		"color": Color(0.176, 0.831, 0.749, 1.0),
	},
	{
		"id": "pas_critico",
		"name": "Optica tactica",
		"short": "Crit+",
		"desc": "+7% probabilidad de critico y +15% dano critico.",
		"kind": "pasiva",
		"max_level": 5,
		"stat": "crit_chance",
		"bonus": 0.07,
		"color": Color(0.918, 0.702, 0.031, 1.0),
	},
	{
		"id": "pas_cdr",
		"name": "Nucleo criogenico",
		"short": "CDR+",
		"desc": "+8% reduccion de enfriamiento de habilidades.",
		"kind": "pasiva",
		"max_level": 4,
		"stat": "cooldown_reduction",
		"bonus": 0.08,
		"color": Color(0.506, 0.549, 0.973, 1.0),
	},
]

const DIFFICULTY_DEFS: Dictionary = {
	"normal": {
		"id": "normal",
		"name": "Normal",
		"enemy_hp_mult": 1.0,
		"enemy_dmg_mult": 1.0,
		"spawn_rate_mult": 1.0,
		"elite_bonus": 0.0,
		"enemy_speed_mult": 1.0,
		"reward_mult": 1.0,
		"death_loot_loss_pct": 0.35,
		"max_active_enemies": 180,
	},
	"dificil": {
		"id": "dificil",
		"name": "Dificil",
		"enemy_hp_mult": 1.45,
		"enemy_dmg_mult": 1.30,
		"spawn_rate_mult": 1.35,
		"elite_bonus": 0.10,
		"enemy_speed_mult": 1.10,
		"reward_mult": 1.5,
		"death_loot_loss_pct": 0.50,
		"max_active_enemies": 320,
	},
	"pesadilla": {
		"id": "pesadilla",
		"name": "Pesadilla",
		"enemy_hp_mult": 2.05,
		"enemy_dmg_mult": 1.65,
		"spawn_rate_mult": 1.65,
		"elite_bonus": 0.20,
		"enemy_speed_mult": 1.20,
		"reward_mult": 2.2,
		"death_loot_loss_pct": 0.65,
		"max_active_enemies": 520,
	},
}

const PLANET_DEFS: Dictionary = {
	"luna": {
		"id": "luna",
		"name": "Luna",
		"floor_color": Color(0.043, 0.063, 0.090, 1.0),
		"plate_color": Color(0.071, 0.102, 0.141, 1.0),
		"grid_color": Color(0.28, 0.36, 0.48, 0.14),
		"accent": Color(0.220, 0.741, 0.973, 1.0),
	},
	"marte": {
		"id": "marte",
		"name": "Marte",
		"floor_color": Color(0.078, 0.051, 0.039, 1.0),
		"plate_color": Color(0.114, 0.075, 0.059, 1.0),
		"grid_color": Color(0.55, 0.30, 0.22, 0.15),
		"accent": Color(0.976, 0.451, 0.086, 1.0),
	},
	"nemesis": {
		"id": "nemesis",
		"name": "Nemesis",
		"floor_color": Color(0.043, 0.039, 0.078, 1.0),
		"plate_color": Color(0.078, 0.071, 0.141, 1.0),
		"grid_color": Color(0.42, 0.32, 0.62, 0.16),
		"accent": Color(0.659, 0.333, 0.969, 1.0),
	},
}


static func xp_for_level(level: int) -> int:
	var lv: float = maxf(0.0, float(level - 1))
	return int(round(55.0 + lv * 32.0 + pow(lv, 1.35) * 14.0))


func get_enemy_def(archetype: String) -> Dictionary:
	if ENEMY_DEFS.has(archetype):
		return ENEMY_DEFS[archetype] as Dictionary
	return ENEMY_DEFS["corredor"] as Dictionary


func get_weapon_def(weapon_id: String) -> Dictionary:
	if WEAPON_DEFS.has(weapon_id):
		return WEAPON_DEFS[weapon_id] as Dictionary
	return WEAPON_DEFS["fusil_asalto"] as Dictionary


func get_difficulty_def(diff_id: String) -> Dictionary:
	if DIFFICULTY_DEFS.has(diff_id):
		return DIFFICULTY_DEFS[diff_id] as Dictionary
	return DIFFICULTY_DEFS["normal"] as Dictionary


func get_planet_def(planet_id: String) -> Dictionary:
	if PLANET_DEFS.has(planet_id):
		return PLANET_DEFS[planet_id] as Dictionary
	return PLANET_DEFS["luna"] as Dictionary


func get_ability_def(ability_id: String) -> Dictionary:
	for a in ABILITY_DEFS:
		if str(a.get("id", "")) == ability_id:
			return a
	return {}
