/**
 * Where a tooltip goes next to its token. Pure math in screen pixels.
 */

/** Space between token and tooltip, and between tooltip and the edge of the window. */
export const GAP = 10;
export const MARGIN = 6;

/**
 * Whether any part of a token is inside the window. A token off the screen (hovered through the combat tracker, or
 * one of all tokens while the key is held) gets no tooltip, instead of one pinned to the edge of the window.
 * @param {{left: number, top: number, width: number, height: number}} token   The token on screen
 * @param {{width: number, height: number}} viewport                            The window
 * @returns {boolean}
 */
export function onScreen(token, viewport) {
  return (token.left + token.width > 0) && (token.top + token.height > 0)
    && (token.left < viewport.width) && (token.top < viewport.height);
}

/**
 * The position of a tooltip.
 * @param {{left: number, top: number, width: number, height: number}} token   The token on screen
 * @param {{width: number, height: number}} size                                The tooltip
 * @param {{width: number, height: number, left?: number, top?: number}} viewport   The free part of the window: width and
 *   height are its right and bottom edges, left and top (0 when missing) its other edges (the interface columns stay clear)
 * @param {"right"|"above"|"below"} [side="right"]   The preferred side; flips when it does not fit
 * @returns {{left: number, top: number, side: string}}
 */
export function placeTooltip(token, size, viewport, side="right") {
  const x0 = (viewport.left ?? 0) + MARGIN;
  const y0 = (viewport.top ?? 0) + MARGIN;
  const fitsRight = token.left + token.width + GAP + size.width <= viewport.width - MARGIN;
  const fitsLeft = token.left - GAP - size.width >= x0;
  const fitsAbove = token.top - GAP - size.height >= y0;
  const fitsBelow = token.top + token.height + GAP + size.height <= viewport.height - MARGIN;
  let actual = side;
  if ( side === "right" ) actual = fitsRight || !fitsLeft ? "right" : "left";
  else if ( side === "above" ) actual = fitsAbove || !fitsBelow ? "above" : "below";
  else if ( side === "below" ) actual = fitsBelow || !fitsAbove ? "below" : "above";
  else actual = "right";

  let left;
  let top;
  if ( (actual === "right") || (actual === "left") ) {
    left = actual === "right" ? token.left + token.width + GAP : token.left - GAP - size.width;
    top = token.top + ((token.height - size.height) / 2);
  }
  else {
    left = token.left + ((token.width - size.width) / 2);
    top = actual === "above" ? token.top - GAP - size.height : token.top + token.height + GAP;
  }
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  left = clamp(left, x0, Math.max(x0, viewport.width - size.width - MARGIN));
  top = clamp(top, y0, Math.max(y0, viewport.height - size.height - MARGIN));
  return {left: Math.round(left), top: Math.round(top), side: actual};
}

/** Space kept between two tooltips that stand next to each other. */
export const BOX_GAP = 4;

/**
 * Whether two rectangles overlap, with a little air between them.
 * @param {{left: number, top: number, width: number, height: number}} a
 * @param {{left: number, top: number, width: number, height: number}} b
 * @param {number} [air]
 * @returns {boolean}
 */
export function overlaps(a, b, air=BOX_GAP) {
  return (a.left < b.left + b.width + air) && (b.left < a.left + a.width + air)
    && (a.top < b.top + b.height + air) && (b.top < a.top + a.height + air);
}

/**
 * The position of a tooltip on exactly one side of its token (no flipping), kept inside the window.
 * @param {{left: number, top: number, width: number, height: number}} token
 * @param {{width: number, height: number}} size
 * @param {{width: number, height: number}} viewport
 * @param {"right"|"left"|"above"|"below"} side
 * @returns {{left: number, top: number, side: string}}
 */
export function placeOnSide(token, size, viewport, side) {
  const x0 = (viewport.left ?? 0) + MARGIN;
  const y0 = (viewport.top ?? 0) + MARGIN;
  let left;
  let top;
  if ( (side === "right") || (side === "left") ) {
    left = side === "right" ? token.left + token.width + GAP : token.left - GAP - size.width;
    top = token.top + ((token.height - size.height) / 2);
  }
  else {
    left = token.left + ((token.width - size.width) / 2);
    top = side === "above" ? token.top - GAP - size.height : token.top + token.height + GAP;
  }
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  left = clamp(left, x0, Math.max(x0, viewport.width - size.width - MARGIN));
  top = clamp(top, y0, Math.max(y0, viewport.height - size.height - MARGIN));
  return {left: Math.round(left), top: Math.round(top), side};
}

/**
 * Like placeTooltip, but a tooltip that would cover one of the boxes already placed moves out of the way. Tried in this
 * order: the other sides of its token (the usual side first, then right, left, below, above), then the same sides slid
 * along the token past the boxes in the way (for example right of the token but below the box next to it). A place must
 * lie inside the window, clear of the placed boxes and clear of the token itself. Without such a place the usual one
 * stays. The result only depends on the positions and the order of the boxes, so nothing jumps while tokens stand still.
 * @param {{left: number, top: number, width: number, height: number}} token
 * @param {{width: number, height: number}} size
 * @param {{width: number, height: number}} viewport
 * @param {"right"|"above"|"below"} side
 * @param {{left: number, top: number, width: number, height: number}[]} taken   Boxes placed before
 * @returns {{left: number, top: number, side: string}}
 */
export function placeAvoiding(token, size, viewport, side, taken) {
  const usual = placeTooltip(token, size, viewport, side);
  const box = place => ({left: place.left, top: place.top, width: size.width, height: size.height});
  if ( !taken?.length || !taken.some(other => overlaps(box(usual), other)) ) return usual;
  const inside = place => (place.left >= (viewport.left ?? 0) + MARGIN) && (place.top >= (viewport.top ?? 0) + MARGIN)
    && (place.left + size.width <= viewport.width - MARGIN) && (place.top + size.height <= viewport.height - MARGIN);
  const free = place => {
    const rect = box(place);
    return inside(place) && !overlaps(rect, token, 0) && !taken.some(other => overlaps(rect, other));
  };
  const order = [usual.side, "right", "left", "below", "above"].filter((value, index, all) => all.indexOf(value) === index);
  const bases = order.map(candidate => placeOnSide(token, size, viewport, candidate));
  for ( const place of bases ) if ( free(place) ) return place;
  for ( const base of bases ) {
    const alongY = (base.side === "right") || (base.side === "left");
    const slides = [];
    for ( const other of taken ) {
      if ( !overlaps(box(base), other) ) continue;
      if ( alongY ) slides.push({...base, top: other.top + other.height + BOX_GAP}, {...base, top: other.top - size.height - BOX_GAP});
      else slides.push({...base, left: other.left + other.width + BOX_GAP}, {...base, left: other.left - size.width - BOX_GAP});
    }
    slides.sort((a, b) => (Math.abs(a.left - base.left) + Math.abs(a.top - base.top))
      - (Math.abs(b.left - base.left) + Math.abs(b.top - base.top)));
    for ( const place of slides ) if ( free(place) ) return place;
  }
  return usual;
}
