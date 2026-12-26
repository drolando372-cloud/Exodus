class_name ExpeditionController
extends Node2D
## Main gameplay orchestrator for EXODUS Phase 2 (Godot 4.7).
## Wires PlayerController, SoA Pools (Enemy/Projectile/Pickup/Particle), SpatialGrid2D,
## WeaponSystem, SkillSystem, HordeDirector, TouchControls, HUD, and modals.

const HUD_REFRESH_INTERVAL: float = 0.066

@onready var arena_renderer: ArenaRenderer = %ArenaRenderer
@onready var particle_pool: ParticlePool = %ParticlePool
@onready var pickup_pool: PickupPool = %PickupPool
@onready var enemy_pool: EnemyPool = %EnemyPool
@onready var projectile_pool: ProjectilePool = %ProjectilePool
@onready var player: PlayerController = %Player
@onready var camera: Camera2D = %Camera2D
@onready var touch_controls: TouchControls = %TouchControls
@onready var hud: GameHUD = %HUD
@onready var level_up_modal: LevelUpModal = %LevelUpModal
@onready var pause_modal: PauseModal = %PauseModal
@onready var game_over_modal: GameOverModal = %GameOverModal

var _grid: SpatialGrid2D = SpatialGrid2D.new()
var _weapons: WeaponSystem = WeaponSystem.new()
var _skills: SkillSystem = SkillSystem.new()
var _director: HordeDirector = HordeDirector.new()

var _diff_def: Dictionary = {}
var _kills: int = 0
var _score: int = 0
var _damage_dealt: int = 0
var _elapsed_sec: float = 0.0
var _hud_timer: float = 0.0
var _hitstop_timer: float = 0.0
var _shake_trauma: float = 0.0
var _cam_smooth: float = 0.14
var _run_ended: bool = false
var _level_up_open: bool = false


func _ready() -> void:
	# Keep controller active so Pause/Esc always responds while SceneTree is paused
	process_mode = Node.PROCESS_MODE_ALWAYS
	randomize()

	var planet_id: String = SceneRouter.pending_planet
	var diff_id: String = SceneRouter.pending_difficulty
	var bench_target: int = SceneRouter.pending_benchmark_target

	_diff_def = GameConfig.get_difficulty_def(diff_id)
	_cam_smooth = float(SaveManager.get_setting("camera_smoothing", 0.14))

	arena_renderer.setup(GameConfig.get_planet_def(planet_id))
	particle_pool.setup(GameConfig.MAX_PARTICLE_POOL)
	pickup_pool.setup(GameConfig.MAX_PICKUP_POOL)
	enemy_pool.setup(GameConfig.MAX_ENEMY_POOL, _grid)
	projectile_pool.setup(GameConfig.MAX_PROJECTILE_POOL)

	player.init_player(GameConfig.BASE_PLAYER_STATS)
	var equipped: Array = SaveManager.data.get("equipped_weapons", ["fusil_asalto", "escopeta"]) as Array
	_weapons.setup(equipped)
	_skills.setup()
	_director.setup(diff_id, bench_target)

	camera.position = player.position
	_connect_signals()
	_push_hud()

	if bench_target > 0:
		EventBus.toast_requested.emit("Benchmark activo: %d entidades" % bench_target, Color(0.961, 0.62, 0.043, 1.0))


func _exit_tree() -> void:
	if EventBus.enemy_killed.is_connected(_on_enemy_killed):
		EventBus.enemy_killed.disconnect(_on_enemy_killed)
	if EventBus.screen_shake_requested.is_connected(_on_screen_shake_requested):
		EventBus.screen_shake_requested.disconnect(_on_screen_shake_requested)
	if EventBus.hitstop_requested.is_connected(_on_hitstop_requested):
		EventBus.hitstop_requested.disconnect(_on_hitstop_requested)
	if EventBus.settings_changed.is_connected(_on_settings_changed):
		EventBus.settings_changed.disconnect(_on_settings_changed)
	get_tree().paused = false


func _connect_signals() -> void:
	EventBus.enemy_killed.connect(_on_enemy_killed)
	EventBus.screen_shake_requested.connect(_on_screen_shake_requested)
	EventBus.hitstop_requested.connect(_on_hitstop_requested)
	EventBus.settings_changed.connect(_on_settings_changed)

	hud.skill_pressed.connect(_on_skill_pressed)
	hud.weapon_switch_pressed.connect(func() -> void:
		if not get_tree().paused and not _run_ended:
			_weapons.switch_weapon()
	)
	hud.reload_pressed.connect(func() -> void:
		if not get_tree().paused and not _run_ended:
			_weapons.request_reload()
	)
	hud.pause_pressed.connect(_toggle_pause)

	level_up_modal.choice_selected.connect(_on_upgrade_chosen)
	pause_modal.resume_requested.connect(_resume_game)
	pause_modal.menu_requested.connect(func() -> void: SceneRouter.go_to_main_menu())
	game_over_modal.retry_requested.connect(func() -> void:
		SceneRouter.start_expedition(SceneRouter.pending_planet, SceneRouter.pending_difficulty, SceneRouter.pending_benchmark_target)
	)
	game_over_modal.menu_requested.connect(func() -> void: SceneRouter.go_to_main_menu())


func _on_settings_changed(settings: Dictionary) -> void:
	_cam_smooth = float(settings.get("camera_smoothing", 0.14))


func _on_enemy_killed(_arch: String, _pos: Vector2, _elite: bool, _xp: int, score_val: int) -> void:
	_kills += 1
	_score += score_val


func _on_screen_shake_requested(trauma: float) -> void:
	_shake_trauma = minf(1.0, _shake_trauma + trauma)


func _on_hitstop_requested(duration: float) -> void:
	_hitstop_timer = maxf(_hitstop_timer, duration)


func _on_skill_pressed(slot_index: int) -> void:
	if get_tree().paused or _run_ended or _level_up_open:
		return
	_skills.trigger_slot(slot_index, player, enemy_pool, pickup_pool, particle_pool)


func _unhandled_input(event: InputEvent) -> void:
	if _run_ended:
		return
	if event.is_action_pressed("pause_game"):
		if _level_up_open:
			return
		_toggle_pause()
		get_viewport().set_input_as_handled()
		return

	if get_tree().paused or _level_up_open:
		return

	if event.is_action_pressed("switch_weapon"):
		_weapons.switch_weapon()
	elif event.is_action_pressed("reload"):
		_weapons.request_reload()
	elif event.is_action_pressed("skill_1"):
		_on_skill_pressed(0)
	elif event.is_action_pressed("skill_2"):
		_on_skill_pressed(1)
	elif event.is_action_pressed("skill_3"):
		_on_skill_pressed(2)


func _process(delta: float) -> void:
	if _run_ended or get_tree().paused:
		return

	var dt: float = minf(delta, 0.05)

	# Brief tactile hitstop on heavy impacts
	if _hitstop_timer > 0.0:
		_hitstop_timer = maxf(0.0, _hitstop_timer - dt)
		_update_camera(dt)
		return

	_elapsed_sec += dt

	# Gather movement (touch stick takes priority over keyboard)
	var move_vec: Vector2 = touch_controls.move_vector
	if move_vec.length_squared() < 0.001:
		move_vec = Input.get_vector("move_left", "move_right", "move_up", "move_down")

	# Strict manual aim & firing (no permanent auto-fire)
	var aim_vec: Vector2 = Vector2.ZERO
	var has_manual_aim: bool = false
	var wants_to_fire: bool = false

	if touch_controls.is_aiming:
		aim_vec = touch_controls.aim_vector
		has_manual_aim = true
		wants_to_fire = touch_controls.is_firing
	else:
		# Desktop fallback: mouse aims, left click or Space fires
		var mouse_world: Vector2 = get_global_mouse_position()
		var to_mouse: Vector2 = mouse_world - player.position
		var mouse_firing: bool = Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT) or Input.is_key_pressed(KEY_SPACE)
		if mouse_firing and to_mouse.length_squared() > 16.0:
			aim_vec = to_mouse.normalized()
			has_manual_aim = true
			wants_to_fire = true
		elif not OS.has_feature("mobile") and to_mouse.length_squared() > 100.0:
			aim_vec = to_mouse.normalized()
			has_manual_aim = true

	# Simulation ticks
	player.update_movement(dt, move_vec, aim_vec, has_manual_aim)
	_skills.update(dt)
	_weapons.update(dt, wants_to_fire, player, projectile_pool, particle_pool)
	_director.update(dt, player.position, player.level, enemy_pool)

	enemy_pool.update_and_render(dt, player, projectile_pool, pickup_pool, particle_pool)
	_damage_dealt += projectile_pool.update_and_render(dt, player, enemy_pool, _grid, pickup_pool, particle_pool)
	var xp_collected: int = pickup_pool.update_and_collect(dt, player.position, 130.0)
	particle_pool.update_and_render(dt)

	if xp_collected > 0:
		var leveled: bool = player.add_xp(xp_collected)
		if leveled:
			_open_level_up()

	if not player.alive:
		_finish_expedition(false)
		return

	_update_camera(dt)

	_hud_timer += dt
	if _hud_timer >= HUD_REFRESH_INTERVAL:
		_hud_timer = 0.0
		_push_hud()


func _update_camera(dt: float) -> void:
	var blend: float = 1.0 - exp(-dt / maxf(0.03, _cam_smooth))
	camera.position = camera.position.lerp(player.position, blend)
	if _shake_trauma > 0.0:
		var amp: float = _shake_trauma * _shake_trauma * 16.0
		camera.offset = Vector2(randf_range(-amp, amp), randf_range(-amp, amp))
		_shake_trauma = maxf(0.0, _shake_trauma - dt * 2.4)
	else:
		camera.offset = Vector2.ZERO


func _push_hud() -> void:
	var w_def: Dictionary = _weapons.get_active_def()
	var snapshot: Dictionary = {
		"hp": player.hp,
		"rally_hp": player.rally_hp,
		"max_hp": float(player.stats.get("max_hp", 180.0)),
		"shield": player.shield,
		"max_shield": float(player.stats.get("shield_max", 45.0)),
		"xp": player.xp,
		"xp_to_next": player.xp_to_next,
		"level": player.level,
		"kills": _kills,
		"elapsed_sec": _elapsed_sec,
		"intensity_label": _director.intensity_label,
		"weapon_name": str(w_def.get("name", "Fusil")),
		"ammo": _weapons.ammo[_weapons.active_index],
		"mag_size": int(w_def.get("mag_size", 28)),
		"reloading": _weapons.reloading,
		"skills": _skills.active_slots,
	}
	hud.apply_snapshot(snapshot)


func _open_level_up() -> void:
	var choices: Array[Dictionary] = _skills.pick_upgrade_choices(3)
	if choices.is_empty():
		return
	_level_up_open = true
	touch_controls.reset_all()
	get_tree().paused = true
	AudioManager.play_level_up()
	level_up_modal.open_with_choices(player.level, choices)


func _on_upgrade_chosen(choice: Dictionary) -> void:
	_skills.apply_upgrade(choice, player)
	_level_up_open = false
	get_tree().paused = false
	_push_hud()


func _toggle_pause() -> void:
	if get_tree().paused:
		_resume_game()
	else:
		touch_controls.reset_all()
		get_tree().paused = true
		pause_modal.open_modal()


func _resume_game() -> void:
	pause_modal.close_modal()
	get_tree().paused = false
	_push_hud()


func _finish_expedition(extracted: bool) -> void:
	_run_ended = true
	touch_controls.reset_all()
	get_tree().paused = true
	var loss_pct: float = float(_diff_def.get("death_loot_loss_pct", 0.35))
	var saved: Dictionary = SaveManager.record_run_end(_kills, _score, _elapsed_sec, extracted, _damage_dealt, loss_pct)
	var result: Dictionary = {
		"extracted": extracted,
		"score": _score,
		"high_score": int(saved.get("high_score", _score)),
		"kills": _kills,
		"elapsed_sec": _elapsed_sec,
		"secured_credits": int(saved.get("secured_credits", 0)),
		"lost_credits": int(saved.get("lost_credits", 0)),
	}
	EventBus.expedition_ended.emit(result)
	game_over_modal.open_with_result(result)
