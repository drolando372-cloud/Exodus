# DECISIONS_LOG — EXODUS

- **D-001 (2026-12-25)**: Adaptación al entorno de ejecución web (React + TypeScript + Canvas 2D) conservando íntegramente las reglas de diseño del Documento Maestro de 6 partes para Godot 4.7 / Android. Las estructuras de datos (`src/game/data/catalog.ts`) y reglas puras (`combatMath.ts`, `expeditionRules.ts`) quedan desacopladas para facilitar una futura migración a `Resource` / GDScript en Godot 4.7.
- **D-002 (2026-12-25)**: Persistencia offline mediante `localStorage` versionado (`schemaVersion: 1`) con copia de respaldo (`exodus_save_v1_backup`), sin generación de recursos en segundo plano ni progreso automático con el juego cerrado.
- **D-003 (2026-12-25)**: Protección total del equipamiento equipado en caso de derrota. La pérdida al morir afecta únicamente al botín temporal no asegurado según el porcentaje de la dificultad seleccionada (`35%` Normal, `50%` Difícil, `65%` Pesadilla).
