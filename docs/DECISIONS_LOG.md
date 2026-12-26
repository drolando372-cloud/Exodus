# DECISIONS_LOG — EXODUS

- **D-001 (2026-12-25)**: Prototipo inicial construido en React/TypeScript/Canvas como referencia funcional y de balance.
- **D-002 (2026-12-25)**: Persistencia offline versionada (`schemaVersion: 1`) con copia de respaldo automática y sin progreso en segundo plano.
- **D-003 (2026-12-25)**: El equipamiento equipado jamás se pierde al morir; solo un porcentaje configurable del botín temporal (35% Normal, 50% Difícil, 65% Pesadilla).
- **D-004 (2026-12-26)**: **Migración nativa a Godot 4.7 / GDScript en la raíz del repositorio**. El usuario confirmó ubicar `project.godot` y la arquitectura nativa directamente en la raíz, alineándose con `export_presets.cfg` y `.github/workflows/android_build.yml`. Se excluyen `src/`, `node_modules/` y archivos web del export preset Android (`exclude_filter`) para mantener el APK limpio.
- **D-005 (2026-12-26)**: **Alcance inicial: Fases 0, 1 y 2 completas**. Se entregan los 11 documentos, la base Godot 4.7 válida con controles táctiles flotantes, y el núcleo de combate inicial (armas, proyectiles, 6 arquetipos enemigos, daño/estados, XP y subida de nivel).
- **D-006 (2026-12-26)**: **Disparo manual estricto por joystick derecho**. Se elimina todo autodisparo residual del arma del jugador. Arrastrar el joystick derecho apunta y dispara; soltarlo detiene el disparo de inmediato.
- **D-007 (2026-12-26)**: **Arquitectura híbrida SoA + `MultiMeshInstance2D` + `SpatialGrid2D` + Pools**. Elegida para escalar honestamente hacia pruebas de 100 a 10.000 entidades en Android gama media sin saturar el árbol de escenas con miles de nodos.
- **D-008 (2026-12-26)**: **Texturas y audio procedurales iniciales**. Se generan sprites nítidos y audio sintetizado por código en Godot para evitar errores de recursos binarios faltantes en compilaciones headless y permitir una primera APK funcional y ligera.
