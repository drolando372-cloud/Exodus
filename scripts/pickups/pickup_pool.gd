class_name PickupPool
extends Node2D
## Pre-allocated XP & loot orb pool rendered with a single MultiMeshInstance2D draw call.

var _capacity: int = 0
var _active: PackedInt32Array
var _pos: PackedVector2Array
var _xp_val: PackedInt32Array
var _free_stack: PackedInt32Array
var _free_top: int = 0
var _active_count: int = 0

var _mm_node: MultiMeshInstance2D
var _mm: MultiMesh


func setup(capacity: int) -> void:
	_capacity = capacity
	_active.resize(capacity)
	_active.fill(0)
	_pos.resize(capacity)
	_xp_val.resize(capacity)
	_free_stack.resize(capacity)
	for i in range(capacity):
		_free_stack[i] = capacity - 1 - i
	_free_top = capacity

	_mm = MultiMesh.new()
	_mm.transform_format = MultiMesh.TRANSFORM_2D
	_mm.use_colors = true
	_mm.instance_count = capacity
	_mm.visible_instance_count = 0
	var quad: QuadMesh = QuadMesh.new()
	quad.size = Vector2(14.0, 14.0)
	_mm.mesh = quad

	_mm_node = MultiMeshInstance2D.new()
	_mm_node.multimesh = _mm
	_mm_node.texture = ProceduralTextures.get_texture("diamond")
	add_child(_mm_node)


func spawn_xp(world_pos: Vector2, value: int) -> void:
	if _free_top <= 0:
		return
	_free_top -= 1
	var s: int = _free_stack[_free_top]
	_active[s] = 1
	_pos[s] = world_pos + Vector2(randf_range(-10, 10), randf_range(-10, 10))
	_xp_val[s] = value
	_active_count += 1


func update_and_collect(delta: float, player_pos: Vector2, magnet_radius: float) -> int:
	var gained_xp: int = 0
	var vis: int = 0
	var magnet_sq: float = magnet_radius * magnet_radius
	var collect_sq: float = 28.0 * 28.0
	var half_view: Vector2 = Vector2(820.0, 520.0)

	for i in range(_capacity):
		if _active[i] == 0:
			continue
		var p: Vector2 = _pos[i]
		var to_p: Vector2 = player_pos - p
		var dist_sq: float = to_p.length_squared()
		if dist_sq <= collect_sq:
			gained_xp += _xp_val[i]
			_active[i] = 0
			_free_stack[_free_top] = i
			_free_top += 1
			_active_count -= 1
			continue
		if dist_sq <= magnet_sq and dist_sq > 0.001:
			var dist: float = sqrt(dist_sq)
			var pull: float = lerpf(480.0, 190.0, dist / magnet_radius)
			p += (to_p / dist) * pull * delta
			_pos[i] = p

		if absf(p.x - player_pos.x) <= half_view.x and absf(p.y - player_pos.y) <= half_view.y:
			var sc: float = 1.0 if _xp_val[i] < 22 else 1.28
			_mm.set_instance_transform_2d(vis, Transform2D(0.0, Vector2(sc, sc), 0.0, p))
			var col: Color = Color(0.22, 0.74, 0.97, 1.0) if _xp_val[i] < 22 else Color(0.961, 0.62, 0.043, 1.0)
			_mm.set_instance_color(vis, col)
			vis += 1

	_mm.visible_instance_count = vis
	return gained_xp
