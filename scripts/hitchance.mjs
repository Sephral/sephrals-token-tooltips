/**
 * Hit chance: how likely the viewer's attacker is to hit the hovered token. Pure functions over plain data (no Foundry
 * classes), so the tests can run them on fake actors. The d20 maths is exact and small: one die against a number, a
 * natural 20 always hits and a natural 1 always misses (D&D 5e), or the degrees of success of Pathfinder 2e.
 * Advantage, disadvantage, cover, conditions and other situational changes are not counted.
 */

import {getPath} from "./presets.mjs";

/** The five steps of the description, from the most to the least likely. */
export const WORDS = ["veryLikely", "likely", "even", "unlikely", "veryUnlikely"];

/** The tone each word gets in the tooltip. */
export const WORD_TONES = {veryLikely: "good", likely: "good", even: "fair", unlikely: "poor", veryUnlikely: "bad"};

/**
 * The chance of a d20 attack to hit: a result in the critical range always hits, the fumble result always misses,
 * everything else hits when the total reaches the armor class.
 * @param {object} data
 * @param {number} data.bonus          The attack bonus
 * @param {number} data.ac             The armor class of the target
 * @param {number} [data.critFrom=20]  The lowest natural result that always hits
 * @param {number} [data.fumble=1]     The highest natural result that always misses
 * @returns {number}                   0 to 1
 */
export function d20Chance({bonus, ac, critFrom = 20, fumble = 1}) {
  let hits = 0;
  for ( let natural = 1; natural <= 20; natural++ ) {
    if ( natural >= critFrom ) hits++;
    else if ( natural <= fumble ) continue;
    else if ( natural + bonus >= ac ) hits++;
  }
  return hits / 20;
}

/**
 * The degree of success of a Pathfinder 2e check: 3 critical success (ten or more above the DC), 2 success, 1 failure,
 * 0 critical failure (ten or more below). A natural 20 raises it by one step, a natural 1 lowers it by one step.
 * @param {number} natural
 * @param {number} bonus
 * @param {number} dc
 * @returns {0|1|2|3}
 */
export function degreeOf(natural, bonus, dc) {
  const total = natural + bonus;
  let degree = total >= dc + 10 ? 3 : (total >= dc ? 2 : (total > dc - 10 ? 1 : 0));
  if ( natural === 20 ) degree = Math.min(3, degree + 1);
  else if ( natural === 1 ) degree = Math.max(0, degree - 1);
  return degree;
}

/**
 * The chances of a Pathfinder 2e strike against an armor class.
 * @param {{bonus: number, ac: number}} data
 * @returns {{probability: number, crit: number}}   A hit (success or better) and a critical hit
 */
export function degreeChance({bonus, ac}) {
  let hits = 0;
  let crits = 0;
  for ( let natural = 1; natural <= 20; natural++ ) {
    const degree = degreeOf(natural, bonus, ac);
    if ( degree >= 2 ) hits++;
    if ( degree === 3 ) crits++;
  }
  return {probability: hits / 20, crit: crits / 20};
}

/**
 * The word for a chance: very likely from 80 %, likely from 60 %, even from 40 %, unlikely from 20 %, else very
 * unlikely.
 * @param {number} probability   0 to 1
 * @returns {"veryLikely"|"likely"|"even"|"unlikely"|"veryUnlikely"}
 */
export function chanceWord(probability) {
  if ( probability >= 0.8 ) return "veryLikely";
  if ( probability >= 0.6 ) return "likely";
  if ( probability >= 0.4 ) return "even";
  if ( probability >= 0.2 ) return "unlikely";
  return "veryUnlikely";
}

/**
 * A chance as percent text: whole numbers, with "< 1 %" and "> 99 %" for what rounds to the ends but is not certain.
 * Only multiples of 5 occur with a d20, the edges are for custom values.
 * @param {number} probability   0 to 1
 * @returns {string}
 */
export function percentText(probability) {
  const percent = probability * 100;
  if ( percent <= 0 ) return "0 %";
  if ( percent < 1 ) return "< 1 %";
  if ( percent >= 100 ) return "100 %";
  if ( percent > 99 ) return "> 99 %";
  return `${Math.round(percent)} %`;
}

/**
 * The items of an actor as a list, whatever collection it keeps them in.
 * @param {*} collection   A Collection, an array or a plain object
 * @returns {object[]}
 */
export function listOf(collection) {
  if ( !collection ) return [];
  if ( typeof collection.values === "function" ) return [...collection.values()];
  return Array.isArray(collection) ? collection : Object.values(collection);
}

/**
 * A number from a label such as "+7" or "-1" (dnd5e writes the modifier of an attack that way), or null.
 * @param {*} value
 * @returns {number|null}
 */
export function labelNumber(value) {
  if ( typeof value === "number" ) return Number.isFinite(value) ? value : null;
  const text = String(value ?? "").replace(/\s/g, "").replace("−", "-");
  return /^[+-]?\d+$/.test(text) ? Number(text) : null;
}

/**
 * The attacks of a D&D 5e actor: every attack activity of every equipped weapon, with the bonus the system works out
 * (activity.labels.modifier, which holds ability, proficiency, magic and bonus effects) and the critical range.
 * @param {object} actor
 * @returns {Array<{name: string, bonus: number, critFrom: number}>}
 */
export function dnd5eAttacks(actor) {
  const attacks = [];
  for ( const item of listOf(actor?.items) ) {
    if ( (item?.type !== "weapon") || !getPath(item, "system.equipped") ) continue;
    for ( const activity of listOf(getPath(item, "system.activities")) ) {
      if ( activity?.type !== "attack" ) continue;
      const bonus = labelNumber(getPath(activity, "labels.modifier"));
      if ( bonus === null ) continue;
      const critFrom = Number(activity.criticalThreshold ?? getPath(activity, "attack.critical.threshold")) || 20;
      attacks.push({name: String(item.name ?? ""), bonus, critFrom});
    }
  }
  return attacks;
}

/**
 * The strike of a Pathfinder 2e actor: the first ready one, without the multiple attack penalty (variant 0).
 * @param {object} actor
 * @returns {{name: string, bonus: number}|null}
 */
export function pf2eStrike(actor) {
  for ( const action of listOf(getPath(actor, "system.actions")) ) {
    if ( (action?.type !== "strike") && (action?.type !== undefined) ) continue;
    if ( action.ready === false ) continue;
    const bonus = labelNumber(action.totalModifier ?? getPath(action, "variants.0.modifier"));
    if ( bonus === null ) continue;
    return {name: String(action.label ?? action.item?.name ?? ""), bonus};
  }
  return null;
}

/**
 * The armor class of a target: the number system.attributes.ac.value of both systems.
 * @param {object} actor
 * @returns {number|null}
 */
export function armorClassOf(actor) {
  const value = getPath(actor, "system.attributes.ac.value");
  return (value === null) || (value === undefined) || (value === "") || !Number.isFinite(Number(value)) ? null : Number(value);
}

/**
 * The hit chance of the best attack of a D&D 5e actor against a target.
 * @param {object} attacker
 * @param {object} target
 * @returns {{probability: number, weapon: string}|null}   null without an equipped weapon with an attack or without AC
 */
export function dnd5eHitChance(attacker, target) {
  const ac = armorClassOf(target);
  if ( ac === null ) return null;
  let best = null;
  for ( const attack of dnd5eAttacks(attacker) ) {
    const probability = d20Chance({bonus: attack.bonus, ac, critFrom: attack.critFrom});
    if ( !best || (probability > best.probability) ) best = {probability, weapon: attack.name};
  }
  return best;
}

/**
 * The hit chance of the first ready strike of a Pathfinder 2e actor against a target.
 * @param {object} attacker
 * @param {object} target
 * @returns {{probability: number, crit: number, weapon: string}|null}
 */
export function pf2eHitChance(attacker, target) {
  const ac = armorClassOf(target);
  const strike = pf2eStrike(attacker);
  if ( (ac === null) || !strike ) return null;
  return {...degreeChance({bonus: strike.bonus, ac}), weapon: strike.name};
}

/** The systems that have a hit chance and how they work it out. */
export const SYSTEMS = {dnd5e: dnd5eHitChance, pf2e: pf2eHitChance};

/**
 * The hit chance between two actors for a game system, or null when the system has none or there is nothing to attack
 * with.
 * @param {string} systemId
 * @param {object} attacker
 * @param {object} target
 * @returns {{probability: number, crit?: number, weapon: string}|null}
 */
export function hitChance(systemId, attacker, target) {
  if ( !attacker || !target || !(systemId in SYSTEMS) ) return null;
  return SYSTEMS[systemId](attacker, target);
}

/**
 * The attacker: the one controlled token when it is not the hovered one, else the token of the user's character on the
 * scene. Several controlled tokens give no attacker.
 * @param {object} options
 * @param {Array<{id: string}>} options.controlled   Controlled tokens
 * @param {{id: string}} options.target              The hovered token
 * @param {{id: string}|null} [options.character]    The token of the user's character on this scene
 * @returns {object|null}
 */
export function pickAttacker({controlled = [], target, character = null}) {
  const other = token => !!token && (token.id !== target?.id);
  if ( (controlled.length === 1) && other(controlled[0]) ) return controlled[0];
  return other(character) ? character : null;
}

/**
 * The tooltip text of a hit chance.
 * @param {{probability: number, crit?: number, weapon?: string}} value
 * @param {"exact"|"descriptive"} form
 * @param {Function} t   Localize function (key, data) => text
 * @returns {{kind: "text", text: string, tone?: string}|null}
 */
export function formatHitChance(value, form, t) {
  const probability = Number(value?.probability);
  if ( !Number.isFinite(probability) ) return null;
  const short = shortWeapon(value.weapon);
  const weapon = short ? ` (${short})` : "";
  // The row stays on one line: the weapon is shortened instead of breaking the line
  if ( form === "descriptive" ) {
    const word = chanceWord(probability);
    return {kind: "text", text: `${t(`STT.HitChance.${word}`)}${weapon}`, tone: WORD_TONES[word], nowrap: true};
  }
  let text = percentText(probability);
  const crit = Number(value.crit);
  if ( Number.isFinite(crit) && (crit > 0) ) text += `, ${t("STT.HitChance.crit", {value: percentText(crit)})}`;
  return {kind: "text", text: `${text}${weapon}`, nowrap: true};
}

/** Letters a weapon word may have before it is shortened. */
export const WEAPON_LETTERS = 9;

/**
 * A weapon name short enough for one tooltip line, shortened the same way everywhere: a word longer than nine letters
 * keeps its first eight letters, without vowels at the end, and gets a dot ("Langschwert" → "Langschw."). In a name of
 * several words the words before the last become initials ("Leichte Armbrust" → "L. Armbrust"). A magic bonus at the
 * end stays ("Longsword +1").
 * @param {string|null|undefined} name
 * @returns {string}
 */
export function shortWeapon(name) {
  let text = String(name ?? "").replace(/\s+/g, " ").trim();
  if ( text.length <= WEAPON_LETTERS ) return text;
  const bonus = text.match(/\s([+-]\d+)$/);
  if ( bonus ) text = text.slice(0, bonus.index).trim();
  const cut = word => {
    if ( word.length <= WEAPON_LETTERS ) return word;
    let kept = word.slice(0, WEAPON_LETTERS - 1);
    while ( (kept.length > 3) && /[aeiouyäöüAEIOUYÄÖÜ]$/.test(kept) ) kept = kept.slice(0, -1);
    return `${kept}.`;
  };
  const words = text.split(" ");
  const short = (words.length > 1)
    ? `${words.slice(0, -1).map(word => `${[...word][0]}.`).join("")} ${cut(words.at(-1))}`
    : cut(text);
  return bonus ? `${short} ${bonus[1]}` : short;
}
