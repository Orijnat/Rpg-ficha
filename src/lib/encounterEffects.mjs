function isExpiredByTime(effect, now) {
  const expiresAt = Date.parse(effect?.expiresAt);
  return effect?.durationType === "time" && Number.isFinite(expiresAt) && expiresAt <= now;
}

export function expireEncounterEffectsByTime(combatants = [], now = Date.now()) {
  if (!Array.isArray(combatants)) {
    return { combatants: [], expired: [] };
  }

  const expired = [];
  let changed = false;
  const updatedCombatants = combatants.map((combatant) => {
    const effects = Array.isArray(combatant?.timedEffects) ? combatant.timedEffects : [];
    const activeEffects = effects.filter((effect) => {
      if (!isExpiredByTime(effect, now)) return true;
      expired.push({
        combatantId: combatant.id,
        combatantName: combatant.name,
        effectName: effect.name || effect.conditionId || "Efeito",
      });
      changed = true;
      return false;
    });

    return activeEffects.length === effects.length
      ? combatant
      : { ...combatant, timedEffects: activeEffects };
  });

  return {
    combatants: changed ? updatedCombatants : combatants,
    expired,
  };
}

export function expireEncounterEffectsAtTurnEnd(
  combatants = [],
  activeCombatantId,
  turnSequence = 0,
  now = Date.now()
) {
  const timeResult = expireEncounterEffectsByTime(combatants, now);
  const expired = [...timeResult.expired];
  let changed = timeResult.expired.length > 0;

  const updatedCombatants = timeResult.combatants.map((combatant) => {
    if (combatant?.id !== activeCombatantId) return combatant;

    const effects = Array.isArray(combatant?.timedEffects) ? combatant.timedEffects : [];
    const activeEffects = [];
    let combatantChanged = false;

    for (const effect of effects) {
      const appliedAtTurn = Number(effect?.appliedAtTurnSequence);
      const remainingTurns = Number(effect?.remainingTurns);
      const shouldTick =
        effect?.durationType === "turns" &&
        Number.isInteger(turnSequence) &&
        Number.isInteger(appliedAtTurn) &&
        appliedAtTurn < turnSequence &&
        Number.isInteger(remainingTurns) &&
        remainingTurns > 0;

      if (!shouldTick) {
        activeEffects.push(effect);
        continue;
      }

      const nextRemainingTurns = remainingTurns - 1;
      combatantChanged = true;
      changed = true;

      if (nextRemainingTurns === 0) {
        expired.push({
          combatantId: combatant.id,
          combatantName: combatant.name,
          effectName: effect.name || effect.conditionId || "Efeito",
        });
      } else {
        activeEffects.push({ ...effect, remainingTurns: nextRemainingTurns });
      }
    }

    return combatantChanged
      ? { ...combatant, timedEffects: activeEffects }
      : combatant;
  });

  return {
    combatants: changed ? updatedCombatants : combatants,
    expired,
  };
}
