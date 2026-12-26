# BUGS_AND_TESTS — EXODUS

## Verificaciones ejecutadas en este entorno
| Fecha | Prueba | Resultado | Notas |
|---|---|---|---|
| 2026-12-26 | `src/game/rules.test.ts` (referencia matemática) | 9/9 PASS | Fórmulas de daño, estados, estadísticas, botín y guardado de referencia |
| 2026-12-26 | Auditoría estática de `project.godot`, `.tscn`, `.gd` y `res://` | Registrada tras completar Fase 2 | Se ejecuta en la verificación final del turno |

## Pruebas pendientes en entorno Godot 4.7 / Android real (NO ejecutadas aquí)
Este entorno no dispone del binario de Godot 4.7 ni de dispositivo Android físico. Por tanto, los siguientes resultados están **PENDIENTES** y no deben asumirse aprobados:
- Importación headless real: `godot --headless --path . --import --quit` (incluida en GitHub Actions).
- Exportación APK real: `godot --headless --path . --export-debug "Android" build/android/exodus.apk`.
- Instalación y ejecución en Android gama media (orientación horizontal, modo inmersivo sin barra de 3 botones).
- Prueba multitáctil real: mover con joystick izquierdo + disparar con joystick derecho + pulsar Granada/Pulso/Escudo simultáneamente.
- Prueba de cierre inesperado y recuperación de `user://exodus_save_v1.json` / `.bak`.

## Plan de pruebas de hordas masivas (Benchmark Fase 3+)
Métricas a capturar en dispositivo real para cada nivel:
- FPS medio y 1% low
- Tiempo de CPU / IA (ms) y tiempo de renderizado (ms)
- Memoria (MB) y crecimiento en 60 segundos
- Conteo exacto separado: **Registrados · Activos · Simulados · Visibles · IA completa · Proyectiles · Colisiones**

| Nivel | Entidades simultáneas | Estado actual |
|---|---|---|
| Nivel 1 | 100 | Pendiente de ejecución en dispositivo Android |
| Nivel 2 | 250 | Pendiente de ejecución en dispositivo Android |
| Nivel 3 | 500 | Pendiente de ejecución en dispositivo Android |
| Nivel 4 | 1.000 | Pendiente de ejecución en dispositivo Android |
| Nivel 5 | 2.500 | Pendiente de ejecución en dispositivo Android |
| Nivel 6 | 5.000 | Pendiente de ejecución en dispositivo Android |
| Nivel 7 | 10.000 | Pendiente de ejecución en dispositivo Android |

## Problemas conocidos / riesgos abiertos
- **Audio procedural en Android**: `AudioStreamGenerator` puede requerir ajuste de `buffer_length` en gama baja si aparece crackling; verificar en dispositivo real.
- **Descarga de Godot 4.7 en CI**: El workflow usa `4.7-stable`; validar en GitHub Actions que el release y las plantillas estén disponibles y coincidan exactamente.
- **Sin nodos `NavigationAgent2D` para la horda**: Los enemigos evaden obstáculos simples por empuje circular; para mapas complejos (Fase 4–6) se evaluará un flow field en cuadrícula.
