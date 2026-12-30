/**
 * The fields each game system shows, with their data paths and default visibility. Pure data and readers that only
 * touch plain properties, so the tests can run them on fake actors. Readers get {actor, token, env}; env holds the
 * few Foundry helpers a reader may need (effects of an actor, a token's bar attribute).
 */

/**
 * Read a dotted path from an object.
 * @param {object} object
 * @param {string} path
 * @returns {*}
 */
export function getPath(object, path) {
  if ( !object || !path ) return undefined;
  return String(path).split(".").reduce((o, key) => ((o === null) || (o === undefined) ? undefined : o[key]), object);
}

/** Forms for everyone else: the exact value for every disposition except secret. */
const EXACT = {party: "exact", friendly: "exact", neutral: "exact", hostile: "exact", secret: "hidden"};

/** Forms for everyone else: exact for the party and friends, described for the rest, nothing for secret tokens. */
const HEALTH = {party: "exact", friendly: "exact", neutral: "descriptive", hostile: "descriptive", secret: "hidden"};

/** Forms for everyone else when the audience is smaller: nothing (used as the starting point if widened). */
const NONE = {party: "exact", friendly: "exact", neutral: "hidden", hostile: "hidden", secret: "hidden"};

/**
 * Default configuration of a field.
 * @param {string} audience
 * @param {object} forms
 * @param {boolean} [enabled=true]
 * @returns {object}
 */
const defaults = (audience, forms, enabled=true, display="both") => ({enabled, audience, forms: {...forms}, display});

/* -------------------------------------------- */
/*  Fields every preset shares                  */
/* -------------------------------------------- */

const NAME = {id: "name", type: "name", label: "STT.Field.name", icon: "fa-solid fa-id-badge",
  defaults: defaults("everyone", EXACT)};
const EFFECTS = {id: "effects", type: "effects", label: "STT.Field.effects", icon: "fa-solid fa-bolt",
  read: ({actor, env}) => env.effectsOf(actor), defaults: defaults("everyone", EXACT)};

/** Distance and elevation: from the user's token to the hovered one. Off until the GM ticks them. */
const DISTANCE = {id: "tokenDistance", type: "distance", needsOrigin: true, label: "STT.Field.distance", icon: "fa-solid fa-ruler",
  read: ({token, env}) => env.distanceTo?.(token) ?? null, defaults: defaults("everyone", EXACT, false)};
const ELEVATION = {id: "tokenElevation", type: "elevation", needsOrigin: true, label: "STT.Field.elevation", icon: "fa-solid fa-arrows-up-down",
  read: ({token, env}) => env.elevationOf?.(token) ?? null, defaults: defaults("everyone", EXACT, false)};

/**
 * The hit chance of the user's attacker against the hovered token (dnd5e, PF2e). It tells the armor class of the target
 * in a roundabout way, so it is off until the GM ticks it, and others see it as words against everyone but friends.
 */
const HITCHANCE = {id: "hitChance", type: "hitchance", needsOrigin: true, label: "STT.Field.hitChance",
  icon: "fa-solid fa-crosshairs", read: ({token, env}) => env.hitChanceTo?.(token) ?? null,
  defaults: defaults("everyone", {party: "exact", friendly: "exact", neutral: "descriptive", hostile: "descriptive",
    secret: "hidden"}, false)};

/**
 * The cover field of a system that knows cover.
 * @param {Function} read   ({actor, env}) => value
 * @returns {object}
 */
const coverField = read => ({id: "tokenCover", type: "text", label: "STT.Field.cover", icon: "fa-solid fa-umbrella", read,
  defaults: defaults("everyone", EXACT, false)});

/**
 * A resource {value, max} from a path, or null.
 * @param {string} path
 * @returns {Function}
 */
const resourceAt = path => ({actor}) => {
  const data = getPath(actor, path);
  if ( !data || (typeof data !== "object") ) return null;
  return {value: data.value, max: data.effectiveMax ?? data.max};
};

/**
 * A number from a path that hides when it is zero (temporary hit points).
 * @param {string} path
 * @returns {Function}
 */
const positiveAt = path => ({actor}) => {
  const value = Number(getPath(actor, path));
  return value > 0 ? value : null;
};

/**
 * A pool {value, max} from a path that only counts when the actor has it: a maximum above zero (focus points of a
 * creature without focus spells stay out).
 * @param {string} path
 * @returns {Function}
 */
const poolAt = path => ({actor}) => {
  const pool = getPath(actor, path);
  return (pool && (typeof pool === "object") && (Number(pool.max) > 0)) ? {value: pool.value, max: pool.max} : null;
};

/* -------------------------------------------- */
/*  D&D 5e                                      */
/* -------------------------------------------- */

/** dnd5e movement types in the order they are listed. */
const DND5E_MOVES = ["walk", "fly", "swim", "climb", "burrow"];

/**
 * dnd5e speeds: system.attributes.movement holds a number per type, the units and whether flying is hovering.
 * @param {{actor: object}} data
 * @returns {Array<{type: string, value: number, units: string}>|null}
 */
export function dnd5eSpeeds({actor}) {
  const movement = getPath(actor, "system.attributes.movement");
  if ( !movement ) return null;
  const units = movement.units ?? "ft";
  return DND5E_MOVES.map(type => ({type: ((type === "fly") && movement.hover) ? "hover" : type,
    value: Number(movement[type]) || 0, units})).filter(s => s.value > 0);
}

/** dnd5e senses in the order they are listed. */
const DND5E_SENSES = ["darkvision", "blindsight", "tremorsense", "truesight"];

/**
 * dnd5e senses: system.attributes.senses holds a range per sense in its ranges (dnd5e 5.3 and newer, the old places
 * warn) or directly (older versions), and the units.
 * @param {{actor: object}} data
 * @returns {Array<{type: string, value: number, units: string}>|null}
 */
export function dnd5eSenses({actor}) {
  const senses = getPath(actor, "system.attributes.senses");
  if ( !senses || (typeof senses !== "object") ) return null;
  const units = senses.units ?? "ft";
  const ranges = (senses.ranges && (typeof senses.ranges === "object")) ? senses.ranges : senses;
  const list = DND5E_SENSES.map(type => ({type, value: Number(ranges[type]) || 0, units})).filter(s => s.value > 0);
  return list.length ? list : null;
}

/**
 * The spell save DC of a dnd5e actor that casts spells (a spellcasting ability is set): dnd5e works out a DC for
 * every actor, also for fighters.
 * @param {{actor: object}} data
 * @returns {number|null}
 */
export function dnd5eSpellDc({actor}) {
  if ( !getPath(actor, "system.attributes.spellcasting") ) return null;
  const dc = Number(getPath(actor, "system.attributes.spell.dc"));
  return Number.isFinite(dc) && (dc > 0) ? dc : null;
}

/**
 * The spell slots of a dnd5e actor: every kind of slot it has at all, spent ones too, by level. dnd5e keeps one entry
 * per level (spell1 to spell9) and one for pact magic, whose slots all have the same level. Other modules may add kinds
 * of their own (CONFIG.DND5E.spellcasting), they keep the name they bring.
 * @param {{actor: object}} data
 * @returns {Array<{level: number, value: number, max: number, type: string, label?: string}>|null}
 */
export function dnd5eSpellSlots({actor}) {
  const list = [];
  for ( const [key, slot] of Object.entries(getPath(actor, "system.spells") ?? {}) ) {
    const max = Number(slot?.max);
    if ( !(max > 0) ) continue;
    const type = slot.type ?? key.replace(/\d+$/, "");
    const level = Number(slot.level ?? key.match(/\d+$/)?.[0]) || 0;
    list.push({level, value: Number(slot.value) || 0, max, type,
      ...(["spell", "pact"].includes(type) || !slot.label ? {} : {label: slot.label})});
  }
  const rank = slot => (slot.type === "spell" ? 0 : (slot.type === "pact" ? 1 : 2));
  list.sort((a, b) => (rank(a) - rank(b)) || (a.level - b.level));
  return list.length ? list : null;
}

/**
 * The cover a dnd5e actor has: the status of the system (half, three quarters or total cover), by its name.
 * @param {{actor: object, env: object}} data
 * @returns {string|null}
 */
export function dnd5eCover({actor, env}) {
  const statuses = actor?.statuses;
  if ( typeof statuses?.has !== "function" ) return null;
  const key = ["coverTotal", "coverThreeQuarters", "coverHalf"].find(status => statuses.has(status));
  return key ? env.choiceName("CONFIG.DND5E.statusEffects", key) : null;
}

/**
 * Whether a Pathfinder 2e actor has the cover effect (an effect item with the slug "effect-cover").
 * @param {{actor: object}} data
 * @returns {boolean|null}
 */
export function pf2eCover({actor}) {
  const effects = actor?.itemTypes?.effect;
  return Array.isArray(effects) && effects.some(e => e.slug === "effect-cover") ? true : null;
}

const DND5E = {
  id: "dnd5e",
  fields: [
    NAME,
    {id: "hp", type: "resource", label: "STT.Field.hp", icon: "fa-solid fa-heart",
      read: resourceAt("system.attributes.hp"), defaults: defaults("everyone", HEALTH)},
    {id: "tempHp", type: "number", label: "STT.Field.tempHp", icon: "fa-solid fa-heart-circle-plus",
      read: positiveAt("system.attributes.hp.temp"), defaults: defaults("owner", NONE)},
    {id: "ac", type: "number", label: "STT.Field.ac", icon: "fa-solid fa-shield-halved",
      path: "system.attributes.ac.value", defaults: defaults("owner", NONE)},
    {id: "speed", type: "movement", label: "STT.Field.speed", icon: "fa-solid fa-person-running",
      read: dnd5eSpeeds, defaults: defaults("everyone", EXACT)},
    {id: "passive", type: "number", label: "STT.Field.passivePerception", icon: "fa-solid fa-eye",
      path: "system.skills.prc.passive", defaults: defaults("owner", NONE)},
    // Often needed in play, off until the GM ticks them
    {id: "passiveInsight", type: "number", label: "STT.Field.passiveInsight", icon: "fa-solid fa-lightbulb",
      path: "system.skills.ins.passive", defaults: defaults("owner", NONE, false)},
    {id: "passiveInvestigation", type: "number", label: "STT.Field.passiveInvestigation",
      icon: "fa-solid fa-magnifying-glass", path: "system.skills.inv.passive", defaults: defaults("owner", NONE, false)},
    {id: "spellDc", type: "number", label: "STT.Field.spellDc", icon: "fa-solid fa-wand-sparkles",
      path: "system.attributes.spell.dc", read: dnd5eSpellDc, defaults: defaults("owner", NONE, false)},
    {id: "spellSlots", type: "slots", label: "STT.Field.spellSlots", icon: "fa-solid fa-book-sparkles",
      read: dnd5eSpellSlots, defaults: defaults("owner", NONE, false)},
    {id: "inspiration", type: "text", label: "STT.Field.inspiration", icon: "fa-solid fa-sun", actorTypes: ["character"],
      path: "system.attributes.inspiration", defaults: defaults("everyone", NONE, false)},
    {id: "senses", type: "senses", label: "STT.Field.senses", icon: "fa-solid fa-moon", read: dnd5eSenses,
      defaults: defaults("owner", NONE, false)},
    {id: "level", type: "number", label: "STT.Field.level", icon: "fa-solid fa-star", actorTypes: ["character"],
      path: "system.details.level", defaults: defaults("owner", NONE)},
    {id: "cr", type: "cr", label: "STT.Field.cr", icon: "fa-solid fa-skull", actorTypes: ["npc"],
      path: "system.details.cr", defaults: defaults("gm", NONE)},
    DISTANCE,
    ELEVATION,
    HITCHANCE,
    coverField(dnd5eCover),
    EFFECTS
  ]
};

/* -------------------------------------------- */
/*  Pathfinder 2e                               */
/* -------------------------------------------- */

/** PF2e 8 movement types in the order they are listed (travel speed stays out). */
const PF2E_MOVES = [["land", "walk"], ["fly", "fly"], ["swim", "swim"], ["climb", "climb"], ["burrow", "burrow"]];

/**
 * PF2e speeds: PF2e 8 keeps one entry per type in system.movement.speeds, PF2e 7 the land speed in
 * system.attributes.speed and the others in its list otherSpeeds.
 * @param {{actor: object}} data
 * @returns {Array<{type: string, value: number, units: string}>|null}
 */
export function pf2eSpeeds({actor}) {
  const amount = s => Number(s?.total ?? s?.value) || 0;
  const speeds = getPath(actor, "system.movement.speeds");
  if ( speeds && (typeof speeds === "object") ) {
    const list = PF2E_MOVES.map(([key, type]) => ({type, value: amount(speeds[key]), units: "ft"})).filter(s => s.value > 0);
    return list.length ? list : null;
  }
  const speed = getPath(actor, "system.attributes.speed");
  if ( !speed ) return null;
  const list = [{type: "walk", value: amount(speed), units: "ft"}];
  for ( const other of Array.isArray(speed.otherSpeeds) ? speed.otherSpeeds : [] ) {
    list.push({type: other.type ?? other.slug ?? "other", value: amount(other), units: "ft"});
  }
  const found = list.filter(s => s.value > 0);
  return found.length ? found : null;
}

/**
 * A modifier shown with its sign (+7, -1), from the first of several paths that holds a number: the actor's own
 * statistic (PF2e 7 and 8), else the prepared data (PF2e 8 calls it value, PF2e 7 NPCs mod).
 * @param {...string} paths
 * @returns {Function}
 */
const modifierAt = (...paths) => ({actor}) => {
  for ( const path of paths ) {
    const value = getPath(actor, path);
    if ( (value === null) || (value === undefined) || (value === "") || !Number.isFinite(Number(value)) ) continue;
    return Number(value) >= 0 ? `+${Number(value)}` : String(Number(value));
  }
  return null;
};

const PF2E = {
  id: "pf2e",
  // Loot piles and merchants (and the party) are things, not creatures: no tooltip, instead of "Level 0"
  objectTypes: ["loot", "party"],
  fields: [
    NAME,
    {id: "hp", type: "resource", label: "STT.Field.hp", icon: "fa-solid fa-heart",
      read: resourceAt("system.attributes.hp"), defaults: defaults("everyone", HEALTH)},
    {id: "tempHp", type: "number", label: "STT.Field.tempHp", icon: "fa-solid fa-heart-circle-plus",
      read: positiveAt("system.attributes.hp.temp"), defaults: defaults("owner", NONE)},
    {id: "ac", type: "number", label: "STT.Field.ac", icon: "fa-solid fa-shield-halved",
      path: "system.attributes.ac.value", defaults: defaults("owner", NONE)},
    {id: "speed", type: "movement", label: "STT.Field.speed", icon: "fa-solid fa-person-running",
      read: pf2eSpeeds, defaults: defaults("everyone", EXACT)},
    {id: "perception", type: "text", label: "STT.Field.perception", icon: "fa-solid fa-eye",
      read: modifierAt("perception.mod", "system.perception.value", "system.perception.mod"), defaults: defaults("owner", NONE)},
    {id: "fortitude", type: "text", label: "STT.Field.fortitude", icon: "fa-solid fa-dumbbell",
      read: modifierAt("saves.fortitude.mod", "system.saves.fortitude.value", "system.saves.fortitude.mod"), defaults: defaults("owner", NONE, false)},
    {id: "reflex", type: "text", label: "STT.Field.reflex", icon: "fa-solid fa-person-running",
      read: modifierAt("saves.reflex.mod", "system.saves.reflex.value", "system.saves.reflex.mod"), defaults: defaults("owner", NONE, false)},
    {id: "will", type: "text", label: "STT.Field.will", icon: "fa-solid fa-brain",
      read: modifierAt("saves.will.mod", "system.saves.will.value", "system.saves.will.mod"), defaults: defaults("owner", NONE, false)},
    {id: "level", type: "number", label: "STT.Field.level", icon: "fa-solid fa-star",
      path: "system.details.level.value", defaults: defaults("gm", NONE)},
    // Often needed in play, off until the GM ticks them
    {id: "heroPoints", type: "resource", describe: false, label: "STT.Field.heroPoints", icon: "fa-solid fa-medal",
      actorTypes: ["character"], path: "system.resources.heroPoints", read: poolAt("system.resources.heroPoints"),
      defaults: defaults("owner", NONE, false, "number")},
    {id: "focusPoints", type: "resource", describe: false, label: "STT.Field.focusPoints", icon: "fa-solid fa-hand-sparkles",
      path: "system.resources.focus", read: poolAt("system.resources.focus"), defaults: defaults("owner", NONE, false, "number")},
    {id: "classDc", type: "number", label: "STT.Field.classDc", icon: "fa-solid fa-bullseye",
      path: "system.attributes.classDC.value", defaults: defaults("owner", NONE, false)},
    DISTANCE,
    ELEVATION,
    HITCHANCE,
    coverField(pf2eCover),
    EFFECTS
  ]
};

/* -------------------------------------------- */
/*  Savage Worlds Adventure Edition             */
/* -------------------------------------------- */

/**
 * SWADE pace: SWADE 6 keeps one pace per mode in system.pace, SWADE 5 the ground pace in system.stats.speed.
 * @param {{actor: object}} data
 * @returns {Array<{type: string, value: number}>|null}
 */
export function swadePaces({actor}) {
  const pace = getPath(actor, "system.pace");
  const list = [];
  if ( pace && (typeof pace === "object") ) {
    for ( const type of ["ground", "fly", "swim", "burrow"] ) {
      const value = Number(pace[type]?.value ?? pace[type]) || 0;
      if ( value > 0 ) list.push({type: type === "ground" ? "walk" : type, value});
    }
  }
  if ( !list.length ) {
    const speed = Number(getPath(actor, "system.stats.speed.adjusted") ?? getPath(actor, "system.stats.speed.value"));
    if ( speed > 0 ) list.push({type: "walk", value: speed});
  }
  return list.length ? list : null;
}

/**
 * SWADE toughness with the armor part in brackets, as the sheet shows it: 8 (2).
 * @param {{actor: object}} data
 * @returns {string|null}
 */
export function swadeToughness({actor}) {
  const toughness = getPath(actor, "system.stats.toughness");
  const value = Number(toughness?.value);
  if ( !Number.isFinite(value) ) return null;
  const armor = Number(toughness.armor) || 0;
  return armor ? `${value} (${armor})` : String(value);
}

const SWADE = {
  id: "swade",
  fields: [
    NAME,
    {id: "wounds", type: "count", label: "STT.Field.wounds", icon: "fa-solid fa-droplet",
      read: ({actor}) => getPath(actor, "system.wounds") ?? null, defaults: defaults("everyone", HEALTH)},
    {id: "fatigue", type: "count", describe: false, label: "STT.Field.fatigue", icon: "fa-solid fa-bed",
      read: ({actor}) => getPath(actor, "system.fatigue") ?? null, defaults: defaults("owner", NONE)},
    {id: "parry", type: "number", label: "STT.Field.parry", icon: "fa-solid fa-shield-halved",
      path: "system.stats.parry.value", defaults: defaults("owner", NONE)},
    {id: "toughness", type: "text", label: "STT.Field.toughness", icon: "fa-solid fa-shield",
      read: swadeToughness, defaults: defaults("owner", NONE)},
    {id: "pace", type: "movement", label: "STT.Field.pace", icon: "fa-solid fa-person-running",
      read: swadePaces, defaults: defaults("everyone", EXACT)},
    {id: "bennies", type: "number", label: "STT.Field.bennies", icon: "fa-solid fa-coins",
      path: "system.bennies.value", defaults: defaults("owner", NONE)},
    // Often needed in play, off until the GM ticks them
    {id: "runDie", type: "die", label: "STT.Field.runDie", icon: "fa-solid fa-dice-d6",
      path: "system.pace.running.die", defaults: defaults("owner", NONE, false)},
    {id: "powerPoints", type: "resource", describe: false, label: "STT.Field.powerPoints",
      icon: "fa-solid fa-wand-magic-sparkles", path: "system.powerPoints.general",
      read: poolAt("system.powerPoints.general"), defaults: defaults("owner", NONE, false, "number")},
    {id: "rank", type: "text", label: "STT.Field.rank", icon: "fa-solid fa-ranking-star",
      path: "system.advances.rank", defaults: defaults("owner", NONE, false)},
    DISTANCE,
    ELEVATION,
    EFFECTS
  ]
};

/* -------------------------------------------- */
/*  Crucible                                    */
/* -------------------------------------------- */

/**
 * A Crucible pool that only counts when the actor has it (wounds and madness need a maximum above zero).
 * @param {string} key
 * @returns {Function}
 */
const cruciblePool = key => ({actor}) => {
  const pool = getPath(actor, `system.resources.${key}`);
  return (pool && (Number(pool.max) > 0)) ? {value: pool.value, max: pool.max} : null;
};

const CRUCIBLE = {
  id: "crucible",
  fields: [
    NAME,
    {id: "health", type: "resource", label: "STT.Field.health", icon: "fa-solid fa-heart",
      read: cruciblePool("health"), defaults: defaults("everyone", HEALTH)},
    {id: "wounds", type: "count", label: "STT.Field.wounds", icon: "fa-solid fa-droplet",
      read: cruciblePool("wounds"), defaults: defaults("owner", NONE)},
    {id: "morale", type: "resource", label: "STT.Field.morale", icon: "fa-solid fa-brain",
      read: cruciblePool("morale"), defaults: defaults("everyone", HEALTH)},
    {id: "madness", type: "count", label: "STT.Field.madness", icon: "fa-solid fa-hurricane",
      read: cruciblePool("madness"), defaults: defaults("owner", NONE)},
    {id: "physical", type: "number", label: "STT.Field.physical", icon: "fa-solid fa-shield-halved",
      path: "system.defenses.physical.total", defaults: defaults("owner", NONE)},
    {id: "fortitude", type: "number", label: "STT.Field.fortitude", icon: "fa-solid fa-dumbbell",
      path: "system.defenses.fortitude.total", defaults: defaults("owner", NONE, false)},
    {id: "reflex", type: "number", label: "STT.Field.reflex", icon: "fa-solid fa-person-running",
      path: "system.defenses.reflex.total", defaults: defaults("owner", NONE, false)},
    {id: "willpower", type: "number", label: "STT.Field.willpower", icon: "fa-solid fa-brain",
      path: "system.defenses.willpower.total", defaults: defaults("owner", NONE, false)},
    {id: "stride", type: "number", label: "STT.Field.stride", icon: "fa-solid fa-person-running",
      path: "system.movement.stride", defaults: defaults("everyone", EXACT)},
    {id: "level", type: "number", label: "STT.Field.level", icon: "fa-solid fa-star",
      path: "system.advancement.level", defaults: defaults("gm", NONE)},
    // Often needed in play, off until the GM ticks them
    {id: "actionPoints", type: "resource", describe: false, label: "STT.Field.actionPoints", icon: "fa-solid fa-bolt",
      path: "system.resources.action", read: cruciblePool("action"), defaults: defaults("owner", NONE, false, "number")},
    {id: "focus", type: "resource", describe: false, label: "STT.Field.focus", icon: "fa-solid fa-hand-sparkles",
      path: "system.resources.focus", read: cruciblePool("focus"), defaults: defaults("owner", NONE, false, "number")},
    {id: "heroism", type: "resource", describe: false, label: "STT.Field.heroism", icon: "fa-solid fa-medal",
      path: "system.resources.heroism", read: cruciblePool("heroism"), defaults: defaults("owner", NONE, false, "number")},
    DISTANCE,
    ELEVATION,
    EFFECTS
  ]
};

/* -------------------------------------------- */
/*  Daggerheart                                 */
/* -------------------------------------------- */

/**
 * The damage thresholds of a Daggerheart character or adversary: "major / severe".
 * @param {{actor: object}} data
 * @returns {string|null}
 */
export function daggerheartThresholds({actor}) {
  const major = Number(getPath(actor, "system.damageThresholds.major"));
  const severe = Number(getPath(actor, "system.damageThresholds.severe"));
  return (major > 0) || (severe > 0) ? `${major || 0} / ${severe || 0}` : null;
}

const DAGGERHEART = {
  id: "daggerheart",
  objectTypes: ["party"],
  fields: [
    NAME,
    // Hit points and stress are marked: a higher value is worse
    {id: "hp", type: "count", label: "STT.Field.hpMarked", icon: "fa-solid fa-heart",
      read: poolAt("system.resources.hitPoints"), defaults: defaults("everyone", HEALTH)},
    {id: "stress", type: "count", describe: false, label: "STT.Field.stress", icon: "fa-solid fa-bolt-lightning",
      read: poolAt("system.resources.stress"), defaults: defaults("owner", NONE)},
    {id: "hope", type: "resource", describe: false, label: "STT.Field.hope", icon: "fa-solid fa-sun", actorTypes: ["character"],
      read: poolAt("system.resources.hope"), defaults: defaults("owner", NONE, true, "number")},
    {id: "armor", type: "resource", describe: false, label: "STT.Field.armor", icon: "fa-solid fa-shield-halved",
      actorTypes: ["character"], read: poolAt("system.resources.armor"), defaults: defaults("owner", NONE, true, "number")},
    {id: "evasion", type: "number", label: "STT.Field.evasion", icon: "fa-solid fa-person-running",
      actorTypes: ["character", "companion"], path: "system.evasion", defaults: defaults("owner", NONE)},
    {id: "difficulty", type: "number", label: "STT.Field.difficulty", icon: "fa-solid fa-bullseye",
      actorTypes: ["adversary", "environment"], path: "system.difficulty", defaults: defaults("gm", NONE)},
    {id: "level", type: "number", label: "STT.Field.level", icon: "fa-solid fa-star", actorTypes: ["character"],
      path: "system.levelData.level.current", defaults: defaults("owner", NONE)},
    {id: "tier", type: "number", label: "STT.Field.tier", icon: "fa-solid fa-layer-group", actorTypes: ["adversary"],
      path: "system.tier", defaults: defaults("gm", NONE)},
    // Often needed in play, off until the GM ticks them
    {id: "thresholds", type: "text", label: "STT.Field.thresholds", icon: "fa-solid fa-gauge-high",
      actorTypes: ["character", "adversary"], read: daggerheartThresholds, defaults: defaults("owner", NONE, false)},
    DISTANCE,
    ELEVATION,
    EFFECTS
  ]
};

/* -------------------------------------------- */
/*  Call of Cthulhu 7th Edition                 */
/* -------------------------------------------- */

const COC7 = {
  id: "CoC7",
  // Containers are things, not creatures
  objectTypes: ["container"],
  fields: [
    NAME,
    {id: "hp", type: "resource", label: "STT.Field.hp", icon: "fa-solid fa-heart", read: resourceAt("system.attribs.hp"),
      defaults: defaults("everyone", HEALTH)},
    {id: "mp", type: "resource", describe: false, label: "STT.Field.magicPoints", icon: "fa-solid fa-wand-sparkles",
      read: resourceAt("system.attribs.mp"), defaults: defaults("owner", NONE)},
    {id: "san", type: "resource", describe: false, label: "STT.Field.sanity", icon: "fa-solid fa-brain",
      read: resourceAt("system.attribs.san"), defaults: defaults("owner", NONE, true, "number")},
    {id: "luck", type: "number", label: "STT.Field.luck", icon: "fa-solid fa-clover", actorTypes: ["character"],
      path: "system.attribs.lck.value", defaults: defaults("owner", NONE)},
    {id: "mov", type: "number", label: "STT.Field.moveRate", icon: "fa-solid fa-person-running",
      path: "system.attribs.mov.value", defaults: defaults("everyone", EXACT)},
    {id: "armor", type: "text", label: "STT.Field.armor", icon: "fa-solid fa-shield-halved",
      path: "system.attribs.armor.value", defaults: defaults("owner", NONE)},
    // Often needed in play, off until the GM ticks them
    {id: "build", type: "number", label: "STT.Field.build", icon: "fa-solid fa-weight-hanging",
      path: "system.attribs.build.value", defaults: defaults("owner", NONE, false)},
    {id: "damageBonus", type: "text", label: "STT.Field.damageBonus", icon: "fa-solid fa-hand-fist",
      path: "system.attribs.db.value", defaults: defaults("owner", NONE, false)},
    DISTANCE,
    ELEVATION,
    EFFECTS
  ]
};

/* -------------------------------------------- */
/*  Shadowdark                                  */
/* -------------------------------------------- */

/**
 * The movement band of a Shadowdark monster (close, near, far), by its name.
 * @param {{actor: object, env: object}} data
 * @returns {string|null}
 */
export function shadowdarkMove({actor, env}) {
  const move = getPath(actor, "system.move");
  if ( !move || (typeof move !== "string") || (move === "none") ) return null;
  return env.choiceName("CONFIG.SHADOWDARK.NPC_MOVES", move);
}

const SHADOWDARK = {
  id: "shadowdark",
  // The light sources are actors of their own
  objectTypes: ["Light"],
  fields: [
    NAME,
    {id: "hp", type: "resource", label: "STT.Field.hp", icon: "fa-solid fa-heart", read: resourceAt("system.attributes.hp"),
      defaults: defaults("everyone", HEALTH)},
    {id: "ac", type: "number", label: "STT.Field.ac", icon: "fa-solid fa-shield-halved", path: "system.attributes.ac.value",
      defaults: defaults("owner", NONE)},
    {id: "move", type: "text", label: "STT.Field.move", icon: "fa-solid fa-person-running", actorTypes: ["NPC"],
      read: shadowdarkMove, defaults: defaults("everyone", EXACT)},
    {id: "level", type: "number", label: "STT.Field.level", icon: "fa-solid fa-star", actorTypes: ["Player", "NPC"],
      path: "system.level.value", defaults: defaults("owner", NONE)},
    {id: "luck", type: "text", label: "STT.Field.luckToken", icon: "fa-solid fa-clover", actorTypes: ["Player"],
      path: "system.luck.available", defaults: defaults("owner", NONE)},
    DISTANCE,
    ELEVATION,
    EFFECTS
  ]
};

/* -------------------------------------------- */
/*  Project FU                                  */
/* -------------------------------------------- */

const PROJECTFU = {
  id: "projectfu",
  // The party and the stash are no creatures
  objectTypes: ["party", "stash"],
  fields: [
    NAME,
    {id: "hp", type: "resource", label: "STT.Field.hp", icon: "fa-solid fa-heart", read: resourceAt("system.resources.hp"),
      defaults: defaults("everyone", HEALTH)},
    {id: "mp", type: "resource", describe: false, label: "STT.Field.mindPoints", icon: "fa-solid fa-brain",
      read: resourceAt("system.resources.mp"), defaults: defaults("owner", NONE)},
    {id: "def", type: "number", label: "STT.Field.defense", icon: "fa-solid fa-shield-halved",
      path: "system.derived.def.value", defaults: defaults("owner", NONE)},
    {id: "mdef", type: "number", label: "STT.Field.magicDefense", icon: "fa-solid fa-shield",
      path: "system.derived.mdef.value", defaults: defaults("owner", NONE)},
    {id: "fp", type: "number", label: "STT.Field.fabulaPoints", icon: "fa-solid fa-star", actorTypes: ["character"],
      path: "system.resources.fp.value", defaults: defaults("owner", NONE)},
    {id: "level", type: "number", label: "STT.Field.level", icon: "fa-solid fa-ranking-star", path: "system.level.value",
      defaults: defaults("owner", NONE)},
    // Often needed in play, off until the GM ticks them
    {id: "ip", type: "resource", describe: false, label: "STT.Field.inventoryPoints", icon: "fa-solid fa-suitcase",
      actorTypes: ["character"], read: resourceAt("system.resources.ip"), defaults: defaults("owner", NONE, false, "number")},
    {id: "zenit", type: "number", label: "STT.Field.zenit", icon: "fa-solid fa-coins", actorTypes: ["character"],
      path: "system.resources.zenit.value", defaults: defaults("owner", NONE, false)},
    {id: "init", type: "number", label: "STT.Field.initiative", icon: "fa-solid fa-gauge-high",
      path: "system.derived.init.value", defaults: defaults("owner", NONE, false)},
    {id: "crisis", type: "text", label: "STT.Field.crisis", icon: "fa-solid fa-triangle-exclamation",
      path: "system.resources.hp.inCrisis", defaults: defaults("everyone", EXACT, false)},
    DISTANCE,
    ELEVATION,
    EFFECTS
  ]
};

/* -------------------------------------------- */
/*  Shadowrun 6th Edition (Eden)                */
/* -------------------------------------------- */

const SHADOWRUN6 = {
  id: "shadowrun6-eden",
  // Matrix hosts are places, not creatures
  objectTypes: ["host"],
  fields: [
    NAME,
    // The monitors count the boxes that are left: value is the maximum minus the damage
    {id: "physical", type: "resource", label: "STT.Field.physicalMonitor", icon: "fa-solid fa-heart",
      read: resourceAt("system.physical"), defaults: defaults("everyone", HEALTH)},
    {id: "stun", type: "resource", label: "STT.Field.stunMonitor", icon: "fa-solid fa-face-dizzy",
      read: resourceAt("system.stun"), defaults: defaults("owner", NONE)},
    {id: "edge", type: "resource", describe: false, label: "STT.Field.edge", icon: "fa-solid fa-bolt",
      read: poolAt("system.edge"), defaults: defaults("owner", NONE, true, "number")},
    {id: "defense", type: "number", label: "STT.Field.defenseRating", icon: "fa-solid fa-shield-halved",
      path: "system.defenserating.physical.pool", defaults: defaults("owner", NONE)},
    // Often needed in play, off until the GM ticks them
    {id: "initiative", type: "number", label: "STT.Field.initiative", icon: "fa-solid fa-gauge-high",
      path: "system.initiative.physical.pool", defaults: defaults("owner", NONE, false)},
    DISTANCE,
    ELEVATION,
    EFFECTS
  ]
};

/* -------------------------------------------- */
/*  Dolmenwood                                  */
/* -------------------------------------------- */

/**
 * Dolmenwood hit points: the current value and the maximum with the effects of items (system.final), else the base.
 * @param {{actor: object}} data
 * @returns {{value: number, max: number}|null}
 */
export function dolmenwoodHp({actor}) {
  const value = getPath(actor, "system.hp.value");
  if ( (value === undefined) || (value === null) ) return null;
  return {value, max: getPath(actor, "system.final.hp.max") ?? getPath(actor, "system.hp.max")};
}

/**
 * Dolmenwood speed in feet per round with armor, load and effects (system.final), else the base.
 * @param {{actor: object}} data
 * @returns {Array<{type: string, value: number, units: string}>|null}
 */
export function dolmenwoodSpeed({actor}) {
  const value = Number(getPath(actor, "system.final.speed") ?? getPath(actor, "system.speed"));
  return value > 0 ? [{type: "walk", value, units: "ft"}] : null;
}

const DOLMENWOOD = {
  id: "dolmenwood",
  objectTypes: ["Vehicle"],
  fields: [
    NAME,
    {id: "hp", type: "resource", label: "STT.Field.hp", icon: "fa-solid fa-heart", read: dolmenwoodHp,
      defaults: defaults("everyone", HEALTH)},
    {id: "ac", type: "number", label: "STT.Field.ac", icon: "fa-solid fa-shield-halved",
      read: ({actor}) => getPath(actor, "system.final.ac") ?? getPath(actor, "system.ac") ?? null,
      defaults: defaults("owner", NONE)},
    {id: "speed", type: "movement", label: "STT.Field.speed", icon: "fa-solid fa-person-running", read: dolmenwoodSpeed,
      defaults: defaults("everyone", EXACT)},
    {id: "level", type: "number", label: "STT.Field.level", icon: "fa-solid fa-star", path: "system.level",
      defaults: defaults("owner", NONE)},
    DISTANCE,
    ELEVATION,
    EFFECTS
  ]
};

/* -------------------------------------------- */
/*  RuneQuest: Roleplaying in Glorantha         */
/* -------------------------------------------- */

const RQG = {
  id: "rqg",
  fields: [
    NAME,
    {id: "hp", type: "resource", label: "STT.Field.hp", icon: "fa-solid fa-heart",
      read: resourceAt("system.attributes.hitPoints"), defaults: defaults("everyone", HEALTH)},
    {id: "mp", type: "resource", describe: false, label: "STT.Field.magicPoints", icon: "fa-solid fa-wand-sparkles",
      read: resourceAt("system.attributes.magicPoints"), defaults: defaults("owner", NONE)},
    {id: "heroPoints", type: "number", label: "STT.Field.heroPoints", icon: "fa-solid fa-medal",
      path: "system.attributes.heroPoints", defaults: defaults("owner", NONE)},
    {id: "move", type: "number", label: "STT.Field.moveRate", icon: "fa-solid fa-person-running",
      read: ({actor}) => getPath(actor, "system.attributes.move.equipped") ?? getPath(actor, "system.attributes.move.value") ?? null,
      defaults: defaults("everyone", EXACT)},
    DISTANCE,
    ELEVATION,
    EFFECTS
  ]
};

/* -------------------------------------------- */
/*  Pathfinder 1e                               */
/* -------------------------------------------- */

/** PF1 movement modes in the order of its stat blocks (land first, then alphabetical), with the type names used here. */
const PF1_MOVES = [["land", "walk"], ["burrow", "burrow"], ["climb", "climb"], ["fly", "fly"], ["swim", "swim"]];

/** The fly maneuverabilities of PF1. */
const PF1_MANEUVERS = ["clumsy", "poor", "average", "good", "perfect"];

/** PF1 senses with a range, and low-light vision (a switch), in the order of its stat blocks. */
const PF1_SENSES = [["dv", "darkvision"], ["ll", "lowLight"], ["bs", "blindsight"], ["bse", "blindsense"],
  ["ts", "tremorsense"], ["tr", "trueSeeing"], ["ls", "lifesense"], ["sc", "scent"]];

/**
 * A PF1 distance in the units of the world: the system keeps feet and converts them when the world uses meters.
 * @param {number} feet
 * @returns {{value: number, units: string}}
 */
export function pf1Distance(feet) {
  const convert = globalThis.pf1?.utils?.convertDistance;
  if ( typeof convert === "function" ) {
    try {
      const [value, units] = convert(feet);
      if ( Number.isFinite(Number(value)) ) return {value: Number(value), units: units || "ft"};
    } catch(err) {}
  }
  return {value: feet, units: "ft"};
}

/**
 * PF1 speeds: system.attributes.speed holds a total per mode with armor, load and buffs. Modes the creature does not
 * have (0) stay out, flying names its maneuverability.
 * @param {{actor: object}} data
 * @returns {Array<{type: string, value: number, units: string, maneuver?: string}>|null}
 */
export function pf1Speeds({actor}) {
  const speed = getPath(actor, "system.attributes.speed");
  if ( !speed || (typeof speed !== "object") ) return null;
  const list = [];
  for ( const [mode, type] of PF1_MOVES ) {
    const feet = Number(speed[mode]?.total) || 0;
    if ( feet <= 0 ) continue;
    const entry = {type, ...pf1Distance(feet)};
    const maneuver = speed[mode]?.maneuverability;
    if ( (mode === "fly") && PF1_MANEUVERS.includes(maneuver) ) entry.maneuver = maneuver;
    list.push(entry);
  }
  return list.length ? list : null;
}

/**
 * Totals of a PF1 defense in the order of a stat block, the first one without a name: "18, touch 12, flat-footed 16".
 * @param {object} actor
 * @param {string} path              Where the defense lives
 * @param {Array<[string, string]>} parts   [type, path below it]
 * @returns {Array<{type: string, value: number}>|null}
 */
function pf1Totals(actor, path, parts) {
  const data = getPath(actor, path);
  if ( !data || (typeof data !== "object") ) return null;
  const list = [];
  for ( const [type, below] of parts ) {
    const raw = getPath(data, below);
    const value = Number(raw);
    if ( (raw !== null) && (raw !== undefined) && (raw !== "") && Number.isFinite(value) ) list.push({type, value});
  }
  return (list[0]?.type === parts[0][0]) ? list : null;
}

/**
 * PF1 armor class: normal, touch and flat-footed.
 * @param {{actor: object}} data
 * @returns {Array<{type: string, value: number}>|null}
 */
export function pf1ArmorClass({actor}) {
  return pf1Totals(actor, "system.attributes.ac", [["normal", "normal.total"], ["touch", "touch.total"],
    ["flatFooted", "flatFooted.total"]]);
}

/**
 * PF1 combat maneuver defense, and flat-footed.
 * @param {{actor: object}} data
 * @returns {Array<{type: string, value: number}>|null}
 */
export function pf1Cmd({actor}) {
  return pf1Totals(actor, "system.attributes.cmd", [["normal", "total"], ["flatFooted", "flatFootedTotal"]]);
}

/**
 * PF1 senses: a range in feet each (total with buffs, else the value), low-light vision as a switch.
 * @param {{actor: object}} data
 * @returns {Array<{type: string, value: number|true, units?: string}>|null}
 */
export function pf1Senses({actor}) {
  const senses = getPath(actor, "system.traits.senses");
  if ( !senses || (typeof senses !== "object") ) return null;
  const list = [];
  for ( const [key, type] of PF1_SENSES ) {
    const sense = senses[key];
    if ( key === "ll" ) {
      if ( (sense === true) || (sense?.enabled === true) ) list.push({type, value: true});
      continue;
    }
    const feet = Number((typeof sense === "object") ? (sense?.total ?? sense?.value) : sense) || 0;
    if ( feet > 0 ) list.push({type, ...pf1Distance(feet)});
  }
  return list.length ? list : null;
}

/**
 * A PF1 modifier at a path, signed when shown.
 * @param {string} path
 * @returns {Function}
 */
const pf1Modifier = path => ({actor}) => {
  const value = getPath(actor, path);
  return ((value === null) || (value === undefined) || (value === "") || !Number.isFinite(Number(value))) ? null : Number(value);
};

const PF1 = {
  id: "pf1",
  fields: [
    NAME,
    {id: "hp", type: "resource", label: "STT.Field.hp", icon: "fa-solid fa-heart",
      read: resourceAt("system.attributes.hp"), defaults: defaults("everyone", HEALTH)},
    {id: "tempHp", type: "number", label: "STT.Field.tempHp", icon: "fa-solid fa-heart-circle-plus",
      read: positiveAt("system.attributes.hp.temp"), defaults: defaults("owner", NONE)},
    {id: "nonlethal", type: "number", label: "STT.Field.nonlethal", icon: "fa-solid fa-hand-fist",
      read: positiveAt("system.attributes.hp.nonlethal"), defaults: defaults("owner", NONE)},
    {id: "ac", type: "defenses", label: "STT.Field.ac", icon: "fa-solid fa-shield-halved", path: "system.attributes.ac",
      read: pf1ArmorClass, defaults: defaults("owner", NONE, true, "short")},
    {id: "speed", type: "movement", label: "STT.Field.speed", icon: "fa-solid fa-person-running",
      read: pf1Speeds, defaults: defaults("everyone", EXACT)},
    {id: "level", type: "number", label: "STT.Field.level", icon: "fa-solid fa-star", actorTypes: ["character"],
      path: "system.details.level.value", defaults: defaults("owner", NONE)},
    {id: "cr", type: "cr", label: "STT.Field.cr", icon: "fa-solid fa-skull", actorTypes: ["npc"],
      path: "system.details.cr.total", defaults: defaults("gm", NONE)},
    // Often needed in play, off until the GM ticks them
    {id: "cmd", type: "defenses", label: "STT.Field.cmd", icon: "fa-solid fa-hand-back-fist", path: "system.attributes.cmd",
      read: pf1Cmd, defaults: defaults("owner", NONE, false, "short")},
    {id: "fortitude", type: "modifier", label: "STT.Field.fortitude", icon: "fa-solid fa-dumbbell",
      path: "system.attributes.savingThrows.fort.total", read: pf1Modifier("system.attributes.savingThrows.fort.total"),
      defaults: defaults("owner", NONE, false)},
    {id: "reflex", type: "modifier", label: "STT.Field.reflex", icon: "fa-solid fa-person-running",
      path: "system.attributes.savingThrows.ref.total", read: pf1Modifier("system.attributes.savingThrows.ref.total"),
      defaults: defaults("owner", NONE, false)},
    {id: "will", type: "modifier", label: "STT.Field.will", icon: "fa-solid fa-brain",
      path: "system.attributes.savingThrows.will.total", read: pf1Modifier("system.attributes.savingThrows.will.total"),
      defaults: defaults("owner", NONE, false)},
    {id: "perception", type: "modifier", label: "STT.Field.perception", icon: "fa-solid fa-eye",
      path: "system.skills.per.mod", read: pf1Modifier("system.skills.per.mod"), defaults: defaults("owner", NONE, false)},
    {id: "senses", type: "senses", label: "STT.Field.senses", icon: "fa-solid fa-moon", path: "system.traits.senses",
      read: pf1Senses, defaults: defaults("owner", NONE, false)},
    DISTANCE,
    ELEVATION,
    EFFECTS
  ]
};

/* -------------------------------------------- */
/*  DSA 4.1 (system id dsa-41, checked on Foundry 13 and 14)  */
/* -------------------------------------------- */

/**
 * The armor class (RS) of a dsa-41 actor, the way the system works it out for its sheet: it runs its own rule for
 * "armorClass" on a snapshot of the actor (through the API of the newer builds, game.dsa41.character, where there is one) (worn armor in the basic or the zoned system, additional RS, natural RS of
 * the advantage and of creatures). Nothing is changed. Without the rule it falls back to the worn pieces and the natural
 * RS.
 * @param {{actor: object}} data
 * @returns {number|null}
 */
export function dsaArmorClass({actor}) {
  // The system's API (game.dsa41, newer versions) hands out the system's own character: its armorClass is the number of the sheet
  const api = globalThis.game?.dsa41;
  if ( typeof api?.character === "function" ) {
    try {
      const value = Number(api.character(actor)?.armorClass);
      if ( Number.isFinite(value) ) return value;
    } catch(err) {}
  }
  const ruleset = globalThis.game?.ruleset;
  if ( (typeof actor?.snapshot === "function") && (typeof ruleset?.compute === "function") ) {
    try {
      const data = actor.snapshot();
      const armorItems = (data.armorItems ?? []).map(item => ({name: item.name, armorClass: item.system?.armorClass,
        zonedArmorClass: item.system?.zonedArmorClass}));
      const value = Number(ruleset.compute({name: "armorClass", type: "computation"}, {character: {data, armorItems}}));
      if ( Number.isFinite(value) ) return value;
    } catch(err) {}
  }
  const worn = Array.from(actor?.items ?? []).filter(i => (i.type === "armor") && (i.system?.equipped !== false));
  const total = worn.reduce((sum, i) => sum + (Number(i.system?.armorClass) || 0), 0) + (Number(actor?.system?.naturalArmor) || 0);
  return Number.isFinite(total) ? total : null;
}

/**
 * The wounds (Wunden) of a dsa-41 actor: effects flagged as simple or zone wound. Nothing for an unhurt one.
 * @param {{actor: object}} data
 * @returns {number|null}
 */
export function dsaWounds({actor}) {
  let count = null;
  if ( typeof actor?.countWounds === "function" ) count = Number(actor.countWounds());
  else {
    count = Array.from(actor?.effects ?? []).filter(e => ["simpleWound", "zoneWound"].includes(e.flags?.["dsa-41"]?.effectId)).length;
  }
  return count > 0 ? count : null;
}

/**
 * The speed (GS) of a dsa-41 actor. The system stores its unit as the German word "Schritt" in the data, so the unit is
 * written in the language of the user (STT.Unit.step) and the stored one only serves where there is no Foundry.
 * @param {{actor: object}} data
 * @returns {Array<{type: string, value: number, units: string}>|null}
 */
export function dsaSpeed({actor}) {
  const speed = getPath(actor, "system.base.movement.speed");
  const value = Number(speed?.value);
  const units = globalThis.game?.i18n?.has?.("STT.Unit.step") ? globalThis.game.i18n.localize("STT.Unit.step") : (speed?.unit ?? "");
  return (Number.isFinite(value) && (value > 0)) ? [{type: "walk", value, units}] : null;
}

const DSA41 = {
  id: "dsa-41",
  fields: [
    NAME,
    {id: "lep", type: "resource", label: "STT.Field.lep", icon: "fa-solid fa-heart",
      read: resourceAt("system.base.resources.vitality"), defaults: defaults("everyone", HEALTH)},
    {id: "aup", type: "resource", label: "STT.Field.aup", icon: "fa-solid fa-wind",
      read: resourceAt("system.base.resources.endurance"), defaults: defaults("owner", NONE)},
    {id: "asp", type: "resource", describe: false, label: "STT.Field.asp", icon: "fa-solid fa-wand-sparkles",
      read: poolAt("system.base.resources.astralEnergy"), defaults: defaults("owner", NONE, true, "number")},
    {id: "kap", type: "resource", describe: false, label: "STT.Field.kap", icon: "fa-solid fa-hands-praying",
      read: poolAt("system.base.resources.karmicEnergy"), defaults: defaults("owner", NONE, true, "number")},
    {id: "wounds", type: "number", label: "STT.Field.wounds", icon: "fa-solid fa-droplet",
      read: dsaWounds, defaults: defaults("owner", NONE)},
    {id: "rs", type: "number", label: "STT.Field.rs", icon: "fa-solid fa-shield-halved",
      read: dsaArmorClass, defaults: defaults("owner", NONE)},
    // Needed now and then, off until the GM ticks them
    {id: "ini", type: "number", label: "STT.Field.iniBase", icon: "fa-solid fa-bolt-lightning",
      path: "system.base.combatAttributes.active.baseInitiative.value", defaults: defaults("owner", NONE, false)},
    {id: "gs", type: "movement", label: "STT.Field.gs", icon: "fa-solid fa-person-running",
      read: dsaSpeed, defaults: defaults("everyone", EXACT, false)},
    DISTANCE,
    ELEVATION,
    EFFECTS
  ]
};

/* -------------------------------------------- */
/*  Any other system                            */
/* -------------------------------------------- */

/**
 * A token bar of any system: the attribute the token shows as bar 1 or bar 2.
 * @param {string} bar   "bar1" or "bar2"
 * @returns {Function}
 */
const tokenBar = bar => ({token, env}) => env.barOf(token, bar);

const GENERIC = {
  id: "generic",
  fields: [
    NAME,
    {id: "bar1", type: "bar", label: "STT.Field.bar1", icon: "fa-solid fa-heart", read: tokenBar("bar1"),
      defaults: defaults("everyone", HEALTH)},
    {id: "bar2", type: "bar", label: "STT.Field.bar2", icon: "fa-solid fa-circle-half-stroke", read: tokenBar("bar2"),
      defaults: defaults("owner", NONE)},
    DISTANCE,
    ELEVATION,
    EFFECTS
  ]
};

/** All presets by system id. */
export const PRESETS = {dnd5e: DND5E, pf2e: PF2E, swade: SWADE, crucible: CRUCIBLE, daggerheart: DAGGERHEART,
  CoC7: COC7, shadowdark: SHADOWDARK, projectfu: PROJECTFU, "shadowrun6-eden": SHADOWRUN6, dolmenwood: DOLMENWOOD, rqg: RQG,
  pf1: PF1, "dsa-41": DSA41, generic: GENERIC};

/**
 * The preset of a game system; systems without their own use the generic one.
 * @param {string} systemId
 * @returns {{id: string, fields: object[]}}
 */
export function presetFor(systemId) {
  return PRESETS[systemId] ?? GENERIC;
}

/** The formats a custom field can have ("combined": several values in one text, see combined.mjs). */
export const CUSTOM_FORMATS = ["number", "modifier", "text", "resource", "count", "list", "die", "combined"];

/**
 * Keys turned into names: each key of a list (or a single key) becomes the name the system keeps for it.
 * @param {*} value
 * @param {Function} nameOf   (key) => name
 * @returns {*}
 */
export function nameKeys(value, nameOf) {
  if ( (value instanceof Set) || Array.isArray(value) ) {
    return [...value].map(entry => ((typeof entry === "string") ? nameOf(entry) : entry));
  }
  return typeof value === "string" ? nameOf(value) : value;
}

/**
 * A reader for a custom field: a path on the actor, or on the token when it starts with "token.".
 * @param {string} path
 * @param {string} format
 * @param {string|null} [choices]   Where the system keeps the names of the keys the value holds (see shortlists.mjs)
 * @returns {Function}
 */
export function customReader(path, format, choices=null) {
  const clean = String(path ?? "").trim().replace(/^actor\./, "");
  return ({actor, token, env}) => {
    let value = clean.startsWith("token.") ? getPath(token, clean.slice(6)) : getPath(actor, clean);
    if ( choices && env?.choiceName ) value = nameKeys(value, key => env.choiceName(choices, key));
    if ( ((format === "resource") || (format === "count")) && (value !== null) && (typeof value !== "object") ) {
      return {value};
    }
    return value;
  };
}
