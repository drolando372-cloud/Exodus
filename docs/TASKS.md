# TASKS — EXODUS (Godot 4.7)

Leyenda: `[x]` implementado en archivos del proyecto · `[~]` pendiente de verificación en motor Godot/Android real · `[ ]` pendiente de desarrollo.

## Fase 0 — Auditoría y documentación
- [x] Auditar prototipo React/Canvas (`src/game/*`, `src/components/*`).
- [x] Documentar los 11 archivos maestros en `docs/`.
- [x] Corregir `export_presets.cfg` y `.github/workflows/android_build.yml`.

## Fase 1 — Base Godot 4.7
- [x] Crear `project.godot` válido (`config_version=5`, `Mobile`, horizontal inmersivo).
- [x] Crear `icon.svg` oficial.
- [x] Crear autoloads `EventBus`, `GameConfig`, `SaveManager`, `AudioManager`, `PerfMonitor`, `SceneRouter`.
- [x] Crear `main_menu.tscn` y `settings_modal.tscn`.
- [x] Crear `player_controller.gd` y `touch_controls.gd` (joysticks flotantes multitáctiles).
- [~] Abrir y ejecutar `main_menu.tscn` en Godot 4.7 real.
- [~] Verificar multitáctil en Android físico (izq mover + der disparar + habilidad simultánea).

## Fase 2 — Combate inicial
- [x] Implementar `combat_math.gd` con daño, críticos, debilidades, resistencias y 7 estados alterados.
- [x] Implementar `weapon_system.gd` (5 familias configuradas, 2 equipables, disparo manual estricto, recarga).
- [x] Implementar `projectile_pool.gd` (pooling + perforación + cadena eléctrica + renderizado MultiMesh2D).
- [x] Implementar `spatial_grid_2d.gd` (cuadrícula hash en arrays planos).
- [x] Implementar `enemy_pool.gd` (SoA + MultiMesh2D por arquetipo + 6 comportamientos + LOD 3 anillos).
- [x] Implementar `pickup_pool.gd` (orbes XP magnéticos con MultiMesh2D).
- [x] Implementar `particle_pool.gd` (destellos y ráfagas pooled con MultiMesh2D).
- [x] Implementar `skill_system.gd` (Granada de plasma, Pulso eléctrico, Escudo energético + pasivas).
- [x] Implementar `hud.tscn`, `level_up_modal.tscn`, `pause_modal.tscn`, `game_over_modal.tscn`.
- [x] Implementar `expedition.tscn` y `expedition_controller.gd`.
- [~] Compilar primer `.apk` en GitHub Actions y validar jugabilidad en Android real.

## Fase 3 — Hordas masivas y Benchmark
- [ ] Eventos dinámicos de oleada y afijos de élites.
- [ ] Exportación CSV de resultados de benchmark (100 a 10.000).
- [ ] Pruebas de estrés reales en Android gama media y ajuste de LOD.

## Fases 4–7
- [ ] Objetivos de zona y baliza de extracción voluntaria (Fase 4).
- [ ] Base/Hub nativo con inventario paginado, crafteo, mascotas y misiones (Fase 5).
- [ ] Planetas Marte/Némesis, jefes multi-fase y dificultades Extinción/Apocalipsis (Fase 6).
- [ ] Release firmado y pruebas finales de instalación Android (Fase 7).
