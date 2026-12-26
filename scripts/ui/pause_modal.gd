class_name PauseModal
extends ColorRect
## Pause overlay for EXODUS expeditions (runs with PROCESS_MODE_ALWAYS).

signal resume_requested()
signal menu_requested()

@onready var resume_button: Button = %ResumeButton
@onready var settings_button: Button = %SettingsButton
@onready var menu_button: Button = %MenuButton
@onready var settings_modal: ColorRect = %SettingsModal


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	visible = false
	resume_button.pressed.connect(func() -> void:
		AudioManager.play_ui_click()
		resume_requested.emit()
	)
	settings_button.pressed.connect(func() -> void:
		AudioManager.play_ui_click()
		settings_modal.visible = true
	)
	menu_button.pressed.connect(func() -> void:
		AudioManager.play_ui_click()
		menu_requested.emit()
	)


func open_modal() -> void:
	settings_modal.visible = false
	visible = true


func close_modal() -> void:
	settings_modal.visible = false
	visible = false
