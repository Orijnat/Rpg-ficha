export function getActiveEncounterSummary(encounters) {
  const activeEncounter = Array.isArray(encounters)
    ? encounters.find((encounter) => encounter?.ativo) || null
    : null;

  if (!activeEncounter) return null;

  const extras = activeEncounter.dadosExtras || {};
  const combatants = Array.isArray(extras.iniciativa) ? extras.iniciativa : [];
  const rawTurnIndex = extras.activeTurnIndex;
  const turnIndex = rawTurnIndex === null || rawTurnIndex === undefined || rawTurnIndex === ""
    ? -1
    : Number(rawTurnIndex);
  const round = Number(extras.combatRound);
  const currentTurnIndex = Number.isInteger(turnIndex) && turnIndex >= 0 && turnIndex < combatants.length
    ? turnIndex
    : -1;

  return {
    encounter: activeEncounter,
    combatants,
    currentTurnIndex,
    currentTurn: currentTurnIndex >= 0 ? combatants[currentTurnIndex] : null,
    round: Number.isInteger(round) && round > 0 ? round : 1,
  };
}

export function getRecentBattleLogEntries(logResponse, limit = 8) {
  const entries = Array.isArray(logResponse?.entradas) ? logResponse.entradas : [];
  const safeLimit = Number.isInteger(limit) && limit > 0 ? limit : 8;
  return entries.slice(-safeLimit).reverse();
}

export function formatSessionLogTime(timestamp) {
  if (!timestamp) return "";
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}