# CURRENT_STATE — EXODUS

## Plataforma de esta compilación
- **Entorno actual**: Aplicación web interactiva (React + TypeScript + Vite + Canvas 2D + Web Audio + `localStorage` versionado).
- **Nota importante**: Este entorno no ejecuta Godot 4.7 ni exporta APK nativo de Android. Todos los sistemas de juego, datos, progresión y reglas aprobados en el Documento Maestro (Partes 1 a 6) han sido implementados como un videojuego jugable real en el navegador, con soporte tanto de escritorio (WASD + ratón) como de doble joystick virtual táctil para orientación horizontal.

## Módulos implementados
- Catálogo configurable (`src/game/data/catalog.ts`): 5 familias de armas, 20 habilidades (8 activas, 12 pasivas), evoluciones, sinergias, 6 arquetipos enemigos + élites, 2 jefes (`Coloso de la Colmena` y `Guardián del Núcleo`), 3 planetas (`Luna`, `Marte`, `Némesis`), 3 dificultades (`Normal`, `Difícil`, `Pesadilla`), 5 rarezas, 8 ranuras de equipo, 5 materiales, recetas, mascotas, especializaciones y misiones.
- Combate y daño centralizado (`src/game/combatMath.ts`).
- Horde Director, objetivos, extracción, cálculo de pérdida al morir y selección coherente de mejoras (`src/game/expeditionRules.ts`).
- Motor de simulación 2D Canvas con pooling de proyectiles y partículas, IA escalonada, hitstop, trauma de cámara y minimapa táctico (`src/game/engine.ts`).
- Guardado seguro versionado con copia de respaldo (`src/game/saveManager.ts`).
- Audio procedural Web Audio (`src/game/audio.ts`).
- Interfaz completa (`TitleScreen`, `GameHud`, `LevelUpModal`, `PauseModal`, `ResultsModal`, `BaseHub`).
- Pruebas unitarias (`src/game/rules.test.ts`).
