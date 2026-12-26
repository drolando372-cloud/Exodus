# TECHNICAL_ARCHITECTURE — EXODUS (Godot 4.7)

## 1. Filosofía
Desacoplamiento estricto por dominios, comunicación vía señales (`EventBus`), configuración centralizada (`GameConfig`) y **simulación orientada a datos** para la horda masiva sin crear un nodo costoso por cada enemigo o proyectil.

## 2. Autoloads (Singletons)
1. `EventBus` (`scripts/core/event_bus.gd`): Señales tipadas globales entre simulación, UI, audio y guardado.
2. `GameConfig` (`scripts/config/game_config.gd`): Única fuente de verdad de armas, enemigos, habilidades, rarezas, dificultades, planetas, materiales y límites de horda.
3. `SaveManager` (`scripts/save/save_manager.gd`): Guardado local versionado en `user://exodus_save_v1.json` con copia `.bak`, validación y recuperación automática.
4. `AudioManager` (`scripts/audio/audio_manager.gd`): Síntesis procedural en tiempo real (`AudioStreamGenerator`) para disparos, impactos, explosiones, subidas de nivel y UI sin depender de archivos binarios externos.
5. `PerfMonitor` (`scripts/performance/perf_monitor.gd`): Telemetría real de FPS, frame time, CPU/IA, memoria, registrados/activos/simulados/visibles/IA completa, proyectiles y colisiones.
6. `SceneRouter` (`scripts/core/scene_router.gd`): Transiciones limpias entre menú principal, expedición y benchmark.

## 3. Estructura de carpetas Godot 4.7
- `project.godot`, `export_presets.cfg`, `icon.svg`
- `scenes/ui/`: `main_menu.tscn`, `hud.tscn`, `level_up_modal.tscn`, `pause_modal.tscn`, `settings_modal.tscn`, `game_over_modal.tscn`
- `scenes/gameplay/`: `expedition.tscn`
- `scripts/core/`: `event_bus.gd`, `scene_router.gd`, `procedural_textures.gd`
- `scripts/config/`: `game_config.gd`
- `scripts/combat/`: `combat_math.gd`, `weapon_system.gd`, `skill_system.gd`
- `scripts/player/`: `player_controller.gd`
- `scripts/enemies/`: `enemy_pool.gd`
- `scripts/horde/`: `horde_director.gd`, `spatial_grid_2d.gd`
- `scripts/projectiles/`: `projectile_pool.gd`
- `scripts/pickups/`: `pickup_pool.gd`
- `scripts/fx/`: `particle_pool.gd`
- `scripts/save/`: `save_manager.gd`
- `scripts/audio/`: `audio_manager.gd`
- `scripts/performance/`: `perf_monitor.gd`
- `scripts/ui/`: `main_menu.gd`, `touch_controls.gd`, `hud.gd`, `level_up_modal.gd`, `pause_modal.gd`, `settings_modal.gd`, `game_over_modal.gd`
- `scripts/gameplay/`: `expedition_controller.gd`
- `docs/`: 11 documentos maestros obligatorios.

## 4. Arquitectura híbrida de hordas masivas
- **`EnemyPool` (Structure of Arrays / SoA)**: Buffers paralelos (`PackedVector2Array`, `PackedFloat32Array`, `PackedInt32Array`, `PackedColorArray`) pre-asignados hasta `MAX_CAPACITY` configurable (10.000). **Cero `instantiate()`/`queue_free()` en el bucle de combate**.
- **`MultiMeshInstance2D`**: Un `MultiMeshInstance2D` por arquetipo enemigo (6 en total) + 1 para proyectiles + 1 para orbes XP + 1 para partículas = **solo 9 draw calls** para toda la horda masiva.
- **`SpatialGrid2D`**: Cuadrícula hash uniforme (`cell_size = 96.0`) reconstruida por slots activos cada tick con listas enlazadas en arrays planos (`cell_head` + `next_in_cell`) para consultas locales en O(1) amortizado.
- **Actualización escalonada por LOD (3 anillos)**:
  - *Anillo Cercano (`<= 560 px`)*: IA completa cada tick, patrones únicos (embestida de Acechador, disparo de Artillero, detonación de Explosivo, curva de Volador), separación y daño preciso.
  - *Anillo Medio (`560–1150 px`)*: IA simplificada escalonada cada 2 ticks (movimiento dirigido y separación básica).
  - *Anillo Lejano (`> 1150 px`)*: Simulación económica cada 4 ticks (vector hacia el sector del jugador, sin efectos ni proyectiles).
- **Transparencia de métricas**: `PerfMonitor` distingue explícitamente `registered`, `active`, `simulated`, `visible` y `full_ai`.

## 5. Estrategia de rendimiento Android
- Renderer `mobile`, compresión `ETC2/ASTC`, `msaa_2d=0`, `physics_ticks_per_second=60` sin `PhysicsBody2D` para enemigos ni balas.
- Texturas procedurales cacheadas en memoria (`ProceduralTextures`) para eliminar dependencias de `.import` pesados y reducir tamaño del APK.
- UI táctil con `InputEventScreenTouch` / `InputEventScreenDrag` indexados por dedo para evitar bloqueos multitáctil.
