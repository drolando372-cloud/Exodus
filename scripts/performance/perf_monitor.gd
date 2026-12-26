extends Node
## Real-time performance telemetry for EXODUS (Autoload: PerfMonitor).
## Explicitly separates registered, active, simulated, visible, and full-AI entity counts.

var fps: float = 0.0
var frame_ms: float = 0.0
var ai_ms: float = 0.0
var memory_mb: float = 0.0
var enemies_registered: int = 0
var enemies_active: int = 0
var enemies_simulated: int = 0
var enemies_visible: int = 0
var enemies_full_ai: int = 0
var active_projectiles: int = 0
var collisions_checked: int = 0

var _accum_time: float = 0.0
var _accum_frames: int = 0


func _process(delta: float) -> void:
	_accum_time += delta
	_accum_frames += 1
	if _accum_time >= 0.25:
		fps = float(_accum_frames) / maxf(0.001, _accum_time)
		frame_ms = (_accum_time / maxf(1.0, float(_accum_frames))) * 1000.0
		memory_mb = float(OS.get_static_memory_usage()) / (1024.0 * 1024.0)
		_accum_time = 0.0
		_accum_frames = 0


func get_summary_text() -> String:
	return (
		"FPS %.0f (%.1f ms) | IA %.2f ms | Mem %.1f MB\n"
		+ "Reg %d · Act %d · Sim %d · Vis %d · IAfull %d\n"
		+ "Proy %d · Col %d"
	) % [
		fps,
		frame_ms,
		ai_ms,
		memory_mb,
		enemies_registered,
		enemies_active,
		enemies_simulated,
		enemies_visible,
		enemies_full_ai,
		active_projectiles,
		collisions_checked,
	]
