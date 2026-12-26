# GAME_DESIGN_DOCUMENT — EXODUS

## 1. Visión y ciclo principal
El operador despliega en instalaciones humanas abandonadas y planetas hostiles infestados por hordas alienígenas.

Ciclo oficial de 12 pasos:
1. Preparación de expedición en Base.
2. Selección de equipamiento (8 ranuras) y mascota.
3. Entrada a planeta / zona / dificultad.
4. Combate top-down manual contra hordas.
5. Cumplimiento de objetivos (bajas, muestras, nidos, jefe).
6. Recolección de orbes de experiencia.
7. Subida de nivel y elección de 1 entre 3 mejoras (activas, pasivas, evoluciones, sinergias).
8. Obtención de créditos, materiales y botín temporal.
9. Decisión táctica de continuar o extraer.
10. Extracción voluntaria para asegurar el botín temporal.
11. Muerte con pérdida parcial del botín temporal según dificultad (35% Normal, 50% Difícil, 65% Pesadilla).
12. Conservación íntegra del equipamiento equipado y progreso permanente.

## 2. Combate manual y controles móviles
- **Mitad izquierda**: Joystick flotante dinámico para movimiento en 360° con deslizamiento de origen si el pulgar excede el radio máximo.
- **Mitad derecha**: Joystick flotante dinámico para apuntado y **disparo manual continuo mientras el arrastre supera la zona muerta**. Soltar el dedo detiene el disparo de inmediato.
- **Arco ergonómico derecho**: Botones de habilidades activas y cambio rápido de arma accesibles sin soltar el pulgar derecho.
- **Disparador rápido izquierdo**: Acceso inmediato a la habilidad principal (Granada de plasma) usando la mano izquierda.
- **Escritorio (solo pruebas)**: `WASD`/flechas mover, ratón apuntar, clic izquierdo/espacio disparar, `Q`/`E`/`C` habilidades, `F` cambiar arma, `R` recargar, `Esc`/`P` pausa.

## 3. Sistemas migrados desde el prototipo React/Canvas
- **5 familias de armas**: Fusil de asalto VX-7, Escopeta táctica Breacher, Rifle de plasma Helio, Ametralladora pesada Bastión, Lanzador voltaico Arc-9.
- **5 tipos de daño**: Cinético, Energético, Eléctrico, Térmico, Biológico (debilidad ×1.25, resistencia ×0.80).
- **7 estados alterados**: Quemadura, Veneno, Ralentización, Electrocución, Aturdimiento, Vulnerabilidad, Infección (límite 4 acumulaciones por estado y 6 distintos).
- **6 arquetipos enemigos + élites**:
  - *Corredor*: Rápido, frágil, rodea en grupo.
  - *Tanque*: Lento, blindado, alto daño cuerpo a cuerpo.
  - *Acechador*: Emboscadas con embestida rápida telegráfica.
  - *Artillero*: Mantiene distancia y dispara proyectiles telegrafiados.
  - *Explosivo*: Se aproxima e inicia detonación en área con aviso previo.
  - *Volador*: Esquiva obstáculos y describe curvas orbitales.
- **2 jefes**: Coloso de la Colmena y Guardián del Núcleo (Fase 6).
- **20 habilidades (8 activas + 12 pasivas)**, sinergias por etiquetas y evoluciones con requisitos claros (p. ej. Dron de combate → Dron de asalto → Dron exterminador).
- **5 especializaciones**: Destructor, Superviviente, Ingeniero, Bioexterminador, Velocista.
- **8 ranuras de equipo y 5 rarezas**: Común, Poco común, Raro, Épico, Legendario.
- **5 mascotas**: Dron de ataque, Dron defensivo, Unidad médica, Rastreador, Organismo mutante.
- **5 materiales**: Aleación lunar, Biomasa, Núcleo energético, Cristal de evolución, ADN mutante.
- **3 planetas**: Luna, Marte, Némesis.
- **Dificultades**: Normal, Difícil y Pesadilla iniciales (Extinción y Apocalipsis previstas en Fase 6).

## 4. Identidad visual
- **Base**: Negro / grafito profundo (`#070A0F` / `#0C121A`).
- **Información**: Blanco frío (`#F1F5F9`).
- **Progresión / destacados**: Dorado (`#F59E0B`).
- **Cian táctico**: Movimiento, escudo y energía (`#38BDF8`).
- **Rojo alerta**: Peligro, enemigos agresivos y jefes (`#EF4444`).
- Rarezas diferenciadas: Común (gris), Poco común (verde), Raro (azul), Épico (púrpura), Legendario (dorado).
