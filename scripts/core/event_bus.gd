extends Node
## Global decoupled event bus for EXODUS (Autoload: EventBus).
## Avoids circular references between simulation, UI, audio, and persistence.

signal player_stats_changed(snapshot: Dictionary)
signal hud_updated(snapshot: Dictionary)
signal enemy_killed(archetype_id: String, world_pos: Vector2, is_elite: bool, xp_value: int, score_value: int)
signal xp_gained(current_xp: int, xp_to_next: int, level: int)
signal level_up_requested(choices: Array)
signal upgrade_chosen(choice: Dictionary)
signal weapon_switched(weapon_id: String, weapon_name: String, ammo: int, max_ammo: int)
signal skill_triggered(slot_index: int)
signal reload_requested()
signal damage_flash_requested(world_pos: Vector2, amount: int, is_crit: bool, color: Color)
signal screen_shake_requested(trauma: float)
signal hitstop_requested(duration: float)
signal expedition_ended(result: Dictionary)
signal settings_changed(settings: Dictionary)
signal pause_toggled(is_paused: bool)
signal toast_requested(message: String, color: Color)
