extends Node
## Versioned local persistence for EXODUS (Autoload: SaveManager).
## Writes safely to user://exodus_save_v1.json with automatic .bak fallback recovery.

const SAVE_PATH: String = "user://exodus_save_v1.json"
const BACKUP_PATH: String = "user://exodus_save_v1.bak"
const SCHEMA_VERSION: int = 1

var data: Dictionary = {}


func _ready() -> void:
	load_save()


func create_default_save() -> Dictionary:
	var now: String = Time.get_datetime_string_from_system()
	return {
		"schema_version": SCHEMA_VERSION,
		"created_at": now,
		"updated_at": now,
		"player_level": 1,
		"player_xp": 0,
		"credits": 350,
		"high_score": 0,
		"materials": {
			"aleacion_lunar": 22,
			"biomasa": 6,
			"nucleo_energetico": 4,
			"cristal_evolucion": 1,
			"adn_mutante": 0,
		},
		"equipped_weapons": ["fusil_asalto", "escopeta"],
		"selected_planet": "luna",
		"selected_difficulty": "normal",
		"stats": {
			"expeditions_started": 0,
			"extractions": 0,
			"deaths": 0,
			"enemies_killed": 0,
			"bosses_defeated": 0,
			"damage_dealt": 0,
			"time_survived_sec": 0.0,
		},
		"settings": {
			"muted": false,
			"sfx_volume": 0.65,
			"joystick_deadzone": 0.16,
			"aim_assist": 0.15,
			"touch_mode": "auto",
			"show_perf_overlay": true,
			"camera_smoothing": 0.14,
		},
	}


func load_save() -> Dictionary:
	var parsed: Variant = _read_json(SAVE_PATH)
	if parsed is Dictionary:
		data = validate_and_migrate(parsed as Dictionary)
		return data
	var backup: Variant = _read_json(BACKUP_PATH)
	if backup is Dictionary:
		data = validate_and_migrate(backup as Dictionary)
		return data
	data = create_default_save()
	save_to_disk()
	return data


func validate_and_migrate(raw: Dictionary) -> Dictionary:
	var base: Dictionary = create_default_save()
	for k in raw.keys():
		if k in ["materials", "stats", "settings"] and raw[k] is Dictionary:
			var merged: Dictionary = (base[k] as Dictionary).duplicate(true)
			var src: Dictionary = raw[k] as Dictionary
			for sk in src.keys():
				merged[sk] = src[sk]
			base[k] = merged
		else:
			base[k] = raw[k]
	base["schema_version"] = SCHEMA_VERSION
	base["credits"] = maxi(0, int(base.get("credits", 0)))
	base["player_level"] = maxi(1, int(base.get("player_level", 1)))
	base["high_score"] = maxi(0, int(base.get("high_score", 0)))
	var settings: Dictionary = base["settings"] as Dictionary
	settings["sfx_volume"] = clampf(float(settings.get("sfx_volume", 0.65)), 0.0, 1.0)
	settings["joystick_deadzone"] = clampf(float(settings.get("joystick_deadzone", 0.16)), 0.05, 0.35)
	settings["aim_assist"] = clampf(float(settings.get("aim_assist", 0.15)), 0.0, 1.0)
	return base


func save_to_disk() -> bool:
	data["updated_at"] = Time.get_datetime_string_from_system()
	if FileAccess.file_exists(SAVE_PATH):
		var old_file: FileAccess = FileAccess.open(SAVE_PATH, FileAccess.READ)
		if old_file != null:
			var old_content: String = old_file.get_as_text()
			old_file.close()
			var bak_file: FileAccess = FileAccess.open(BACKUP_PATH, FileAccess.WRITE)
			if bak_file != null:
				bak_file.store_string(old_content)
				bak_file.close()

	var f: FileAccess = FileAccess.open(SAVE_PATH, FileAccess.WRITE)
	if f == null:
		return false
	f.store_string(JSON.stringify(data, "\t"))
	f.close()
	return true


func get_setting(key: String, default_value: Variant) -> Variant:
	var settings: Dictionary = data.get("settings", {}) as Dictionary
	if settings.has(key):
		return settings[key]
	return default_value


func set_setting(key: String, value: Variant) -> void:
	var settings: Dictionary = data.get("settings", {}) as Dictionary
	settings[key] = value
	data["settings"] = settings
	save_to_disk()
	EventBus.settings_changed.emit(settings)


func record_run_end(kills: int, score: int, elapsed_sec: float, extracted: bool, damage_dealt: int, diff_loss_pct: float) -> Dictionary:
	var stats: Dictionary = data["stats"] as Dictionary
	stats["expeditions_started"] = int(stats.get("expeditions_started", 0)) + 1
	stats["enemies_killed"] = int(stats.get("enemies_killed", 0)) + kills
	stats["damage_dealt"] = int(stats.get("damage_dealt", 0)) + damage_dealt
	stats["time_survived_sec"] = float(stats.get("time_survived_sec", 0.0)) + elapsed_sec
	if extracted:
		stats["extractions"] = int(stats.get("extractions", 0)) + 1
	else:
		stats["deaths"] = int(stats.get("deaths", 0)) + 1

	var raw_credits: int = kills * 2 + int(elapsed_sec * 0.5)
	var secured_credits: int = raw_credits if extracted else int(floor(float(raw_credits) * (1.0 - clampf(diff_loss_pct, 0.0, 0.9))))
	var lost_credits: int = maxi(0, raw_credits - secured_credits)

	data["credits"] = int(data.get("credits", 0)) + secured_credits
	if score > int(data.get("high_score", 0)):
		data["high_score"] = score
	save_to_disk()
	return {
		"secured_credits": secured_credits,
		"lost_credits": lost_credits,
		"high_score": int(data["high_score"]),
	}


func reset_save() -> void:
	data = create_default_save()
	save_to_disk()


func _read_json(path: String) -> Variant:
	if not FileAccess.file_exists(path):
		return null
	var f: FileAccess = FileAccess.open(path, FileAccess.READ)
	if f == null:
		return null
	var text: String = f.get_as_text()
	f.close()
	var json: JSON = JSON.new()
	var err: int = json.parse(text)
	if err != OK:
		return null
	return json.data
