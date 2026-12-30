/**
 * The field configuration (GM): which values the tooltip shows, in which order, who sees them and how, plus own
 * fields from a data path. A live preview shows a selected token as the GM, its owner (or an observer) and another
 * player see it. The data path of an own field comes from a picker (the common values of the system or every value of
 * the preview token), from the browser's suggestions or typed by hand, with the value of the preview token below it. The
 * format "Several values" takes a text with data paths in curly brackets, the picker puts its values where the cursor is. The
 * icon of an own field comes from a sheet of icons, for a new field and for those in the list, with a color and with
 * pictures the GM uploads or takes from the server.
 */

import {COMBINED, cleanCombined, insertValue, isCombined, singleValue, splitCombined} from "./combined.mjs";
import {MODULE_ID, TEMPLATES, addSettingsGear, esc, fieldLabel, isShown, setting, t} from "./config.mjs";
import {tooltipData, tooltipMarkup} from "./content.mjs";
import {DEFENSE_DISPLAYS, DISPLAYS, customDefinition, fieldsFor, moveField, newCustomId, sanitizeCustom, toStored} from "./fields.mjs";
import {MODES, buildExport, changeDetails, exportName, parseImport, planImport} from "./transfer.mjs";
import {describable, formatValue} from "./format.mjs";
import {fileRights, imageExtensions, uploadIcons, uploadedIcons} from "./icon-files.mjs";
import {DEFAULT_ICON, ICON_COLORS, ICON_GROUPS, cleanColor, cleanIcon, cleanImage, iconMarkup, iconName} from "./icons.mjs";
import {entryLabel, flattenPaths, groupEntries, normalizePath, previewValue, searchEntries, shortlistFor, suggestLabel,
  takenPaths, topGroup} from "./paths.mjs";
import {CUSTOM_FORMATS, getPath, presetFor} from "./presets.mjs";
import {ENV} from "./reader.mjs";
import {currentFields, registeredFields} from "./registry.mjs";
import {shortlistOf} from "./shortlists.mjs";
import {renderTip, tipUsed} from "./tips.mjs";
import {countFeature} from "./usage.mjs";
import {AUDIENCES, DISPOSITIONS, FORM_KEYS, FORMS, TOKEN_SCOPES} from "./visibility.mjs";

/** At most this many values in the picker at once (search narrows the rest). */
const PICKER_ROWS = 600;

const {ApplicationV2, HandlebarsApplicationMixin, DialogV2} = foundry.applications.api;

export class FieldConfig extends HandlebarsApplicationMixin(ApplicationV2) {
  /** @override */
  static DEFAULT_OPTIONS = {
    id: "stt-fields",
    classes: ["stt-app", "stt-fields"],
    tag: "form",
    window: {title: "STT.Fields.title", icon: "fa-solid fa-message", resizable: true},
    position: {width: 1384, height: 700},
    form: {handler: FieldConfig.#onSubmit, submitOnChange: false, closeOnSubmit: false},
    actions: {
      moveUp: FieldConfig.#onMoveUp,
      moveDown: FieldConfig.#onMoveDown,
      removeField: FieldConfig.#onRemove,
      addField: FieldConfig.#onAdd,
      resetFields: FieldConfig.#onReset,
      exportFields: FieldConfig.#onExport,
      importFields: FieldConfig.#onImport,
      togglePicker: FieldConfig.#onTogglePicker,
      pickerTab: FieldConfig.#onPickerTab,
      pickPath: FieldConfig.#onPickPath,
      openIcons: FieldConfig.#onOpenIcons,
      closeIcons: FieldConfig.#onCloseIcons,
      pickIcon: FieldConfig.#onPickIcon,
      pickColor: FieldConfig.#onPickColor,
      uploadIcons: FieldConfig.#onUploadIcons,
      browseIcons: FieldConfig.#onBrowseIcons
    }
  };

  /** @override */
  static PARTS = {main: {template: `${TEMPLATES}/fields.hbs`, scrollable: [".stt-field-list"]}};

  /** The working copy of the field list, saved with the save button. */
  #fields = currentFields();

  /** The disposition the "other player" preview uses ("" = the token's own, "party" = a party member). */
  #previewDisposition = "";

  /** What the GM entered for a new own field, kept across redraws. */
  #draft = {label: "", path: "", format: CUSTOM_FORMATS[0], icon: DEFAULT_ICON, color: null};

  /** The picker of data paths: open, its tab ("common" or "all") and the search. */
  #picker = {open: false, tab: "common", query: ""};

  /** Whose icon the open icon sheet changes: the id of an own field, "" for the new field, null while it is closed. */
  #iconsFor = null;

  /** The pictures the sheet offers next to the icons of the font. */
  #ownIcons = new Set();

  /** The values the picker lists right now. */
  #pickerRows = [];

  /** The token and actor the browser's path suggestions were made for. */
  #suggestionsFor = null;

  /** @override */
  get title() {
    return t("STT.Fields.title");
  }

  /**
   * The token the preview and the picker read: the one a sample window carries (sample-windows.mjs), else the
   * selected token of the scene.
   * @returns {Token|null}
   */
  #token() {
    return this.sampleToken ?? FieldConfig.previewToken();
  }

  /** @override */
  async _prepareContext() {
    const preset = presetFor(game.system.id);
    const choices = keys => Object.fromEntries(keys.map(key => [key, t(`STT.Choice.${key}`)]));
    const formColumns = FORM_KEYS.map(key => ({key, label: t(`STT.Disposition.${key}`)}));
    const last = this.#fields.length - 1;
    const fields = this.#fields.map((field, index) => {
      const forms = describable(field) ? FORMS : FORMS.filter(f => f !== "descriptive");
      const defense = field.type === "defenses";
      const hasDisplay = defense || ["resource", "bar"].includes(field.type);
      // A defense line is short unless the GM chose the spelled out names
      const config = defense ? {...field.config, display: field.config.display === "long" ? "long" : "short"} : field.config;
      return {
        id: field.id,
        label: fieldLabel(field),
        iconHtml: iconMarkup(field),
        type: t(`STT.Type.${field.type}`),
        custom: !!field.custom,
        external: !!field.external,
        path: field.path ?? "",
        // The actor types by the names the system gives them ("Spielercharakter (SC)" instead of "character")
        types: (field.actorTypes ?? []).map(type => {
          const key = CONFIG.Actor?.typeLabels?.[type];
          return key ? game.i18n.localize(key) : type;
        }).join(", "),
        config,
        everyone: field.config.audience === "everyone",
        audienceChoices: choices(AUDIENCES),
        tokensChoices: choices(TOKEN_SCOPES),
        formChoices: choices(forms),
        forms: formColumns.map(column => ({...column, value: field.config.forms[column.key]})),
        hasDisplay,
        displayChoices: choices(defense ? DEFENSE_DISPLAYS : DISPLAYS),
        first: index === 0,
        last: index === last
      };
    });
    return {
      preset: presetName(preset.id),
      system: game.system.title,
      intro: (presetName(preset.id) === game.system.title) ? t("STT.Fields.introOwn", {system: game.system.title})
        : t("STT.Fields.intro", {preset: presetName(preset.id), system: game.system.title}),
      fields,
      formats: Object.fromEntries(CUSTOM_FORMATS.map(f => [f, t(`STT.Type.${f}`)])),
      draft: this.#draft,
      draftIconHtml: iconMarkup(this.#draft),
      iconColors: Object.entries(ICON_COLORS).map(([key, color]) => ({color, label: t(`STT.Icons.color.${key}`)})),
      fileRights: fileRights(),
      formColumns,
      dispositions: [{key: "", label: t("STT.Fields.ownDisposition")}, ...formColumns],
      previewDisposition: this.#previewDisposition
    };
  }

  /** @override */
  async _renderFrame(options) {
    const frame = await super._renderFrame(options);
    addSettingsGear(frame);
    return frame;
  }

  /** @override */
  _onFirstRender(context, options) {
    super._onFirstRender(context, options);
    // The form element stays across redraws, so it gets the listeners once
    this.element.addEventListener("change", event => this.#onChange(event));
    this.element.addEventListener("input", event => this.#onInput(event));
    this.element.addEventListener("keydown", event => this.#onKeyDown(event));
    // A click in the window outside the picker or the icon sheet closes it (clicks on the scene keep it open to select a token)
    this.element.addEventListener("pointerdown", event => {
      if ( this.#picker.open && !event.target.closest(".stt-picker, [data-action=togglePicker]") ) this.#setPicker(false);
      if ( (this.#iconsFor !== null) && !event.target.closest(".stt-icon-sheet, [data-action=openIcons]") ) this.#setIcons(null);
    });
  }

  /** @override */
  _onRender(context, options) {
    super._onRender(context, options);
    this.element.dataset.sttTheme = setting("theme");
    this.#suggestionsFor = null;
    this.#setIcons(null);
    this.#setPicker(this.#picker.open);
    this.#updateFormat();
    // The box is a new one, the next value of the picker goes behind the text
    if ( this.#draft.format === COMBINED ) this.#setPath(this.#draft.path);
    this.updatePreview();
    renderTip(this.element.querySelector(".window-content"), MODULE_ID, {app: this});
  }

  /**
   * Take the values of the form into the working copy.
   * @param {Event} event
   */
  #onChange(event) {
    const target = event.target;
    if ( target.name === "previewDisposition" ) {
      this.#previewDisposition = target.value;
      this.updatePreview();
      return;
    }
    if ( target.closest(".stt-add") ) return;
    const before = this.#fields.map(f => f.config.audience).join();
    this.#readForm();
    // The row fades and comes back with its box
    if ( target.name?.endsWith(".enabled") ) target.closest(".stt-field")?.classList.toggle("off", !target.checked);
    if ( this.#fields.map(f => f.config.audience).join() !== before ) this.render();
    else this.updatePreview();
  }

  /** Read the configuration of every field from the form. */
  #readForm() {
    const elements = this.element.elements ?? this.element.querySelector("form")?.elements;
    if ( !elements ) return;
    const value = name => elements.namedItem(name);
    for ( const field of this.#fields ) {
      const enabled = value(`${field.id}.enabled`);
      if ( enabled ) field.config.enabled = enabled.checked;
      const audience = value(`${field.id}.audience`);
      if ( audience ) field.config.audience = audience.value;
      const tokens = value(`${field.id}.tokens`);
      if ( tokens ) field.config.tokens = tokens.value;
      for ( const key of FORM_KEYS ) {
        const form = value(`${field.id}.forms.${key}`);
        if ( form ) field.config.forms[key] = form.value;
      }
      const display = value(`${field.id}.display`);
      if ( display ) field.config.display = display.value;
    }
  }

  /**
   * The token the preview shows: the selected one, else the first token with an actor on the scene.
   * @returns {Token|null}
   */
  static previewToken() {
    if ( !canvas?.ready ) return null;
    return canvas.tokens.controlled[0] ?? canvas.tokens.placeables.find(t => t.actor) ?? null;
  }

  /** Draw the three preview tooltips. */
  updatePreview() {
    const box = this.element?.querySelector(".stt-preview");
    if ( !box ) return;
    const token = this.#token();
    const name = box.querySelector(".stt-preview-token");
    if ( name ) name.textContent = token ? token.document.name : t("STT.Fields.noToken");
    const chosen = this.#previewDisposition;
    const disposition = DISPOSITIONS[chosen] ?? token?.document.disposition;
    const party = chosen ? chosen === "party" : !!token?.actor?.hasPlayerOwner;
    const viewers = {
      gm: {isGM: true, isOwner: true, disposition, party},
      owner: {isGM: false, isOwner: true, disposition, party},
      other: {isGM: false, isOwner: false, disposition, party}
    };
    for ( const [key, viewer] of Object.entries(viewers) ) {
      const slot = box.querySelector(`[data-viewer="${key}"] .stt-tooltip`);
      if ( !slot ) continue;
      const data = token ? tooltipData(token, {fields: this.#fields, viewer, preview: true}) : null;
      slot.dataset.sttTheme = setting("theme");
      slot.dataset.size = "normal";
      slot.innerHTML = data ? tooltipMarkup(data) : `<div class="stt-empty">${esc(t("STT.Fields.nothing"))}</div>`;
    }
    this.#updateSuggestions(token);
    this.#updatePathValue();
    if ( this.#picker.open ) this.#renderPicker({keepScroll: true});
  }

  /* -------------------------------------------- */
  /*  Data path of an own field                   */
  /* -------------------------------------------- */

  /**
   * Inputs of the add row: keep what the GM entered, show the value of the path, search the picker.
   * @param {Event} event
   */
  #onInput(event) {
    const target = event.target;
    if ( !target.closest?.(".stt-add") ) return;
    if ( target.name === "iconColor" ) {
      this.#setLook({color: cleanColor(target.value)});
      return;
    }
    if ( target.name === "pickerSearch" ) {
      this.#picker.query = target.value;
      this.#renderPicker();
      return;
    }
    if ( target.name === "customLabel" ) this.#draft.label = target.value;
    else if ( target.name === "customPath" ) {
      this.#draft.path = target.value;
      if ( isCombined(target.value) ) this.#draft.format = COMBINED;
    }
    else if ( target.name === "customFormat" ) this.#changeFormat(target.value);
    if ( !["customPath", "customFormat"].includes(target.name) ) return;
    this.#updateFormat();
    this.#updatePathValue();
  }

  /**
   * Another format for the new field. A data path that is already there becomes the first of several values, and the only
   * value of a text a plain path again.
   * @param {string} format
   */
  #changeFormat(format) {
    const path = format === COMBINED ? cleanCombined(`{${this.#draft.path}}`) : singleValue(this.#draft.path);
    this.#draft.format = format;
    if ( path ) this.#setPath(path);
  }

  /**
   * Write the path box, with the cursor behind the new text.
   * @param {string} path
   * @param {number} [cursor]
   */
  #setPath(path, cursor=path.length) {
    this.#draft.path = path;
    const input = this.element.querySelector(".stt-add [name=customPath]");
    input.value = path;
    input.setSelectionRange(cursor, cursor);
  }

  /** The format box and the hints of the add row: a text with several values has no other format. */
  #updateFormat() {
    const box = this.element?.querySelector(".stt-add");
    if ( !box ) return;
    const combined = this.#draft.format === COMBINED;
    const select = box.querySelector("[name=customFormat]");
    select.value = this.#draft.format;
    select.disabled = combined && isCombined(this.#draft.path) && !singleValue(this.#draft.path);
    const input = box.querySelector("[name=customPath]");
    input.placeholder = t(combined ? "STT.Combined.example" : "STT.Fields.customPath");
    // A suggestion of the browser would replace the whole text
    if ( combined ) input.removeAttribute("list");
    else input.setAttribute("list", "stt-fields-paths");
    for ( const hint of box.querySelectorAll("[data-hint-for]") ) hint.hidden = (hint.dataset.hintFor === COMBINED) !== combined;
  }

  /**
   * Keys in the add row: Enter adds the field (it would save the whole form otherwise) or, in the search, picks the
   * first value. Escape closes the picker or the icon sheet.
   * @param {KeyboardEvent} event
   */
  #onKeyDown(event) {
    const target = event.target;
    if ( !target.closest?.(".stt-add") ) return;
    if ( (event.key === "Escape") && this.#picker.open ) {
      event.preventDefault();
      event.stopPropagation();
      this.#setPicker(false);
      this.element.querySelector("[data-action=togglePicker]")?.focus();
      return;
    }
    if ( (event.key === "Escape") && (this.#iconsFor !== null) ) {
      event.preventDefault();
      event.stopPropagation();
      FieldConfig.#onCloseIcons.call(this);
      return;
    }
    if ( (event.key !== "Enter") || (target.tagName !== "INPUT") ) return;
    event.preventDefault();
    if ( target.name === "pickerSearch" ) {
      if ( this.#pickerRows.length ) this.#pick(this.#pickerRows[0]);
    }
    else if ( ["customLabel", "customPath"].includes(target.name) ) FieldConfig.#onAdd.call(this);
  }

  /**
   * The value of a path on a token as the tooltip would show it.
   * @param {string} path
   * @param {string} format
   * @param {Token|null} token
   * @returns {{raw: *, text: string|null}|null}   null: the token has no value there
   */
  #valueOn(path, format, token) {
    const actor = token?.actor;
    const clean = format === COMBINED ? path : normalizePath(path);
    if ( !actor || !clean ) return null;
    const raw = format === COMBINED ? null
      : (clean.startsWith("token.") ? getPath(token.document, clean.slice(6)) : getPath(actor, clean));
    if ( raw === undefined ) return null;
    let content = null;
    try {
      const field = customDefinition({id: "custom-preview", label: "-", path: clean, format}, presetFor(game.system.id).id);
      const value = field.read({actor, token: token.document, env: ENV});
      content = formatValue({...field, config: {display: "number"}}, value, "exact", t);
    } catch(err) {
      content = null;
    }
    return {raw, text: content?.text ?? null};
  }

  /** The line under the path: the value of the preview token there, or that it has none. */
  #updatePathValue() {
    const line = this.element?.querySelector(".stt-path-value");
    if ( !line ) return;
    const combined = this.#draft.format === COMBINED;
    const path = combined ? this.#draft.path.trim() : normalizePath(this.#draft.path);
    line.hidden = !path;
    line.classList.remove("missing");
    if ( !path ) return;
    if ( combined && !cleanCombined(path) ) {
      line.textContent = t("STT.Combined.brackets");
      line.classList.add("missing");
      return;
    }
    const token = this.#token();
    if ( !token?.actor ) {
      line.textContent = t("STT.Picker.noPreviewToken");
      return;
    }
    const name = token.document.name;
    if ( combined ) {
      this.#updateCombinedValue(line, cleanCombined(path), token);
      return;
    }
    const found = this.#valueOn(path, this.#draft.format, token);
    if ( !found ) {
      line.textContent = t("STT.Picker.notFound", {name});
      line.classList.add("missing");
    }
    else if ( found.text === null ) {
      line.textContent = t("STT.Picker.noFit", {name, value: previewValue(found.raw) || "-",
        format: t(`STT.Type.${this.#draft.format}`)});
      line.classList.add("missing");
    }
    else line.textContent = t("STT.Picker.valueAt", {name, value: found.text});
  }

  /**
   * The line under a text with several values: how the tooltip shows it, and which of the values the token does not have.
   * @param {HTMLElement} line
   * @param {string} text
   * @param {Token} token
   */
  #updateCombinedValue(line, text, token) {
    const name = token.document.name;
    const paths = splitCombined(text).filter(part => typeof part === "object").map(part => part.path);
    const missing = [...new Set(paths)].filter(path => !this.#valueOn(`{${path}}`, COMBINED, token)?.text);
    const shown = this.#valueOn(text, COMBINED, token)?.text;
    line.classList.toggle("missing", !!missing.length);
    if ( !shown ) line.textContent = t("STT.Combined.none", {name});
    else if ( missing.length ) line.textContent = t("STT.Combined.missing", {name, value: shown, paths: missing.join(", ")});
    else line.textContent = t("STT.Picker.valueAt", {name, value: shown});
  }

  /**
   * The browser's suggestions for the path: the common values and every value of the preview token.
   * @param {Token|null} token
   */
  #updateSuggestions(token) {
    const list = this.element?.querySelector("#stt-fields-paths");
    if ( !list ) return;
    const key = token?.actor ? `${token.id}.${token.actor.id}` : "";
    if ( this.#suggestionsFor === key ) return;
    this.#suggestionsFor = key;
    const i18n = {has: k => game.i18n.has(k), t};
    const options = new Map();
    for ( const entry of shortlistOf(presetFor(game.system.id).id) ) options.set(entry.path, entryLabel(entry, i18n));
    if ( token?.actor ) {
      for ( const entry of flattenPaths(token.actor.system) ) {
        if ( !options.has(entry.path) ) options.set(entry.path, previewValue(entry.value, 30));
      }
    }
    list.innerHTML = [...options].map(([path, label]) => `<option value="${esc(path)}"${label ? ` label="${esc(label)}"` : ""}>`)
      .join("");
  }

  /**
   * Open or close the picker.
   * @param {boolean} open
   */
  #setPicker(open) {
    this.#picker.open = open;
    const panel = this.element?.querySelector(".stt-picker");
    const button = this.element?.querySelector(".stt-pick-open");
    if ( !panel ) return;
    panel.hidden = !open;
    button?.setAttribute("aria-expanded", String(open));
    button?.classList.toggle("active", open);
    if ( !open ) return;
    this.#setIcons(null);
    this.#placeSheet(panel);
    const search = panel.querySelector("[name=pickerSearch]");
    if ( search && (search.value !== this.#picker.query) ) search.value = this.#picker.query;
    this.#renderPicker();
  }

  /**
   * Give a panel of the add row the whole room above that row, from the top of the column: it covers the heading and the
   * list as one sheet, so no line peeks out half covered above it (also when a search leaves few values).
   * @param {HTMLElement} panel
   */
  #placeSheet(panel) {
    // The hint of the button that was just clicked would stay on top of the row
    game.tooltip.deactivate();
    const main = this.element.querySelector(".stt-fields-main");
    const box = this.element.querySelector(".stt-add");
    const anchor = panel.offsetParent;
    if ( !main || !box || !anchor ) return;
    const column = main.getBoundingClientRect();
    const frame = anchor.getBoundingClientRect();
    const top = column.top + 4;
    // Down to the add box with its legend, nothing of the list peeks out between them
    const bottom = box.getBoundingClientRect().top - 2;
    panel.style.left = `${Math.round(column.left + 4 - frame.left)}px`;
    panel.style.right = `${Math.round(frame.right - (column.right - 4))}px`;
    panel.style.bottom = `${Math.round(frame.bottom - bottom)}px`;
    panel.style.height = `${Math.max(180, Math.round(bottom - top))}px`;
    panel.style.maxHeight = "none";
  }

  /**
   * The rows of the picker's current tab, before the search.
   * @returns {object[]|null}   null: the full list without a token
   */
  #pickerSource() {
    const token = this.#token();
    const preset = presetFor(game.system.id);
    const i18n = {has: k => game.i18n.has(k), t};
    // Several values: one with a field of its own can be among them, and the current value of a resource without its maximum
    const parts = this.#draft.format === COMBINED;
    const fields = parts ? [] : this.#fields;
    if ( this.#picker.tab === "common" ) {
      return shortlistFor(preset.id, fields).map(entry => {
        const found = token?.actor ? this.#valueOn(entry.path, entry.format, token) : null;
        return {path: entry.path, format: entry.format, label: entryLabel(entry, i18n), group: entry.group,
          text: found?.text ?? (found ? previewValue(found.raw) : ""), missing: !!token?.actor && !found};
      });
    }
    if ( !token?.actor ) return null;
    const known = new Map(shortlistOf(preset.id).map(entry => [entry.path, entry]));
    const taken = takenPaths(fields);
    return flattenPaths(token.actor.system, {parts}).map(entry => {
      const short = known.get(entry.path);
      return {path: entry.path, format: short?.format ?? entry.format, group: topGroup(entry.path),
        label: short ? entryLabel(short, i18n) : suggestLabel(entry.path), text: previewValue(entry.value),
        used: taken.has(entry.path)};
    });
  }

  /**
   * Draw the picker's tabs and list.
   * @param {object} [options]
   * @param {boolean} [options.keepScroll=false]
   */
  #renderPicker({keepScroll=false}={}) {
    const panel = this.element?.querySelector(".stt-picker");
    if ( !panel || panel.hidden ) return;
    const tab = this.#picker.tab;
    for ( const button of panel.querySelectorAll("[data-action=pickerTab]") ) {
      const active = button.dataset.tab === tab;
      button.classList.toggle("active", active);
      button.setAttribute("aria-selected", String(active));
    }
    const listBox = panel.querySelector(".stt-picker-list");
    const note = panel.querySelector(".stt-picker-note");
    const scroll = keepScroll ? listBox.scrollTop : 0;
    const source = this.#pickerSource();
    const token = this.#token();
    note.textContent = tab === "all" ? (token?.actor ? t("STT.Picker.valuesOf", {name: token.document.name}) : "")
      : (source?.length ? "" : t("STT.Picker.noCommon"));
    note.hidden = !note.textContent;
    if ( !source ) {
      this.#pickerRows = [];
      listBox.innerHTML = `<p class="stt-picker-empty">${esc(t("STT.Picker.noToken"))}</p>`;
      return;
    }
    const found = searchEntries(source, this.#picker.query);
    this.#pickerRows = found.slice(0, PICKER_ROWS);
    const index = new Map(this.#pickerRows.map((row, i) => [row, i]));
    const groups = groupEntries(this.#pickerRows, row => row.group, tab === "common" ? undefined : []);
    const groupName = key => (tab === "common" ? t(`STT.Group.${key}`) : key);
    let html = groups.map(({group, entries}) => `<section class="stt-pick-group"><h4>${esc(groupName(group))}</h4>`
      + entries.map(row => `<button type="button" class="stt-pick${row.used ? " used" : ""}${row.missing ? " missing" : ""}"`
        + ` data-action="pickPath" data-index="${index.get(row)}">`
        + `<span class="stt-pick-label">${esc(row.label)}</span>`
        + `<code class="stt-pick-path">${esc(row.path)}</code>`
        + `<span class="stt-pick-value">${esc(row.text || "-")}</span>`
        + `<span class="stt-pick-format">${row.used ? esc(t("STT.Picker.inUse")) : esc(t(`STT.Type.${row.format}`))}</span>`
        + `</button>`).join("") + `</section>`).join("");
    if ( !found.length ) html = `<p class="stt-picker-empty">${esc(t("STT.Picker.nothing"))}</p>`;
    else if ( found.length > PICKER_ROWS ) {
      html += `<p class="stt-picker-empty">${esc(t("STT.Picker.more", {count: found.length - PICKER_ROWS}))}</p>`;
    }
    listBox.innerHTML = html;
    listBox.scrollTop = scroll;
  }

  /**
   * Take a value of the picker: its path, a label to change at will and its format. With several values it goes into the
   * text where the cursor is, and the typing goes on behind it.
   * @param {{path: string, label: string, format: string}} row
   */
  #pick(row) {
    if ( !row ) return;
    if ( this.#draft.format === COMBINED ) {
      this.#pickInto(row);
      return;
    }
    this.#draft = {...this.#draft, label: String(row.label ?? "").slice(0, 40), path: row.path,
      format: CUSTOM_FORMATS.includes(row.format) ? row.format : "text"};
    const box = this.element.querySelector(".stt-add");
    box.querySelector("[name=customLabel]").value = this.#draft.label;
    box.querySelector("[name=customPath]").value = this.#draft.path;
    box.querySelector("[name=customFormat]").value = this.#draft.format;
    this.#setPicker(false);
    this.#updatePathValue();
    const label = box.querySelector("[name=customLabel]");
    label.focus();
    label.select();
  }

  /**
   * Put a value of the picker into the text with several values. The first one also suggests a label.
   * @param {{path: string, label: string}} row
   */
  #pickInto(row) {
    const box = this.element.querySelector(".stt-add");
    const input = box.querySelector("[name=customPath]");
    const {text, cursor} = insertValue(input.value, input.selectionStart, row.path);
    this.#setPath(text, cursor);
    if ( !this.#draft.label.trim() ) {
      this.#draft.label = String(row.label ?? "").slice(0, 40);
      box.querySelector("[name=customLabel]").value = this.#draft.label;
    }
    this.#setPicker(false);
    this.#updateFormat();
    this.#updatePathValue();
    input.focus();
    input.setSelectionRange(cursor, cursor);
  }

  /** @this {FieldConfig} */
  static #onTogglePicker() {
    this.#setPicker(!this.#picker.open);
    if ( this.#picker.open ) this.element.querySelector(".stt-picker [name=pickerSearch]")?.focus();
  }

  /** @this {FieldConfig} */
  static #onPickerTab(event, target) {
    this.#picker.tab = target.dataset.tab === "all" ? "all" : "common";
    this.#renderPicker();
  }

  /** @this {FieldConfig} */
  static #onPickPath(event, target) {
    this.#pick(this.#pickerRows[Number(target.closest("[data-index]")?.dataset.index)]);
  }

  /* -------------------------------------------- */
  /*  Icon of an own field                        */
  /* -------------------------------------------- */

  /**
   * The button that opens the icon sheet for a field.
   * @param {string} id   The id of an own field, "" for the new field
   * @returns {HTMLElement|null}
   */
  #iconButton(id) {
    const row = id ? `.stt-field[data-field-id="${CSS.escape(id)}"]` : ".stt-add >";
    return this.element?.querySelector(`${row} [data-action=openIcons]`) ?? null;
  }

  /**
   * Open the icon sheet for a field, or close it.
   * @param {string|null} id   The id of an own field, "" for the new field, null closes the sheet
   */
  #setIcons(id) {
    const panel = this.element?.querySelector(".stt-icon-sheet");
    if ( !panel ) return;
    const field = id ? this.#fields.find(f => f.custom && (f.id === id)) : null;
    const open = (id === "") || !!field;
    this.#iconsFor = open ? id : null;
    panel.hidden = !open;
    for ( const button of this.element.querySelectorAll("[data-action=openIcons]") ) {
      button.setAttribute("aria-expanded", String(open && (button === this.#iconButton(id))));
    }
    if ( !open ) return;
    this.#setPicker(false);
    this.#placeSheet(panel);
    const name = field ? fieldLabel(field) : this.#draft.label.trim();
    panel.querySelector("h3").textContent = name ? t("STT.Icons.forField", {name}) : t("STT.Icons.forNew");
    this.#renderIcons();
    // The keyboard goes on in the sheet, where Escape closes it
    (panel.querySelector(".stt-icon-choice.active") ?? panel.querySelector("[data-action=closeIcons]"))?.focus({preventScroll: true});
    uploadedIcons().then(paths => this.#addOwnIcons(paths));
  }

  /**
   * What the open icon sheet changes: an own field of the list or the new field.
   * @returns {{icon: string, color: string|null}}
   */
  #lookTarget() {
    return this.#fields.find(f => f.custom && (f.id === this.#iconsFor)) ?? this.#draft;
  }

  /** Draw the icon sheet: the pictures first, then the groups of icons, all in the chosen color, the chosen one marked. */
  #renderIcons() {
    const panel = this.element?.querySelector(".stt-icon-sheet");
    if ( !panel || (this.#iconsFor === null) ) return;
    const {icon: current, color} = this.#lookTarget();
    const own = new Set([...this.#fields.filter(f => f.custom).map(f => f.icon), current, ...this.#ownIcons].filter(cleanImage));
    const groups = [...(own.size ? [{group: "own", icons: [...own]}] : []), ...ICON_GROUPS];
    const list = panel.querySelector(".stt-icon-groups");
    const scroll = list.scrollTop;
    const focused = list.contains(document.activeElement) ? document.activeElement.dataset.icon : null;
    list.innerHTML = groups.map(({group, icons}) =>
      `<section class="stt-pick-group" data-group="${group}"><h4>${esc(t(`STT.Icons.group.${group}`))}</h4><div class="stt-icon-grid">`
      + icons.map(icon => `<button type="button" class="stt-icon-choice${icon === current ? " active" : ""}" data-action="pickIcon"`
        + ` data-icon="${esc(icon)}" aria-label="${esc(iconName(icon))}" aria-pressed="${icon === current}">${iconMarkup({icon, color})}</button>`)
        .join("") + "</div></section>").join("");
    list.scrollTop = scroll;
    if ( focused ) list.querySelector(`[data-icon="${CSS.escape(focused)}"]`)?.focus({preventScroll: true});
    for ( const button of panel.querySelectorAll("[data-action=pickColor]") ) {
      const active = button.dataset.color === (color ?? "");
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    }
    const any = panel.querySelector("[name=iconColor]");
    any.classList.toggle("active", !!color && !Object.values(ICON_COLORS).includes(color));
    any.value = color ?? "#8a5a3c";
  }

  /**
   * Offer more pictures in the open sheet.
   * @param {string[]} paths
   */
  #addOwnIcons(paths) {
    const before = this.#ownIcons.size;
    for ( const path of paths ) this.#ownIcons.add(path);
    if ( this.#ownIcons.size !== before ) this.#renderIcons();
  }

  /**
   * Give the field of the open sheet another icon or color and show it everywhere in the window.
   * @param {{icon?: string, color?: string|null}} change
   */
  #setLook(change) {
    if ( this.#iconsFor === null ) return;
    const look = Object.assign(this.#lookTarget(), change);
    const button = this.#iconButton(this.#iconsFor);
    if ( button ) button.innerHTML = iconMarkup(look);
    this.#renderIcons();
    if ( look !== this.#draft ) this.updatePreview();
  }

  /** @this {FieldConfig} */
  static #onOpenIcons(event, target) {
    const id = FieldConfig.#fieldId(target) ?? "";
    this.#setIcons(this.#iconsFor === id ? null : id);
  }

  /** @this {FieldConfig} */
  static #onCloseIcons() {
    const button = this.#iconButton(this.#iconsFor);
    this.#setIcons(null);
    button?.focus();
  }

  /** @this {FieldConfig} */
  static #onPickIcon(event, target) {
    const icon = cleanIcon(target.closest("[data-icon]")?.dataset.icon);
    if ( icon ) this.#setLook({icon});
  }

  /** @this {FieldConfig} */
  static #onPickColor(event, target) {
    this.#setLook({color: cleanColor(target.dataset.color)});
  }

  /** @this {FieldConfig} */
  static async #onUploadIcons() {
    game.tooltip.deactivate();
    const files = await FieldConfig.#chooseFiles({accept: imageExtensions().join(","), multiple: true});
    if ( !files.length ) return;
    const {paths, failed} = await uploadIcons(files);
    if ( failed.length ) ui.notifications.warn(t("STT.Icons.uploadFailed", {name: failed.join(", ")}));
    if ( !paths.length ) return;
    this.#addOwnIcons(paths);
    this.#setLook({icon: paths[0]});
    this.element?.querySelector(".stt-icon-groups")?.scrollTo({top: 0});
  }

  /** @this {FieldConfig} */
  static #onBrowseIcons() {
    game.tooltip.deactivate();
    const FilePicker = foundry.applications.apps.FilePicker.implementation;
    new FilePicker({type: "image", current: cleanImage(this.#lookTarget().icon) ?? "", callback: path => {
      const icon = cleanImage(path);
      if ( !icon ) return;
      this.#addOwnIcons([icon]);
      this.#setLook({icon});
    }}).render({force: true});
  }

  /**
   * The index of the field of a clicked button.
   * @param {HTMLElement} target
   * @returns {string|undefined}
   */
  static #fieldId(target) {
    return target.closest("[data-field-id]")?.dataset.fieldId;
  }

  /** @this {FieldConfig} */
  static #onMoveUp(event, target) {
    this.#move(FieldConfig.#fieldId(target), -1);
  }

  /** @this {FieldConfig} */
  static #onMoveDown(event, target) {
    this.#move(FieldConfig.#fieldId(target), 1);
  }

  /**
   * Move a field and redraw.
   * @param {string} id
   * @param {number} step
   */
  #move(id, step) {
    this.#readForm();
    const order = moveField(this.#fields.map(f => f.id), id, step);
    this.#fields = order.map(fid => this.#fields.find(f => f.id === fid));
    this.render();
  }

  /** @this {FieldConfig} */
  static #onRemove(event, target) {
    this.#readForm();
    const id = FieldConfig.#fieldId(target);
    this.#fields = this.#fields.filter(f => !(f.custom && (f.id === id)));
    this.render();
  }

  /** @this {FieldConfig} */
  static #onAdd() {
    this.#readForm();
    const box = this.element.querySelector(".stt-add");
    const path = box.querySelector("[name=customPath]").value;
    const format = box.querySelector("[name=customFormat]").value;
    const custom = sanitizeCustom({
      id: newCustomId(this.#fields.map(f => f.id)),
      label: box.querySelector("[name=customLabel]").value,
      path: format === COMBINED ? path : normalizePath(path),
      format,
      icon: this.#draft.icon,
      color: this.#draft.color
    });
    if ( !custom ) {
      ui.notifications.warn(t(format === COMBINED ? "STT.Combined.invalid" : "STT.Fields.invalidCustom"));
      return;
    }
    const field = customDefinition(custom, presetFor(game.system.id).id);
    this.#fields.push({...field, config: {...field.defaults, forms: {...field.defaults.forms}}});
    this.#draft = {label: "", path: "", format: custom.format === COMBINED ? CUSTOM_FORMATS[0] : custom.format,
      icon: DEFAULT_ICON, color: null};
    this.#setPicker(false);
    if ( !this.isSample ) {
      countFeature(MODULE_ID, "customField");
      tipUsed(MODULE_ID, "customField");
    }
    this.render();
  }

  /** @this {FieldConfig} */
  static async #onReset() {
    const yes = await DialogV2.confirm({
      window: {title: t("STT.Fields.reset")},
      content: `<p>${esc(t("STT.Fields.resetConfirm"))}</p>`,
      rejectClose: false
    });
    if ( !yes ) return;
    this.#fields = fieldsFor(game.system.id, {}, registeredFields());
    this.render();
  }

  /** @this {FieldConfig} */
  static #onExport() {
    this.#readForm();
    const preset = presetFor(game.system.id);
    const data = buildExport({presetId: preset.id, systemId: game.system.id,
      moduleVersion: game.modules.get(MODULE_ID)?.version ?? "", fields: this.#fields});
    foundry.utils.saveDataToFile(JSON.stringify(data, null, 2), "application/json", exportName(preset.id));
    countFeature(MODULE_ID, "fieldsExported");
    tipUsed(MODULE_ID, "fieldsExported");
    ui.notifications.info(t("STT.Transfer.exported"));
  }

  /** @this {FieldConfig} */
  static async #onImport() {
    this.#readForm();
    const [file] = await FieldConfig.#chooseFiles({accept: ".json,application/json"});
    if ( !file ) return;
    const parsed = parseImport(await file.text());
    if ( !parsed.ok ) {
      ui.notifications.warn(t(`STT.Transfer.error.${parsed.reason}`));
      return;
    }
    const preset = presetFor(game.system.id);
    const plans = Object.fromEntries(MODES.map(mode => [mode, planImport({systemId: game.system.id, presetId: preset.id,
      current: this.#fields, imported: parsed, mode, registered: registeredFields()})]));
    const mode = await FieldConfig.#askImport(plans, parsed, preset.id);
    // Cancel or the close button give no mode, or the name of the button instead of a known mode
    if ( !mode || !plans[mode] ) return;
    this.#fields = plans[mode].fields;
    countFeature(MODULE_ID, "fieldsImported");
    tipUsed(MODULE_ID, "fieldsExported");
    ui.notifications.info(t("STT.Transfer.imported"));
    this.render();
  }

  /**
   * Let the GM pick files of the computer.
   * @param {object} options
   * @param {string} options.accept
   * @param {boolean} [options.multiple=false]
   * @returns {Promise<File[]>}   Empty when the GM cancels
   */
  static #chooseFiles({accept, multiple=false}) {
    return new Promise(resolve => {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = accept;
      input.multiple = multiple;
      input.addEventListener("change", () => resolve([...input.files]), {once: true});
      input.addEventListener("cancel", () => resolve([]), {once: true});
      input.click();
    });
  }

  /**
   * The list of changes an import makes, as markup.
   * @param {{fields: object[], changes: object[], unknown: string[]}} plan
   * @returns {string}
   */
  static #changesMarkup(plan) {
    const columns = {enabled: "colShow", audience: "colAudience", tokens: "colTokens", display: "colLook"};
    const what = key => {
      if ( key === "icon" ) return t("STT.Icons.name");
      return key.startsWith("forms.") ? `${t("STT.Fields.colOthers")} (${t(`STT.Disposition.${key.slice(6)}`)})`
        : t(`STT.Fields.${columns[key]}`);
    };
    const value = (key, v) => {
      if ( key === "icon" ) return iconMarkup(v, {label: iconName(v.icon)});
      return esc(typeof v === "boolean" ? t(v ? "STT.Transfer.on" : "STT.Transfer.off") : t(`STT.Choice.${v}`));
    };
    const icon = change => iconMarkup(change.field);
    const rows = plan.changes.map(change => {
      const name = change.field ? esc(fieldLabel(change.field)) : "";
      switch ( change.kind ) {
        case "added": return `<li data-kind="added"><span class="stt-import-name">${icon(change)}${name}</span>`
          + `<span class="stt-import-what">${esc(t("STT.Transfer.addedShort"))}</span></li>`;
        case "removed": return `<li data-kind="removed"><span class="stt-import-name">${icon(change)}${name}</span>`
          + `<span class="stt-import-what">${esc(t("STT.Transfer.removedShort"))}</span></li>`;
        case "changed": return `<li data-kind="changed"><span class="stt-import-name">${icon(change)}${name}</span>`
          + `<span class="stt-import-what">${changeDetails(change).map(d => `<span>${esc(what(d.key))}: `
          + (d.from === null ? "" : `<span class="stt-import-from">${value(d.key, d.from)}</span> <i class="fa-solid fa-arrow-right" inert></i> `)
          + `<strong>${d.to === null ? "" : value(d.key, d.to)}</strong></span>`).join("")}</span></li>`;
        default: return `<li data-kind="order"><span class="stt-import-name"><i class="fa-solid fa-arrows-up-down" inert></i>`
          + `${esc(t("STT.Transfer.order"))}</span></li>`;
      }
    });
    const count = kind => plan.changes.filter(c => c.kind === kind).length;
    const parts = [["changed", "summaryChanged"], ["added", "summaryAdded"], ["removed", "summaryRemoved"]]
      .filter(([kind]) => count(kind)).map(([kind, key]) => `<span data-kind="${kind}">${esc(t(`STT.Transfer.${key}`, {count: count(kind)}))}</span>`);
    const summary = parts.length ? parts.join("") : `<span>${esc(t("STT.Transfer.nothing"))}</span>`;
    return `<div class="stt-import-summary">${summary}</div>`
      + (rows.length ? `<ul class="stt-import-list">${rows.join("")}</ul>` : "");
  }

  /**
   * The content of the import question: the choice between merging and replacing, the changes and notes.
   * @param {object} plans    By mode
   * @param {object} parsed   The file
   * @param {string} presetId
   * @returns {string}
   */
  static importContent(plans, parsed, presetId) {
    const notes = [];
    if ( parsed.preset && (parsed.preset !== presetId) ) {
      notes.push(t("STT.Transfer.otherPreset", {preset: game.i18n.has(`STT.Preset.${parsed.preset}`) ? presetName(parsed.preset) : parsed.preset}));
    }
    if ( plans.merge.unknown.length ) notes.push(t("STT.Transfer.unknown", {count: plans.merge.unknown.length}));
    if ( parsed.dropped ) notes.push(t("STT.Transfer.dropped", {count: parsed.dropped}));
    return `<div class="stt-import-body">
      <input type="hidden" name="mode" value="merge">
      <div class="stt-import-modes" role="radiogroup" aria-label="${esc(t("STT.Transfer.modeLabel"))}">
        <button type="button" role="radio" aria-checked="true" class="active" data-mode="merge">
          <i class="fa-solid fa-code-merge" inert></i> ${esc(t("STT.Transfer.merge"))}</button>
        <button type="button" role="radio" aria-checked="false" data-mode="replace">
          <i class="fa-solid fa-right-left" inert></i> ${esc(t("STT.Transfer.replace"))}</button>
      </div>
      <p class="stt-import-hint" data-hint>${esc(t("STT.Transfer.mergeHint"))}</p>
      <div class="stt-import-changes">${FieldConfig.#changesMarkup(plans.merge)}</div>
      ${notes.map(note => `<p class="stt-import-note"><i class="fa-solid fa-circle-info" inert></i> ${esc(note)}</p>`).join("")}
      <p class="stt-import-foot">${esc(t("STT.Transfer.foot"))}</p>
    </div>`;
  }

  /**
   * Wire the import question: the mode buttons switch the list of changes.
   * @param {object} dialog   The DialogV2
   * @param {object} plans    By mode
   */
  static wireImport(dialog, plans) {
    const frame = dialog.element;
    frame.dataset.sttTheme = setting("theme");
    const changes = frame.querySelector(".stt-import-changes");
    const hint = frame.querySelector("[data-hint]");
    const field = frame.querySelector("input[name=mode]");
    for ( const button of frame.querySelectorAll(".stt-import-modes [data-mode]") ) {
      button.addEventListener("click", () => {
        const mode = button.dataset.mode;
        field.value = mode;
        for ( const other of frame.querySelectorAll(".stt-import-modes [data-mode]") ) {
          other.classList.toggle("active", other === button);
          other.setAttribute("aria-checked", String(other === button));
        }
        hint.textContent = t(mode === "replace" ? "STT.Transfer.replaceHint" : "STT.Transfer.mergeHint");
        changes.innerHTML = FieldConfig.#changesMarkup(plans[mode]);
      });
    }
  }

  /**
   * Show what an import would change, with the choice between merging and replacing.
   * @param {object} plans    By mode
   * @param {object} parsed   The file
   * @param {string} presetId
   * @returns {Promise<"merge"|"replace"|null>}
   */
  static #askImport(plans, parsed, presetId) {
    return DialogV2.wait({
      window: {title: t("STT.Transfer.title"), icon: "fa-solid fa-file-import"},
      classes: ["stt-app", "stt-import"],
      position: {width: 520},
      content: FieldConfig.importContent(plans, parsed, presetId),
      rejectClose: false,
      buttons: [
        {action: "apply", label: t("STT.Transfer.apply"), icon: "fa-solid fa-check", default: true,
          callback: (event, button) => button.form.elements.mode.value},
        {action: "cancel", label: t("STT.Transfer.cancel"), icon: "fa-solid fa-xmark", callback: () => null}
      ],
      render: (event, dialog) => FieldConfig.wireImport(dialog, plans)
    });
  }

  /** @this {FieldConfig} */
  static async #onSubmit() {
    // A sample window (sample-windows.mjs) saves nothing
    if ( this.isSample ) return;
    this.#readForm();
    const preset = presetFor(game.system.id);
    const stored = foundry.utils.deepClone(setting("fieldConfig") ?? {});
    stored[preset.id] = toStored(this.#fields);
    await game.settings.set(MODULE_ID, "fieldConfig", stored);
    countFeature(MODULE_ID, "fieldsSaved");
    ui.notifications.info(t("STT.Fields.saved"));
  }
}

/**
 * The name of a preset: its text, or the title of the installed game system when the text only repeats the system id
 * (a system whose name this module does not spell out itself).
 * @param {string} id
 * @returns {string}
 */
function presetName(id) {
  const text = t(`STT.Preset.${id}`);
  return ((text === id) && (game.system?.id === id)) ? game.system.title : text;
}

/**
 * Open the field configuration (GM).
 * @returns {Promise<FieldConfig>|undefined}
 */
export function openFields() {
  if ( !game.user.isGM ) return;
  const app = foundry.applications.instances.get("stt-fields") ?? new FieldConfig();
  if ( isShown(app) ) {
    app.bringToFront();
    return Promise.resolve(app);
  }
  return app.render({force: true});
}

/**
 * Redraw the preview when the selection or a value changed.
 */
export function refreshPreview() {
  const app = foundry.applications.instances.get("stt-fields");
  if ( isShown(app) ) app.updatePreview();
}
