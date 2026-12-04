import {
  formatSessionLogTime,
  getActiveEncounterSummary,
  getRecentBattleLogEntries,
} from "../sessionOverview.js";

let testsPassed = 0;
let testsFailed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✅ PASS: ${message}`);
    testsPassed++;
  } else {
    console.error(`  ❌ FAIL: ${message}`);
    testsFailed++;
  }
}

console.log("🧪 Resumo do encontro ativo da central da mesa");

assert(getActiveEncounterSummary(null) === null, "entrada não-array não produz encontro");
assert(getActiveEncounterSummary([{ ativo: false }]) === null, "encontros finalizados não aparecem como ativos");

const activeEncounter = {
  id: "encounter-1",
  nome: "Ruínas antigas",
  ativo: true,
  dadosExtras: {
    iniciativa: [
      { id: "pc-1", name: "Aria", initiative: 18 },
      { id: "npc-1", name: "Guardião", initiative: 12 },
    ],
    activeTurnIndex: "1",
    combatRound: "3",
  },
};
const summary = getActiveEncounterSummary([{ id: "old", ativo: false }, activeEncounter]);
assert(summary?.encounter === activeEncounter, "seleciona o encontro ativo entre os finalizados");
assert(summary?.currentTurn?.name === "Guardião", "resolve o combatente do turno atual");
assert(summary?.currentTurnIndex === 1 && summary?.round === 3, "converte turno e rodada numéricos em string");

const incompleteSummary = getActiveEncounterSummary([{ ativo: true, dadosExtras: { iniciativa: "inválida", activeTurnIndex: null, combatRound: 0 } }]);
assert(incompleteSummary?.combatants.length === 0, "ignora iniciativa em formato inválido");
assert(incompleteSummary?.currentTurn === null && incompleteSummary?.currentTurnIndex === -1, "não inventa turno quando o índice não existe");
assert(incompleteSummary?.round === 1, "usa a primeira rodada como padrão para dados inválidos");

const logEntries = [
  { id: "log-1", mensagem: "A primeira ação" },
  { id: "log-2", mensagem: "A segunda ação" },
  { id: "log-3", mensagem: "A terceira ação" },
];
const recentEntries = getRecentBattleLogEntries({ entradas: logEntries }, 2);
assert(recentEntries.length === 2, "limita o log à quantidade solicitada");
assert(recentEntries[0]?.id === "log-3", "exibe primeiro a ação mais recente");
assert(getRecentBattleLogEntries(null).length === 0, "trata resposta de log inválida como vazia");
assert(formatSessionLogTime("data inválida") === "", "não exibe horário inválido");

console.log(`\nResultado: ${testsPassed} passaram, ${testsFailed} falharam.`);
if (testsFailed > 0) process.exit(1);