import assert from "node:assert/strict";
import test from "node:test";
import {SOURCES} from "../scripts/floaters.mjs";
import {dsaArmorClass, dsaSpeed, dsaWounds, getPath, presetFor, PRESETS} from "../scripts/presets.mjs";
import {buildRows, formatMovement} from "../scripts/format.mjs";
import {activeFields, fieldsFor} from "../scripts/fields.mjs";
import {shortlistOf} from "../scripts/shortlists.mjs";

/*
 * The shapes follow the prepared actor data of the system dsa-41 (13.1.4 and newer versions, read on Foundry 13 and 14): system.base.resources.<vitality|endurance|astralEnergy|karmicEnergy> {value, max, min}, wounds are
 * effects flagged simpleWound or zoneWound (countWounds), creatures have system.naturalArmor, speed in
 * system.base.movement.speed {value, unit}.
 */

const env = {choiceName: (source, key) => `${source}:${key}`, effectsOf: () => [], barOf: () => null};
const field = id => PRESETS["dsa-41"].fields.find(f => f.id === id);
const read = (id, actor) => {
  const f = field(id);
  return f.read ? f.read({actor, token: {}, env}) : getPath(actor, f.path);
};

const hero = () => ({
  type: "character",
  system: {base: {resources: {vitality: {value: 40, max: 46, min: 0}, endurance: {value: 38, max: 38, min: 0},
    astralEnergy: {value: 0, max: 0, min: 0}, karmicEnergy: {value: 0, max: 0, min: 0}},
  movement: {speed: {value: 4, unit: "Schritt"}}, combatAttributes: {active: {baseInitiative: {value: 15}}}}},
  items: [{type: "armor", system: {equipped: true, armorClass: 3}}, {type: "armor", system: {equipped: false, armorClass: 5}}],
  effects: [{flags: {"dsa-41": {effectId: "simpleWound"}}}, {flags: {"dsa-41": {effectId: "zoneWound"}}}, {flags: {}}]
});
const mage = () => {
  const actor = hero();
  actor.system.base.resources.astralEnergy = {value: 20, max: 31, min: 0};
  return actor;
};

test("dsa-41 has its own preset and the system is the one checked", () => {
  assert.equal(presetFor("dsa-41").id, "dsa-41");
  assert.equal(SOURCES["dsa-41"].field, "lep");
  assert.ok(shortlistOf("dsa-41").length > 10);
});

test("life, endurance; astral and karmic energy only with a maximum above zero", () => {
  assert.deepEqual(read("lep", hero()), {value: 40, max: 46});
  assert.deepEqual(read("aup", hero()), {value: 38, max: 38});
  assert.equal(read("asp", hero()), null);
  assert.equal(read("kap", hero()), null);
  assert.deepEqual(read("asp", mage()), {value: 20, max: 31});
  assert.equal(field("asp").defaults.display, "number");
});

test("wounds: counted from the flags, nothing when unhurt", () => {
  assert.equal(dsaWounds({actor: hero()}), 2);
  assert.equal(dsaWounds({actor: {...hero(), effects: []}}), null);
  assert.equal(dsaWounds({actor: {countWounds: () => 3}}), 3);
  assert.equal(dsaWounds({actor: {countWounds: () => 0}}), null);
});

test("armor class: the system's own rule, else worn pieces plus natural armor", () => {
  assert.equal(dsaArmorClass({actor: hero()}), 3);
  const creature = {...hero(), items: [], system: {naturalArmor: 2}};
  assert.equal(dsaArmorClass({actor: creature}), 2);
  globalThis.game = {ruleset: {compute: (id, {character}) => {
    assert.deepEqual(id, {name: "armorClass", type: "computation"});
    return character.armorItems.reduce((s, i) => s + i.armorClass, 0) + 1;
  }}};
  try {
    const actor = {...hero(), snapshot: () => ({armorItems: [{name: "A", system: {armorClass: 2, zonedArmorClass: {}}}]})};
    assert.equal(dsaArmorClass({actor}), 3);
    // A rule that throws leaves the fallback
    globalThis.game = {ruleset: {compute: () => { throw new Error("broken"); }}};
    assert.equal(dsaArmorClass({actor}), 3);
  } finally {
    delete globalThis.game;
  }
});

test("armor class: the system's API when it has one, a broken one leaves the rest", () => {
  globalThis.game = {dsa41: {character: actor => ({armorClass: actor.type === "creature" ? 9 : 7})}};
  try {
    assert.equal(dsaArmorClass({actor: hero()}), 7);
    assert.equal(dsaArmorClass({actor: {...hero(), type: "creature"}}), 9);
    globalThis.game = {dsa41: {character: () => { throw new Error("broken"); }}};
    assert.equal(dsaArmorClass({actor: hero()}), 3);
  } finally {
    delete globalThis.game;
  }
});

test("speed in steps, initiative base off by default", () => {
  assert.deepEqual(dsaSpeed({actor: hero()}), [{type: "walk", value: 4, units: "Schritt"}]);
  assert.equal(formatMovement(dsaSpeed({actor: hero()}), t => t).text, "4 Schritt");
  assert.equal(dsaSpeed({actor: {system: {base: {movement: {speed: {value: 0}}}}}}), null);
  assert.equal(read("ini", hero()), 15);
  assert.equal(field("ini").defaults.enabled, false);
  assert.equal(field("gs").defaults.enabled, false);
});

test("speed: the unit is written in the language of the user", () => {
  globalThis.game = {i18n: {has: key => key === "STT.Unit.step", localize: () => "steps"}};
  try {
    assert.deepEqual(dsaSpeed({actor: hero()}), [{type: "walk", value: 4, units: "steps"}]);
  } finally {
    delete globalThis.game;
  }
});

test("the default tooltip of a hero: rows for the GM, no karmic energy without a maximum", () => {
  const actor = mage();
  const fields = activeFields(fieldsFor("dsa-41", {}), "character");
  assert.deepEqual(fields.map(f => f.id), ["name", "lep", "aup", "asp", "kap", "wounds", "rs", "effects"]);
  const rows = buildRows(fields, {viewer: {isGM: true, isOwner: true, disposition: 1},
    read: f => (f.read ? f.read({actor, token: {}, env}) : getPath(actor, f.path)), t: key => key.split(".").pop()}).rows;
  const byId = Object.fromEntries(rows.map(r => [r.id, r]));
  assert.ok(byId.lep && byId.aup && byId.asp && byId.wounds && byId.rs);
  assert.ok(!byId.kap, "no karmic energy");
  assert.equal(byId.rs.text, "3");
  assert.equal(byId.wounds.text, "2");
});

test("dsa-41: every field reads without error from an empty actor", () => {
  for ( const f of PRESETS["dsa-41"].fields ) {
    if ( f.read ) assert.doesNotThrow(() => f.read({actor: {system: {}}, token: {}, env}), f.id);
  }
  assert.equal(dsaArmorClass({actor: {system: {}}}), 0);
});
