# DEVELOPMENT_ROADMAP — EXODUS (Godot 4.7)

## Fase 0 — Auditoría y preservación ✅
- Auditoría del prototipo React/TypeScript/Canvas (`catalog.ts`, `combatMath.ts`, `expeditionRules.ts`, `saveManager.ts`, `engine.ts`, `BaseHub.tsx`).
- Inventario de mecánicas, detección de vacíos (`project.godot` vacío, falta de `main.tscn` e `icon.svg`, límite 46–78 enemigos en Canvas).
- Creación de los 11 documentos maestros en `docs/`.

## Fase 1 — Base Godot 4.7 ✅ (pendiente de prueba en Godot 4.7 / Android)
- `project.godot` válido para Godot 4.7 (`Mobile`, landscape inmersivo).
- `icon.svg`, `export_presets.cfg` con exclusión de archivos web y `.github/workflows/android_build.yml` endurecido.
- Autoloads: `EventBus`, `GameConfig`, `SaveManager`, `AudioManager`, `PerfMonitor`, `SceneRouter`.
- Pantalla principal negra/blanca/dorada con acceso a Desplegar, Ajustes y selector de Benchmark.
- Operador con vida, escudo, recuperación retardada (rally), movimiento 360° y controles táctiles flotantes multitáctiles.

## Fase 2 — Combate inicial ✅ (pendiente de prueba en Godot 4.7 / Android)
- `WeaponSystem` con las 5 familias de armas configuradas y cambio de arma rápido + recarga.
- Disparo manual estricto al arrastrar el joystick derecho (o clic/espacio en PC).
- `ProjectilePool` con perforación, salto eléctrico y estados alterados.
- `EnemyPool` SoA + `MultiMeshInstance2D` + `SpatialGrid2D` + 6 arquetipos con IA diferenciada.
- `SkillSystem` con habilidades activas (Granada de plasma, Pulso eléctrico, Escudo energético) y pasivas.
- `CombatMath` completo (tipos de daño, debilidad/resistencia, críticos, defensa, estados).
- `PickupPool` de orbes XP, barra de progreso y modal de subida de nivel con 3 elecciones distintas.

## Fase 3 — Hordas masivas y Benchmark (Siguiente)
- `HordeDirector` avanzado con eventos de oleada, élites con afijos y escalado multi-variable.
- Modo Benchmark interactivo con selección explícita: 100 / 250 / 500 / 1.000 / 2.500 / 5.000 / 10.000.
- Registro persistente en CSV/JSON de FPS, 1% low, CPU/IA, memoria y desglose real por LOD.
- Optimización iterativa según mediciones en dispositivo Android real.

## Fase 4 — Expediciones completas
- Objetivos de zona (bajas, muestras, nidos alienígenas).
- Baliza de extracción voluntaria con defensa por tiempo.
- Pantalla de resultados con separación estricta botín asegurado vs. perdido al morir.

## Fase 5 — Progresión y Base nativa
- Interfaz de Base/Hub paginada con inventario, 8 ranuras, mejoras, desmantelamiento y fabricación.
- Mascotas (5 tipos), especializaciones (5 árboles), misiones principales/diarias y economía controlada.

## Fase 6 — Contenido extendido
- Planetas Marte y Némesis con paletas, peligros y objetivos propios.
- Jefes multi-fase (`Coloso de la Colmena`, `Guardián del Núcleo`).
- Evoluciones completas de habilidades/armas y dificultades Extinción y Apocalipsis.

## Fase 7 — Optimización y publicación Android
- Pruebas de estrés reales en gama media (térmicas, memoria, pausas de recolección).
- Firma de release keystore, exportación final `.apk`/`.aab`, instalación y QA en dispositivo.
