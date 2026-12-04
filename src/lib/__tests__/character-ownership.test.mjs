import assert from "node:assert/strict";
import test from "node:test";
import { isCharacterOwnedBy } from "../characterOwnership.js";

test("recognizes the master's own character when API IDs use different primitive types", () => {
  assert.equal(isCharacterOwnedBy({ userId: 42 }, { id: "42" }), true);
});

test("does not treat another user's character as owned by the master", () => {
  assert.equal(isCharacterOwnedBy({ userId: "player-7" }, { id: "master-2" }), false);
});

test("does not treat a character without an owner as the user's own", () => {
  assert.equal(isCharacterOwnedBy({ id: 8 }, { id: 8 }), false);
});