import test from "node:test";
import assert from "node:assert/strict";
import {
  filterCampaignNotes,
  filterCampaignSessions,
  getNoteTemplate,
  getSessionTemplate,
} from "../campaignTools.js";

test("busca contextual de campanha", async (t) => {
  await t.test("busca notas por conteúdo sem diferenciar acentos ou caixa", () => {
    const notes = [
      { id: "pista", titulo: "A pista do Coração", conteudo: "Encontrada na torre" },
      { id: "segredo", titulo: "Outro registro", conteudo: "A chave está enterrada" },
    ];

    assert.deepEqual(filterCampaignNotes(notes, "CORACAO"), [notes[0]]);
    assert.deepEqual(filterCampaignNotes(notes, "torre"), [notes[0]]);
  });

  await t.test("busca sessões em cenas, objetivos e registros da linha do tempo", () => {
    const sessions = [
      {
        id: "sessao-1",
        titulo: "A jornada",
        cenas: [{ titulo: "A ponte antiga", descricao: "Uma travessia perigosa" }],
        objetivos: [{ descricao: "Encontrar o mapa" }],
        dadosExtras: { registro: [{ evento: "O grupo salvou a aldeia" }] },
      },
      { id: "sessao-2", titulo: "O retorno", cenas: [], objetivos: [] },
    ];

    assert.deepEqual(filterCampaignSessions(sessions, "ponte"), [sessions[0]]);
    assert.deepEqual(filterCampaignSessions(sessions, "aldeia"), [sessions[0]]);
    assert.deepEqual(filterCampaignSessions(sessions, "retorno"), [sessions[1]]);
  });

  await t.test("termos vazios preservam registros e entradas inválidas são seguras", () => {
    const notes = [{ id: "nota" }];
    assert.deepEqual(filterCampaignNotes(notes, "  "), notes);
    assert.deepEqual(filterCampaignSessions(null, "aventura"), []);
  });
});

test("modelos internos são independentes entre usos", async (t) => {
  await t.test("modelo de nota define visibilidade inicial e retorna null para chave inválida", () => {
    assert.equal(getNoteTemplate("player-clue").privada, false);
    assert.equal(getNoteTemplate("master-secret").privada, true);
    assert.equal(getNoteTemplate("missing"), null);
  });

  await t.test("modelo de sessão não compartilha cenas mutáveis entre formulários", () => {
    const first = getSessionTemplate("investigation");
    first.cenas[0].titulo = "Cena alterada";

    const second = getSessionTemplate("investigation");
    assert.equal(second.cenas[0].titulo, "Apresentação do mistério");
    assert.equal(second.objetivos.length, 2);
    assert.equal(getSessionTemplate("missing"), null);
  });
});