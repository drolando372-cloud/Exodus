extends ColorRect
## Persistent settings overlay (audio, deadzone, aim assist, performance overlay).

@onready var _mute_check: CheckButton = %MuteCheck
@onready var _perf_check: CheckButton = %PerfCheck
@onready var _vol_slider: HSlider = %VolumeSlider
@onready var _dz_slider: HSlider = %DeadzoneSlider
@onready var _assist_slider: HSlider = %AssistSlider
@onready var _vol_val: Label = %VolumeValue
@onready var _dz_val: Label = %DeadzoneValue
@onready var _assist_val: Label = %AssistValue


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	_sync_from_save()
	_mute_check.toggled.connect(func(v: bool) -> void:
		SaveManager.set_setting("muted", v)
	)
	_perf_check.toggled.connect(func(v: bool) -> void:
		SaveManager.set_setting("show_perf_overlay", v)
	)
	_vol_slider.value_changed.connect(func(v: float) -> void:
		_vol_val.text = "%d%%" % int(round(v * 100.0))
		SaveManager.set_setting("sfx_volume", v)
	)
	_dz_slider.value_changed.connect(func(v: float) -> void:
		_dz_val.text = "%.2f" % v
		SaveManager.set_setting("joystick_deadzone", v)
	)
	_assist_slider.value_changed.connect(func(v: float) -> void:
		_assist_val.text = "%d%%" % int(round(v * 100.0))
		SaveManager.set_setting("aim_assist", v)
	)
	%CloseButton.pressed.connect(func() -> void:
		AudioManager.play_ui_click()
		visible = false
	)


func _sync_from_save() -> void:
	_mute_check.button_pressed = bool(SaveManager.get_setting("muted", false))
	_perf_check.button_pressed = bool(SaveManager.get_setting("show_perf_overlay", true))
	var vol: float = float(SaveManager.get_setting("sfx_volume", 0.65))
	var dz: float = float(SaveManager.get_setting("joystick_deadzone", 0.16))
	var ast: float = float(SaveManager.get_setting("aim_assist", 0.15))
	_vol_slider.value = vol
	_dz_slider.value = dz
	_assist_slider.value = ast
	_vol_val.text = "%d%%" % int(round(vol * 100.0))
	_dz_val.text = "%.2f" % dz
	_assist_val.text = "%d%%" % int(round(ast * 100.0))
