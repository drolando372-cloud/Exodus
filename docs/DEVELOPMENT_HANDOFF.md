# DEVELOPMENT_HANDOFF — EXODUS

## Para la próxima sesión de IA / desarrollador
1. Lee primero `docs/PROJECT_MASTER.md`, `docs/CURRENT_STATE.md`, `docs/TECHNICAL_ARCHITECTURE.md` y `docs/DECISIONS_LOG.md`.
2. **NO** conviertas `EnemyPool` ni `ProjectilePool` en nodos `CharacterBody2D`/`Area2D` individuales: la escalabilidad a 1.000–10.000 depende de mantener buffers SoA (`Packed*Array`) + `SpatialGrid2D` + `MultiMeshInstance2D`.
3. **NO** reintroduzcas autodisparo permanente del arma del operador. El disparo en Android se activa únicamente arrastrando el joystick derecho.
4. **NO** afirmes que un APK funciona ni que soporta 10.000 enemigos sin compilar y medir en dispositivo real.
5. Mantén todo parámetro de balance en `scripts/config/game_config.gd` (no disperses números mágicos por la simulación).

## Mapa rápido de arquitectura nativa
- **Raíz**: `project.godot`, `export_presets.cfg`, `icon.svg`, `.github/workflows/android_build.yml`.
- **Autoloads**: `EventBus`, `GameConfig`, `SaveManager`, `AudioManager`, `PerfMonitor`, `SceneRouter`.
- **Combate/Simulación**: `expedition_controller.gd` orquesta `PlayerController`, `WeaponSystem`, `SkillSystem`, `HordeDirector`, `EnemyPool`, `ProjectilePool`, `PickupPool`, `ParticlePool` y `SpatialGrid2D`.
- **UI**: `main_menu.tscn`, `hud.tscn`, `touch_controls.gd`, `level_up_modal.tscn`, `pause_modal.tscn`, `settings_modal.tscn`, `game_over_modal.tscn`.

## Pendientes exactos para Fase 3
- Revisar resultados del primer build en GitHub Actions y corregir cualquier warning/error de importación de Godot 4.7.
- Completar eventos de horda (oleada densa, lluvia de esporas, élites con afijos).
- Añadir exportación CSV de sesiones de benchmark (`user://exodus_benchmark_<timestamp>.csv`).
- Ejecutar matriz 100 → 10.000 en un Android gama media real y documentar números reales en `docs/BUGS_AND_TESTS.md`.
