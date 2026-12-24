/**
 * The icons the GM can give an own field: Font Awesome names that exist in the icon font of Foundry 13 and 14, or the
 * path of a picture, both with a color if wanted. Pure data and helpers without Foundry.
 */

/** The icon of an own field without a choice. */
export const DEFAULT_ICON = "fa-solid fa-tag";

/** The icons to choose from, in groups (the group names are texts under STT.Icons.group). */
export const ICON_GROUPS = Object.freeze(Object.entries({
  body: "heart heart-pulse heart-crack droplet shield shield-halved shield-heart helmet-battle shirt boot dumbbell hand-fist"
    + " hand person person-walking person-running feather bed lungs tooth bone face-dizzy skull skull-crossbones",
  mind: "brain eye eye-slash ear-listen lightbulb magnifying-glass comment comments masks-theater user-ninja user-secret"
    + " user-group handshake book book-open scroll graduation-cap language compass map paw music key lock",
  combat: "sword swords dagger axe axe-battle mace hammer-war staff scythe bow-arrow gun bomb explosion burst crosshairs"
    + " bullseye person-falling shoe-prints arrows-up-down ruler gauge-high hourglass-half stopwatch clock",
  magic: "wand-sparkles wand-magic-sparkles hat-wizard hand-sparkles book-sparkles sparkles fire snowflake bolt wind water"
    + " hurricane leaf flask flask-round-potion moon sun star cross ankh eye-evil ghost dragon spider",
  gear: "coins coin sack sack-dollar gem ring crown treasure-chest box suitcase backpack weight-hanging campground campfire"
    + " candle-holder utensils drumstick-bite bread-slice wine-bottle hammer toolbox anchor ship horse",
  signs: "tag bookmark flag circle square diamond circle-check circle-xmark circle-info circle-question triangle-exclamation"
    + " plus minus percent hashtag infinity dice-d20 dice-d6 medal trophy ranking-star clover chart-simple layer-group"
}).map(([group, names]) => Object.freeze({group, icons: Object.freeze(names.split(" ").map(name => `fa-solid fa-${name}`))})));

/** Colors to choose from, readable on the light and the dark tooltips (their names are texts under STT.Icons.color). */
export const ICON_COLORS = Object.freeze({red: "#cc3b33", orange: "#d9742b", gold: "#b8921f", green: "#3f9a50", teal: "#2a9a94",
  blue: "#3d82cc", purple: "#8f62c9", pink: "#cc5a94", gray: "#857b72"});

/** The kinds of picture files an icon can be. */
const IMAGE_FILE = /\.(apng|avif|bmp|gif|jpe?g|png|svg|tiff?|webp)(\?[^#]*)?$/i;

const esc = value => String(value ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

/**
 * The path of a picture as it can stand in markup and styles, null when it is none: a file of the server or a web
 * address, with the characters encoded that would end a string there.
 * @param {*} path
 * @returns {string|null}
 */
export function cleanImage(path) {
  if ( (typeof path !== "string") || (path.length > 500) ) return null;
  const clean = path.trim().replace(/[\s"'()<>\\`]/g, c => `%${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")}`);
  if ( /^[a-z][a-z0-9+.-]*:/i.test(clean) && !/^https?:\/\//i.test(clean) ) return null;
  return IMAGE_FILE.test(clean) ? clean : null;
}

/**
 * An icon that can be used: the classes of one Font Awesome icon and nothing else, or the path of a picture. Else null.
 * @param {*} icon
 * @returns {string|null}
 */
export function cleanIcon(icon) {
  return ((typeof icon === "string") && /^fa-(solid|regular|brands) fa-[a-z0-9-]{1,40}$/.test(icon)) ? icon : cleanImage(icon);
}

/**
 * A color as #rrggbb, or null.
 * @param {*} color
 * @returns {string|null}
 */
export function cleanColor(color) {
  return ((typeof color === "string") && /^#[0-9a-f]{6}$/i.test(color)) ? color.toLowerCase() : null;
}

/**
 * The name of an icon in words, for screen readers: "hand fist", or the file name of a picture.
 * @param {string} icon
 * @returns {string}
 */
export function iconName(icon) {
  if ( !cleanImage(icon) ) return String(icon).replace(/^fa-\w+ fa-/, "").replaceAll("-", " ");
  const file = String(icon).split(/[?#]/)[0].split("/").pop().replace(/\.\w+$/, "");
  try {
    return decodeURIComponent(file);
  } catch {
    return file;
  }
}

/**
 * The markup of an icon. A picture with a color becomes a shape in that color, without one it shows as it is.
 * @param {{icon?: string|null, color?: string|null}} look
 * @param {object} [options]
 * @param {string} [options.label]   A name for screen readers, without one they skip the icon
 * @returns {string}
 */
export function iconMarkup({icon, color}={}, {label=""}={}) {
  const image = cleanImage(icon);
  const tint = cleanColor(color);
  const named = label ? ` role="img" aria-label="${esc(label)}"` : " inert";
  if ( !image ) return `<i class="${esc(icon || "fa-solid fa-circle")}"${tint ? ` style="color: ${tint}"` : ""}${named}></i>`;
  if ( !tint ) return `<img class="stt-icon-image" src="${esc(image)}" alt=""${named}>`;
  const mask = `url('${esc(image)}')`;
  return `<span class="stt-icon-image" style="background-color: ${tint}; -webkit-mask-image: ${mask}; mask-image: ${mask}"${named}></span>`;
}
