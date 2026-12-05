import assert from "node:assert/strict";
import test from "node:test";
import {SOURCES, __test__ as floaters} from "../scripts/floaters.mjs";
import {getPath, pf1ArmorClass, pf1Cmd, pf1Senses, pf1Speeds, presetFor, PRESETS} from "../scripts/presets.mjs";
import {buildRows, formatCr, formatDefenses, formatMovement} from "../scripts/format.mjs";
import {activeFields, fieldsFor} from "../scripts/fields.mjs";
import {TESTED_VERSIONS} from "../scripts/config.mjs";

/*
 * The shapes follow the prepared actor data of Pathfinder 1e 11.11 (template.json and the creatures of its basic
 * monsters compendium, read in a Foundry 13.351 world): totals in system.attributes.ac.<normal|touch|flatFooted>.total,
 * system.attributes.cmd.total and .flatFootedTotal, system.attributes.speed.<mode>.total in feet with
 * fly.maneuverability, system.traits.senses.<key>.total, system.details.cr.total (1/3 kept as 0.3375).
 */

const env = {choiceName: (source, key) => `${source}:${key}`, effectsOf: () => [], barOf: () => null};
const field = id => PRESETS.pf1.fields.find(f => f.id === id);
const read = (id, actor) => {
  const f = field(id);
  return f.read ? f.read({actor, token: {}, env}) : getPath(actor, f.path);
};

/** A goblin of the basic monsters, prepared: AC 16, touch 13, flat-footed 14, fly added for the test. */
const goblin = () => ({
  type: "npc",
  system: {
    attributes: {
      hp: {value: 6, max: 6, temp: 0, nonlethal: 0},
      ac: {normal: {total: 16}, touch: {total: 13}, flatFooted: {total: 14}, stopped: {total: 13}},
      cmd: {total: 12, flatFootedTotal: 10},
      speed: {land: {base: 30, total: 30}, climb: {base: 0, total: 0}, swim: {base: 20, total: 20}, burrow: {base: 0, total: 0},
        fly: {base: 0, total: 0, maneuverability: "average"}},
      savingThrows: {fort: {total: 3}, ref: {total: 2}, will: {total: -1}}
    },
    skills: {per: {mod: -1}},
    traits: {senses: {dv: {value: 60, total: 60}, ll: {multiplier: {dim: 2, bright: 2}}, bs: {value: 0, total: 0},
      bse: {value: 0, total: 0}, ts: {value: 0, total: 0}, tr: {value: 0, total: 0}, ls: {value: 0, total: 0},
      sc: {value: 0, total: 0}, custom: ""}},
    details: {cr: {base: 0.3375, total: 0.3375}, level: {value: 1}}
  }
});

test("pf1 has its own preset with the tested system version", () => {
  assert.equal(presetFor("pf1").id, "pf1");
  assert.equal(TESTED_VERSIONS.pf1, "11.11");
});

test("pf1: armor class with touch and flat-footed on one line, the way a stat block lists it", () => {
  const actor = goblin();
  assert.deepEqual(pf1ArmorClass({actor}), [{type: "normal", value: 16}, {type: "touch", value: 13}, {type: "flatFooted", value: 14}]);
  const labels = {touch: "touch", flatFooted: "flat-footed"};
  assert.deepEqual(formatDefenses(pf1ArmorClass({actor}), t => labels[t]), {kind: "text", text: "16, touch 13, flat-footed 14", nowrap: true});
  assert.deepEqual(pf1Cmd({actor}), [{type: "normal", value: 12}, {type: "flatFooted", value: 10}]);
  const short = {"short.touch": "T", "short.flatFooted": "FF"};
  assert.deepEqual(formatDefenses(pf1ArmorClass({actor}), t => short[t], "short"), {kind: "text", text: "16 (T 13, FF 14)", nowrap: true});
  assert.equal(formatDefenses(pf1Cmd({actor}), t => short[t], "short").text, "12 (FF 10)");
  assert.equal(formatDefenses([{type: "normal", value: 9}], t => t, "short").text, "9");
  // Only the normal value: a plain number that may wrap like any other
  assert.deepEqual(formatDefenses([{type: "normal", value: 9}], t => t), {kind: "text", text: "9", nowrap: false});
  // No normal total, no line (a trap or a haunt)
  assert.equal(pf1ArmorClass({actor: {system: {attributes: {ac: {touch: {total: 10}}}}}}), null);
  assert.equal(pf1ArmorClass({actor: {system: {}}}), null);
});

test("pf1: every speed the creature has on one line, modes of 0 left out, flying with its maneuverability", () => {
  const actor = goblin();
  assert.deepEqual(pf1Speeds({actor}), [{type: "walk", value: 30, units: "ft"}, {type: "swim", value: 20, units: "ft"}]);
  actor.system.attributes.speed.fly.total = 60;
  actor.system.attributes.speed.fly.maneuverability = "good";
  const speeds = pf1Speeds({actor});
  assert.deepEqual(speeds[1], {type: "fly", value: 60, units: "ft", maneuver: "good"});
  const names = {fly: "fly", swim: "swim", "maneuver.good": "good"};
  assert.equal(formatMovement(speeds, key => names[key] ?? key).text, "30 ft, fly 60 ft (good), swim 20 ft");
  assert.equal(pf1Speeds({actor: {system: {attributes: {speed: {land: {total: 0}}}}}}), null);
});

test("pf1: distances follow the units of the world when the system converts them", () => {
  globalThis.pf1 = {utils: {convertDistance: feet => [feet * 0.3, "m"]}};
  try {
    assert.deepEqual(pf1Speeds({actor: goblin()})[0], {type: "walk", value: 9, units: "m"});
    assert.deepEqual(pf1Senses({actor: goblin()})[0], {type: "darkvision", value: 18, units: "m"});
  } finally {
    delete globalThis.pf1;
  }
});

test("pf1: senses with a range, low-light vision by name only", () => {
  const actor = goblin();
  assert.deepEqual(pf1Senses({actor}), [{type: "darkvision", value: 60, units: "ft"}]);
  actor.system.traits.senses.ll.enabled = true;
  actor.system.traits.senses.sc.total = 30;
  const senses = pf1Senses({actor});
  assert.deepEqual(senses.map(s => s.type), ["darkvision", "lowLight", "scent"]);
  assert.equal(formatMovement(senses, key => ({darkvision: "darkvision", lowLight: "low-light vision", scent: "scent"})[key]).text,
    "darkvision 60 ft, low-light vision, scent 30 ft");
});

test("pf1: challenge ratings of a third and a sixth read as fractions", () => {
  assert.equal(formatCr(0.3375), "1/3");
  assert.equal(formatCr(0.1625), "1/6");
  assert.equal(formatCr(1 / 3), "1/3");
  assert.equal(formatCr(0.5), "1/2");
  assert.equal(formatCr(3), "3");
  assert.equal(read("cr", goblin()), 0.3375);
  assert.equal(read("level", goblin()), 1);
});

test("pf1: hit points, temporary and nonlethal damage only when there is some", () => {
  const actor = goblin();
  assert.deepEqual(read("hp", actor), {value: 6, max: 6});
  assert.equal(read("tempHp", actor), null);
  assert.equal(read("nonlethal", actor), null);
  actor.system.attributes.hp.temp = 4;
  actor.system.attributes.hp.nonlethal = 3;
  assert.equal(read("tempHp", actor), 4);
  assert.equal(read("nonlethal", actor), 3);
  assert.equal(read("fortitude", actor), 3);
  assert.equal(read("will", actor), -1);
  assert.equal(read("perception", actor), -1);
});

test("pf1: the GM sees the default rows, AC on one line that may not break", () => {
  const actor = goblin();
  const fields = activeFields(fieldsFor("pf1", {}), "npc");
  // Off until ticked: CMD, saves, perception, senses
  for ( const id of ["cmd", "fortitude", "reflex", "will", "perception", "senses"] ) assert.ok(!fields.some(f => f.id === id), id);
  const rows = buildRows(fields, {viewer: {isGM: true, isOwner: true, disposition: -1},
    read: f => (f.read ? f.read({actor, token: {}, env}) : getPath(actor, f.path)), t: key => key.split(".").pop()}).rows;
  const byId = Object.fromEntries(rows.map(r => [r.id, r]));
  // Short by default, the others in brackets
  assert.equal(byId.ac.text, "16 (touch 13, flatFooted 14)");
  assert.equal(byId.ac.nowrap, true);
  assert.equal(byId.speed.text, "30 ft, swim 20 ft");
  assert.equal(byId.cr.text, "1/3");
  assert.ok(!byId.level, "level is for characters");
  assert.ok(!byId.tempHp && !byId.nonlethal);
});

test("pf1: the system floats its own health texts, the module leaves them alone", () => {
  assert.ok(PRESETS.pf1.fields.some(f => f.id === SOURCES.pf1.field));
  assert.equal(floaters.drawsOwn("missing", SOURCES.pf1), false);
  assert.equal(floaters.replacesOwn("replace", SOURCES.pf1), false);
});

test("pf1: every field reads without error from an empty actor", () => {
  for ( const f of PRESETS.pf1.fields ) {
    if ( f.type === "name" ) continue;
    assert.doesNotThrow(() => read(f.id, {system: {}}), f.id);
    assert.doesNotThrow(() => read(f.id, {}), f.id);
  }
});
