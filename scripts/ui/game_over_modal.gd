class_name GameOverModal
extends ColorRect
## End-of-expedition summary modal showing score, kills, time, secured vs lost loot, and retry/menu options.

signal retry_requested()
signal menu_requested()

@onready var title_label: Label = %TitleLabel
@onready var summary_label: Label = %SummaryLabel
@onready var retry_button: Button = %RetryButton
@onready var menu_button: Button = %MenuButton


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	visible = false
	retry_button.pressed.connect(func() -> void:
		AudioManager.play_ui_click()
		retry_requested.emit()
	)
	menu_button.pressed.connect(func() -> void:
		AudioManager.play_ui_click()
		menu_requested.emit()
	)


func open_with_result(result: Dictionary) -> void:
	var extracted: bool = bool(result.get("extracted", false))
	title_label.text = "EXTRACCION COMPLETADA" if extracted else "OPERADOR ABATIDO"
	title_label.add_theme_color_override(
		"font_color",
		Color(0.133, 0.773, 0.369, 1.0) if extracted else Color(0.937, 0.267, 0.267, 1.0)
	)

	var score: int = int(result.get("score", 0))
	var high_score: int = int(result.get("high_score", 0))
	var kills: int = int(result.get("kills", 0))
	var elapsed: float = float(result.get("elapsed_sec", 0.0))
	var secured: int = int(result.get("secured_credits", 0))
	var lost: int = int(result.get("lost_credits", 0))
	var mins: int = int(elapsed) / 60
	var secs: int = int(elapsed) % 60

	summary_label.text = (
		"Puntuacion: %d   (Mejor: %d)\n"
		+ "Bajas alienigenas: %d   ·   Tiempo: %02d:%02d\n"
		+ "Creditos asegurados: +%d   ·   Perdidos: -%d"
	) % [score, high_score, kills, mins, secs, secured, lost]
	visible = true
