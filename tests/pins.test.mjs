import test from "node:test";
import assert from "node:assert/strict";
import {MAX_PINS, pinFeature, pinTarget, prunePins, togglePin} from "../scripts/pins.mjs";

test("the pointer's token wins over the shown tooltips", () => {
  assert.equal(pinTarget({canvasHover: "a", hovered: "b", tracker: "c"}), "a");
  assert.equal(pinTarget({hovered: "b", tracker: "c"}), "b");
  assert.equal(pinTarget({tracker: "c"}), "c");
  assert.equal(pinTarget({}), null);
  assert.equal(pinTarget(), null);
});

test("the key pins, and unpins a pinned token", () => {
  let result = togglePin([], "a");
  assert.deepEqual(result, {ids: ["a"], action: "pinned"});
  result = togglePin(result.ids, "b");
  assert.deepEqual(result.ids, ["a", "b"]);
  result = togglePin(result.ids, "a");
  assert.deepEqual(result, {ids: ["b"], action: "unpinned"});
});

test("no token, no change; the limit holds", () => {
  assert.deepEqual(togglePin(["a"], null), {ids: ["a"], action: "none"});
  const full = Array.from({length: MAX_PINS}, (_, i) => `t${i}`);
  assert.equal(togglePin(full, "new").action, "full");
  assert.equal(togglePin(full, "new").ids.length, MAX_PINS);
  assert.equal(togglePin(full, "t3").action, "unpinned");
});

test("the input list is never changed", () => {
  const ids = ["a"];
  togglePin(ids, "b");
  togglePin(ids, "a");
  assert.deepEqual(ids, ["a"]);
});

test("pins of tokens that are gone drop out", () => {
  assert.deepEqual(prunePins(["a", "b", "c"], id => id !== "b"), ["a", "c"]);
});

test("usage: first pin and several at once", () => {
  assert.equal(pinFeature("pinned", 1), "tooltipPinned");
  assert.equal(pinFeature("pinned", 2), "pinsSeveral");
  assert.equal(pinFeature("unpinned", 1), null);
  assert.equal(pinFeature("full", 12), null);
});
