import assert from "node:assert/strict";
import test from "node:test";
import {cleanCombined, insertValue, isCombined, singleValue, splitCombined} from "../scripts/combined.mjs";
import {customDefinition, fieldsFor, sanitizeCustom, toStored} from "../scripts/fields.mjs";
import {buildRows, describable, formatValue} from "../scripts/format.mjs";
import {buildExport, parseImport, planImport} from "../scripts/transfer.mjs";

const t = key => ({"STT.Value.yes": "Yes"})[key] ?? key;
const raw = {id: "custom-def001", label: "Defense", path: "{system.def.front} ({system.def.rear})", format: "combined"};

/** What the tooltip shows for a text on an actor. */
const show = (path, system, {token = {}, preset = "generic", env = {}} = {}) => {
  const field = customDefinition(sanitizeCustom({...raw, path}), preset);
  return formatValue({...field, config: field.defaults}, field.read({actor: {system}, token, env}), "exact", t);
};

test("two values share one text", () => {
  assert.deepEqual(show(raw.path, {def: {front: 16, rear: 12}}), {kind: "text", text: "16 (12)", nowrap: true});
  assert.equal(show("{system.a}/{system.b}/{system.c}", {a: 1, b: 2, c: 3}).text, "1/2/3");
  assert.equal(show("AC {system.a}, {system.a} again", {a: 15}).text, "AC 15, 15 again");
});

test("zero is a value, a missing one is a dash, without any value there is no row", () => {
  assert.equal(show(raw.path, {def: {front: 0, rear: 0}}).text, "0 (0)");
  assert.equal(show(raw.path, {def: {front: 16}}).text, "16 (-)");
  assert.equal(show(raw.path, {def: {front: 16, rear: ""}}).text, "16 (-)");
  assert.equal(show(raw.path, {def: {front: null}}), null);
  assert.equal(show(raw.path, {}), null);
});

test("each value reads like in a field of its own", () => {
  assert.equal(show("{system.hp}, {system.tags}, {system.shield}", {hp: {value: 20, max: 24}, tags: new Set(["a", "b"]), shield: true}).text,
    "20 / 24, a, b, Yes");
  assert.equal(show("{system.odd} {system.a}", {odd: {deep: 1}, a: Infinity}).text, "- ∞");
  // The shortlist of the preset knows the names of keys and which numbers carry a sign
  const env = {choiceName: (source, key) => `${source}:${key}`};
  const size = show("{system.traits.size} {system.a}", {traits: {size: "med"}, a: 3}, {preset: "dnd5e", env}).text;
  assert.match(size, /^.+:med 3$/);
  const init = show("{system.attributes.init.total}", {attributes: {init: {total: 3}}}, {preset: "dnd5e"}).text;
  assert.equal(init, "+3");
});

test("paths in the brackets: actor. is left out, token. reads the token, spaces do not count", () => {
  assert.equal(cleanCombined(" { actor.system.a }  ({token.elevation}) "), "{system.a} ({token.elevation})");
  assert.equal(show("{actor.system.a} ({ token.elevation })", {a: 5}, {token: {elevation: 10}}).text, "5 (10)");
});

test("a bracket without its partner, an empty one or a text without a value cannot be used", () => {
  for ( const bad of ["{system.a", "system.a}", "{system.a} (", "{}", "{ } x", "{{system.a}}", "{system.a b}", "", "  ", "a b", "system.a", null, `{system.a}${"x".repeat(300)}`] ) {
    const ok = bad === "{system.a} (";
    assert.equal(cleanCombined(bad) !== null, ok, String(bad));
    assert.equal(sanitizeCustom({...raw, path: bad}) !== null, ok, String(bad));
  }
  assert.equal(splitCombined("just text"), null);
});

test("the format follows the brackets", () => {
  assert.deepEqual(sanitizeCustom({...raw, format: "number"}), raw);
  assert.deepEqual(sanitizeCustom({...raw, path: "system.a", format: "number"}), {...raw, path: "system.a", format: "number"});
  assert.equal(sanitizeCustom({...raw, path: "system.a (b)", format: "text"}), null);
  assert.ok(isCombined("{") && !isCombined("system.a"));
  assert.equal(singleValue("{system.a}"), "system.a");
  assert.equal(singleValue("{system.a} m"), null);
  assert.equal(singleValue("system.a"), null);
});

test("the picker puts a value where the cursor is, never into another one", () => {
  assert.deepEqual(insertValue("", 0, "system.a"), {text: "{system.a}", cursor: 10});
  assert.deepEqual(insertValue("{system.a} (", 12, "system.b"), {text: "{system.a} ({system.b}", cursor: 22});
  assert.deepEqual(insertValue("{system.a} ()", 12, "system.b"), {text: "{system.a} ({system.b})", cursor: 22});
  assert.equal(insertValue("{system.a}", null, "system.b").text, "{system.a} {system.b}");
  assert.equal(insertValue("{system.a}", 4, "system.b").text, "{system.a} {system.b}");
  assert.equal(insertValue("{system.a}", 0, "system.b").text, "{system.b}{system.a}");
});

test("a bracket that is already open takes the picked value", () => {
  assert.deepEqual(insertValue("GP {", 4, "system.gp"), {text: "GP {system.gp}", cursor: 14});
  assert.deepEqual(insertValue("{system.a} ({})", 13, "system.b"), {text: "{system.a} ({system.b})", cursor: 22});
  assert.equal(insertValue("{system.cur", 11, "system.gp").text, "{system.gp}");
  assert.equal(insertValue("{ } m", 2, "system.gp").text, "{system.gp} m");
  assert.equal(insertValue("{system.a}{", 11, "system.b").text, "{system.a} {system.b}");
  assert.equal(insertValue("{ ({system.a})", 1, "system.b").text, "{system.b} ({system.a})");
  assert.equal(insertValue("{system.a (", 11, "system.b").text, "{system.a ({system.b}", "nothing typed gets lost");
});

test("a long text may break, a short one stays on one line", () => {
  assert.equal(show("{system.a}", {a: "x".repeat(40)}).nowrap, true);
  assert.equal(show("{system.a}", {a: "x".repeat(41)}).nowrap, false);
});

test("a field with several values keeps its text in the settings, in a file and after an import", () => {
  const fields = fieldsFor("generic", {generic: {custom: [raw]}});
  const field = fields.find(f => f.custom);
  assert.equal(field.type, "combined");
  assert.equal(describable(field), false);
  assert.deepEqual(toStored(fields).custom, [raw]);
  const file = JSON.stringify(buildExport({presetId: "generic", systemId: "generic", fields}));
  const parsed = parseImport(file);
  assert.deepEqual([parsed.custom, parsed.dropped], [[raw], 0]);
  const again = planImport({systemId: "generic", presetId: "generic", current: fields, imported: parsed, mode: "merge"});
  assert.deepEqual(again.changes, []);
  const fresh = planImport({systemId: "generic", presetId: "generic", current: fieldsFor("generic", {}), imported: parsed, mode: "merge"});
  assert.equal(fresh.fields.find(f => f.custom).path, raw.path);
});

test("the row of the tooltip follows the audience of the field", () => {
  const [field] = fieldsFor("generic", {generic: {custom: [raw]}}).filter(f => f.custom);
  const read = f => f.read({actor: {system: {def: {front: 16, rear: 12}}}, token: {}, env: {}});
  const rows = viewer => buildRows([field], {viewer, read, t}).rows;
  assert.deepEqual(rows({isGM: true, isOwner: false, disposition: 1}).map(r => [r.label, r.text]), [["Defense", "16 (12)"]]);
  assert.deepEqual(rows({isGM: false, isOwner: false, disposition: -1}), []);
});
