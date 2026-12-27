/**
 * What a tooltip of a token shows to the user looking at it, and its markup.
 */

import {esc, fieldLabel, setting, t} from "./config.mjs";
import {activeFields} from "./fields.mjs";
import {buildRows} from "./format.mjs";
import {iconMarkup} from "./icons.mjs";
import {presetFor} from "./presets.mjs";
import {readField} from "./reader.mjs";
import {isObjectPile, nameVisible, resolveForm, seesAsOwner, tooltipAllowed} from "./visibility.mjs";

/**
 * The viewer of a token: the current user, or someone else for the preview. Observers see the token like its owners.
 * The token's permission is its actor's (TokenDocument#getUserLevel). A token of a player character is a party member.
 * @param {TokenDocument} token
 * @returns {{isGM: boolean, isOwner: boolean, disposition: number, party: boolean}}
 */
export function viewerOf(token) {
  const level = token.getUserLevel?.(game.user) ?? (token.isOwner ? CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER : 0);
  return {isGM: game.user.isGM, isOwner: !!token.isOwner || seesAsOwner(level, CONST.DOCUMENT_OWNERSHIP_LEVELS),
    disposition: token.disposition, party: !!token.actor?.hasPlayerOwner};
}

/**
 * Whether a token is a heap, chest or vault of Item Piles, which gets no tooltip. Item Piles reads its data from the
 * token of an unlinked actor and from the actor of a linked one; getProperty also works when the module is off.
 * @param {TokenDocument} doc
 * @returns {boolean}
 */
export function objectPileToken(doc) {
  const source = doc?.actorLink ? doc.actor : doc;
  return isObjectPile(foundry.utils.getProperty(source ?? {}, "flags.item-piles.data"));
}

/**
 * Whether a token stands for a thing that gets no tooltip: a heap or chest of Item Piles, or an actor type the
 * system's preset counts as a thing (PF2e loot).
 * @param {TokenDocument} doc
 * @returns {boolean}
 */
export function thingToken(doc) {
  if ( objectPileToken(doc) ) return true;
  const type = doc?.actor?.type;
  return !!type && !!presetFor(game.system.id).objectTypes?.includes(type);
}

/**
 * The content of a token's tooltip, or null when this viewer gets none.
 * @param {Token} token                  The token on the canvas
 * @param {object} options
 * @param {object[]} options.fields      The field list (configured)
 * @param {object} [options.viewer]      Another viewer (preview)
 * @param {boolean} [options.preview]    Skip the canvas visibility (preview of any token)
 * @param {object} [options.env]         Other helpers for the readers (sample windows)
 * @returns {{name: string|null, rows: object[], errors: string[]}|null}
 */
export function tooltipData(token, {fields, viewer, preview=false, env=null}) {
  const doc = token?.document;
  if ( !doc ) return null;
  viewer ??= viewerOf(doc);
  if ( !preview && !tooltipAllowed({hidden: doc.hidden, isGM: viewer.isGM, visible: token.visible}) ) return null;
  if ( thingToken(doc) ) return null;
  const active = activeFields(fields, doc.actor?.type);
  const nameField = active.find(f => f.type === "name");
  let name = null;
  if ( nameField && resolveForm(nameField.config, viewer) ) {
    const allowed = !setting("respectNames") || nameVisible({displayName: doc.displayName, isOwner: viewer.isOwner,
      isGM: viewer.isGM}, CONST.TOKEN_DISPLAY_MODES);
    if ( allowed ) name = doc.name;
  }
  const {rows, errors} = doc.actor ? buildRows(active, {viewer, read: field => readField(field, doc, {preview, env}), t, labelOf: fieldLabel})
    : {rows: [], errors: []};
  if ( !name && !rows.length ) return null;
  return {name, rows, errors};
}

/**
 * The value part of a row.
 * @param {object} row
 * @returns {string}
 */
function valueMarkup(row) {
  switch ( row.kind ) {
    case "bar": return `<span class="stt-bar"><span class="stt-bar-fill" style="width: ${row.pct}%"></span></span>`
      + `${row.text ? `<span class="stt-value">${esc(row.text)}</span>` : ""}`;
    case "icons": return `<span class="stt-effects">${row.items.map(item => `<span class="stt-effect">`
      + `${item.img ? `<img src="${esc(item.img)}" alt="">` : ""}<span>${esc(item.name)}</span></span>`).join("")}</span>`;
    case "slots": return `<span class="stt-value stt-slots" data-count="${Math.min(row.items.filter(i => !i.name).length, 3)}">${row.items.map(item => `<span class="stt-slot"`
      + `${item.spent ? " data-spent" : ""}${item.name ? " data-named" : ""}>${item.name ? `<span class="stt-slot-name">${esc(item.name)}</span>` : ""}`
      + `${item.level ? `<span class="stt-slot-level">${item.level}</span>` : ""}<span class="stt-slot-count">${esc(item.text)}</span></span>`).join("")}</span>`;
    default: {
      // A line that never breaks keeps its parts apart, so that the narrow preview of the field window can break it
      // between two parts instead of inside one ("Geruchssinn" and "30 ft" on two lines)
      if ( !row.nowrap ) return `<span class="stt-value">${esc(row.text)}</span>`;
      const parts = String(row.text ?? "").split(", ");
      return `<span class="stt-value">${parts.map((part, i) => `<span class="stt-part">${esc(part)}${i < parts.length - 1 ? "," : ""}</span>`)
        .join(" ")}</span>`;
    }
  }
}

/**
 * The inner markup of a tooltip.
 * @param {{name: string|null, rows: object[]}} data
 * @returns {string}
 */
export function tooltipMarkup(data) {
  const name = data.name ? `<div class="stt-name">${esc(data.name)}</div>` : "";
  const rows = data.rows.map(row => {
    const icon = row.icon ? iconMarkup(row) : "";
    const label = row.kind === "icons" ? "" : `<span class="stt-label">${icon}${esc(row.label)}</span>`;
    return `<div class="stt-row" data-field="${esc(row.id)}" data-kind="${esc(row.kind)}"`
      + `${row.tone ? ` data-tone="${esc(row.tone)}"` : ""}${row.nowrap ? " data-nowrap" : ""}>${label}${valueMarkup(row)}</div>`;
  }).join("");
  return `${name}${rows ? `<div class="stt-rows">${rows}</div>` : ""}`;
}

/**
 * The pin of a pinned tooltip: a small button that unpins it.
 * @returns {HTMLButtonElement}
 */
export function pinButton() {
  const label = t("STT.Pin.unpin");
  const button = document.createElement("button");
  button.type = "button";
  button.className = "stt-pin";
  button.setAttribute("aria-label", label);
  button.dataset.tooltip = label;
  button.dataset.tooltipDirection = "UP";
  button.innerHTML = `<i class="fa-solid fa-thumbtack" inert></i>`;
  return button;
}
