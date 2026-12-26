# DEVELOPMENT_HANDOFF — EXODUS

## Cómo continuar el desarrollo
1. Ejecutar pruebas unitarias: `npx --yes tsx --test src/game/rules.test.ts`.
2. Verificar compilación y lint: `npm run build` y `npm run lint`.
3. Para portar a Godot 4.7 / Android:
   - Traducir `src/game/data/catalog.ts` a archivos `.tres` (`Resource`).
   - Traducir `src/game/combatMath.ts` y `src/game/expeditionRules.ts` a scripts GDScript sin dependencias de escena.
   - Sustituir `src/game/engine.ts` por escenas `CharacterBody2D` / `Area2D` con pooling de proyectiles y enemigos, y `MultiMeshInstance2D` si las hordas superan los límites de Android.
   - Reemplazar `localStorage` por escritura atómica `FileAccess` en `user://exodus_save_v1.json` + `.bak`.
