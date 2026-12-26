# CHANGELOG — EXODUS

## [0.2.0-phase2] — 2026-12-26 (Migración nativa Godot 4.7)
### Añadido
- **Fase 0**: Auditoría del prototipo React/Canvas y suite completa de 11 documentos maestros en `docs/`.
- **Fase 1**: Proyecto nativo `project.godot` válido (`config_version=5`, `4.7`, `Mobile`, orientación horizontal inmersiva), `icon.svg`, autoloads (`EventBus`, `GameConfig`, `SaveManager`, `AudioManager`, `PerfMonitor`, `SceneRouter`), menú principal, ajustes, operador y controles táctiles flotantes multitáctiles.
- **Fase 2**: Combate inicial con `CombatMath`, `WeaponSystem` (5 familias, disparo manual estricto por joystick derecho), `SkillSystem` (3 activas iniciales + pasivas + selección coherente de mejoras), `EnemyPool` SoA con 6 arquetipos diferenciados y LOD de 3 anillos, `SpatialGrid2D`, `ProjectilePool`, `PickupPool`, `ParticlePool`, todos renderizados por lotes con `MultiMeshInstance2D`, más HUD táctil, modal de subida de nivel, pausa y derrota.
- **CI Android**: `export_presets.cfg` actualizado (excluye archivos web, activa firma debug) y `.github/workflows/android_build.yml` endurecido con importación previa de recursos.

### Corregido
- Eliminado el archivo `project.godot` vacío (0 bytes) que impedía cualquier exportación.
- Eliminado el apuntado/autodisparo residual en la lógica de combate nativa.
- Reemplazados los topes bajos (46–78 enemigos) y búsquedas lineales por arquitectura híbrida orientada a datos preparada hasta 10.000 entidades.

## [0.1.0-web] — 2026-12-25 (Prototipo de referencia React/Canvas)
- Implementación web de referencia con catálogo completo, reglas unitarias (9/9 en verde), audio Web Audio y pantalla completa horizontal.
