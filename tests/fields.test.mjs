import assert from "node:assert/strict";
import test from "node:test";
import {FALLBACK, activeFields, customDefinition, fieldsFor, moveField, newCustomId, normalizeConfig, sanitizeCustom, storedFor,
  toStored} from "../scripts/fields.mjs";
import {DEFAULT_ICON, ICON_COLORS, ICON_GROUPS, cleanColor, cleanIcon, cleanImage, iconMarkup, iconName} from "../scripts/icons.mjs";

test("a configuration keeps valid values and falls back for the rest", () => {
  const defaults = {enabled: true, audience: "everyone", display: "both",
    forms: {friendly: "exact", neutral: "descriptive", hostile: "descriptive", secret: "hidden"}};
  // Defaults without a party form (another module's field) show the party like friendly tokens
  assert.deepEqual(normalizeConfig(undefined, defaults), {...defaults, tokens: "all", forms: {party: "exact", ...defaults.forms}});
  const config = normalizeConfig({enabled: false, audience: "nobody", display: "bar", forms: {hostile: "exact", secret: "x"}},
    defaults);
  assert.deepEqual(config, {enabled: false, audience: "everyone", tokens: "all", display: "bar",
    forms: {party: "exact", friendly: "exact", neutral: "descriptive", hostile: "exact", secret: "hidden"}});
  assert.deepEqual(normalizeConfig({}), FALLBACK);
});

test("the party form is stored on its own and falls back to the field's default", () => {
  const defaults = {enabled: true, audience: "everyone", display: "both",
    forms: {party: "exact", friendly: "hidden", neutral: "hidden", hostile: "hidden", secret: "hidden"}};
  assert.equal(normalizeConfig({forms: {party: "descriptive"}}, defaults).forms.party, "descriptive");
  assert.equal(normalizeConfig({forms: {party: "nonsense"}}, defaults).forms.party, "exact");
  // A configuration stored before the party form existed keeps the field's party default
  assert.equal(normalizeConfig({forms: {friendly: "hidden"}}, defaults).forms.party, "exact");
});

test("custom fields need an id, a label and a clean path", () => {
  assert.deepEqual(sanitizeCustom({id: "custom-abc123", label: " Mana ", path: "system.mana", format: "resource"}),
    {id: "custom-abc123", label: "Mana", path: "system.mana", format: "resource"});
  assert.equal(sanitizeCustom({id: "custom-abc123", label: "", path: "system.mana"}), null);
  assert.equal(sanitizeCustom({id: "custom-abc123", label: "X", path: "system.mana; alert(1)"}), null);
  assert.equal(sanitizeCustom({id: "hp", label: "X", path: "system.hp"}), null);
  assert.equal(sanitizeCustom({id: "custom-a1", label: "X", path: "a.b", format: "weird"}).format, "text");
  assert.equal(sanitizeCustom({id: "custom-a1", label: "x".repeat(60), path: "a"}).label.length, 40);
});

test("an own field keeps its icon, a broken or usual one is left out", () => {
  const raw = {id: "custom-gold01", label: "Gold", path: "system.currency.gp", format: "number"};
  assert.equal(sanitizeCustom({...raw, icon: "fa-solid fa-coins"}).icon, "fa-solid fa-coins");
  for ( const icon of [undefined, null, 5, "", DEFAULT_ICON, "coins", "fa-solid", "fa-solid fa-coins evil", "fa-solid fa-x\"><b>"] ) {
    assert.deepEqual(sanitizeCustom({...raw, icon}), raw);
  }
  assert.equal(customDefinition(raw).icon, DEFAULT_ICON);
  // Through the field list, the stored form and back
  const stored = {dnd5e: {order: [], fields: {}, custom: [{...raw, icon: "fa-solid fa-coins"}, {...raw, id: "custom-plain1"}]}};
  const fields = fieldsFor("dnd5e", stored);
  assert.equal(fields.find(f => f.id === "custom-gold01").icon, "fa-solid fa-coins");
  assert.equal(fields.find(f => f.id === "custom-plain1").icon, DEFAULT_ICON);
  assert.deepEqual(toStored(fields).custom, stored.dnd5e.custom);
});

test("the icons to choose from are usable, named once and include the usual one", () => {
  const all = ICON_GROUPS.flatMap(g => g.icons);
  assert.ok(all.every(icon => cleanIcon(icon) === icon));
  assert.equal(new Set(all).size, all.length);
  assert.ok(all.includes(DEFAULT_ICON));
  assert.equal(iconName("fa-solid fa-hand-fist"), "hand fist");
  assert.equal(iconName("worlds/a/icons/my%20coin.webp"), "my coin");
  assert.ok(Object.values(ICON_COLORS).every(color => cleanColor(color) === color));
});

test("an own field keeps its color and a picture as its icon", () => {
  const raw = {id: "custom-gold01", label: "Gold", path: "system.currency.gp", format: "number"};
  const look = {icon: "worlds/test/icons/coin.svg", color: "#cc3b33"};
  assert.deepEqual(sanitizeCustom({...raw, ...look, color: "#CC3B33"}), {...raw, ...look});
  for ( const color of [null, "", "red", "#fff", "#12345g", "#cc3b33;x:y", 5] ) assert.deepEqual(sanitizeCustom({...raw, color}), raw);
  const [field] = fieldsFor("dnd5e", {dnd5e: {custom: [{...raw, ...look}]}}).filter(f => f.custom);
  assert.deepEqual([field.icon, field.color], [look.icon, look.color]);
  assert.deepEqual(toStored([field]).custom, [{...raw, ...look}]);
});

test("the path of a picture is made safe for markup and styles, everything else is refused", () => {
  assert.equal(cleanImage("icons/svg/sun.svg"), "icons/svg/sun.svg");
  assert.equal(cleanImage("https://example.com/a.webp?123"), "https://example.com/a.webp?123");
  assert.equal(cleanImage("worlds/a b/it's (1).png"), "worlds/a%20b/it%27s%20%281%29.png");
  assert.equal(cleanImage(cleanImage("a b.png")), "a%20b.png");
  for ( const bad of ["javascript:alert(1).png", "data:image/png;base64,x.png", "folder/file", "notes.txt", "", null, `${"a".repeat(600)}.png`] ) {
    assert.equal(cleanImage(bad), null, String(bad));
  }
  assert.equal(iconMarkup({icon: "fa-solid fa-coins"}), '<i class="fa-solid fa-coins" inert></i>');
  assert.equal(iconMarkup({icon: "fa-solid fa-coins", color: "#cc3b33"}), '<i class="fa-solid fa-coins" style="color: #cc3b33" inert></i>');
  assert.match(iconMarkup({icon: "a.svg"}), /^<img class="stt-icon-image" src="a\.svg" alt="" inert>$/);
  assert.match(iconMarkup({icon: "a.svg", color: "#cc3b33"}), /^<span .*background-color: #cc3b33;.* mask-image: url\('a\.svg'\)" inert><\/span>$/);
  assert.ok(!/"><b>|x"y/.test(iconMarkup({icon: 'x"y.png"><b>.png', color: "#cc3b33"})));
  assert.ok(!iconMarkup({icon: 'fa-x" onclick="a'}).includes('" onclick'));
});

test("new custom ids never repeat a taken one", () => {
  let n = 0;
  const random = () => [0.1, 0.1, 0.2][n++];
  const first = newCustomId([], () => 0.1);
  assert.match(first, /^custom-[a-z0-9]{6}$/);
  assert.notEqual(newCustomId([first], random), first);
});

test("the field list follows the stored order, adds new fields at the end and keeps the defaults", () => {
  const stored = {dnd5e: {order: ["ac", "hp", "gone"], fields: {hp: {audience: "owner"}},
    custom: [{id: "custom-mana01", label: "Mana", path: "system.mana", format: "resource"}]}};
  const extra = [{id: "ext", type: "text", label: "Ext", systems: ["dnd5e"], read: () => "x", defaults: FALLBACK},
    {id: "pf", type: "text", label: "PF", systems: ["pf2e"], read: () => "x", defaults: FALLBACK}];
  const fields = fieldsFor("dnd5e", stored, extra);
  const ids = fields.map(f => f.id);
  assert.deepEqual(ids.slice(0, 2), ["ac", "hp"]);
  assert.ok(ids.includes("ext") && ids.includes("custom-mana01") && !ids.includes("pf") && !ids.includes("gone"));
  assert.equal(fields.find(f => f.id === "hp").config.audience, "owner");
  assert.equal(fields.find(f => f.id === "speed").config.audience, "everyone");
  const mana = fields.find(f => f.id === "custom-mana01");
  assert.equal(mana.type, "resource");
  assert.deepEqual(mana.read({actor: {system: {mana: {value: 1, max: 4}}}, token: {}}), {value: 1, max: 4});
});

test("systems without a preset store under the generic preset", () => {
  const fields = fieldsFor("worldbuilding", {generic: {order: ["bar2", "bar1"]}});
  assert.deepEqual(fields.slice(0, 2).map(f => f.id), ["bar2", "bar1"]);
});

test("active fields: switched on and meant for the actor's type", () => {
  const fields = fieldsFor("dnd5e", {dnd5e: {fields: {ac: {enabled: false}}}});
  const npc = activeFields(fields, "npc").map(f => f.id);
  const pc = activeFields(fields, "character").map(f => f.id);
  assert.ok(!npc.includes("ac") && npc.includes("cr") && !npc.includes("level"));
  assert.ok(pc.includes("level") && !pc.includes("cr"));
});

test("storing and reading again gives the same list", () => {
  const stored = {dnd5e: {order: ["hp", "name"], fields: {hp: {display: "number"}},
    custom: [{id: "custom-gold01", label: "Gold", path: "system.currency.gp", format: "number"}]}};
  const fields = fieldsFor("dnd5e", stored);
  const again = fieldsFor("dnd5e", {dnd5e: toStored(fields)});
  assert.deepEqual(again.map(f => [f.id, f.config]), fields.map(f => [f.id, f.config]));
  assert.deepEqual(storedFor({dnd5e: toStored(fields)}, "dnd5e").custom,
    [{id: "custom-gold01", label: "Gold", path: "system.currency.gp", format: "number"}]);
});

test("moving a field one step, not past the ends", () => {
  assert.deepEqual(moveField(["a", "b", "c"], "b", -1), ["b", "a", "c"]);
  assert.deepEqual(moveField(["a", "b", "c"], "b", 1), ["a", "c", "b"]);
  assert.deepEqual(moveField(["a", "b", "c"], "a", -1), ["a", "b", "c"]);
  assert.deepEqual(moveField(["a", "b", "c"], "x", 1), ["a", "b", "c"]);
});

test("the kind of tokens of a field keeps pc and npc and falls back to all", () => {
  assert.equal(normalizeConfig({tokens: "pc"}).tokens, "pc");
  assert.equal(normalizeConfig({tokens: "npc"}).tokens, "npc");
  assert.equal(normalizeConfig({tokens: "monsters"}).tokens, "all");
  assert.equal(normalizeConfig({}, {...FALLBACK, tokens: "npc"}).tokens, "npc");
});
