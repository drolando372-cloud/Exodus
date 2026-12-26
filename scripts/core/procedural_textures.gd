class_name ProceduralTextures
extends RefCounted
## Generates crisp lightweight geometric textures in memory for MultiMesh2D rendering.
## Avoids missing .import artifacts during headless Android APK compilation.

static var _cache: Dictionary = {}


static func get_texture(kind: String) -> ImageTexture:
	if _cache.has(kind):
		return _cache[kind] as ImageTexture
	var tex: ImageTexture = _build_texture(kind)
	_cache[kind] = tex
	return tex


static func _build_texture(kind: String) -> ImageTexture:
	var size: int = 48
	var img: Image = Image.create(size, size, false, Image.FORMAT_RGBA8)
	img.fill(Color(0, 0, 0, 0))
	var center: Vector2 = Vector2(size * 0.5, size * 0.5)

	match kind:
		"diamond":
			for y in range(size):
				for x in range(size):
					var dx: float = absf(float(x) + 0.5 - center.x) / (size * 0.44)
					var dy: float = absf(float(y) + 0.5 - center.y) / (size * 0.44)
					var d: float = dx + dy
					if d <= 1.0:
						var shade: float = 0.72 if d > 0.78 else 1.0
						img.set_pixel(x, y, Color(shade, shade, shade, 1.0))
		"triangle":
			for y in range(size):
				for x in range(size):
					var nx: float = (float(x) + 0.5 - center.x) / (size * 0.44)
					var ny: float = (float(y) + 0.5 - center.y) / (size * 0.44)
					# Points right (+X)
					var half_h: float = clampf((1.0 - nx) * 0.52, 0.0, 1.0)
					if nx >= -0.82 and nx <= 0.95 and absf(ny) <= half_h:
						var edge: float = 0.75 if (absf(ny) > half_h - 0.14 or nx < -0.66) else 1.0
						img.set_pixel(x, y, Color(edge, edge, edge, 1.0))
		"square":
			for y in range(size):
				for x in range(size):
					var dx: float = absf(float(x) + 0.5 - center.x) / (size * 0.40)
					var dy: float = absf(float(y) + 0.5 - center.y) / (size * 0.40)
					var m: float = maxf(dx, dy)
					if m <= 1.0:
						var shade: float = 0.65 if m > 0.76 else 1.0
						img.set_pixel(x, y, Color(shade, shade, shade, 1.0))
		"hex":
			for y in range(size):
				for x in range(size):
					var ax: float = absf(float(x) + 0.5 - center.x) / (size * 0.43)
					var ay: float = absf(float(y) + 0.5 - center.y) / (size * 0.43)
					var d: float = maxf(ax * 0.866025 + ay * 0.5, ay)
					if d <= 1.0:
						var shade: float = 0.7 if d > 0.80 else 1.0
						img.set_pixel(x, y, Color(shade, shade, shade, 1.0))
		"bullet":
			for y in range(size):
				for x in range(size):
					var nx: float = (float(x) + 0.5 - center.x) / (size * 0.45)
					var ny: float = (float(y) + 0.5 - center.y) / (size * 0.18)
					var d: float = nx * nx + ny * ny
					if d <= 1.0:
						var alpha: float = clampf((1.0 - d) * 3.0, 0.0, 1.0)
						img.set_pixel(x, y, Color(1.0, 1.0, 1.0, alpha))
		"soft_circle":
			for y in range(size):
				for x in range(size):
					var d: float = Vector2(float(x) + 0.5, float(y) + 0.5).distance_to(center) / (size * 0.48)
					if d <= 1.0:
						var alpha: float = pow(1.0 - d, 1.6)
						img.set_pixel(x, y, Color(1.0, 1.0, 1.0, alpha))
		_:
			# Crisp circle with darker rim
			for y in range(size):
				for x in range(size):
					var d: float = Vector2(float(x) + 0.5, float(y) + 0.5).distance_to(center) / (size * 0.43)
					if d <= 1.0:
						var shade: float = 0.72 if d > 0.78 else 1.0
						img.set_pixel(x, y, Color(shade, shade, shade, 1.0))

	return ImageTexture.create_from_image(img)
