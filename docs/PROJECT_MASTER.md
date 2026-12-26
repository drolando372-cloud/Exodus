# PROJECT_MASTER — EXODUS (Godot 4.7 Nativo / Android)

## Identidad del proyecto
- **Nombre**: EXODUS
- **Género**: Action RPG / Survivor Roguelite top-down de ciencia ficción militar
- **Motor y lenguaje**: Godot 4.7 (`Mobile` renderer) + GDScript con tipado estricto
- **Plataforma inicial**: Android (orientación horizontal `Sensor Landscape`, modo inmersivo)
- **Conectividad**: 100% offline, sin farmeo en segundo plano ni progreso sin jugar
- **Objetivo técnico principal**: Combate manual táctil exigente y arquitectura de hordas masivas escalable de 100 a 10.000 entidades con métricas reales en dispositivo.

## Principios irrenunciables
1. **Disparo manual estricto**: El arma del operador dispara **únicamente** mientras el jugador arrastra el joystick derecho (o pulsa disparo en escritorio para pruebas). Prohibido el autodisparo permanente.
2. **Arquitectura híbrida orientada a datos**: Sin un nodo `CharacterBody2D`/`Area2D` pesado por enemigo. Pools contiguos SoA (`Packed*Array`) + `SpatialGrid2D` + `MultiMeshInstance2D` + IA escalonada por LOD.
3. **Dificultad justa**: Morir es normal y consecuencia de malas decisiones, nunca de ataques inevitables sin aviso.
4. **Progresión gradual y economía controlada**: Rarezas y costes centralizados en `GameConfig`. El equipamiento equipado **nunca** se pierde al morir; solo un porcentaje configurable del botín temporal.
5. **Honestidad de verificación**: No se declara una APK funcional ni soporte real de 10.000 enemigos sin compilación y pruebas verificables en Android real.

## Estado actual de fases
- **Fase 0 — Auditoría y documentación**: Completada (11 documentos oficiales creados en `docs/`).
- **Fase 1 — Base Godot 4.7**: Implementada en estructura y scripts (pendiente de ejecución/compilación en Godot 4.7 / GitHub Actions).
- **Fase 2 — Combate inicial**: Implementada (pendiente de prueba en Godot 4.7 / Android real).
- **Fases 3 a 7**: Planificadas en `DEVELOPMENT_ROADMAP.md`.
