/**
 * The GM's own icons: pictures uploaded into a folder of the world, small enough for a tooltip.
 */

import {MODULE_ID} from "./config.mjs";
import {cleanImage} from "./icons.mjs";

/** The longest side of an uploaded picture in pixels. Icons are drawn at about 16, this stays sharp on every screen. */
const ICON_SIZE = 128;

/** Files that stay as they are: drawings scale by themselves, animations would stop. */
const KEEP = /\.(svg|gif|apng)$/i;

/** @returns {typeof FilePicker} */
const picker = () => foundry.applications.apps.FilePicker.implementation;

/** The folder of the uploaded icons, in the world so a backup of the world holds them. */
const iconFolder = () => `worlds/${game.world.id}/${MODULE_ID}/icons`;

/** The file kinds of a file input. */
export const imageExtensions = () => Object.keys(CONST.IMAGE_FILE_EXTENSIONS).map(extension => `.${extension}`);

/**
 * What the user may do with files.
 * @returns {{browse: boolean, upload: boolean}}
 */
export function fileRights() {
  return {browse: game.user.can("FILES_BROWSE"), upload: game.user.can("FILES_UPLOAD")};
}

/**
 * The icons uploaded so far.
 * @returns {Promise<string[]>}   Empty before the first upload, when the folder does not exist yet
 */
export async function uploadedIcons() {
  if ( !fileRights().browse ) return [];
  try {
    return (await picker().browse("data", iconFolder())).files.map(cleanImage).filter(Boolean);
  } catch {
    return [];
  }
}

/** Make sure the folder of the icons exists. */
async function ensureFolder() {
  let current = "";
  for ( const part of iconFolder().split("/") ) {
    current = current ? `${current}/${part}` : part;
    try {
      await picker().browse("data", current);
    } catch {
      await picker().createDirectory("data", current);
    }
  }
}

/**
 * A picture scaled down to the size of an icon, as WebP. Small ones stay as they are.
 * @param {File} file
 * @returns {Promise<{blob: Blob, extension: string}>}
 */
async function shrink(file) {
  const extension = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
  if ( KEEP.test(file.name) ) return {blob: file, extension};
  const bitmap = await createImageBitmap(file);
  const scale = ICON_SIZE / Math.max(bitmap.width, bitmap.height);
  if ( scale >= 1 ) return {blob: file, extension};
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/webp", 0.92));
  // A browser that cannot write WebP answers with PNG
  return blob ? {blob, extension: blob.type === "image/webp" ? ".webp" : ".png"} : {blob: file, extension};
}

/**
 * Upload pictures as icons. A name that is taken gets a number, nothing is overwritten.
 * @param {File[]} files
 * @returns {Promise<{paths: string[], failed: string[]}>}   The new icons and the names of files that did not work
 */
export async function uploadIcons(files) {
  const paths = [];
  const failed = [];
  await ensureFolder();
  const taken = new Set((await uploadedIcons()).map(path => decodeURIComponent(path.split("/").pop()).toLowerCase()));
  for ( const file of files ) {
    try {
      const {blob, extension} = await shrink(file);
      const stem = file.name.replace(/\.[^.]*$/, "").normalize("NFKD").replace(/[^\w-]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase()
        .slice(0, 40) || "icon";
      let name = `${stem}${extension}`;
      for ( let n = 2; taken.has(name); n++ ) name = `${stem}-${n}${extension}`;
      const response = await picker().upload("data", iconFolder(), new File([blob], name, {type: blob.type}), {}, {notify: false});
      const path = cleanImage(response?.path);
      if ( !path ) throw new Error("no path");
      taken.add(name);
      paths.push(path);
    } catch(err) {
      console.warn(`${MODULE_ID} | Could not upload ${file.name}`, err);
      failed.push(file.name);
    }
  }
  return {paths, failed};
}
