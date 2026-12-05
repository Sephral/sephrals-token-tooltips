import assert from "node:assert/strict";
import test from "node:test";
import {armorClassOf, chanceWord, d20Chance, degreeChance, degreeOf, dnd5eAttacks, dnd5eHitChance, formatHitChance, hitChance,
  labelNumber, percentText, pf2eHitChance, pf2eStrike, pickAttacker, shortWeapon} from "../scripts/hitchance.mjs";
import {buildRows} from "../scripts/format.mjs";
import {fieldsFor} from "../scripts/fields.mjs";
import {PRESETS} from "../scripts/presets.mjs";
import {resolveForm} from "../scripts/visibility.mjs";
import {sampleHitChance} from "../scripts/sample-data.mjs";

const t = (key, data) => (data ? `[${key} ${data.value}]` : `[${key}]`);
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);

test("d20 attack: needed number by hand, natural 20 always hits, natural 1 always misses", () => {
  // +7 against AC 15: needs 8 or more, that is 8..20 = 13 results
  near(d20Chance({bonus: 7, ac: 15}), 13 / 20);
  // The bonus is huge: still a natural 1 misses
  near(d20Chance({bonus: 30, ac: 10}), 19 / 20);
  // The AC is out of reach: only the natural 20 hits
  near(d20Chance({bonus: 0, ac: 40}), 1 / 20);
  // A critical range from 19 adds a result
  near(d20Chance({bonus: 0, ac: 40, critFrom: 19}), 2 / 20);
  near(d20Chance({bonus: 7, ac: 8}), 19 / 20);
});

test("Pathfinder 2e degrees: ten above is a critical success, a natural 20 and 1 shift one step", () => {
  assert.equal(degreeOf(10, 9, 19), 2);
  assert.equal(degreeOf(15, 9, 14), 3);
  assert.equal(degreeOf(12, 0, 20), 1);
  assert.equal(degreeOf(1, 0, 20), 0);
  assert.equal(degreeOf(20, 0, 20), 3);
  assert.equal(degreeOf(20, 0, 40), 1);
  assert.equal(degreeOf(20, 0, 10), 3);
  assert.equal(degreeOf(1, 20, 10), 2);
  assert.equal(degreeOf(1, 0, 25), 0);
  assert.equal(degreeOf(20, -5, 40), 1);
});

test("Pathfinder 2e chance: +9 against AC 19 hits on 10 or more and crits on 20", () => {
  const {probability, crit} = degreeChance({bonus: 9, ac: 19});
  // 10..20 hit = 11 results, a natural 1 would only drop a success, here 1 is a failure anyway
  near(probability, 11 / 20);
  // total 29 or more = natural 20 (and the shift of a natural 20 on 28 is already a success -> crit)
  near(crit, 1 / 20);
  // AC 10: +9 hits on 1 (total 10, but natural 1 lowers it to failure), so 2..20; crit on 11..20 plus natural 20
  const easy = degreeChance({bonus: 9, ac: 10});
  near(easy.probability, 19 / 20);
  near(easy.crit, 10 / 20);
});

test("words at their thresholds", () => {
  assert.equal(chanceWord(1), "veryLikely");
  assert.equal(chanceWord(0.8), "veryLikely");
  assert.equal(chanceWord(0.75), "likely");
  assert.equal(chanceWord(0.6), "likely");
  assert.equal(chanceWord(0.55), "even");
  assert.equal(chanceWord(0.4), "even");
  assert.equal(chanceWord(0.35), "unlikely");
  assert.equal(chanceWord(0.2), "unlikely");
  assert.equal(chanceWord(0.05), "veryUnlikely");
});

test("percent text", () => {
  assert.equal(percentText(0.65), "65 %");
  assert.equal(percentText(0), "0 %");
  assert.equal(percentText(1), "100 %");
  assert.equal(percentText(0.004), "< 1 %");
  assert.equal(percentText(0.995), "> 99 %");
});

test("labels with a sign become numbers, everything else nothing", () => {
  assert.equal(labelNumber("+7"), 7);
  assert.equal(labelNumber("-1"), -1);
  assert.equal(labelNumber("+ 5"), 5);
  assert.equal(labelNumber("−2"), -2);
  assert.equal(labelNumber("+1d4+5"), null);
  assert.equal(labelNumber(""), null);
  assert.equal(labelNumber(undefined), null);
  assert.equal(labelNumber(4), 4);
});

const weapon = (name, modifier, {equipped = true, type = "weapon", crit, activityType = "attack"} = {}) => ({name, type, system: {equipped,
  activities: new Map([["a", {type: activityType, labels: {modifier}, criticalThreshold: crit}]])}});
const hero = items => ({items, system: {}});
const monster = ac => ({system: {attributes: {ac: {value: ac}}}});

test("dnd5e: only equipped weapons with an attack activity count", () => {
  const actor = hero([weapon("Longsword", "+7"), weapon("Dagger", "+9", {equipped: false}), weapon("Staff", "+3", {activityType: "save"}),
    weapon("Cloak", "+5", {type: "equipment"})]);
  assert.deepEqual(dnd5eAttacks(actor), [{name: "Longsword", bonus: 7, critFrom: 20}]);
  assert.deepEqual(dnd5eAttacks(hero([])), []);
  assert.deepEqual(dnd5eAttacks(null), []);
});

test("dnd5e: the best attack wins, the critical range of the activity counts", () => {
  const actor = hero([weapon("Dagger", "+5"), weapon("Longsword", "+6"), weapon("Rapier", "+7", {crit: 19})]);
  const result = dnd5eHitChance(actor, monster(15));
  assert.equal(result.weapon, "Rapier");
  near(result.probability, 13 / 20);
  assert.equal(dnd5eHitChance(hero([]), monster(15)), null);
  assert.equal(dnd5eHitChance(actor, {system: {}}), null);
});

test("PF2e: the first ready strike, variant 0, against the AC", () => {
  const actor = {system: {actions: [{type: "strike", label: "Fist", ready: false, totalModifier: 12},
    {type: "action", label: "Other", ready: true, totalModifier: 20},
    {type: "strike", label: "Longsword", ready: true, totalModifier: 9}, {type: "strike", label: "Dagger", ready: true, totalModifier: 11}]}};
  assert.deepEqual(pf2eStrike(actor), {name: "Longsword", bonus: 9});
  const result = pf2eHitChance(actor, monster(19));
  assert.equal(result.weapon, "Longsword");
  near(result.probability, 11 / 20);
  near(result.crit, 1 / 20);
  assert.equal(pf2eHitChance({system: {actions: []}}, monster(19)), null);
});

test("armor class from a number or text, nothing else", () => {
  assert.equal(armorClassOf(monster(15)), 15);
  assert.equal(armorClassOf(monster("17")), 17);
  assert.equal(armorClassOf({system: {}}), null);
  assert.equal(armorClassOf(monster("")), null);
});

test("other systems have no hit chance", () => {
  assert.equal(hitChance("swade", hero([weapon("Sword", "+1")]), monster(10)), null);
  assert.notEqual(hitChance("dnd5e", hero([weapon("Sword", "+1")]), monster(10)), null);
  assert.equal(hitChance("dnd5e", null, monster(10)), null);
});

test("attacker: one controlled token, else the character, never the target", () => {
  const a = {id: "a"};
  const b = {id: "b"};
  const c = {id: "c"};
  assert.equal(pickAttacker({controlled: [a], target: b, character: c}), a);
  assert.equal(pickAttacker({controlled: [a], target: a, character: c}), c);
  assert.equal(pickAttacker({controlled: [a, b], target: c, character: null}), null);
  assert.equal(pickAttacker({controlled: [a, b], target: c, character: b}), b);
  assert.equal(pickAttacker({controlled: [], target: c, character: c}), null);
  assert.equal(pickAttacker({controlled: [], target: c}), null);
});

test("text: exact with weapon, critical chance and the described form", () => {
  assert.deepEqual(formatHitChance({probability: 0.65, weapon: "Longsword"}, "exact", t), {kind: "text", text: "65 % (Longsword)", nowrap: true});
  assert.deepEqual(formatHitChance({probability: 0.55, crit: 0.1, weapon: "Longsword"}, "exact", t),
    {kind: "text", text: "55 %, [STT.HitChance.crit 10 %] (Longsword)", nowrap: true});
  assert.deepEqual(formatHitChance({probability: 0.9}, "exact", t), {kind: "text", text: "90 %", nowrap: true});
  assert.deepEqual(formatHitChance({probability: 0.15, weapon: "Bow"}, "descriptive", t),
    {kind: "text", text: "[STT.HitChance.veryUnlikely] (Bow)", tone: "bad", nowrap: true});
  assert.equal(formatHitChance({probability: NaN}, "exact", t), null);
  assert.equal(formatHitChance(null, "exact", t), null);
});

test("long weapon names are shortened the same way everywhere", () => {
  assert.equal(shortWeapon("Longsword"), "Longsword");
  assert.equal(shortWeapon("Kurzbogen"), "Kurzbogen");
  assert.equal(shortWeapon("Langschwert"), "Langschw.");
  assert.equal(shortWeapon("Kriegshammer"), "Kriegsh.");
  assert.equal(shortWeapon("Greatsword"), "Greatsw.");
  assert.equal(shortWeapon("Leichte Armbrust"), "L. Armbrust");
  assert.equal(shortWeapon("Waffenloser Schlag"), "W. Schlag");
  assert.equal(shortWeapon("Flame Tongue Greatsword"), "F.T. Greatsw.");
  assert.equal(shortWeapon("Longsword +1"), "Longsword +1");
  assert.equal(shortWeapon("Langschwert +2"), "Langschw. +2");
  assert.equal(shortWeapon("  Dolch  "), "Dolch");
  assert.equal(shortWeapon(""), "");
  assert.equal(shortWeapon(null), "");
  assert.deepEqual(formatHitChance({probability: 0.8, weapon: "Langschwert"}, "exact", t), {kind: "text", text: "80 % (Langschw.)", nowrap: true});
});

test("the field is off by default and shows nothing but words to players against hostile tokens", () => {
  for ( const id of ["dnd5e", "pf2e"] ) {
    const field = PRESETS[id].fields.find(f => f.id === "hitChance");
    assert.ok(field, id);
    assert.equal(field.needsOrigin, true);
    assert.equal(field.defaults.enabled, false);
    assert.equal(field.defaults.audience, "everyone");
  }
  for ( const id of Object.keys(PRESETS).filter(id => !["dnd5e", "pf2e"].includes(id)) ) {
    assert.ok(!PRESETS[id].fields.some(f => f.id === "hitChance"), id);
  }
  const [field] = fieldsFor("dnd5e", {}, []).filter(f => f.id === "hitChance");
  assert.equal(field.config.enabled, false);
  const gm = {isGM: true, isOwner: true, disposition: -1};
  const player = disposition => ({isGM: false, isOwner: false, disposition, party: false});
  const ask = viewer => resolveForm(field.config, viewer, {describable: true});
  assert.equal(ask(gm), "exact");
  assert.equal(ask(player(1)), "exact");
  assert.equal(ask(player(0)), "descriptive");
  assert.equal(ask(player(-1)), "descriptive");
  assert.equal(ask(player(-2)), null);
  assert.equal(resolveForm(field.config, {...player(-1), party: true}, {describable: true}), "exact");
});

test("rows: the described form never carries a number", () => {
  const field = {...fieldsFor("dnd5e", {}, []).find(f => f.id === "hitChance")};
  field.config = {...field.config, enabled: true};
  const read = () => ({probability: 0.65, weapon: "Longsword"});
  const rows = viewer => buildRows([field], {viewer, read, t}).rows;
  assert.equal(rows({isGM: true, isOwner: true, disposition: -1})[0].text, "65 % (Longsword)");
  const seen = rows({isGM: false, isOwner: false, disposition: -1})[0];
  assert.equal(seen.text, "[STT.HitChance.likely] (Longsword)");
  assert.doesNotMatch(seen.text, /\d/);
  assert.equal(seen.tone, "good");
  assert.equal(rows({isGM: false, isOwner: false, disposition: -2}).length, 0);
});

test("samples: Ari against the cast, nothing against himself", () => {
  assert.equal(sampleHitChance("ari", "dnd5e", "Longsword"), null);
  // +7 against the troll's AC 15
  near(sampleHitChance("troll", "dnd5e", "Longsword").probability, 13 / 20);
  assert.ok(sampleHitChance("troll", "pf2e", "Longsword").crit > 0);
  assert.equal(sampleHitChance("nobody", "dnd5e", "x"), null);
});
