class_name GameHUD
extends Control
## Tactical landscape HUD for EXODUS (Godot 4.7 Android).
## Non-blocking root (MOUSE_FILTER_IGNORE) so floating multitouch joysticks receive free touches.

signal skill_pressed(slot_index: int)
signal weapon_switch_pressed()
signal reload_pressed()
signal pause_pressed()

@onready var hp_rally_bar: ProgressBar = %HpRallyBar
@onready var hp_bar: ProgressBar = %HpBar
@onready var hp_value_label: Label = %HpValueLabel
@onready var shield_bar: ProgressBar = %ShieldBar
@onready var xp_bar: ProgressBar = %XpBar
@onready var stats_label: Label = %StatsLabel
@onready var intensity_label: Label = %IntensityLabel
@onready var weapon_name_label: Label = %WeaponNameLabel
@onready var ammo_label: Label = %AmmoLabel
@onready var perf_panel: PanelContainer = %PerfPanel
@onready var perf_label: Label = %PerfLabel
@onready var mute_button: Button = %MuteButton
@onready var perf_button: Button = %PerfButton
@onready var pause_button: Button = %PauseButton
@onready var reload_button: Button = %ReloadButton
@onready var swap_button: Button = %SwapButton
@onready var left_quick_skill_button: Button = %LeftQuickSkillButton
@onready var skill_btn_0: Button = %SkillBtn0
@onready var skill_btn_1: Button = %SkillBtn1
@onready var skill_btn_2: Button = %SkillBtn2

var _skill_buttons: Array[Button] = []
var _show_perf: bool = true
var _muted: bool = false


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_skill_buttons = [skill_btn_0, skill_btn_1, skill_btn_2]

	_show_perf = bool(SaveManager.get_setting("show_perf_overlay", true))
	_muted = bool(SaveManager.get_setting("muted", false))
	_sync_utility_labels()

	EventBus.settings_changed.connect(_on_settings_changed)

	# Use button_down on combat buttons for instant mobile response without waiting for finger lift
	left_quick_skill_button.button_down.connect(func() -> void: skill_pressed.emit(0))
	skill_btn_0.button_down.connect(func() -> void: skill_pressed.emit(0))
	skill_btn_1.button_down.connect(func() -> void: skill_pressed.emit(1))
	skill_btn_2.button_down.connect(func() -> void: skill_pressed.emit(2))
	swap_button.button_down.connect(func() -> void: weapon_switch_pressed.emit())
	reload_button.button_down.connect(func() -> void: reload_pressed.emit())
	pause_button.pressed.connect(func() -> void:
		AudioManager.play_ui_click()
		pause_pressed.emit()
	)
	mute_button.pressed.connect(_on_mute_pressed)
	perf_button.pressed.connect(_on_perf_pressed)


func _on_settings_changed(settings: Dictionary) -> void:
	_show_perf = bool(settings.get("show_perf_overlay", true))
	_muted = bool(settings.get("muted", false))
	_sync_utility_labels()


func _on_mute_pressed() -> void:
	_muted = not _muted
	SaveManager.set_setting("muted", _muted)
	if not _muted:
		AudioManager.play_ui_click()


func _on_perf_pressed() -> void:
	_show_perf = not _show_perf
	SaveManager.set_setting("show_perf_overlay", _show_perf)
	AudioManager.play_ui_click()


func _sync_utility_labels() -> void:
	mute_button.text = "SON: OFF" if _muted else "SON: ON"
	perf_panel.visible = _show_perf
	perf_button.text = "FPS: ON" if _show_perf else "FPS: OFF"


func apply_snapshot(snapshot: Dictionary) -> void:
	var hp: float = float(snapshot.get("hp", 0.0))
	var rally: float = float(snapshot.get("rally_hp", hp))
	var max_hp: float = maxf(1.0, float(snapshot.get("max_hp", 180.0)))
	var shield: float = float(snapshot.get("shield", 0.0))
	var max_shield: float = maxf(1.0, float(snapshot.get("max_shield", 45.0)))
	var xp: int = int(snapshot.get("xp", 0))
	var xp_next: int = maxi(1, int(snapshot.get("xp_to_next", 55)))
	var level: int = int(snapshot.get("level", 1))
	var kills: int = int(snapshot.get("kills", 0))
	var elapsed: float = float(snapshot.get("elapsed_sec", 0.0))
	var intensity_text: String = str(snapshot.get("intensity_label", "Baja"))

	hp_bar.max_value = max_hp
	hp_bar.value = clampf(hp, 0.0, max_hp)
	hp_rally_bar.max_value = max_hp
	hp_rally_bar.value = clampf(rally, 0.0, max_hp)
	hp_value_label.text = "%d / %d" % [int(ceilf(hp)), int(roundf(max_hp))]

	shield_bar.max_value = max_shield
	shield_bar.value = clampf(shield, 0.0, max_shield)

	xp_bar.max_value = float(xp_next)
	xp_bar.value = clampf(float(xp), 0.0, float(xp_next))

	var mins: int = int(elapsed) / 60
	var secs: int = int(elapsed) % 60
	stats_label.text = "NV %d  ·  BAJAS %d  ·  %02d:%02d" % [level, kills, mins, secs]
	intensity_label.text = "AMENAZA: %s" % intensity_text.to_upper()

	weapon_name_label.text = str(snapshot.get("weapon_name", "Fusil de asalto")).to_upper()
	var reloading: bool = bool(snapshot.get("reloading", false))
	var ammo: int = int(snapshot.get("ammo", 0))
	var mag_size: int = int(snapshot.get("mag_size", 0))
	if reloading:
		ammo_label.text = "RECARGANDO..."
	else:
		ammo_label.text = "%d / %d" % [ammo, mag_size]

	var slots: Array = snapshot.get("skills", []) as Array
	var keys: Array[String] = ["Q", "E", "C"]
	for i in range(_skill_buttons.size()):
		var btn: Button = _skill_buttons[i]
		if i >= slots.size():
			btn.visible = false
			continue
		btn.visible = true
		var s: Dictionary = slots[i] as Dictionary
		var short_name: String = str(s.get("short", "HAB")).to_upper()
		var cd: float = float(s.get("cooldown", 0.0))
		if cd > 0.05:
			btn.text = "%s\n%.1fs" % [short_name, cd]
			btn.modulate = Color(0.62, 0.66, 0.72, 0.78)
		else:
			btn.text = "%s\n[%s]" % [short_name, keys[i]]
			btn.modulate = Color(1.0, 1.0, 1.0, 0.96)

		if i == 0:
			if cd > 0.05:
				left_quick_skill_button.text = "%s\n%.1fs" % [short_name, cd]
				left_quick_skill_button.modulate = Color(0.62, 0.66, 0.72, 0.78)
			else:
				left_quick_skill_button.text = "%s\n[Q]" % short_name
				left_quick_skill_button.modulate = Color(0.961, 0.62, 0.043, 0.96)

	if _show_perf:
		perf_label.text = PerfMonitor.get_summary_text()
