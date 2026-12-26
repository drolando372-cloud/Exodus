extends Node
## Lightweight procedural sound synthesizer for EXODUS (Autoload: AudioManager).
## Works completely offline without external audio assets.

var _player: AudioStreamPlayer
var _playback: AudioStreamGeneratorPlayback
var _sample_rate: float = 22050.0
var _muted: bool = false
var _volume: float = 0.65

# Simple voice queue: each dict holds {freq, end_freq, time, dur, amp, noise}
var _voices: Array[Dictionary] = []
var _phase: float = 0.0


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	_muted = bool(SaveManager.get_setting("muted", false))
	_volume = float(SaveManager.get_setting("sfx_volume", 0.65))
	EventBus.settings_changed.connect(_on_settings_changed)

	_player = AudioStreamPlayer.new()
	var gen: AudioStreamGenerator = AudioStreamGenerator.new()
	gen.mix_rate = _sample_rate
	gen.buffer_length = 0.08
	_player.stream = gen
	add_child(_player)
	_player.play()
	_playback = _player.get_stream_playback() as AudioStreamGeneratorPlayback


func _on_settings_changed(settings: Dictionary) -> void:
	_muted = bool(settings.get("muted", false))
	_volume = float(settings.get("sfx_volume", 0.65))


func _process(delta: float) -> void:
	if _playback == null:
		return
	var frames: int = _playback.get_frames_available()
	if frames <= 0:
		return
	if _muted or _volume <= 0.001 or _voices.is_empty():
		for i in range(frames):
			_playback.push_frame(Vector2.ZERO)
		return

	var inv_sr: float = 1.0 / _sample_rate
	for i in range(frames):
		var mix: float = 0.0
		var idx: int = _voices.size() - 1
		while idx >= 0:
			var v: Dictionary = _voices[idx]
			var t: float = float(v["time"])
			var dur: float = float(v["dur"])
			if t >= dur:
				_voices.remove_at(idx)
			else:
				var p: float = t / dur
				var freq: float = lerpf(float(v["freq"]), float(v["end_freq"]), p)
				var env: float = (1.0 - p) * float(v["amp"])
				var noise_mix: float = float(v["noise"])
				var ph: float = float(v["phase"]) + freq * inv_sr
				if ph > 1.0:
					ph -= floorf(ph)
				v["phase"] = ph
				v["time"] = t + inv_sr
				var tone: float = sin(ph * TAU)
				var nz: float = randf_range(-1.0, 1.0)
				mix += lerpf(tone, nz, noise_mix) * env
			idx -= 1
		mix = clampf(mix * _volume * 0.45, -0.95, 0.95)
		_playback.push_frame(Vector2(mix, mix))
	_phase += delta


func _push_voice(freq: float, end_freq: float, dur: float, amp: float, noise: float = 0.0) -> void:
	if _muted or _volume <= 0.001:
		return
	if _voices.size() >= 10:
		_voices.remove_at(0)
	_voices.append({
		"freq": freq * randf_range(0.93, 1.07),
		"end_freq": end_freq,
		"dur": dur,
		"time": 0.0,
		"phase": 0.0,
		"amp": amp,
		"noise": noise,
	})


func play_shoot(weapon_id: String) -> void:
	match weapon_id:
		"escopeta":
			_push_voice(220.0, 62.0, 0.12, 0.45, 0.72)
		"rifle_plasma":
			_push_voice(760.0, 210.0, 0.11, 0.30, 0.12)
		"arma_electrica":
			_push_voice(1040.0, 320.0, 0.09, 0.25, 0.28)
		"ametralladora":
			_push_voice(290.0, 110.0, 0.06, 0.24, 0.45)
		_:
			_push_voice(440.0, 140.0, 0.075, 0.28, 0.35)


func play_hit() -> void:
	_push_voice(180.0, 90.0, 0.05, 0.16, 0.40)


func play_explosion() -> void:
	_push_voice(150.0, 38.0, 0.32, 0.55, 0.80)


func play_skill() -> void:
	_push_voice(420.0, 880.0, 0.18, 0.30, 0.10)


func play_level_up() -> void:
	_push_voice(520.0, 780.0, 0.18, 0.32, 0.0)
	_push_voice(780.0, 1040.0, 0.24, 0.28, 0.0)


func play_ui_click() -> void:
	_push_voice(680.0, 520.0, 0.045, 0.18, 0.0)
