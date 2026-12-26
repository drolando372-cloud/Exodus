class_name ArenaRenderer
extends Node2D
## Draws the static EXODUS planetary arena floor, tactical grid, perimeter walls, and cover obstacles.

var _floor_color: Color = Color(0.043, 0.063, 0.090, 1.0)
var _plate_color: Color = Color(0.071, 0.102, 0.141, 1.0)
var _grid_color: Color = Color(0.28, 0.36, 0.48, 0.14)
var _accent_color: Color = Color(0.22, 0.74, 0.97, 1.0)


func setup(planet_def: Dictionary) -> void:
	_floor_color = planet_def.get("floor_color", _floor_color) as Color
	_plate_color = planet_def.get("plate_color", _plate_color) as Color
	_grid_color = planet_def.get("grid_color", _grid_color) as Color
	_accent_color = planet_def.get("accent", _accent_color) as Color
	queue_redraw()


func _draw() -> void:
	var half: float = GameConfig.HALF_WORLD
	var size: float = GameConfig.WORLD_SIZE
	var arena_rect: Rect2 = Rect2(-half, -half, size, size)

	# Outer void margin and main floor
	draw_rect(Rect2(-half - 800.0, -half - 800.0, size + 1600.0, size + 1600.0), Color(0.015, 0.02, 0.03, 1.0))
	draw_rect(arena_rect, _floor_color)

	# Alternating tactical plates for subtle depth & speed perception
	var tile: float = 240.0
	var count: int = int(size / tile)
	for gx in range(count):
		for gy in range(count):
			if ((gx + gy) & 1) == 0:
				var px: float = -half + float(gx) * tile
				var py: float = -half + float(gy) * tile
				draw_rect(Rect2(px, py, tile, tile), _plate_color)

	# Grid lines
	var step: float = 120.0
	var x: float = -half
	while x <= half:
		draw_line(Vector2(x, -half), Vector2(x, half), _grid_color, 1.0)
		x += step
	var y: float = -half
	while y <= half:
		draw_line(Vector2(-half, y), Vector2(half, y), _grid_color, 1.0)
		y += step

	# Subtle spawn-pad crosshair at center
	draw_arc(Vector2.ZERO, 88.0, 0.0, TAU, 48, Color(_accent_color.r, _accent_color.g, _accent_color.b, 0.25), 2.5)
	draw_arc(Vector2.ZERO, 165.0, 0.0, TAU, 56, Color(_accent_color.r, _accent_color.g, _accent_color.b, 0.12), 1.5)

	# Cover obstacles defined centrally in GameConfig
	for rect in GameConfig.ARENA_OBSTACLES:
		draw_rect(Rect2(rect.position + Vector2(6, 8), rect.size), Color(0, 0, 0, 0.42))
		draw_rect(rect, Color(0.11, 0.14, 0.19, 1.0))
		draw_rect(rect, Color(_accent_color.r, _accent_color.g, _accent_color.b, 0.42), false, 2.5)
		draw_rect(Rect2(rect.position + Vector2(8, 8), rect.size - Vector2(16, 16)), Color(0.06, 0.08, 0.11, 0.7))

	# Outer perimeter warning border
	draw_rect(arena_rect, Color(0.961, 0.62, 0.043, 0.72), false, 8.0)
