/**
 * Pinned tooltips: pure rules, no Foundry. A pinned tooltip stays open next to its token until it is unpinned, the
 * scene changes or the token is gone. Several tokens can be pinned at once, up to a limit that keeps the screen readable.
 */

/** The most tooltips pinned at once. */
export const MAX_PINS = 12;

/**
 * The token a pin key press acts on: the token under the pointer, else the one whose tooltip is shown.
 * @param {{canvasHover?: string|null, hovered?: string|null, tracker?: string|null}} sources
 * @returns {string|null}
 */
export function pinTarget({canvasHover=null, hovered=null, tracker=null}={}) {
  return canvasHover || hovered || tracker || null;
}

/**
 * The pins after the key was pressed on a token: it is pinned, or unpinned when it already was.
 * @param {string[]} ids        The pinned token ids
 * @param {string} id           The token the key was pressed on
 * @param {number} [max]
 * @returns {{ids: string[], action: "pinned"|"unpinned"|"full"|"none"}}
 */
export function togglePin(ids, id, max=MAX_PINS) {
  if ( !id ) return {ids: [...ids], action: "none"};
  if ( ids.includes(id) ) return {ids: ids.filter(other => other !== id), action: "unpinned"};
  if ( ids.length >= max ) return {ids: [...ids], action: "full"};
  return {ids: [...ids, id], action: "pinned"};
}

/**
 * The pins that remain when only some tokens are left on the scene.
 * @param {string[]} ids
 * @param {(id: string) => boolean} exists
 * @returns {string[]}
 */
export function prunePins(ids, exists) {
  return ids.filter(exists);
}

/**
 * The usage feature a pin action counts as, given how many tooltips are pinned afterwards.
 * @param {"pinned"|"unpinned"|"full"|"none"} action
 * @param {number} count
 * @returns {"tooltipPinned"|"pinsSeveral"|null}
 */
export function pinFeature(action, count) {
  if ( action !== "pinned" ) return null;
  return count >= 2 ? "pinsSeveral" : "tooltipPinned";
}
