class_name ProjectilePool
extends Node2D
## Pre-allocated projectile pool rendered via a single MultiMeshInstance2D draw call.
## Supports player/enemy bullets, piercing, electric chaining, and status effects via SpatialGrid2D.

var capacity: int = 2048
var active_count: int = 0

var active: PackedInt32Array
var from_player: PackedInt32Array
var pos: PackedVector2Array
var vel: PackedVector2Array
var life: PackedFloat32Array
var dmg: PackedFloat32Array
var dmg_type: PackedStringArray
var pierce_left: PackedInt32Array
var chain_left: PackedInt32Array
var status_code: PackedInt32Array
var status_chance: PackedFloat32Array
var col: PackedColorArray
var last_hit_slot: PackedInt32Array

var _free_stack: PackedInt32Array
var _free_top: int = 0
var _query_buf: PackedInt32Array = PackedInt32Array()
var _mm_node: MultiMeshInstance2D
var _mm: MultiMesh


func setup(max_cap: int) -> void:
	capacity = max_cap
	active.resize(capacity); active.fill(0)
	from_player.resize(capacity)
	pos.resize(capacity)
	vel.resize(capacity)
	life.resize(capacity)
	dmg.resize(capacity)
	dmg_type.resize(capacity)
	pierce_left.resize(capacity)
	chain_left.resize(capacity)
	status_code.resize(capacity)
	status_chance.resize(capacity)
	col.resize(capacity)
	last_hit_slot.resize(capacity); last_hit_slot.fill(-1)

	_free_stack.resize(capacity)
	for i in range(capacity):
		_free_stack[i] = capacity - 1 - i
	_free_top = capacity

	_mm = MultiMesh.new()
	_mm.transform_format = MultiMesh.TRANSFORM_2D
	_mm.use_colors = true
	_mm.instance_count = capacity
	_mm.visible_instance_count = 0
	var quad: QuadMesh = QuadMesh.new()
	quad.size = Vector2(22.0, 9.0)
	_mm.mesh = quad

	_mm_node = MultiMeshInstance2D.new()
	_mm_node.multimesh = _mm
	_mm_node.texture = ProceduralTextures.get_texture("bullet")
	add_child(_mm_node)


func spawn_projectile(
	is_player: bool,
	origin: Vector2,
	velocity: Vector2,
	max_life: float,
	base_damage: float,
	damage_type: String,
	pierce: int,
	chain: int,
	s_code: int,
	s_chance: float,
	color: Color
) -> void:
	if _free_top <= 0:
		return
	_free_top -= 1
	var s: int = _free_stack[_free_top]
	active[s] = 1
	from_player[s] = 1 if is_player else 0
	pos[s] = origin
	vel[s] = velocity
	life[s] = max_life
	dmg[s] = base_damage
	dmg_type[s] = damage_type
	pierce_left[s] = pierce
	chain_left[s] = chain
	status_code[s] = s_code
	status_chance[s] = s_chance
	col[s] = color
	last_hit_slot[s] = -1
	active_count += 1


func _deactivate(s: int) -> void:
	active[s] = 0
	_free_stack[_free_top] = s
	_free_top += 1
	active_count -= 1


func update_and_render(
	delta: float,
	player: PlayerController,
	enemies: EnemyPool,
	grid: SpatialGrid2D,
	pickups: PickupPool,
	particles: ParticlePool
) -> int:
	var vis: int = 0
	var col_checks: int = 0
	var damage_total: int = 0
	var limit: float = GameConfig.HALF_WORLD + 80.0

	for i in range(capacity):
		if active[i] == 0:
			continue
		var l: float = life[i] - delta
		var p: Vector2 = pos[i] + vel[i] * delta
		if l <= 0.0 or absf(p.x) > limit or absf(p.y) > limit:
			_deactivate(i)
			continue
		life[i] = l
		pos[i] = p

		var hit_done: bool = false
		if from_player[i] == 1:
			_query_buf = grid.query_radius(p, 26.0, _query_buf)
			for e_slot in _query_buf:
				if e_slot == last_hit_slot[i] or enemies.active[e_slot] == 0:
					continue
				col_checks += 1
				var er: float = enemies.radius[e_slot] + 5.0
				if p.distance_squared_to(enemies.pos[e_slot]) <= er * er:
					var dealt: int = enemies.apply_damage(
						e_slot,
						dmg[i],
						dmg_type[i],
						player.stats,
						status_code[i],
						status_chance[i],
						pickups,
						particles
					)
					damage_total += dealt
					last_hit_slot[i] = e_slot
					particles.spawn_burst(p, col[i], 3, 95.0, 0.16)

					if chain_left[i] > 0:
						chain_left[i] -= 1
						var chained: bool = _chain_to_neighbor(i, e_slot, p, enemies, grid)
						if not chained:
							hit_done = true
					elif pierce_left[i] > 0:
						pierce_left[i] -= 1
					else:
						hit_done = true
					break
		else:
			col_checks += 1
			if p.distance_squared_to(player.position) <= (PlayerController.PLAYER_RADIUS + 6.0) * (PlayerController.PLAYER_RADIUS + 6.0):
				player.take_damage(dmg[i])
				hit_done = true

		if hit_done:
			_deactivate(i)
			continue

		var angle: float = vel[i].angle()
		_mm.set_instance_transform_2d(vis, Transform2D(angle, Vector2.ONE, 0.0, p))
		_mm.set_instance_color(vis, col[i])
		vis += 1

	_mm.visible_instance_count = vis
	PerfMonitor.active_projectiles = active_count
	PerfMonitor.collisions_checked = col_checks
	return damage_total


func _chain_to_neighbor(proj_slot: int, hit_slot: int, origin: Vector2, enemies: EnemyPool, grid: SpatialGrid2D) -> bool:
	var best_slot: int = -1
	var best_dsq: float = 175.0 * 175.0
	var candidates: PackedInt32Array = grid.query_radius(origin, 175.0, PackedInt32Array())
	for c in candidates:
		if c == hit_slot or enemies.active[c] == 0:
			continue
		var dsq: float = origin.distance_squared_to(enemies.pos[c])
		if dsq < best_dsq:
			best_dsq = dsq
			best_slot = c
	if best_slot != -1:
		var spd: float = vel[proj_slot].length()
		vel[proj_slot] = (enemies.pos[best_slot] - origin).normalized() * spd
		life[proj_slot] = minf(0.45, life[proj_slot])
		return true
	return false
