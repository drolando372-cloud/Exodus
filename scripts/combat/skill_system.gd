class_name SkillSystem
extends RefCounted
## Manages active tactical skills (cooldowns, execution) and passive level-up upgrades.

var active_slots: Array[Dictionary] = []
var levels: Dictionary = {}


func setup() -> void:
	active_slots.clear()
	levels.clear()
	# Start with 3 core active skills mapped to ergonomic right-hand arc & left quick-trigger
	var starter_ids: Array[String] = ["granada_plasma", "pulso_electrico", "escudo_energetico"]
	for sid in starter_ids:
		var def: Dictionary = GameConfig.get_ability_def(sid)
		if def.is_empty():
			continue
		levels[sid] = 1
		active_slots.append({
			"id": sid,
			"name": str(def.get("name", sid)),
			"short": str(def.get("short", sid)),
			"cooldown": 0.0,
			"max_cd": float(def.get("cooldown", 7.0)),
			"color": def.get("color", Color.CYAN) as Color,
		})


func update(delta: float) -> void:
	for slot in active_slots:
		var cd: float = float(slot["cooldown"])
		if cd > 0.0:
			slot["cooldown"] = maxf(0.0, cd - delta)


func trigger_slot(
	slot_index: int,
	player: PlayerController,
	enemies: EnemyPool,
	pickups: PickupPool,
	particles: ParticlePool
) -> bool:
	if slot_index < 0 or slot_index >= active_slots.size():
		return false
	var slot: Dictionary = active_slots[slot_index]
	if float(slot["cooldown"]) > 0.0:
		return false
	var sid: String = str(slot["id"])
	var def: Dictionary = GameConfig.get_ability_def(sid)
	var lvl: int = int(levels.get(sid, 1))
	var cdr: float = clampf(float(player.stats.get("cooldown_reduction", 0.0)), 0.0, 0.55)
	var cd_max: float = float(def.get("cooldown", 8.0)) * (1.0 - cdr) * (1.0 - float(lvl - 1) * 0.05)
	slot["cooldown"] = cd_max
	slot["max_cd"] = cd_max

	var dmg_scale: float = 1.0 + float(lvl - 1) * 0.28
	var dmg_bonus: float = float(player.stats.get("damage", 18.0))

	match sid:
		"granada_plasma":
			var target: Vector2 = player.position + Vector2.from_angle(player.aim_angle) * float(def.get("range", 260.0))
			var rad: float = float(def.get("radius", 115.0)) * (1.0 + float(lvl - 1) * 0.08)
			enemies.apply_area_effect(target, rad, (float(def.get("damage", 85.0)) + dmg_bonus * 1.4) * dmg_scale, "energetico", player.stats, 1, 52.0, pickups, particles)
			particles.spawn_burst(target, Color("#38bdf8"), 28, 280.0, 0.42)
			AudioManager.play_explosion()
			EventBus.screen_shake_requested.emit(0.36)
			EventBus.hitstop_requested.emit(0.035)
		"pulso_electrico":
			var rad_p: float = float(def.get("radius", 210.0)) * (1.0 + float(lvl - 1) * 0.08)
			enemies.apply_area_effect(player.position, rad_p, (float(def.get("damage", 62.0)) + dmg_bonus) * dmg_scale, "electrico", player.stats, 5, 36.0, pickups, particles)
			particles.spawn_burst(player.position, Color("#67e8f9"), 28, 260.0, 0.36)
			AudioManager.play_skill()
			EventBus.screen_shake_requested.emit(0.24)
		"escudo_energetico":
			player.shield_skill_timer = 4.5 + float(lvl) * 0.5
			var max_sh: float = float(player.stats.get("shield_max", 45.0))
			player.shield = minf(max_sh + 40.0, player.shield + 50.0 * dmg_scale)
			enemies.apply_area_effect(player.position, float(def.get("radius", 165.0)), 0.0, "energetico", player.stats, 3, 92.0, pickups, particles)
			particles.spawn_burst(player.position, Color("#60a5fa"), 20, 190.0, 0.35)
			AudioManager.play_skill()
	return true


func pick_upgrade_choices(count: int = 3) -> Array[Dictionary]:
	var candidates: Array[Dictionary] = []
	for def in GameConfig.ABILITY_DEFS:
		var aid: String = str(def.get("id", ""))
		var cur_lvl: int = int(levels.get(aid, 0))
		var max_lvl: int = int(def.get("max_level", 5))
		if cur_lvl >= max_lvl:
			continue
		candidates.append({
			"id": aid,
			"name": str(def.get("name", aid)),
			"desc": str(def.get("desc", "")),
			"kind": str(def.get("kind", "pasiva")),
			"next_level": cur_lvl + 1,
			"max_level": max_lvl,
			"color": def.get("color", Color("#f59e0b")) as Color,
		})
	candidates.shuffle()
	var out: Array[Dictionary] = []
	for i in range(mini(count, candidates.size())):
		out.append(candidates[i])
	return out


func apply_upgrade(choice: Dictionary, player: PlayerController) -> void:
	var aid: String = str(choice.get("id", ""))
	var def: Dictionary = GameConfig.get_ability_def(aid)
	if def.is_empty():
		return
	var next_lvl: int = int(levels.get(aid, 0)) + 1
	levels[aid] = next_lvl
	if str(def.get("kind", "")) == "pasiva":
		var stat_key: String = str(def.get("stat", ""))
		var bonus: float = float(def.get("bonus", 0.0))
		if stat_key != "":
			player.stats[stat_key] = float(player.stats.get(stat_key, 0.0)) + bonus
			if stat_key == "max_hp":
				player.hp += bonus
				player.stats["defense"] = float(player.stats.get("defense", 12.0)) + 5.0
			elif stat_key == "attack_speed":
				player.stats["reload_speed"] = float(player.stats.get("reload_speed", 1.0)) + 0.10
			elif stat_key == "move_speed":
				player.stats["dodge_chance"] = minf(0.5, float(player.stats.get("dodge_chance", 0.05)) + 0.03)
			elif stat_key == "crit_chance":
				player.stats["crit_damage"] = float(player.stats.get("crit_damage", 1.65)) + 0.15
