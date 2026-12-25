import {MODULE_ID, TESTED_VERSIONS, openSettings, setting} from "./config.mjs";
import {registerDebug} from "./debug.mjs";
import {saveDebugFile} from "./debug-file.mjs";
import {registerHubModule} from "./hub.mjs";
import {registerTools} from "./menu.mjs";
import {openFields, refreshPreview} from "./fields-app.mjs";
import {registerFloaters} from "./floaters.mjs";
import {sampleWindows} from "./sample-windows.mjs";
import {applyModuleLanguage} from "./language.mjs";
import {clear, clearAll, concerns, concernsOrigin, followsOrigin, onCombatTurn, onDestroyToken, onHoverToken, onKey, onPinKey, onRefreshToken,
  onRenderTracker, refresh, reposition, watchPointer} from "./overlay.mjs";
import {currentFields, registerField, registeredFields} from "./registry.mjs";
import {noticeNewVersions, runSelfTest} from "./selftest.mjs";
import {changeLanguage, registerSettings} from "./settings.mjs";
import {registerTips} from "./tips.mjs";
import {registerUsage} from "./usage.mjs";

Hooks.once("init", () => {
  registerHubModule({moduleId: MODULE_ID, tested: TESTED_VERSIONS});
  registerTools(MODULE_ID, {tools: [{id: "fields", title: "STT.Fields.title", icon: "fa-solid fa-message", category: "scene", order: 60, visible: () => game.user.isGM, open: () => openFields()}]});
  registerSettings({
    language: value => changeLanguage(value, redraw),
    redraw,
    fields: () => {
      clear();
      refresh();
      refreshPreview();
    },
    openFields
  });
  // Counted only on the active GM's client, like every Sephral module
  registerUsage(MODULE_ID, {
    features: ["tooltipSession", "showAllHeld", "showAllToggled", "turnTooltips", "fieldsSaved", "customField", "floaterShown", "floaterRules", "distanceShown",
      "trackerTooltip", "fieldsExported", "fieldsImported", "hitChanceShown", "tooltipPinned", "pinsSeveral", "pinUnpinClick"],
    settings: ["theme", "enabled", "position", "size", "respectNames", "floaters", "showAllMode", "turnTooltips"]
  });
  game.keybindings.register(MODULE_ID, "showAll", {
    name: "STT.Keys.showAll",
    hint: "STT.Keys.showAllHint",
    editable: [{key: "AltLeft"}, {key: "AltRight"}],
    onDown: () => {
      onKey("down");
      return false;
    },
    onUp: () => {
      onKey("up");
      return false;
    },
    precedence: CONST.KEYBINDING_PRECEDENCE.NORMAL
  });
  game.keybindings.register(MODULE_ID, "pin", {
    name: "STT.Keys.pin",
    hint: "STT.Keys.pinHint",
    editable: [{key: "KeyP"}],
    onDown: () => onPinKey(),
    precedence: CONST.KEYBINDING_PRECEDENCE.NORMAL
  });
  registerTips(MODULE_ID, tips());
  registerDebug();

  Hooks.on("hoverToken", onHoverToken);
  Hooks.on("refreshToken", onRefreshToken);
  Hooks.on("destroyToken", onDestroyToken);
  Hooks.on("canvasPan", reposition);
  Hooks.on("canvasTearDown", clearAll);
  Hooks.on("updateCombat", onCombatTurn);
  Hooks.on("renderTokenHUD", clear);
  Hooks.on("renderCombatTracker", onRenderTracker);
  Hooks.on("controlToken", () => {
    refreshPreview();
    // Distances and elevation count from the selected token
    if ( followsOrigin() ) refresh();
  });
  Hooks.on("updateActor", actor => changed(actor));
  Hooks.on("updateToken", token => {
    changed(token.actor, token.id);
    if ( followsOrigin() ) refresh();
  });
  for ( const action of ["create", "update", "delete"] ) {
    Hooks.on(`${action}ActiveEffect`, effect => changed(actorOf(effect)));
    Hooks.on(`${action}Item`, item => changed(actorOf(item)));
  }
  Hooks.on(`${MODULE_ID}.fieldsChanged`, () => refresh());

  game.modules.get(MODULE_ID).api = {
    /** Add a field from another module: {id, label, type, read(actor, token) or path, systems?, icon?, defaults?}. */
    registerField,
    /** The configured fields of this world, in order. */
    fields: currentFields,
    /** The fields other modules registered. */
    registeredFields,
    /** Open the field configuration (GM). */
    openConfig: openFields,
    /** Redraw the tooltips on the screen. */
    refresh,
    /** Check the module (GM). */
    runSelfTest,
    /** Save the debug file of Sephral's modules (GM): about one chat message, or without an id the latest state. */
    saveDebugFile: messageId => saveDebugFile(messageId ?? null, {moduleId: MODULE_ID}),
    /** Windows filled with made-up tokens, nothing saved (translators, testing; see samples.mjs). */
    samples: () => sampleWindows()
  };
});

/**
 * The "Did you know?" tips: features that are useful and little used (usage data), shown in the field window.
 * @returns {object[]}
 */
function tips() {
  return [
    {key: "tooltipPinned", text: "STT.Tips.pin", available: () => setting("enabled")},
    {key: "showAllHeld", text: "STT.Tips.showAll", available: () => setting("enabled")},
    {key: "trackerTooltip", text: "STT.Tips.tracker", available: () => setting("enabled") && setting("trackerTooltip")},
    {key: "turnTooltips", text: "STT.Tips.turn", gm: true, player: false, show: () => openSettings(),
      used: () => setting("turnTooltips")},
    {key: "customField", text: "STT.Tips.customField", player: false, highlight: "[data-action=togglePicker]"},
    {key: "fieldsExported", text: "STT.Tips.transfer", player: false, highlight: "[data-action=exportFields]"}
  ];
}

/** Applying a fixed module language loads its file; the rest of "ready" waits for it. */
let languageReady = Promise.resolve();

Hooks.once("i18nInit", () => {
  languageReady = applyModuleLanguage(setting("uiLanguage"));
});

Hooks.once("ready", async () => {
  await languageReady;
  watchPointer();
  registerFloaters();
  noticeNewVersions();
});

/**
 * The actor an effect or item belongs to.
 * @param {ActiveEffect|Item} document
 * @returns {Actor|null}
 */
function actorOf(document) {
  const parent = document?.parent;
  if ( !parent ) return null;
  return parent.documentName === "Actor" ? parent : (parent.parent?.documentName === "Actor" ? parent.parent : null);
}

/**
 * A value of a token changed: redraw its tooltip and the preview.
 * @param {Actor|null} actor
 * @param {string} [tokenId]
 */
function changed(actor, tokenId=null) {
  if ( concerns(actor, tokenId) || concernsOrigin(actor) ) refresh();
  refreshPreview();
}

/** Redraw after a setting changed: the tooltips build anew on the next hover. */
function redraw() {
  clear();
  refresh();
  refreshPreview();
}
