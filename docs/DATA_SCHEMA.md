# DATA_SCHEMA — EXODUS (Persistencia local Godot 4.7)

- **Archivo principal**: `user://exodus_save_v1.json`
- **Copia de respaldo**: `user://exodus_save_v1.bak`
- **Versión de esquema**: `schema_version = 1`
- **Migración**: `SaveManager.validate_and_migrate(raw)` garantiza claves por defecto, tipos seguros y recuperación automática desde `.bak` si el archivo principal está corrupto o truncado.

## Estructura JSON (`schema_version: 1`)
```json
{
  "schema_version": 1,
  "created_at": "2026-12-26T00:00:00",
  "updated_at": "2026-12-26T00:00:00",
  "player_level": 1,
  "player_xp": 0,
  "credits": 350,
  "high_score": 0,
  "materials": {
    "aleacion_lunar": 22,
    "biomasa": 6,
    "nucleo_energetico": 4,
    "cristal_evolucion": 1,
    "adn_mutante": 0
  },
  "equipped_weapons": ["fusil_asalto", "escopeta"],
  "equipped_slots": {
    "arma_principal": "starter_fusil",
    "arma_secundaria": "starter_escopeta",
    "casco": "starter_casco",
    "armadura": "starter_armadura",
    "guantes": "starter_guantes",
    "botas": "starter_botas",
    "accesorio": "starter_accesorio",
    "nucleo": "starter_nucleo"
  },
  "inventory": [],
  "pets": [],
  "active_pet_id": "pet_dron_ataque",
  "specializations": {
    "destructor": 0,
    "superviviente": 0,
    "ingeniero": 0,
    "bioexterminador": 0,
    "velocista": 0
  },
  "specialization_points": 2,
  "selected_planet": "luna",
  "selected_zone": "luna_mina",
  "selected_difficulty": "normal",
  "stats": {
    "expeditions_started": 0,
    "extractions": 0,
    "deaths": 0,
    "enemies_killed": 0,
    "bosses_defeated": 0,
    "damage_dealt": 0,
    "time_survived_sec": 0.0
  },
  "settings": {
    "muted": false,
    "sfx_volume": 0.65,
    "joystick_deadzone": 0.16,
    "aim_assist": 0.15,
    "touch_mode": "auto",
    "show_perf_overlay": true,
    "camera_smoothing": 0.14
  }
}
```

## Separación temporal vs. permanente
- **Permanente**: `player_level`, `credits`, `materials`, `equipped_*`, `inventory`, `pets`, `specializations`, `stats`, `settings`, `high_score`.
- **Temporal (en expedición)**: `run_temp_credits`, `run_temp_materials`, `run_temp_items`, `run_abilities`. Solo se transfieren al guardado permanente al **extraer** (100%) o parcialmente al **morir** según `death_loot_loss_pct` de la dificultad.
