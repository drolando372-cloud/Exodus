class_name PlayerController
extends Node2D
## Operator entity controller for EXODUS (Godot 4.7).
## Uses direct clamped movement & obstacle resolution (no heavyweight physics collisions with the horde).

const PLAYER_RADIUS: float = 17.0

var stats: Dictionary = {}
var hp: float = 180.0
var rally_hp: float = 180.0
var shield: float = 45.0
var level: int = 1
var xp: int = 0
var xp_to_next: int = 55
var aim_angle: float = 0.0
var invuln_timer: float = 0.0
var flash_timer: float = 0.0
var shield_skill_timer: float = 0.0
var alive: bool = true
var walk_phase: float = 0.0
var _shield_regen_delay: float = 0.0


func init_player(initial_stats: Dictionary) -> void:
	stats = initial_stats.duplicate(true)
	hp = float(stats.get("max_hp", 180.0))
	rally_hp = hp
	shield = float(stats.get("shield_max", 45.0))
	level = 1
	xp = 0
	xp_to_next = GameConfig.xp_for_level(1)
	aim_angle = 0.0
	invuln_timer = 0.5
	flash_timer = 0.0
	shield_skill_timer = 0.0
	alive = true
	position = Vector2.ZERO
	queue_redraw()


func update_movement(delta: float, move_vec: Vector2, aim_vec: Vector2, has_manual_aim: bool) -> void:
	if not alive:
		return

	if invuln_timer > 0.0:
		invuln_timer = maxf(0.0, invuln_timer - delta)
	if flash_timer > 0.0:
		flash_timer = maxf(0.0, flash_timer - delta)
	if shield_skill_timer > 0.0:
		shield_skill_timer = maxf(0.0, shield_skill_timer - delta)

	# Trailing rally HP bar decay
	if rally_hp > hp:
		rally_hp = maxf(hp, rally_hp - delta * 68.0)
	else:
		rally_hp = hp

	# Passive HP & shield regen
	var max_hp: float = float(stats.get("max_hp", 180.0))
	var regen: float = float(stats.get("regen", 0.6))
	if hp > 0.0 and hp < max_hp and regen > 0.0:
		hp = minf(max_hp, hp + regen * delta)

	if _shield_regen_delay > 0.0:
		_shield_regen_delay -= delta
	else:
		var max_shield: float = float(stats.get("shield_max", 45.0))
		if shield < max_shield:
			shield = minf(max_shield, shield + 8.0 * delta)

	var move_len: float = move_vec.length()
	if move_len > 0.001:
		var speed: float = float(stats.get("move_speed", 265.0))
		var dir: Vector2 = move_vec / maxf(1.0, move_len)
		position += dir * speed * delta
		walk_phase += dir.length() * speed * delta * 0.045

	# Clamp to arena bounds and resolve obstacle rectangles
	var limit: float = GameConfig.HALF_WORLD - 60.0
	position.x = clampf(position.x, -limit, limit)
	position.y = clampf(position.y, -limit, limit)
	_resolve_obstacles()

	# Orientation strictly obeys manual aim first; falls back to movement vector when idle
	if has_manual_aim and aim_vec.length_squared() > 0.001:
		aim_angle = aim_vec.angle()
	elif move_len > 0.15:
		aim_angle = move_vec.angle()

	queue_redraw()


func _resolve_obstacles() -> void:
	for rect in GameConfig.ARENA_OBSTACLES:
		var closest_x: float = clampf(position.x, rect.position.x, rect.position.x + rect.size.x)
		var closest_y: float = clampf(position.y, rect.position.y, rect.position.y + rect.size.y)
		var dx: float = position.x - closest_x
		var dy: float = position.y - closest_y
		var dist_sq: float = dx * dx + dy * dy
		if dist_sq < PLAYER_RADIUS * PLAYER_RADIUS:
			var dist: float = sqrt(dist_sq)
			if dist > 0.0001:
				var push: float = PLAYER_RADIUS - dist
				position.x += (dx / dist) * push
				position.y += (dy / dist) * push
			else:
				position.y -= PLAYER_RADIUS


func take_damage(raw_damage: float) -> float:
	if not alive or invuln_timer > 0.0:
		return 0.0
	if randf() < float(stats.get("dodge_chance", 0.05)):
		EventBus.damage_flash_requested.emit(position + Vector2(0, -24), 0, false, Color("#38bdf8"))
		return 0.0

	var defense: float = float(stats.get("defense", 12.0))
	var dmg: float = maxf(1.0, raw_damage * (1.0 - defense / (defense + 85.0)))
	if shield_skill_timer > 0.0:
		dmg *= 0.45

	invuln_timer = 0.24
	flash_timer = 0.12
	_shield_regen_delay = 2.6

	var absorbed: float = minf(shield, dmg)
	shield -= absorbed
	var remaining: float = dmg - absorbed
	if remaining > 0.0:
		hp = maxf(0.0, hp - remaining)
	EventBus.screen_shake_requested.emit(0.28)
	EventBus.damage_flash_requested.emit(position + Vector2(0, -26), int(round(dmg)), false, Color("#ef4444"))
	AudioManager.play_hit()

	if hp <= 0.0:
		alive = false
	return dmg


func add_xp(amount: int) -> bool:
	if not alive or amount <= 0:
		return false
	xp += amount
	var leveled: bool = false
	if xp >= xp_to_next:
		xp -= xp_to_next
		level += 1
		xp_to_next = GameConfig.xp_for_level(level)
		# Small heal reward on level up
		hp = minf(float(stats.get("max_hp", 180.0)), hp + 16.0)
		leveled = true
	EventBus.xp_gained.emit(xp, xp_to_next, level)
	return leveled


func _draw() -> void:
	# Shadow
	draw_circle(Vector2(2, 5), PLAYER_RADIUS * 1.05, Color(0, 0, 0, 0.42))

	# Outer shield halo
	if shield > 0.5:
		var halo_col: Color = Color(0.22, 0.74, 0.97, 0.26 if shield_skill_timer <= 0.0 else 0.52)
		draw_arc(Vector2.ZERO, PLAYER_RADIUS + 6.0, 0.0, TAU, 28, halo_col, 2.5 if shield_skill_timer <= 0.0 else 4.0)

	# Aim laser line (subtle tactical indicator)
	var aim_dir: Vector2 = Vector2.from_angle(aim_angle)
	draw_line(aim_dir * 22.0, aim_dir * 135.0, Color(0.961, 0.62, 0.043, 0.28), 1.5)

	# Body capsule rotated to aim angle
	draw_set_transform(Vector2.ZERO, aim_angle, Vector2.ONE)
	var body_col: Color = Color(1, 1, 1, 1) if flash_timer > 0.0 else Color("#1e293b")
	var rim_col: Color = Color("#38bdf8") if flash_timer <= 0.0 else Color("#ef4444")
	draw_circle(Vector2.ZERO, PLAYER_RADIUS, body_col)
	draw_arc(Vector2.ZERO, PLAYER_RADIUS, 0.0, TAU, 24, rim_col, 2.8)
	# Shoulder plates
	draw_rect(Rect2(-8, -PLAYER_RADIUS - 2, 16, 6), Color("#0f172a"))
	draw_rect(Rect2(-8, PLAYER_RADIUS - 4, 16, 6), Color("#0f172a"))
	# Visor + weapon barrel
	draw_rect(Rect2(5, -6, 6, 12), Color("#38bdf8"))
	draw_rect(Rect2(10, 4, 18, 5), Color("#f59e0b"))
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
