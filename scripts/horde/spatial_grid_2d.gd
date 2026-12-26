class_name SpatialGrid2D
extends RefCounted
## Flat-array uniform spatial hash grid for O(1) amortized enemy lookups.
## Avoids per-frame Dictionary/Array allocations for massive hordes (up to 10,000 entities).

const CELL_SIZE: float = 96.0
const INV_CELL: float = 1.0 / CELL_SIZE
const GRID_DIM: int = 44
const GRID_CELLS: int = GRID_DIM * GRID_DIM
const HALF_EXTENT: float = (GRID_DIM * CELL_SIZE) * 0.5

var cell_head: PackedInt32Array
var next_in_cell: PackedInt32Array
var _empty_head: PackedInt32Array


func _init(max_entities: int) -> void:
	cell_head = PackedInt32Array()
	cell_head.resize(GRID_CELLS)
	cell_head.fill(-1)
	_empty_head = PackedInt32Array()
	_empty_head.resize(GRID_CELLS)
	_empty_head.fill(-1)
	next_in_cell = PackedInt32Array()
	next_in_cell.resize(max_entities)
	next_in_cell.fill(-1)


func clear() -> void:
	cell_head = _empty_head.duplicate()


func _pos_to_cell(pos: Vector2) -> int:
	var cx: int = clampi(int((pos.x + HALF_EXTENT) * INV_CELL), 0, GRID_DIM - 1)
	var cy: int = clampi(int((pos.y + HALF_EXTENT) * INV_CELL), 0, GRID_DIM - 1)
	return cy * GRID_DIM + cx


func insert(slot: int, pos: Vector2) -> void:
	var cell: int = _pos_to_cell(pos)
	next_in_cell[slot] = cell_head[cell]
	cell_head[cell] = slot


func query_radius(center: Vector2, radius: float, out_slots: PackedInt32Array) -> PackedInt32Array:
	out_slots.clear()
	var min_cx: int = clampi(int((center.x - radius + HALF_EXTENT) * INV_CELL), 0, GRID_DIM - 1)
	var max_cx: int = clampi(int((center.x + radius + HALF_EXTENT) * INV_CELL), 0, GRID_DIM - 1)
	var min_cy: int = clampi(int((center.y - radius + HALF_EXTENT) * INV_CELL), 0, GRID_DIM - 1)
	var max_cy: int = clampi(int((center.y + radius + HALF_EXTENT) * INV_CELL), 0, GRID_DIM - 1)
	for cy in range(min_cy, max_cy + 1):
		var row: int = cy * GRID_DIM
		for cx in range(min_cx, max_cx + 1):
			var s: int = cell_head[row + cx]
			while s != -1:
				out_slots.append(s)
				s = next_in_cell[s]
	return out_slots
