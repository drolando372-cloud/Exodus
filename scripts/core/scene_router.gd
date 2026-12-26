extends Node
## Central scene router and run launch context for EXODUS (Autoload: SceneRouter).

const MAIN_MENU_SCENE: String = "res://scenes/ui/main_menu.tscn"
const EXPEDITION_SCENE: String = "res://scenes/gameplay/expedition.tscn"

var pending_difficulty: String = "normal"
var pending_benchmark_target: int = 0
var pending_planet: String = "luna"


func go_to_main_menu() -> void:
	get_tree().paused = false
	pending_benchmark_target = 0
	get_tree().change_scene_to_file(MAIN_MENU_SCENE)


func start_expedition(planet_id: String = "luna", difficulty_id: String = "normal", benchmark_target: int = 0) -> void:
	get_tree().paused = false
	pending_planet = planet_id
	pending_difficulty = difficulty_id
	pending_benchmark_target = benchmark_target
	get_tree().change_scene_to_file(EXPEDITION_SCENE)
