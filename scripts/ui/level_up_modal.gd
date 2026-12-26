class_name LevelUpModal
extends ColorRect
## Modal presented on player level-up with 3 upgrade cards. Runs while SceneTree is paused.

signal choice_selected(choice: Dictionary)

@onready var cards_row: HBoxContainer = %CardsRow
@onready var header_label: Label = %HeaderLabel

var _choices: Array[Dictionary] = []


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	visible = false


func open_with_choices(level: int, choices: Array[Dictionary]) -> void:
	_choices = choices
	header_label.text = "SUBIDA DE NIVEL  ·  NV %d" % level

	for child in cards_row.get_children():
		child.queue_free()

	for i in range(_choices.size()):
		var c: Dictionary = _choices[i]
		var card: Button = _build_card(i, c)
		cards_row.add_child(card)

	visible = true


func _build_card(index: int, choice: Dictionary) -> Button:
	var btn: Button = Button.new()
	btn.custom_minimum_size = Vector2(280, 178)
	btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	btn.focus_mode = Control.FOCUS_NONE
	btn.alignment = HORIZONTAL_ALIGNMENT_CENTER
	var kind_str: String = "ACTIVA" if str(choice.get("kind", "pasiva")) == "activa" else "PASIVA"
	var next_lvl: int = int(choice.get("next_level", 1))
	var max_lvl: int = int(choice.get("max_level", 5))
	var title: String = str(choice.get("name", "Mejora"))
	var desc: String = str(choice.get("desc", ""))
	btn.text = "[%s]  %s\nNV %d / %d\n\n%s" % [kind_str, title.to_upper(), next_lvl, max_lvl, desc]
	btn.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	var accent: Color = choice.get("color", Color(0.961, 0.62, 0.043, 1.0)) as Color
	btn.add_theme_color_override("font_color", accent)
	btn.add_theme_font_size_override("font_size", 15)
	btn.pressed.connect(func() -> void:
		AudioManager.play_ui_click()
		visible = false
		choice_selected.emit(_choices[index])
	)
	return btn
