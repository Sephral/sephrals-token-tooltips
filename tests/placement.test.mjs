import assert from "node:assert/strict";
import test from "node:test";
import {BOX_GAP, GAP, MARGIN, onScreen, overlaps, placeAvoiding, placeOnSide, placeTooltip} from "../scripts/placement.mjs";

const viewport = {width: 1000, height: 800};
const size = {width: 200, height: 100};

test("right of the token, centered on its height", () => {
  const p = placeTooltip({left: 100, top: 300, width: 100, height: 100}, size, viewport, "right");
  assert.deepEqual(p, {left: 200 + GAP, top: 300, side: "right"});
});

test("flips to the left when the right side has no room", () => {
  const p = placeTooltip({left: 800, top: 300, width: 100, height: 100}, size, viewport, "right");
  assert.equal(p.side, "left");
  assert.equal(p.left, 800 - GAP - 200);
});

test("above flips below at the top edge, below flips above at the bottom", () => {
  assert.equal(placeTooltip({left: 400, top: 20, width: 100, height: 100}, size, viewport, "above").side, "below");
  assert.equal(placeTooltip({left: 400, top: 680, width: 100, height: 100}, size, viewport, "below").side, "above");
  const above = placeTooltip({left: 400, top: 400, width: 100, height: 100}, size, viewport, "above");
  assert.deepEqual(above, {left: 350, top: 400 - GAP - 100, side: "above"});
});

test("stays inside the window", () => {
  const p = placeTooltip({left: -50, top: -40, width: 60, height: 60}, size, viewport, "above");
  assert.ok(p.left >= MARGIN && p.top >= MARGIN);
  const huge = placeTooltip({left: 0, top: 0, width: 1000, height: 800}, size, viewport, "right");
  assert.ok(huge.left <= viewport.width - size.width - MARGIN);
});

test("a token counts as on screen while any part of it is inside the window", () => {
  const viewport = {width: 1600, height: 1000};
  assert.equal(onScreen({left: 100, top: 100, width: 100, height: 100}, viewport), true);
  assert.equal(onScreen({left: -90, top: 100, width: 100, height: 100}, viewport), true);
  assert.equal(onScreen({left: 1599, top: 999, width: 100, height: 100}, viewport), true);
  assert.equal(onScreen({left: -100, top: 100, width: 100, height: 100}, viewport), false);
  assert.equal(onScreen({left: 1600, top: 100, width: 100, height: 100}, viewport), false);
  assert.equal(onScreen({left: 2800, top: 1250, width: 100, height: 100}, viewport), false);
  assert.equal(onScreen({left: 100, top: -300, width: 100, height: 100}, viewport), false);
});

const box = (place, sz = size) => ({left: place.left, top: place.top, width: sz.width, height: sz.height});

test("overlaps: touching with air counts, clearly apart does not", () => {
  const a = {left: 0, top: 0, width: 100, height: 50};
  assert.equal(overlaps(a, {left: 50, top: 20, width: 100, height: 50}), true);
  assert.equal(overlaps(a, {left: 100 + BOX_GAP - 1, top: 0, width: 100, height: 50}), true);
  assert.equal(overlaps(a, {left: 100 + BOX_GAP, top: 0, width: 100, height: 50}), false);
  assert.equal(overlaps(a, {left: 0, top: 300, width: 10, height: 10}), false);
});

test("placeOnSide puts the box exactly on the asked side", () => {
  const token = {left: 400, top: 300, width: 100, height: 100};
  assert.equal(placeOnSide(token, size, viewport, "left").left, 400 - GAP - 200);
  assert.equal(placeOnSide(token, size, viewport, "below").top, 400 + GAP);
  assert.equal(placeOnSide(token, size, viewport, "above").top, 300 - GAP - 100);
  assert.equal(placeOnSide(token, size, viewport, "right").side, "right");
});

test("without anything in the way the usual place is kept", () => {
  const token = {left: 100, top: 300, width: 100, height: 100};
  assert.deepEqual(placeAvoiding(token, size, viewport, "right", []), placeTooltip(token, size, viewport, "right"));
  assert.deepEqual(placeAvoiding(token, size, viewport, "right", null), placeTooltip(token, size, viewport, "right"));
  const far = [{left: 700, top: 700, width: 200, height: 100}];
  assert.deepEqual(placeAvoiding(token, size, viewport, "right", far), placeTooltip(token, size, viewport, "right"));
});

test("a box that would cover an earlier one moves to a free side", () => {
  // Two tokens close together: the second tooltip on the right would lie over the first one
  const first = {left: 100, top: 300, width: 100, height: 100};
  const second = {left: 250, top: 300, width: 100, height: 100};
  const firstPlace = placeTooltip(first, size, viewport, "right");
  assert.equal(overlaps(box(placeTooltip(second, size, viewport, "right")), box(firstPlace)), true);
  const moved = placeAvoiding(second, size, viewport, "right", [box(firstPlace)]);
  assert.notEqual(moved.side, "right");
  assert.equal(overlaps(box(moved), box(firstPlace)), false);
  assert.equal(overlaps(box(moved), second, 0), false);
});

test("a moved box never lies over its own token", () => {
  const token = {left: 400, top: 300, width: 100, height: 100};
  const blocker = [{left: 410, top: 290, width: 220, height: 120}];
  const place = placeAvoiding(token, size, viewport, "right", blocker);
  assert.equal(overlaps(box(place), token, 0), false);
});

test("stable: the same positions give the same place, a nudge of the blocker far away changes nothing", () => {
  const token = {left: 250, top: 300, width: 100, height: 100};
  const blocker = {left: 210, top: 300, width: 200, height: 100};
  const a = placeAvoiding(token, size, viewport, "right", [blocker]);
  const b = placeAvoiding(token, size, viewport, "right", [blocker]);
  assert.deepEqual(a, b);
  const far = placeAvoiding(token, size, viewport, "right", [{...blocker, left: 700, top: 650}]);
  assert.deepEqual(far, placeTooltip(token, size, viewport, "right"));
});

test("when every side is taken the usual place stays", () => {
  const token = {left: 400, top: 300, width: 100, height: 100};
  const wall = [{left: 0, top: 0, width: 1000, height: 800}];
  assert.deepEqual(placeAvoiding(token, size, viewport, "right", wall), placeTooltip(token, size, viewport, "right"));
});

test("a later box keeps clear of several earlier ones", () => {
  const tokens = [{left: 100, top: 300, width: 100, height: 100}, {left: 250, top: 300, width: 100, height: 100},
    {left: 400, top: 300, width: 100, height: 100}];
  const taken = [];
  for ( const token of tokens ) {
    const place = placeAvoiding(token, size, viewport, "right", taken);
    taken.push(box(place));
  }
  for ( let i = 0; i < taken.length; i++ ) for ( let j = i + 1; j < taken.length; j++ ) assert.equal(overlaps(taken[i], taken[j], 0), false);
});

test("a dense row: the later box slides past the boxes in the way, still inside the window and clear of the tokens", () => {
  const tokens = [{left: 323, top: 342, width: 56, height: 56}, {left: 404, top: 342, width: 56, height: 56}];
  const big = {width: 210, height: 125};
  const win = {width: 1400, height: 900};
  const first = box(placeTooltip(tokens[0], big, win, "right"), big);
  const second = placeAvoiding(tokens[1], big, win, "right", [first]);
  assert.equal(overlaps(box(second, big), first), false);
  assert.equal(overlaps(box(second, big), tokens[1], 0), false);
  assert.ok(second.left >= MARGIN && second.top >= MARGIN && second.left + big.width <= win.width - MARGIN);
});

test("the free part of the window: a tooltip keeps clear of the sidebar on the right and the controls on the left", () => {
  const size = {width: 260, height: 120};
  // Sidebar from x 1300: right of the token there is no room, the tooltip flips left instead of going under the sidebar
  const area = {left: 60, top: 0, width: 1300, height: 900};
  const nearSidebar = placeTooltip({left: 1150, top: 400, width: 100, height: 100}, size, area, "right");
  assert.equal(nearSidebar.side, "left");
  assert.ok(nearSidebar.left + size.width <= 1300 - MARGIN);
  // Next to the controls the clamp keeps it right of them
  const nearControls = placeTooltip({left: 40, top: 400, width: 100, height: 100}, size, area, "above");
  assert.ok(nearControls.left >= 60 + MARGIN);
  // Without the edges it works as before
  assert.deepEqual(placeTooltip({left: 40, top: 400, width: 100, height: 100}, size, {width: 1300, height: 900}, "above").left, MARGIN);
  const avoid = placeAvoiding({left: 1150, top: 400, width: 100, height: 100}, size, area, "right",
    [{left: 880, top: 380, width: 260, height: 140}]);
  assert.ok(avoid.left + size.width <= 1300 - MARGIN, JSON.stringify(avoid));
});
