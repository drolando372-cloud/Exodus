extends Control
## Main menu controller for EXODUS (Godot 4.7 native).
## Black base, white information, gold progression highlights.

var _selected_difficulty: String = "normal"
var _selected_planet: String = "luna"
var _benchmark_target: int = 0

@onready var _diff_button: Button = %DifficultyButton
@onready var _bench_button: Button = %BenchmarkButton
@onready var _stats_label: Label = %StatsLabel
@onready var _settings_modal: Control = %SettingsModal


func _ready() -> void:
	_selected_difficulty = str(SaveManager.data.get("selected_difficulty", "normal"))
	_selected_planet = str(SaveManager.data.get("selected_planet", "luna"))
	_refresh_labels()
	_settings_modal.visible = false

	%DeployButton.pressed.connect(_on_deploy_pressed)
	_diff_button.pressed.connect(_on_cycle_difficulty)
	_bench_button.pressed.connect(_on_cycle_benchmark)
	%SettingsButton.pressed.connect(_on_open_settings)


func _refresh_labels() -> void:
	var diff_def: Dictionary = GameConfig.get_difficulty_def(_selected_difficulty)
	_diff_button.text = "DIFICULTAD: %s" % str(diff_def.get("name", "Normal")).to_upper()
	if _benchmark_target <= 0:
		_bench_button.text = "MODO: EXPEDICION ESTANDAR"
	else:
		_bench_button.text = "BENCHMARK HORDA: %d ENTIDADES" % _benchmark_target

	var credits: int = int(SaveManager.data.get("credits", 0))
	var high_score: int = int(SaveManager.data.get("high_score", 0))
	var level: int = int(SaveManager.data.get("player_level", 1))
	_stats_label.text = "NV %d  ·  CREDITOS %d  ·  MEJOR %d" % [level, credits, high_score]


func _on_deploy_pressed() -> void:
	AudioManager.play_ui_click()
	SaveManager.data["selected_difficulty"] = _selected_difficulty
	SaveManager.data["selected_planet"] = _selected_planet
	SaveManager.save_to_disk()
	SceneRouter.start_expedition(_selected_planet, _selected_difficulty, _benchmark_target)


func _on_cycle_difficulty() -> void:
	AudioManager.play_ui_click()
	var order: Array[String] = ["normal", "dificil", "pesadilla"]
	var idx: int = order.find(_selected_difficulty)
	_selected_difficulty = order[(idx + 1) % order.size()]
	_refresh_labels()


func _on_cycle_benchmark() -> void:
	AudioManager.play_ui_click()
	var options: Array[int] = [0, 100, 250, 500, 1000, 2500, 5000, 10000]
	var idx: int = options.find(_benchmark_target)
	_benchmark_target = options[(idx + 1) % options.size()]
	_refresh_labels()


func _on_open_settings() -> void:
	AudioManager.play_ui_click()
	_settings_modal.visible = true
