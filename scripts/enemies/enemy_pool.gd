class_name EnemyPool
extends Node2D
## Data-oriented SoA EnemyPool + MultiMeshInstance2D renderer for massive hordes (up to 10,000 entities).
## Implements 3-ring LOD simulation and 6 genuinely distinct enemy behaviors:
## 0 Corredor (swarmer), 1 Tanque (heavy), 2 Acechador (dasher),
## 3 Artillero (ranged kiter), 4 Explosivo (telegraphed bomber), 5 Volador (flanking orbiter).

const MAX_ARCHETYPES: int = 6

var capacity: int = 10000
var active_count: int = 0

# Structure-of-Arrays buffers
var active: PackedInt32Array
var arch_idx: PackedInt32Array
var is_elite: PackedInt32Array
var pos: PackedVector2Array
var vel: PackedVector2Array
var hp: PackedFloat32Array
var max_hp: PackedFloat32Array
var damage: PackedFloat32Array
var speed: PackedFloat32Array
var radius: PackedFloat32Array
var attack_timer: PackedFloat32Array
var flash_timer: PackedFloat32Array
var slow_timer: PackedFloat32Array
var burn_timer: PackedFloat32Array
var stun_timer: PackedFloat32Array
var windup_timer: PackedFloat32Array
var dash_timer: PackedFloat32Array
var dash_dir: PackedVector2Array
var orbit_sign: PackedFloat32Array
var xp_val: PackedInt32Array
var score_val: PackedInt32Array

var _free_stack: PackedInt32Array
var _free_top: int = 0
var _tick_counter: int = 0
var _grid: SpatialGrid2D
var _mm_nodes: Array[MultiMeshInstance2D] = []
var _mm_list: Array[MultiMesh] = []
var _vis_counts: PackedInt32Array
var _query_buf: PackedInt32Array = PackedInt32Array()

# Cached archetype metadata arrays
var _arch_colors: Array[Color] = []
var _arch_weakness: PackedStringArray = PackedStringArray()
var _arch_resistance: PackedStringArray = PackedStringArray()
var _arch_attack_range: PackedFloat32Array = PackedFloat32Array()
var _arch_attack_cd: PackedFloat32Array = PackedFloat32Array()


func setup(max_cap: int, grid: SpatialGrid2D) -> void:
	capacity = max_cap
	_grid = grid

	active.resize(capacity); active.fill(0)
	arch_idx.resize(capacity); arch_idx.fill(0)
	is_elite.resize(capacity); is_elite.fill(0)
	pos.resize(capacity)
	vel.resize(capacity)
	hp.resize(capacity)
	max_hp.resize(capacity)
	damage.resize(capacity)
	speed.resize(capacity)
	radius.resize(capacity)
	attack_timer.resize(capacity)
	flash_timer.resize(capacity)
	slow_timer.resize(capacity)
	burn_timer.resize(capacity)
	stun_timer.resize(capacity)
	windup_timer.resize(capacity)
	dash_timer.resize(capacity)
	dash_dir.resize(capacity)
	orbit_sign.resize(capacity)
	xp_val.resize(capacity)
	score_val.resize(capacity)

	_free_stack.resize(capacity)
	for i in range(capacity):
		_free_stack[i] = capacity - 1 - i
	_free_top = capacity

	_vis_counts.resize(MAX_ARCHETYPES)
	_arch_colors.clear()
	_arch_weakness.clear()
	_arch_resistance.clear()
	_arch_attack_range.clear()
	_arch_attack_cd.clear()

	# One MultiMeshInstance2D per archetype = only 6 draw calls for 10,000 enemies!
	for i in range(MAX_ARCHETYPES):
		var arch_id: String = GameConfig.ENEMY_ORDER[i]
		var def: Dictionary = GameConfig.get_enemy_def(arch_id)
		_arch_colors.append(def.get("color", Color.WHITE) as Color)
		_arch_weakness.append(str(def.get("weakness", "")))
		_arch_resistance.append(str(def.get("resistance", "")))
		_arch_attack_range.append(float(def.get("attack_range", 28.0)))
		_arch_attack_cd.append(float(def.get("attack_cd", 1.0)))

		var mm: MultiMesh = MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_2D
		mm.use_colors = true
		mm.instance_count = capacity
		mm.visible_instance_count = 0
		var quad: QuadMesh = QuadMesh.new()
		var base_sz: float = float(def.get("radius", 14.0)) * 2.15
		quad.size = Vector2(base_sz, base_sz)
		mm.mesh = quad

		var node: MultiMeshInstance2D = MultiMeshInstance2D.new()
		node.multimesh = mm
		node.texture = ProceduralTextures.get_texture(str(def.get("shape", "circle")))
		add_child(node)
		_mm_list.append(mm)
		_mm_nodes.append(node)


func spawn_enemy(archetype_id: String, world_pos: Vector2, diff_def: Dictionary, elite: bool) -> int:
	if _free_top <= 0:
		return -1
	_free_top -= 1
	var s: int = _free_stack[_free_top]
	var def: Dictionary = GameConfig.get_enemy_def(archetype_id)
	var hp_mult: float = float(diff_def.get("enemy_hp_mult", 1.0)) * (2.6 if elite else 1.0)
	var dmg_mult: float = float(diff_def.get("enemy_dmg_mult", 1.0)) * (1.45 if elite else 1.0)
	var spd_mult: float = float(diff_def.get("enemy_speed_mult", 1.0)) * (1.08 if elite else 1.0)

	active[s] = 1
	arch_idx[s] = int(def.get("index", 0))
	is_elite[s] = 1 if elite else 0
	pos[s] = world_pos
	vel[s] = Vector2.ZERO
	var base_hp: float = float(def.get("hp", 42.0)) * hp_mult
	hp[s] = base_hp
	max_hp[s] = base_hp
	damage[s] = float(def.get("damage", 11.0)) * dmg_mult
	speed[s] = float(def.get("speed", 140.0)) * spd_mult
	radius[s] = float(def.get("radius", 13.0)) * (1.32 if elite else 1.0)
	attack_timer[s] = randf_range(0.15, 0.75)
	flash_timer[s] = 0.0
	slow_timer[s] = 0.0
	burn_timer[s] = 0.0
	stun_timer[s] = 0.0
	windup_timer[s] = 0.0
	dash_timer[s] = 0.0
	dash_dir[s] = Vector2.ZERO
	orbit_sign[s] = -1.0 if randf() < 0.5 else 1.0
	xp_val[s] = int(def.get("xp", 11)) * (3 if elite else 1)
	score_val[s] = int(def.get("score", 25)) * (4 if elite else 1)
	active_count += 1
	return s


func kill_slot(s: int, pickups: PickupPool, particles: ParticlePool) -> void:
	if active[s] == 0:
		return
	var p: Vector2 = pos[s]
	var a: int = arch_idx[s]
	var elite: bool = is_elite[s] == 1
	var xp: int = xp_val[s]
	var sc: int = score_val[s]
	active[s] = 0
	_free_stack[_free_top] = s
	_free_top += 1
	active_count -= 1

	pickups.spawn_xp(p, xp)
	if active_count < 1600:
		particles.spawn_burst(p, _arch_colors[a], 10 if elite else 5, 190.0 if elite else 120.0, 0.25)
	EventBus.enemy_killed.emit(GameConfig.ENEMY_ORDER[a], p, elite, xp, sc)


func apply_damage(
	s: int,
	base_damage: float,
	damage_type: String,
	attacker_stats: Dictionary,
	status_code: int,
	status_chance: float,
	pickups: PickupPool,
	particles: ParticlePool
) -> int:
	if active[s] == 0:
		return 0
	var a: int = arch_idx[s]
	var res: Dictionary = CombatMath.calculate_damage(
		base_damage,
		damage_type,
		attacker_stats,
		18.0 if a == 1 else (10.0 if is_elite[s] == 1 else 2.0),
		_arch_weakness[a],
		_arch_resistance[a],
		is_elite[s] == 1,
		false
	)
	var amt: int = int(res["amount"])
	hp[s] -= float(amt)
	flash_timer[s] = 0.08

	if status_code > 0 and randf() < status_chance:
		match status_code:
			1: burn_timer[s] = 2.8
			3: slow_timer[s] = 2.4
			5: stun_timer[s] = 1.1

	if hp[s] <= 0.0:
		kill_slot(s, pickups, particles)
	return amt


func update_and_render(
	delta: float,
	player: PlayerController,
	projectiles: ProjectilePool,
	pickups: PickupPool,
	particles: ParticlePool
) -> void:
	var t_start: int = Time.get_ticks_usec()
	_tick_counter += 1
	_grid.clear()
	_vis_counts.fill(0)

	var p_pos: Vector2 = player.position
	var near_sq: float = GameConfig.LOD_NEAR_RADIUS * GameConfig.LOD_NEAR_RADIUS
	var mid_sq: float = GameConfig.LOD_MID_RADIUS * GameConfig.LOD_MID_RADIUS
	var half_view: Vector2 = Vector2(760.0, 480.0)
	var world_limit: float = GameConfig.HALF_WORLD - 55.0

	var simulated_count: int = 0
	var full_ai_count: int = 0
	var visible_count: int = 0

	var do_mid: bool = (_tick_counter % GameConfig.LOD_MID_TICK_STRIDE) == 0
	var do_far: bool = (_tick_counter % GameConfig.LOD_FAR_TICK_STRIDE) == 0
	var dt_mid: float = delta * float(GameConfig.LOD_MID_TICK_STRIDE)
	var dt_far: float = delta * float(GameConfig.LOD_FAR_TICK_STRIDE)

	for i in range(capacity):
		if active[i] == 0:
			continue

		var ep: Vector2 = pos[i]
		var to_player: Vector2 = p_pos - ep
		var dist_sq: float = to_player.length_squared()
		var a: int = arch_idx[i]

		# Status decay (always lightweight)
		if flash_timer[i] > 0.0:
			flash_timer[i] = maxf(0.0, flash_timer[i] - delta)
		if slow_timer[i] > 0.0:
			slow_timer[i] = maxf(0.0, slow_timer[i] - delta)
		if stun_timer[i] > 0.0:
			stun_timer[i] = maxf(0.0, stun_timer[i] - delta)
		if burn_timer[i] > 0.0:
			burn_timer[i] = maxf(0.0, burn_timer[i] - delta)
			hp[i] -= 14.0 * delta
			if hp[i] <= 0.0:
				kill_slot(i, pickups, particles)
				continue

		# Always register enemies in spatial grid within combat band so bullets hit cleanly
		if dist_sq <= mid_sq * 1.15:
			_grid.insert(i, ep)

		# LOD Band Selection
		if dist_sq <= near_sq:
			full_ai_count += 1
			simulated_count += 1
			ep = _update_full_ai(i, a, ep, to_player, sqrt(maxf(0.01, dist_sq)), delta, player, projectiles, pickups, particles)
		elif dist_sq <= mid_sq:
			if do_mid:
				simulated_count += 1
				var spd_m: float = speed[i] * (0.55 if slow_timer[i] > 0.0 else 1.0)
				if stun_timer[i] <= 0.0:
					ep += (to_player / sqrt(maxf(0.01, dist_sq))) * spd_m * dt_mid
		else:
			if do_far:
				simulated_count += 1
				var spd_f: float = speed[i] * (0.55 if slow_timer[i] > 0.0 else 1.0)
				if stun_timer[i] <= 0.0:
					ep += (to_player / sqrt(maxf(0.01, dist_sq))) * spd_f * dt_far

		ep.x = clampf(ep.x, -world_limit, world_limit)
		ep.y = clampf(ep.y, -world_limit, world_limit)
		pos[i] = ep

		# Camera frustum culling before updating MultiMesh instance buffer
		if absf(ep.x - p_pos.x) <= half_view.x and absf(ep.y - p_pos.y) <= half_view.y:
			var vc: int = _vis_counts[a]
			var angle: float = to_player.angle()
			var sc: float = 1.32 if is_elite[i] == 1 else 1.0
			var xf: Transform2D = Transform2D(angle, Vector2(sc, sc), 0.0, ep)
			_mm_list[a].set_instance_transform_2d(vc, xf)
			var col: Color = _arch_colors[a]
			if flash_timer[i] > 0.0:
				col = Color(1.0, 1.0, 1.0, 1.0)
			elif windup_timer[i] > 0.0:
				col = Color(1.0, 0.92, 0.35, 1.0)
			elif stun_timer[i] > 0.0:
				col = Color(0.4, 0.91, 0.98, 1.0)
			elif slow_timer[i] > 0.0:
				col = col.lerp(Color(0.22, 0.74, 0.97, 1.0), 0.5)
			elif is_elite[i] == 1:
				col = col.lerp(Color(0.961, 0.62, 0.043, 1.0), 0.45)
			_mm_list[a].set_instance_color(vc, col)
			_vis_counts[a] = vc + 1
			visible_count += 1

	for a_idx in range(MAX_ARCHETYPES):
		_mm_list[a_idx].visible_instance_count = _vis_counts[a_idx]

	PerfMonitor.ai_ms = float(Time.get_ticks_usec() - t_start) / 1000.0
	PerfMonitor.enemies_registered = capacity
	PerfMonitor.enemies_active = active_count
	PerfMonitor.enemies_simulated = simulated_count
	PerfMonitor.enemies_visible = visible_count
	PerfMonitor.enemies_full_ai = full_ai_count


func _update_full_ai(
	i: int,
	a: int,
	ep: Vector2,
	to_player: Vector2,
	dist: float,
	delta: float,
	player: PlayerController,
	projectiles: ProjectilePool,
	pickups: PickupPool,
	particles: ParticlePool
) -> Vector2:
	if stun_timer[i] > 0.0:
		return ep

	var dir: Vector2 = to_player / dist
	var spd: float = speed[i] * (0.55 if slow_timer[i] > 0.0 else 1.0)
	if attack_timer[i] > 0.0:
		attack_timer[i] -= delta

	# Handle telegraphed windups
	if windup_timer[i] > 0.0:
		windup_timer[i] -= delta
		if windup_timer[i] <= 0.0:
			if a == 2: # Acechador dash lunge
				dash_timer[i] = 0.28
				dash_dir[i] = dir
			elif a == 3: # Artillero projectile shot
				projectiles.spawn_projectile(false, ep + dir * 16.0, dir * 320.0, 2.2, damage[i], "energetico", 0, 0, 0, 0.0, Color("#ef4444"))
			elif a == 4: # Explosivo detonation
				particles.spawn_burst(ep, Color("#fbbf24"), 18, 240.0, 0.35)
				AudioManager.play_explosion()
				if dist <= 92.0:
					player.take_damage(damage[i])
				kill_slot(i, pickups, particles)
				return ep
		return ep

	# Active dash execution for Acechador
	if dash_timer[i] > 0.0:
		dash_timer[i] -= delta
		ep += dash_dir[i] * spd * 2.55 * delta
	else:
		# Differentiated movement policies per archetype
		match a:
			3: # Artillero: kiter keeping mid distance
				if dist > 260.0:
					ep += dir * spd * delta
				elif dist < 175.0:
					ep -= dir * spd * 0.72 * delta
				else:
					ep += Vector2(-dir.y, dir.x) * orbit_sign[i] * spd * 0.48 * delta
			5: # Volador: curved flanking orbit
				var flank: Vector2 = dir * 0.72 + Vector2(-dir.y, dir.x) * orbit_sign[i] * 0.68
				ep += flank.normalized() * spd * delta
			_: # Corredor / Tanque / Explosivo
				ep += dir * spd * delta

	# Archetype attack triggers
	var atk_range: float = _arch_attack_range[a]
	if dist <= atk_range + PlayerController.PLAYER_RADIUS and attack_timer[i] <= 0.0:
		attack_timer[i] = _arch_attack_cd[a]
		match a:
			2: # Acechador windup telegraph
				windup_timer[i] = 0.38
			3: # Artillero windup telegraph
				windup_timer[i] = 0.42
			4: # Explosivo windup telegraph
				windup_timer[i] = 0.55
			_: # Melee strike
				player.take_damage(damage[i])

	# Contact separation from player
	var min_d: float = radius[i] + PlayerController.PLAYER_RADIUS
	if dist < min_d and dist > 0.01:
		ep -= dir * (min_d - dist) * 0.65

	# Soft crowd separation against immediate neighbors in local cell (cheap cap of 3 checks)
	if active_count < 1800:
		_query_buf = _grid.query_radius(ep, radius[i] * 2.1, _query_buf)
		var checked: int = 0
		for other in _query_buf:
			if other == i or active[other] == 0:
				continue
			var od: Vector2 = ep - pos[other]
			var ods: float = od.length_squared()
			var mr: float = radius[i] + radius[other]
			if ods > 0.01 and ods < mr * mr:
				var odist: float = sqrt(ods)
				ep += (od / odist) * (mr - odist) * 0.22
			checked += 1
			if checked >= 3:
				break

	return ep


func apply_area_effect(
	center: Vector2,
	effect_radius: float,
	base_damage: float,
	damage_type: String,
	attacker_stats: Dictionary,
	status_code: int,
	push_force: float,
	pickups: PickupPool,
	particles: ParticlePool
) -> int:
	var hits: int = 0
	var r_sq: float = effect_radius * effect_radius
	_query_buf = _grid.query_radius(center, effect_radius + 26.0, _query_buf)
	for s in _query_buf:
		if active[s] == 0:
			continue
		var dvec: Vector2 = pos[s] - center
		var d_sq: float = dvec.length_squared()
		if d_sq <= r_sq:
			if push_force > 0.0 and d_sq > 0.01:
				pos[s] += dvec.normalized() * push_force
			if base_damage > 0.0:
				apply_damage(s, base_damage, damage_type, attacker_stats, status_code, 0.9, pickups, particles)
			elif status_code == 5:
				stun_timer[s] = 1.6
			hits += 1
	return hits
