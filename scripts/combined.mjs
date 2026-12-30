/**
 * Several values in one own field: a text with data paths in curly brackets, for example
 * "{system.defense.front} ({system.defense.rear})", which the tooltip shows as "16 (12)". Pure functions without Foundry.
 */

import {formatOf, normalizePath} from "./paths.mjs";
import {customReader} from "./presets.mjs";
import {choicesFor, formatFor} from "./shortlists.mjs";

/** The format of a field with several values. */
export const COMBINED = "combined";

/** The longest text of such a field. */
const MAX_LENGTH = 300;

/** A data path in curly brackets. */
const VALUE = /\{\s*([A-Za-z0-9_.-]+)\s*\}/g;

/**
 * Whether a text of the path box is one with values in curly brackets, also while it is still being typed.
 * @param {string} text
 * @returns {boolean}
 */
export function isCombined(text) {
  return /[{}]/.test(String(text ?? ""));
}

/**
 * The parts of a text: plain text as it is, a value as {path}.
 * @param {string} text
 * @returns {Array<string|{path: string}>|null}   null: no value in it, or a bracket without its partner
 */
export function splitCombined(text) {
  const source = String(text ?? "").replace(/\s+/g, " ").trim();
  const parts = [];
  let end = 0;
  for ( const match of source.matchAll(VALUE) ) {
    if ( match.index > end ) parts.push(source.slice(end, match.index));
    parts.push({path: normalizePath(match[1])});
    end = match.index + match[0].length;
  }
  if ( end < source.length ) parts.push(source.slice(end));
  if ( parts.some(part => (typeof part === "string") ? isCombined(part) : !part.path) ) return null;
  return parts.some(part => typeof part === "object") ? parts : null;
}

/**
 * A text in the form it is stored.
 * @param {string} text
 * @returns {string|null}   null when it cannot be used
 */
export function cleanCombined(text) {
  const clean = splitCombined(text)?.map(part => (typeof part === "string" ? part : `{${part.path}}`)).join("");
  return clean && (clean.length <= MAX_LENGTH) ? clean : null;
}

/**
 * The path of a text that is nothing but one value.
 * @param {string} text
 * @returns {string|null}
 */
export function singleValue(text) {
  const parts = splitCombined(text);
  return (parts?.length === 1) ? parts[0].path : null;
}

/**
 * Put a value into a text where the cursor is: never inside another value, and with a space after a value it follows
 * directly. A bracket that is open there, empty or with the start of a path, is taken for the value.
 * @param {string} text
 * @param {number|null} cursor   null: at the end
 * @param {string} path
 * @returns {{text: string, cursor: number}}
 */
export function insertValue(text, cursor, path) {
  const source = String(text ?? "");
  let at = Math.max(0, Math.min(source.length, cursor ?? source.length));
  for ( const match of source.matchAll(VALUE) ) {
    const end = match.index + match[0].length;
    if ( (at > match.index) && (at < end) ) at = end;
  }
  let before = source.slice(0, at);
  let after = source.slice(at);
  const open = before.match(/\{[A-Za-z0-9_.\s-]*$/);
  if ( open ) {
    before = before.slice(0, open.index);
    after = after.replace(/^[A-Za-z0-9_.\s-]*\}/, "");
  }
  const start = `${before}${before.endsWith("}") ? " " : ""}{${normalizePath(path)}}`;
  return {text: start + after, cursor: start.length};
}

/**
 * A reader for such a field. Each value comes with its type, so that it reads like in a field of its own: a value of the
 * preset's shortlist with the format it has there, the others by what they are.
 * @param {string} text
 * @param {string} presetId
 * @returns {Function}   ({actor, token, env}) => Array<string|{path: string, type: string, value: *}>
 */
export function combinedReader(text, presetId) {
  const parts = (splitCombined(text) ?? []).map(part => {
    if ( typeof part === "string" ) return part;
    const format = formatFor(presetId, part.path);
    return {path: part.path, format, read: customReader(part.path, format ?? "text", choicesFor(presetId, part.path))};
  });
  return context => parts.map(part => {
    if ( typeof part === "string" ) return part;
    const value = part.read(context);
    return {path: part.path, type: part.format ?? formatOf(value), value};
  });
}
