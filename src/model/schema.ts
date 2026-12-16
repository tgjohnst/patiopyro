import { defaultChecklist } from './checklist';
import { z } from 'zod';
import { enforceBlockProgramming } from './programming';
import { CAKE_COLORS, CAKE_EFFECTS, CAKE_TAGS, CAKE_WEIGHT_CLASSES, LEGACY_DEFAULT_WORKSHEET_SUPPLIES } from './constants';

export const SCHEMA_VERSION = 1;

const id = z.string().min(1);
const nonNeg = z.number().min(0);

const catalogBase = {
  id,
  name: z.string(),
  qtyOwned: z.number().int().min(0),
  notes: z.string().default(''),
  /** Product page or retailer link. */
  url: z.string().default(''),
};

/** One section of a compound cake. */
export const subCakeSchema = z.object({
  id,
  name: z.string(),
  shots: z.number().int().min(0),
  /** Seconds after the compound cake's first shot that this section starts. */
  offsetSec: nonNeg,
  durationSec: nonNeg,
  effectNotes: z.string().default(''),
  tags: z.array(z.enum(CAKE_TAGS)).default([]),
  effects: z.array(z.enum(CAKE_EFFECTS)).default([]),
  colors: z.array(z.enum(CAKE_COLORS)).default([]),
});

export const cakeSchema = z.object({
  ...catalogBase,
  kind: z.literal('cake'),
  brand: z.string().default(''),
  /** Compound cakes: derived from the sub cakes (see normalizeCake). */
  shots: z.number().int().min(0),
  durationSec: nonNeg,
  effectNotes: z.string().default(''),
  grade: z.enum(['1.4G', '1.4G Pro-line']),
  unitCost: nonNeg,
  /** Seconds from fuse ignition to first shot. */
  leadDelaySec: nonNeg,
  /** Cake has an exit fuse that lights after the last shot. */
  hasExitFuse: z.boolean(),
  /** Net explosive weight class; null when unclassified. */
  weightClass: z.enum(CAKE_WEIGHT_CLASSES).nullable().default(null),
  tags: z.array(z.enum(CAKE_TAGS)).default([]),
  effects: z.array(z.enum(CAKE_EFFECTS)).default([]),
  colors: z.array(z.enum(CAKE_COLORS)).default([]),
  /** Non-empty for compound cakes: the fused sections, each broken out. */
  subCakes: z.array(subCakeSchema).default([]),
  /** Assortment this cake came in; its cost then comes from the assortment (see itemUnitCost). */
  assortmentId: z.string().nullable().default(null),
  /** How many of this cake come in one assortment. */
  assortmentQty: z.number().int().min(1).default(1),
});

/**
 * A pack of cakes bought together for one price. Shots and duration come from the
 * member cakes, so cost per shot and per second are worked out across the whole pack.
 */
export const assortmentSchema = z.object({
  id,
  name: z.string(),
  brand: z.string().default(''),
  /** Price of one assortment. */
  cost: nonNeg,
  notes: z.string().default(''),
  url: z.string().default(''),
});

export const shellPricingSchema = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('unit'), unitCost: nonNeg }),
  z.object({ mode: z.literal('case'), caseQty: z.number().int().min(1), caseCost: nonNeg }),
]);

export const shellSchema = z.object({
  ...catalogBase,
  kind: z.literal('shell'),
  brand: z.string().default(''),
  effect: z.string().default(''),
  sizeIn: nonNeg,
  /** Seconds from fuse ignition to burst (lead fuse + lift). */
  leadDelaySec: nonNeg,
  burstDurationSec: nonNeg,
  pricing: shellPricingSchema,
});

/** Rockets are loaded into rack tubes or placed and fused like cakes. */
export const rocketSchema = z.object({
  ...catalogBase,
  kind: z.literal('rocket'),
  brand: z.string().default(''),
  effect: z.string().default(''),
  /** Seconds from fuse ignition to burst (lead fuse + flight). */
  leadDelaySec: nonNeg,
  burstDurationSec: nonNeg,
  /** Per rocket, or by the pack (caseQty = rockets per pack). */
  pricing: shellPricingSchema,
});

export const candleSchema = z.object({
  ...catalogBase,
  kind: z.literal('candle'),
  brand: z.string().default(''),
  effect: z.string().default(''),
  shots: z.number().int().min(0),
  durationSec: nonNeg,
  /** Seconds from fuse ignition to the first shot. */
  leadDelaySec: nonNeg,
  /** Per candle, or by the pack (caseQty = candles per pack). */
  pricing: shellPricingSchema,
});

export const rackSchema = z.object({
  ...catalogBase,
  kind: z.literal('rack'),
  rows: z.number().int().min(1),
  cols: z.number().int().min(1),
  tubeSizeIn: nonNeg,
  tubeSpacingIn: nonNeg,
  unitCost: nonNeg,
});

export const catalogItemSchema = z.discriminatedUnion('kind', [
  cakeSchema,
  shellSchema,
  rocketSchema,
  candleSchema,
  rackSchema,
]);

/** Setup supplies (fuse tape, stakes, PPE…), listed on the worksheet and costed with the show. */
export const supplySchema = z.object({
  id,
  name: z.string(),
  /** How many this show needs. */
  qtyNeeded: z.number().int().min(0),
  qtyOwned: z.number().int().min(0),
  unitCost: nonNeg,
  notes: z.string().default(''),
  url: z.string().default(''),
});

export const fuseTypeSchema = z.object({
  id,
  name: z.string(),
  burnRateSecPerFt: nonNeg,
  rollLengthFt: z.number().positive(),
  rollCost: nonNeg,
  color: z.string(),
  notes: z.string().default(''),
});

export const positionSchema = z.object({
  id,
  name: z.string(),
  color: z.string(),
  /** Site map coordinates in feet. */
  x: z.number(),
  y: z.number(),
  safetyRadiusFt: nonNeg,
});

export const siteMapSchema = z.object({
  widthFt: z.number().positive(),
  heightFt: z.number().positive(),
  audience: z.object({ x1: z.number(), y1: z.number(), x2: z.number(), y2: z.number() }),
  backgroundDataUrl: z.string().nullable(),
  backgroundOpacity: z.number().min(0).max(1),
});

export const placedItemSchema = z.object({
  id,
  catalogId: id,
  positionId: id,
  /** Position canvas coordinates (px). */
  x: z.number(),
  y: z.number(),
  label: z.string().default(''),
  /** Board this item sits on at its position, if any. */
  boardId: z.string().nullable().optional(),
  /** Racks only: shell, rocket or roman candle catalog id loaded in each tube (row-major order). */
  tubes: z.array(z.string().nullable()).optional(),
});

/** A board at a position that items are set and secured on. Drawn to scale on the position canvas. */
export const boardSchema = z.object({
  id,
  positionId: id,
  name: z.string(),
  /** Left to right as drawn. */
  widthIn: z.number().positive(),
  /** Front to back as drawn. */
  depthIn: z.number().positive(),
  /** Position canvas coordinates (px) of the top-left corner. */
  x: z.number(),
  y: z.number(),
});

export const fuseNodeSchema = z.discriminatedUnion('kind', [
  z.object({
    id,
    kind: z.literal('igniter'),
    positionId: id,
    x: z.number(),
    y: z.number(),
    moduleId: id,
    pin: z.number().int().min(1),
  }),
  z.object({ id, kind: z.literal('junction'), positionId: id, x: z.number(), y: z.number() }),
]);

/**
 * Endpoint keys:
 *  n:<nodeId>            igniter or junction
 *  in:<placedId>         lead fuse of a cake, rocket or roman candle
 *  out:<placedId>        cake exit fuse
 *  t:<placedId>:<index>  rack tube (0-based)
 */
export const fuseSegmentSchema = z.object({
  id,
  positionId: id,
  from: z.string(),
  to: z.string(),
  fuseTypeId: id,
  lengthIn: nonNeg,
});

export const addressingSchema = z.enum(['flat', 'channels', 'module']);

export const controllerSchema = z.object({
  presetId: z.string(),
  name: z.string(),
  /**
   * flat: cues 1..cuesPerChannel on the controller; receivers pick a start cue.
   * channels: channels x cuesPerChannel (e.g. COBRA); module banks pick a channel.
   * module: every module pin is its own address (e.g. IGNITE app).
   */
  addressing: addressingSchema,
  channels: z.number().int().min(1),
  cuesPerChannel: z.number().int().min(1),
  maxModules: z.number().int().min(1).nullable(),
  igniterKind: z.enum(['ematch', 'talon']),
  maxIgnitersPerCue: z.number().int().min(1),
  /**
   * flat: remote cues per district (area) the operator switches between; 0 = no districts.
   * Channel systems treat each channel as a district.
   */
  cuesPerDistrict: z.number().int().min(0).default(0),
});

export const moduleSchema = z.object({
  id,
  name: z.string(),
  modelName: z.string(),
  cueCount: z.number().int().min(1),
  positionId: z.string().nullable(),
  /** flat addressing: controller cue for pin 1. */
  startCue: z.number().int().min(1),
  /** channels addressing: one channel per bank; pins are split evenly across banks. */
  bankChannels: z.array(z.number().int().min(1)).min(1),
  /** Manual pin -> address id overrides (used to link pins across modules). */
  pinOverrides: z.record(z.string(), z.string()),
});

export const settingsSchema = z.object({
  units: z.enum(['imperial', 'metric']),
  defaultFuseTypeId: z.string(),
  defaultSegmentLengthIn: nonNeg,
  /** Extra fuse per segment for overlap/tie-in at both ends. */
  connectionAllowanceIn: nonNeg,
  fuseWastePct: nonNeg,
  igniterSparePct: nonNeg,
  igniterUnitCost: nonNeg,
  includeRacksInCost: z.boolean(),
  snapSec: z.number().positive(),
});

/**
 * A named, colored stretch of the timeline. It holds every cue whose time falls in
 * [startSec, endSec), and scenes never overlap (see engine/scenes.ts).
 */
export const sceneSchema = z.object({
  id,
  name: z.string(),
  color: z.string(),
  startSec: nonNeg,
  endSec: nonNeg,
  /** What this part of the show is like, for the show overview. */
  note: z.string().default(''),
});

/**
 * What didn't go off on show night, marked in Show mode for the post-show sweep list.
 * Misfires are remote cues that didn't fire; duds are effects (endpoint keys: a placed item's
 * lead fuse or a rack tube) that were lit but didn't go off.
 */
export const sweepSchema = z.object({
  misfires: z.array(z.string()).default([]),
  duds: z.array(z.string()).default([]),
});

/** A colored label for checklist tasks, such as who does them. */
export const checklistTagSchema = z.object({ id, name: z.string(), color: z.string() });

/** A named group of pre-show tasks, such as "Day before". */
export const checklistSectionSchema = z.object({
  id,
  name: z.string(),
  tasks: z.array(z.object({ id, text: z.string(), tagIds: z.array(z.string()).default([]) })),
});

export const showSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  meta: z.object({
    name: z.string(),
    date: z.string(),
    location: z.string(),
    notes: z.string(),
    /** Local start time as HH:MM, '' when not set. */
    startTime: z.string().default(''),
    /** Who designed the show, credited on the overview. */
    designer: z.string().default(''),
    /** A few lines for people reading the show overview. */
    description: z.string().default(''),
    /** Safety and site details for the overview. */
    crew: z.string().default(''),
    contact: z.string().default(''),
    safetyEquipment: z.string().default(''),
  }),
  settings: settingsSchema,
  catalog: z.array(catalogItemSchema),
  assortments: z.array(assortmentSchema).default([]),
  supplies: z.array(supplySchema).default([]),
  fuseTypes: z.array(fuseTypeSchema),
  siteMap: siteMapSchema,
  positions: z.array(positionSchema).max(5),
  placed: z.array(placedItemSchema),
  boards: z.array(boardSchema).default([]),
  fuseNodes: z.array(fuseNodeSchema),
  fuseSegments: z.array(fuseSegmentSchema),
  firing: z.object({ controller: controllerSchema, modules: z.array(moduleSchema) }),
  /** Address id -> fire time in seconds from show start. */
  cueTimes: z.record(z.string(), z.number()),
  cueNotes: z.record(z.string(), z.string()),
  scenes: z.array(sceneSchema).default([]),
  sweep: sweepSchema.default({ misfires: [], duds: [] }),
  /** Pre-show tasks by section, printed on the setup worksheet. */
  checklist: z.array(checklistSectionSchema).default(defaultChecklist),
  checklistTags: z.array(checklistTagSchema).default([]),
});

export type SubCake = z.infer<typeof subCakeSchema>;
export type Cake = z.infer<typeof cakeSchema>;
export type Assortment = z.infer<typeof assortmentSchema>;
export type Rocket = z.infer<typeof rocketSchema>;
export type Candle = z.infer<typeof candleSchema>;
export type Shell = z.infer<typeof shellSchema>;
export type Rack = z.infer<typeof rackSchema>;
export type CatalogItem = z.infer<typeof catalogItemSchema>;
export type ShellPricing = z.infer<typeof shellPricingSchema>;
export type Supply = z.infer<typeof supplySchema>;
export type Board = z.infer<typeof boardSchema>;
export type FuseType = z.infer<typeof fuseTypeSchema>;
export type Position = z.infer<typeof positionSchema>;
export type SiteMap = z.infer<typeof siteMapSchema>;
export type PlacedItem = z.infer<typeof placedItemSchema>;
export type FuseNode = z.infer<typeof fuseNodeSchema>;
export type FuseSegment = z.infer<typeof fuseSegmentSchema>;
export type Addressing = z.infer<typeof addressingSchema>;
export type Controller = z.infer<typeof controllerSchema>;
export type FiringModule = z.infer<typeof moduleSchema>;
export type Settings = z.infer<typeof settingsSchema>;
export type Scene = z.infer<typeof sceneSchema>;
export type Sweep = z.infer<typeof sweepSchema>;
export type ChecklistTag = z.infer<typeof checklistTagSchema>;
export type ChecklistSection = z.infer<typeof checklistSectionSchema>;
export type Show = z.infer<typeof showSchema>;

/** Migrate older show files to the current schema, then validate. */
export function parseShow(raw: unknown): Show {
  const obj = (raw ?? {}) as { schemaVersion?: number };
  if (typeof obj.schemaVersion !== 'number') {
    throw new Error('Not a PatioPyro show file (missing schemaVersion).');
  }
  if (obj.schemaVersion > SCHEMA_VERSION) {
    throw new Error(
      `This show was saved by a newer version of PatioPyro (schema ${obj.schemaVersion}).`,
    );
  }
  // Future migrations: if (obj.schemaVersion === 1) raw = migrate1to2(raw) ...
  const result = showSchema.safeParse(migrateColorEffects(migrateCakeCategories(migrateWorksheetSupplies(raw))));
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new Error(`Invalid show file at ${issue.path.join('.')}: ${issue.message}`);
  }
  // Block-coded receivers (Bilusocn) link only as whole receivers; older files may link single cues.
  enforceBlockProgramming(result.data);
  return result.data;
}

/**
 * Older files kept a free-text supplies checklist in settings. Lines the user changed
 * from the old built-in list become supply items; the untouched built-in list is dropped.
 */
function migrateWorksheetSupplies(raw: unknown): unknown {
  const show = raw as { settings?: { worksheetSupplies?: unknown }; supplies?: unknown };
  const lines = show.settings?.worksheetSupplies;
  if (!Array.isArray(lines)) return raw;
  const settings: Record<string, unknown> = { ...show.settings };
  delete settings.worksheetSupplies;
  const kept = lines.map((l) => String(l).trim()).filter(Boolean);
  const isDefault =
    kept.length === LEGACY_DEFAULT_WORKSHEET_SUPPLIES.length &&
    kept.every((l, i) => l === LEGACY_DEFAULT_WORKSHEET_SUPPLIES[i]);
  const migrated =
    isDefault || Array.isArray(show.supplies)
      ? []
      : kept.map((name, i) => ({ id: `supply_legacy_${i + 1}`, name, qtyNeeded: 1, qtyOwned: 0, unitCost: 0 }));
  return { ...show, settings, supplies: Array.isArray(show.supplies) ? show.supplies : migrated };
}

const TAG_SET = new Set<string>(CAKE_TAGS);
const COLOR_SET = new Set<string>(CAKE_COLORS);
const EFFECT_SET = new Set<string>(CAKE_EFFECTS);

/**
 * Older files kept one `categories` list per cake and sub cake. Split it into tags and effects;
 * names that are neither (the old "Colors") are dropped. Colors go in with the effects here,
 * as they did when these files were written, and migrateColorEffects moves them out.
 */
function migrateCakeCategories(raw: unknown): unknown {
  const show = raw as { catalog?: unknown };
  if (!Array.isArray(show.catalog)) return raw;
  const split = (o: Record<string, unknown>) => {
    if (!Array.isArray(o.categories)) return o;
    const { categories, ...rest } = o as { categories: unknown[] } & Record<string, unknown>;
    const names = categories.map(String);
    return {
      ...rest,
      tags: rest.tags ?? names.filter((n) => TAG_SET.has(n)),
      effects: rest.effects ?? names.filter((n) => EFFECT_SET.has(n) || COLOR_SET.has(n)),
    };
  };
  const catalog = show.catalog.map((item: Record<string, unknown>) => {
    if (item?.kind !== 'cake') return item;
    const cake = split(item);
    return Array.isArray(cake.subCakes)
      ? { ...cake, subCakes: cake.subCakes.map((sub: Record<string, unknown>) => split(sub)) }
      : cake;
  });
  return { ...show, catalog };
}

/** Older files listed Golden and Neon as effects. Move them to the cake's or sub cake's colors. */
function migrateColorEffects(raw: unknown): unknown {
  const show = raw as { catalog?: unknown };
  if (!Array.isArray(show.catalog)) return raw;
  const move = (o: Record<string, unknown>) => {
    if (!Array.isArray(o.effects) || !o.effects.some((e) => COLOR_SET.has(e))) return o;
    const colors = new Set<unknown>([...(Array.isArray(o.colors) ? o.colors : []), ...o.effects.filter((e) => COLOR_SET.has(e))]);
    return {
      ...o,
      effects: o.effects.filter((e) => !COLOR_SET.has(e)),
      colors: CAKE_COLORS.filter((c) => colors.has(c)),
    };
  };
  const catalog = show.catalog.map((item: Record<string, unknown>) => {
    if (item?.kind !== 'cake') return item;
    const cake = move(item);
    return Array.isArray(cake.subCakes)
      ? { ...cake, subCakes: cake.subCakes.map((sub: Record<string, unknown>) => move(sub)) }
      : cake;
  });
  return { ...show, catalog };
}
