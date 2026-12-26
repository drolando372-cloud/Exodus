class_name WeaponSystem
extends RefCounted
## Manages equipped weapons, ammo, reload, weapon swapping, and STRICT manual firing.
## Zero permanent auto-fire: fires ONLY when wants_to_fire is true (right stick drag / mouse / Space).

var weapon_ids: Array[String] = ["fusil_asalto", "escopeta"]
var ammo: Array[int] = [28, 8]
var active_index: int = 0
var reloading: bool = false
var reload_timer: float = 0.0
var reload_total: float = 1.25
var fire_timer: float = 0.0


func setup(equipped: Array) -> void:
	weapon_ids.clear()
	ammo.clear()
	for w in equipped:
		var wid: String = str(w)
		var def: Dictionary = GameConfig.get_weapon_def(wid)
		weapon_ids.append(str(def.get("id", "fusil_asalto")))
		ammo.append(int(def.get("mag_size", 28)))
	if weapon_ids.is_empty():
		weapon_ids = ["fusil_asalto", "escopeta"]
		ammo = [28, 8]
	active_index = 0
	reloading = false
	reload_timer = 0.0
	fire_timer = 0.0


func get_active_def() -> Dictionary:
	return GameConfig.get_weapon_def(weapon_ids[active_index])


func get_secondary_def() -> Dictionary:
	var other: int = (active_index + 1) % weapon_ids.size()
	return GameConfig.get_weapon_def(weapon_ids[other])


func switch_weapon() -> void:
	if weapon_ids.size() <= 1:
		return
	active_index = (active_index + 1) % weapon_ids.size()
	reloading = false
	reload_timer = 0.0
	var def: Dictionary = get_active_def()
	EventBus.weapon_switched.emit(str(def["id"]), str(def["name"]), ammo[active_index], int(def["mag_size"]))
	AudioManager.play_ui_click()


func request_reload() -> void:
	var def: Dictionary = get_active_def()
	var mag: int = int(def.get("mag_size", 28))
	if reloading or ammo[active_index] >= mag:
		return
	reloading = true
	reload_total = float(def.get("reload_time", 1.25))
	reload_timer = reload_total


func update(
	delta: float,
	wants_to_fire: bool,
	player: PlayerController,
	projectiles: ProjectilePool,
	particles: ParticlePool
) -> void:
	var def: Dictionary = get_active_def()
	var stats: Dictionary = player.stats

	if reloading:
		reload_timer -= delta * float(stats.get("reload_speed", 1.0))
		if reload_timer <= 0.0:
			reloading = false
			ammo[active_index] = int(def.get("mag_size", 28))
		return

	if fire_timer > 0.0:
		fire_timer -= delta
	if fire_timer > 0.0 or not wants_to_fire:
		return

	if ammo[active_index] <= 0:
		request_reload()
		return

	ammo[active_index] -= 1
	var rate: float = float(def.get("fire_rate", 5.0)) * float(stats.get("attack_speed", 1.0))
	fire_timer = 1.0 / maxf(0.2, rate)

	var base_dmg: float = float(def.get("base_damage", 20.0)) + float(stats.get("damage", 18.0)) * 0.72
	var proj_spd: float = float(def.get("projectile_speed", 760.0))
	var w_range: float = float(def.get("range", 480.0)) * float(stats.get("range_mult", 1.0))
	var spread: float = float(def.get("spread_rad", 0.04))
	var pellets: int = int(def.get("projectiles_per_shot", 1))
	var pierce: int = int(def.get("pierce", 0))
	var chain: int = int(def.get("chain_count", 0))
	var s_code: int = CombatMath.get_status_code(str(def.get("status_effect", "")))
	var s_chance: float = float(def.get("status_chance", 0.0))
	var col: Color = def.get("color", Color.YELLOW) as Color
	var muzzle: Vector2 = player.position + Vector2.from_angle(player.aim_angle) * 24.0

	for i in range(pellets):
		var angle: float = player.aim_angle + randf_range(-spread * 0.5, spread * 0.5)
		projectiles.spawn_projectile(
			true,
			muzzle,
			Vector2.from_angle(angle) * proj_spd,
			w_range / maxf(100.0, proj_spd),
			base_dmg,
			str(def.get("damage_type", "cinetico")),
			pierce,
			chain,
			s_code,
			s_chance,
			col
		)

	particles.spawn_burst(muzzle, col, 3, 95.0, 0.12)
	AudioManager.play_shoot(str(def.get("id", "fusil_asalto")))
	EventBus.screen_shake_requested.emit(0.04)

	if ammo[active_index] <= 0:
		request_reload()
