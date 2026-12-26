class_name TouchControls
extends Control
## Dual floating multitouch joystick overlay for EXODUS (Godot 4.7 Android).
## - Left half: floating movement joystick anchored wherever the left thumb touches.
## - Right half: floating aim & manual fire joystick (strictly fires while dragged past deadzone).
## - Never drops active touch when pressing skill/action buttons simultaneously.

const STICK_RADIUS: float = 64.0
const KNOB_RADIUS: float = 24.0
const GLIDE_FACTOR: float = 0.45

var move_vector: Vector2 = Vector2.ZERO
var aim_vector: Vector2 = Vector2.ZERO
var is_aiming: bool = false
var is_firing: bool = false

var _left_touch_id: int = -1
var _right_touch_id: int = -1
var _left_origin: Vector2 = Vector2.ZERO
var _right_origin: Vector2 = Vector2.ZERO
var _left_knob: Vector2 = Vector2.ZERO
var _right_knob: Vector2 = Vector2.ZERO
var _deadzone: float = 0.16


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_deadzone = float(SaveManager.get_setting("joystick_deadzone", 0.16))
	EventBus.settings_changed.connect(func(s: Dictionary) -> void:
		_deadzone = float(s.get("joystick_deadzone", 0.16))
	)


func _notification(what: int) -> void:
	if what == NOTIFICATION_APPLICATION_FOCUS_OUT or what == NOTIFICATION_APPLICATION_PAUSED:
		reset_all()


func reset_all() -> void:
	_left_touch_id = -1
	_right_touch_id = -1
	_left_knob = Vector2.ZERO
	_right_knob = Vector2.ZERO
	move_vector = Vector2.ZERO
	aim_vector = Vector2.ZERO
	is_aiming = false
	is_firing = false
	queue_redraw()


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventScreenTouch:
		var touch: InputEventScreenTouch = event as InputEventScreenTouch
		var half_x: float = get_viewport_rect().size.x * 0.5
		if touch.pressed:
			# Ignore touches on the very top utility bar
			if touch.position.y < 84.0:
				return
			if touch.position.x < half_x and _left_touch_id == -1:
				_left_touch_id = touch.index
				_left_origin = touch.position
				_left_knob = Vector2.ZERO
				move_vector = Vector2.ZERO
				queue_redraw()
			elif touch.position.x >= half_x and _right_touch_id == -1:
				_right_touch_id = touch.index
				_right_origin = touch.position
				_right_knob = Vector2.ZERO
				aim_vector = Vector2.ZERO
				is_aiming = false
				is_firing = false
				queue_redraw()
		else:
			if touch.index == _left_touch_id:
				_left_touch_id = -1
				_left_knob = Vector2.ZERO
				move_vector = Vector2.ZERO
				queue_redraw()
			elif touch.index == _right_touch_id:
				_right_touch_id = -1
				_right_knob = Vector2.ZERO
				aim_vector = Vector2.ZERO
				is_aiming = false
				is_firing = false
				queue_redraw()

	elif event is InputEventScreenDrag:
		var drag: InputEventScreenDrag = event as InputEventScreenDrag
		if drag.index == _left_touch_id:
			var delta_l: Vector2 = drag.position - _left_origin
			var dist_l: float = delta_l.length()
			if dist_l > STICK_RADIUS * 1.35:
				var excess_l: float = dist_l - STICK_RADIUS * 1.35
				_left_origin += delta_l.normalized() * excess_l * GLIDE_FACTOR
				delta_l = drag.position - _left_origin
			var clamped_l: float = minf(STICK_RADIUS, delta_l.length())
			_left_knob = delta_l.normalized() * clamped_l if delta_l.length_squared() > 0.001 else Vector2.ZERO
			var norm_l: Vector2 = _left_knob / STICK_RADIUS
			move_vector = norm_l if norm_l.length() >= _deadzone else Vector2.ZERO
			queue_redraw()
		elif drag.index == _right_touch_id:
			var delta_r: Vector2 = drag.position - _right_origin
			var dist_r: float = delta_r.length()
			if dist_r > STICK_RADIUS * 1.35:
				var excess_r: float = dist_r - STICK_RADIUS * 1.35
				_right_origin += delta_r.normalized() * excess_r * GLIDE_FACTOR
				delta_r = drag.position - _right_origin
			var clamped_r: float = minf(STICK_RADIUS, delta_r.length())
			_right_knob = delta_r.normalized() * clamped_r if delta_r.length_squared() > 0.001 else Vector2.ZERO
			var norm_r: Vector2 = _right_knob / STICK_RADIUS
			var active_aim: bool = norm_r.length() >= _deadzone
			aim_vector = norm_r.normalized() if active_aim else Vector2.ZERO
			is_aiming = active_aim
			# Strictly manual twin-stick firing: only fires while right joystick is dragged!
			is_firing = active_aim
			queue_redraw()


func _draw() -> void:
	var vp: Vector2 = get_viewport_rect().size
	# Left joystick: active floating or subtle idle hint
	if _left_touch_id != -1:
		draw_circle(_left_origin, STICK_RADIUS, Color(0.04, 0.07, 0.11, 0.55))
		draw_arc(_left_origin, STICK_RADIUS, 0.0, TAU, 32, Color(0.22, 0.74, 0.97, 0.65), 2.5)
		draw_circle(_left_origin + _left_knob, KNOB_RADIUS, Color(0.22, 0.74, 0.97, 0.85))
		draw_arc(_left_origin + _left_knob, KNOB_RADIUS, 0.0, TAU, 24, Color(0.88, 0.95, 1.0, 0.9), 2.0)
	else:
		var idle_l: Vector2 = Vector2(120.0, vp.y - 110.0)
		draw_arc(idle_l, STICK_RADIUS * 0.82, 0.0, TAU, 28, Color(0.22, 0.74, 0.97, 0.25), 2.0)
		draw_circle(idle_l, 16.0, Color(0.22, 0.74, 0.97, 0.20))

	# Right joystick: active floating with laser aim guide or subtle idle hint
	if _right_touch_id != -1:
		draw_circle(_right_origin, STICK_RADIUS, Color(0.06, 0.05, 0.03, 0.55))
		draw_arc(_right_origin, STICK_RADIUS, 0.0, TAU, 32, Color(0.961, 0.62, 0.043, 0.72), 2.5)
		if is_aiming:
			draw_line(_right_origin, _right_origin + aim_vector * 115.0, Color(0.961, 0.62, 0.043, 0.55), 2.0)
		draw_circle(_right_origin + _right_knob, KNOB_RADIUS, Color(0.961, 0.62, 0.043, 0.88))
		draw_arc(_right_origin + _right_knob, KNOB_RADIUS, 0.0, TAU, 24, Color(1.0, 0.95, 0.80, 0.95), 2.0)
	else:
		var idle_r: Vector2 = Vector2(vp.x - 120.0, vp.y - 110.0)
		draw_arc(idle_r, STICK_RADIUS * 0.82, 0.0, TAU, 28, Color(0.961, 0.62, 0.043, 0.25), 2.0)
		draw_circle(idle_r, 16.0, Color(0.961, 0.62, 0.043, 0.20))
