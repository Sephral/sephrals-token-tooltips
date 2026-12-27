import assert from "node:assert/strict";
import {readFile, readdir} from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import {fileURLToPath} from "node:url";
import {CUSTOM_FORMATS, PRESETS} from "../scripts/presets.mjs";
import {ICON_COLORS, ICON_GROUPS} from "../scripts/icons.mjs";
import {GROUPS} from "../scripts/shortlists.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/**
 * All keys of a nested translation object, dotted.
 * @param {object} object
 * @param {string} [prefix]
 * @returns {string[]}
 */
function keysOf(object, prefix="") {
  return Object.entries(object).flatMap(([key, value]) => {
    const full = prefix ? `${prefix}.${key}` : key;
    return (value && (typeof value === "object")) ? keysOf(value, full) : [full];
  });
}

/**
 * All files of a folder, recursively.
 * @param {string} dir
 * @returns {Promise<string[]>}
 */
async function files(dir) {
  const list = await readdir(dir, {withFileTypes: true});
  return (await Promise.all(list.map(e => (e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)])))).flat();
}

const en = JSON.parse(await readFile(path.join(root, "lang/en.json"), "utf8"));
const de = JSON.parse(await readFile(path.join(root, "lang/de.json"), "utf8"));
const enKeys = new Set(keysOf(en));
const get = (obj, key) => key.split(".").reduce((o, k) => o?.[k], obj);

test("English and German have the same keys", () => {
  assert.deepEqual([...keysOf(de)].sort(), [...enKeys].sort());
});

test("no key is both a text and a group", () => {
  for ( const key of enKeys ) assert.ok(![...enKeys].some(other => other.startsWith(`${key}.`)), key);
});

test("placeholders match between English and German", () => {
  const holes = s => [...String(s).matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort();
  for ( const key of enKeys ) assert.deepEqual(holes(get(de, key)), holes(get(en, key)), key);
});

test("every key used by scripts, templates and presets exists", async () => {
  const sources = [...await files(path.join(root, "scripts")), ...await files(path.join(root, "templates"))];
  const used = new Set();
  for ( const file of sources ) {
    if ( file.endsWith("usage.mjs") || file.endsWith("debug-file.mjs") ) continue;
    const text = await readFile(file, "utf8");
    for ( const match of text.matchAll(/["'`](STT\.[A-Za-z0-9_.]+)["'`]/g) ) used.add(match[1]);
  }
  for ( const key of Object.keys(en.STT.SETTINGS) ) {
    used.add(`STT.SETTINGS.${key}.name`);
    used.add(`STT.SETTINGS.${key}.hint`);
  }
  // Keys built from parts
  for ( const group of ["own", ...ICON_GROUPS.map(g => g.group)] ) used.add(`STT.Icons.group.${group}`);
  for ( const color of Object.keys(ICON_COLORS) ) used.add(`STT.Icons.color.${color}`);
  for ( const preset of Object.values(PRESETS) ) {
    used.add(`STT.Preset.${preset.id}`);
    for ( const field of preset.fields ) {
      used.add(field.label);
      used.add(`STT.Type.${field.type}`);
    }
  }
  for ( const key of ["gm", "owner", "everyone", "exact", "descriptive", "hidden", "both", "bar", "number"] ) used.add(`STT.Choice.${key}`);
  for ( const key of ["party", "friendly", "neutral", "hostile", "secret"] ) used.add(`STT.Disposition.${key}`);
  for ( const key of ["unhurt", "wounded", "bloodied", "critical", "down"] ) used.add(`STT.Health.${key}`);
  for ( const key of ["walk", "fly", "hover", "swim", "climb", "burrow"] ) used.add(`STT.Move.${key}`);
  for ( const key of CUSTOM_FORMATS ) used.add(`STT.Type.${key}`);
  for ( const key of ["darkvision", "blindsight", "tremorsense", "truesight"] ) used.add(`STT.Sense.${key}`);
  // Pathfinder 1e: senses, fly maneuverability and the parts of a defense line
  for ( const key of ["lowLight", "blindsense", "trueSeeing", "lifesense", "scent"] ) used.add(`STT.Sense.${key}`);
  for ( const key of ["clumsy", "poor", "average", "good", "perfect"] ) used.add(`STT.Move.maneuver.${key}`);
  used.add("STT.Slots.pact");
  for ( const key of ["touch", "flatFooted"] ) used.add(`STT.Defense.${key}`).add(`STT.Defense.short.${key}`);
  for ( const key of ["short", "long"] ) used.add(`STT.Choice.${key}`);
  for ( const key of GROUPS ) used.add(`STT.Group.${key}`);
  for ( const key of used ) if ( key.endsWith(".") ) used.delete(key);
  const missing = [...used].filter(key => !enKeys.has(key));
  assert.deepEqual(missing, []);
});

test("public texts use no semicolons", () => {
  for ( const key of enKeys ) {
    assert.ok(!String(get(en, key)).includes(";"), key);
    assert.ok(!String(get(de, key)).includes(";"), key);
  }
});
