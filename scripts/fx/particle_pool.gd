class_name ParticlePool
extends Node2D
## Pre-allocated ring-buffer particle pool rendered in a single MultiMeshInstance2D draw call.

var _capacity: int = 0
var _cursor: int = 0
var _active: PackedInt32Array
var _pos: PackedVector2Array
var _vel: PackedVector2Array
var _life: PackedFloat32Array
var _max_life: PackedFloat32Array
var _scale_arr: PackedFloat32Array
var _col: PackedColorArray

var _mm_node: MultiMeshInstance2D
var _mm: MultiMesh


func setup(capacity: int) -> void:
	_capacity = capacity
	_active.resize(capacity)
	_active.fill(0)
	_pos.resize(capacity)
	_vel.resize(capacity)
	_life.resize(capacity)
	_max_life.resize(capacity)
	_scale_arr.resize(capacity)
	_col.resize(capacity)

	_mm = MultiMesh.new()
	_mm.transform_format = MultiMesh.TRANSFORM_2D
	_mm.use_colors = true
	_mm.instance_count = capacity
	_mm.visible_instance_count = 0
	var quad: QuadMesh = QuadMesh.new()
	quad.size = Vector2(12.0, 12.0)
	_mm.mesh = quad

	_mm_node = MultiMeshInstance2D.new()
	_mm_node.multimesh = _mm
	_mm_node.texture = ProceduralTextures.get_texture("soft_circle")
	add_child(_mm_node)


func spawn_burst(origin: Vector2, color: Color, count: int, speed: float, life_sec: float = 0.28) -> void:
	for i in range(count):
		var s: int = _cursor
		_cursor = (_cursor + 1) % _capacity
		var angle: float = randf() * TAU
		var spd: float = speed * randf_range(0.35, 1.15)
		_active[s] = 1
		_pos[s] = origin
		_vel[s] = Vector2.from_angle(angle) * spd
		_life[s] = life_sec * randf_range(0.65, 1.15)
		_max_life[s] = maxf(0.05, _life[s])
		_scale_arr[s] = randf_range(0.6, 1.35)
		_col[s] = color


func update_and_render(delta: float) -> void:
	var vis: int = 0
	for i in range(_capacity):
		if _active[i] == 0:
			continue
		var l: float = _life[i] - delta
		if l <= 0.0:
			_active[i] = 0
			continue
		_life[i] = l
		var p: Vector2 = _pos[i] + _vel[i] * delta
		_pos[i] = p
		_vel[i] = _vel[i] * (1.0 - minf(1.0, delta * 3.5))
		var t: float = l / _max_life[i]
		var sc: float = _scale_arr[i] * (0.4 + t * 0.8)
		var xf: Transform2D = Transform2D(0.0, Vector2(sc, sc), 0.0, p)
		_mm.set_instance_transform_2d(vis, xf)
		var c: Color = _col[i]
		_mm.set_instance_color(vis, Color(c.r, c.g, c.b, t))
		vis += 1
	_mm.visible_instance_count = vis
