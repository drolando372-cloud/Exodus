class_name CombatMath
extends RefCounted
## Pure combat calculations for EXODUS (damage types, crits, defense mitigation, status stacks).


static func calculate_damage(
	base_damage: float,
	damage_type: String,
	attacker_stats: Dictionary,
	target_defense: float,
	target_weakness: String,
	target_resistance: String,
	is_elite: bool,
	is_vulnerable: bool
) -> Dictionary:
	var dmg: float = maxf(1.0, base_damage)

	if damage_type == "energetico" or damage_type == "electrico" or damage_type == "termico":
		dmg *= 1.0 + float(attacker_stats.get("energy_damage", 0.0))
	elif damage_type == "biologico":
		dmg *= 1.0 + float(attacker_stats.get("bio_damage", 0.0))

	if is_elite:
		dmg *= 1.0 + float(attacker_stats.get("elite_damage", 0.0))

	var effectiveness: String = "neutral"
	if target_weakness != "" and target_weakness == damage_type:
		dmg *= 1.25
		effectiveness = "weak"
	elif target_resistance != "" and target_resistance == damage_type:
		dmg *= 0.80
		effectiveness = "resist"

	if is_vulnerable:
		dmg *= 1.22

	var is_crit: bool = randf() < float(attacker_stats.get("crit_chance", 0.10))
	if is_crit:
		dmg *= float(attacker_stats.get("crit_damage", 1.65))

	var mitigation: float = target_defense / (target_defense + 85.0)
	dmg *= 1.0 - mitigation

	return {
		"amount": maxi(1, int(round(dmg))),
		"is_crit": is_crit,
		"effectiveness": effectiveness,
	}


static func get_status_code(status_name: String) -> int:
	match status_name:
		"quemadura": return 1
		"veneno": return 2
		"ralentizacion": return 3
		"electrocucion": return 4
		"aturdimiento": return 5
		"vulnerabilidad": return 6
		"infeccion": return 7
		_: return 0
