import assert from "node:assert/strict";
import test from "node:test";
import { formatCampaignNote, parseCampaignNote } from "../noteDocument.js";

test("wraps selected text in Markdown formatting and returns its new selection", () => {
  assert.deepEqual(formatCampaignNote("A note", 2, 6, "bold"), {
    value: "A **note**",
    selectionStart: 4,
    selectionEnd: 8,
  });
});

test("inserts a placeholder when formatting without a selection", () => {
  assert.deepEqual(formatCampaignNote("", 0, 0, "italic"), {
    value: "*texto em itálico*",
    selectionStart: 1,
    selectionEnd: 17,
  });
});

test("adds list markers to every selected line without losing the rest", () => {
  assert.deepEqual(formatCampaignNote("Antes\nUm\nDois\nDepois", 6, 13, "bullet"), {
    value: "Antes\n- Um\n- Dois\nDepois",
    selectionStart: 8,
    selectionEnd: 17,
  });
});

test("parses headings, paragraphs, lists, quotes, dividers and code blocks", () => {
  assert.deepEqual(parseCampaignNote("# Capítulo\n\nTexto **importante**\ncontinua\n\n- Pista\n- [x] Resolvido\n\n> Sussurro\n\n---\n\n```txt\nsegredo\n```"), [
    { type: "heading", level: 1, content: "Capítulo" },
    { type: "paragraph", lines: ["Texto **importante**", "continua"] },
    {
      type: "list",
      ordered: false,
      items: [
        { content: "Pista", checked: null },
        { content: "Resolvido", checked: true },
      ],
    },
    { type: "quote", lines: ["Sussurro"] },
    { type: "divider" },
    { type: "code", content: "segredo" },
  ]);
});

test("keeps raw HTML as text instead of treating it as markup", () => {
  assert.deepEqual(parseCampaignNote("<script>alert('x')</script>"), [
    { type: "paragraph", lines: ["<script>alert('x')</script>"] },
  ]);
});