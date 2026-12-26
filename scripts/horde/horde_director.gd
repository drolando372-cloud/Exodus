class_name HordeDirector
extends RefCounted
## Independent Horde Director controlling wave rhythm, composition, elites, and benchmark spawning.

var elapsed_sec: float = 0.0
var spawn_timer: float = 0.6
var intensity: float = 0.6
var intensity_label: String = "Baja"
var difficulty_def: Dictionary = {}
var benchmark_target: int = 0


func setup(diff_id: String, bench_target: int = 0) -> void:
	difficulty_def = GameConfig.get_difficulty_def(diff_id)
	benchmark_target = bench_target
	elapsed_sec = 0.0
	spawn_timer = 0.5
	intensity = 0.6
	intensity_label = "Baja"


func update(delta: float, player_pos: Vector2, player_level: int, enemies: EnemyPool) -> void:
	elapsed_sec += delta

	# Benchmark mode fills up to the requested entity count immediately for honest stress testing
	if benchmark_target > 0:
		intensity_label = "Benchmark %d" % benchmark_target
		var missing: int = mini(benchmark_target, enemies.capacity) - enemies.active_count
		if missing > 0:
			var batch: int = mini(missing, 250)
			for i in range(batch):
				var arch: String = _pick_archetype(120.0)
				var sp: Vector2 = _random_ring_pos(player_pos, 380.0, 1450.0)
				enemies.spawn_enemy(arch, sp, difficulty_def, randf() < 0.08)
		return

	var time_factor: float = elapsed_sec / 90.0
	var lvl_factor: float = maxf(0.0, float(player_level - 1)) * 0.16
	intensity = maxf(0.45, (0.58 + time_factor + lvl_factor) * float(difficulty_def.get("spawn_rate_mult", 1.0)))
	if intensity >= 3.0:
		intensity_label = "Extrema"
	elif intensity >= 2.0:
		intensity_label = "Alta"
	elif intensity >= 1.2:
		intensity_label = "Media"
	else:
		intensity_label = "Baja"

	var cap: int = int(difficulty_def.get("max_active_enemies", 180))
	if enemies.active_count >= cap:
		return

	spawn_timer -= delta
	if spawn_timer > 0.0:
		return

	var interval: float = 1.65 if elapsed_sec < 10.0 else maxf(0.35, 1.38 - intensity * 0.22)
	spawn_timer = interval
	var batch_size: int = 1 if elapsed_sec < 10.0 else mini(12, int(1.0 + intensity * 1.4))
	var elite_chance: float = clampf((0.0 if elapsed_sec < 20.0 else 0.05 + intensity * 0.03) + float(difficulty_def.get("elite_bonus", 0.0)), 0.0, 0.45)

	for i in range(batch_size):
		if enemies.active_count >= cap:
			break
		var arch_id: String = _pick_archetype(elapsed_sec)
		var spawn_pos: Vector2 = _random_ring_pos(player_pos, 520.0, 820.0)
		enemies.spawn_enemy(arch_id, spawn_pos, difficulty_def, randf() < elite_chance)


func _pick_archetype(t_sec: float) -> String:
	if t_sec < 14.0:
		return "corredor" if randf() < 0.80 else "tanque"
	var r: float = randf()
	if r < 0.34: return "corredor"
	if r < 0.50: return "tanque"
	if r < 0.64: return "acechador"
	if r < 0.78: return "artillero"
	if r < 0.90: return "explosivo"
	return "volador"


func _random_ring_pos(center: Vector2, min_r: float, max_r: float) -> Vector2:
	var angle: float = randf() * TAU
	var dist: float = randf_range(min_r, max_r)
	var limit: float = GameConfig.HALF_WORLD - 75.0
	var p: Vector2 = center + Vector2.from_angle(angle) * dist
	p.x = clampf(p.x, -limit, limit)
	p.y = clampf(p.y, -limit, limit)
	return p
