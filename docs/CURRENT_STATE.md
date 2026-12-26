# CURRENT_STATE — EXODUS

**Fecha**: 2026-12-26  
**Versión**: `0.2.0-phase2`  
**Motor objetivo**: Godot 4.7 (GDScript, Mobile renderer, Android horizontal inmersivo)  
**Fases completadas en código**: Fase 0 (Auditoría + 11 docs), Fase 1 (Base Godot 4.7), Fase 2 (Combate inicial sobre arquitectura híbrida SoA + `MultiMeshInstance2D` + `SpatialGrid2D`).

## Qué está implementado
- `project.godot` válido y completo (`config_version=5`, autoloads, InputMap, orientación landscape inmersiva).
- `icon.svg`, `export_presets.cfg` limpio (excluye archivos web del APK) y `.github/workflows/android_build.yml` con importación previa y firma debug.
- Autoloads: `EventBus`, `GameConfig`, `SaveManager`, `AudioManager` (síntesis procedural), `PerfMonitor` (contadores separados por LOD), `SceneRouter`.
- Menú principal (`main_menu.tscn`) con selector de dificultad inicial, selector rápido de estrés/benchmark (100–10.000) para pruebas de Fase 2/3 y modal de ajustes (`settings_modal.tscn`).
- Operador (`player_controller.gd`) con vida, escudo, rally HP, invulnerabilidad breve, cámara con trauma/hitstop y colisión con obstáculos.
- Controles táctiles flotantes multitáctiles (`touch_controls.gd`):
  - Joystick izquierdo flotante para mover.
  - Joystick derecho flotante que apunta y **dispara manualmente solo mientras se arrastra**.
  - Arco radial derecho (habilidades + cambio de arma) y disparador rápido izquierdo.
- Núcleo de simulación orientado a datos:
  - `EnemyPool` SoA con 6 arquetipos diferenciados, élites, LOD de 3 anillos y `MultiMeshInstance2D`.
  - `SpatialGrid2D` con listas enlazadas en arrays planos.
  - `ProjectilePool` (balas, plasma perforante, perdigones, cadena eléctrica y proyectiles enemigos).
  - `PickupPool` (orbes XP magnéticos) y `ParticlePool` (explosiones y chispas).
  - `CombatMath` y `SkillSystem` (3 activas iniciales + pasivas + subida de nivel con 3 elecciones distintas).
- HUD táctil con barra de vida/escudo/XP, munición/recarga, contador de amenaza/oleada y panel de rendimiento opcional (toggleable en Ajustes).

## Qué NO está verificado todavía
- Compilación real con el ejecutable de **Godot 4.7** (no instalado en este contenedor).
- Exportación e instalación del `.apk` en un teléfono Android físico.
- Resultados reales de FPS para 100–10.000 entidades.

## Siguiente paso inmediato
1. Sincronizar el repositorio con GitHub y ejecutar el workflow **Compilar APK de EXODUS (Godot 4.7)** en la pestaña **Actions** (o abrir `project.godot` en Godot 4.7 local).
2. Validar carga, controles multitáctiles, disparo manual y primera compilación APK.
3. Continuar con **Fase 3** (eventos de oleada, reporte CSV de Benchmark y ajuste fino de LOD según FPS reales en dispositivo).
