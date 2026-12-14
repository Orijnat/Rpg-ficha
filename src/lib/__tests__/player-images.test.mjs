import test from "node:test";
import assert from "node:assert/strict";
import {
  getPlayerImageFileError,
  MAX_PLAYER_IMAGE_SIZE,
  normalizePlayerImageUrl,
} from "../playerImages.mjs";

test("Validação de imagens pessoais", async (t) => {
  await t.test("aceita URLs HTTP(S) e rejeita protocolos inseguros ou credenciais", () => {
    assert.equal(normalizePlayerImageUrl("https://images.example.test/portrait.png"), "https://images.example.test/portrait.png");
    assert.equal(normalizePlayerImageUrl("http://images.example.test/portrait.jpg"), "http://images.example.test/portrait.jpg");
    assert.equal(normalizePlayerImageUrl("javascript:alert(1)"), "");
    assert.equal(normalizePlayerImageUrl("data:image/png;base64,abc"), "");
    assert.equal(normalizePlayerImageUrl("https://user:pass@example.test/image.png"), "");
    assert.equal(normalizePlayerImageUrl(`https://example.test/${"a".repeat(2050)}`), "");
  });

  await t.test("aceita tipos e extensões de imagem compatíveis", () => {
    for (const [type, name] of [
      ["image/png", "portrait.png"],
      ["image/jpeg", "portrait.jpg"],
      ["image/jpeg", "portrait.jpeg"],
      ["image/gif", "portrait.gif"],
      ["image/webp", "portrait.webp"],
    ]) {
      assert.equal(getPlayerImageFileError({ type, name, size: 1024 }), "");
    }
  });

  await t.test("rejeita MIME/extensão incompatíveis, tipos não suportados e arquivos acima de 5 MB", () => {
    assert.notEqual(getPlayerImageFileError({ type: "image/png", name: "portrait.jpg", size: 1024 }), "");
    assert.notEqual(getPlayerImageFileError({ type: "image/svg+xml", name: "portrait.svg", size: 1024 }), "");
    assert.notEqual(getPlayerImageFileError({ type: "image/png", name: "portrait.png", size: MAX_PLAYER_IMAGE_SIZE + 1 }), "");
    assert.notEqual(getPlayerImageFileError({ type: "image/png", name: "portrait.png", size: 0 }), "");
  });
});
