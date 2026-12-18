import { describeAddress, parseAddress, pinAddress } from '../model/addressing';
import { isFuseable, isTubeLoadable } from '../model/catalog';
import { inKey, nodeKey, outKey, parseEndpoint } from '../model/endpoints';
import type { Show } from '../model/schema';
import type { TimingResult } from './timing';

/** Modules with this many cues or fewer get one evenly spaced cue per terminal on their label. */
export const MAX_SPACED_PINS = 4;

/** One terminal's cue, split for a small label: "13" over "2-1". */
export interface PinCue {
  pin: number;
  main: string;
  sub: string | null;
}

export interface ModuleLabel {
  moduleId: string;
  name: string;
  positionId: string | null;
  /** One per terminal, when the module is small enough to label each one. */
  pins: PinCue[] | null;
  /** The module's cues on one line, for larger modules: "Cues 1–12 (1-1 to 3-4)". */
  cues: string;
}

export interface EmatchLabel {
  igniterId: string;
  moduleId: string;
  positionId: string;
  moduleName: string;
  pin: number;
  positionName: string;
  /** "Cue 13 (2-1)". */
  cue: string;
  /** What it lights first, or null when nothing is connected. */
  firework: string | null;
  /** How many more fireworks it lights through fuse. */
  more: number;
}

function pinCue(show: Show, moduleId: string, pin: number): PinCue {
  const ctrl = show.firing.controller;
  const mod = show.firing.modules.find((m) => m.id === moduleId)!;
  const id = pinAddress(ctrl, mod, pin);
  const p = parseAddress(id);
  if (p?.kind === 'flat') return { pin, main: String(p.cue), sub: describeAddress(ctrl, show.firing.modules, id).districtCue };
  if (p?.kind === 'channels') return { pin, main: String(p.cue), sub: `Ch ${p.channel}` };
  if (p?.kind === 'module') {
    // A pin linked to another module's pin fires with it: say which.
    if (p.moduleId === moduleId) return { pin, main: String(p.pin), sub: null };
    const other = show.firing.modules.find((m) => m.id === p.moduleId);
    return { pin, main: String(p.pin), sub: other?.name ?? '?' };
  }
  return { pin, main: '?', sub: null };
}

/** "1–12 (1-1 to 3-4)" for a contiguous run, otherwise "1 (1-1), 3 (1-3)". */
function cueRun(cues: PinCue[]): string {
  const nums = cues.map((c) => Number(c.main));
  const contiguous = cues.length > 1 && nums.every((n, i) => i === 0 || n === nums[i - 1] + 1);
  const withSub = (c: PinCue) => (c.sub ? `${c.main} (${c.sub})` : c.main);
  if (!contiguous) return cues.map(withSub).join(', ');
  const first = cues[0];
  const last = cues[cues.length - 1];
  const range = `${first.main}–${last.main}`;
  return first.sub && last.sub ? `${range} (${first.sub} to ${last.sub})` : range;
}

/** Text for a module's cues: grouped by channel (or linked module), as a range unless there are gaps. */
export function moduleCuesText(show: Show, moduleId: string): string {
  const mod = show.firing.modules.find((m) => m.id === moduleId);
  if (!mod) return '';
  const cues = Array.from({ length: mod.cueCount }, (_, i) => pinCue(show, moduleId, i + 1));
  const flat = show.firing.controller.addressing === 'flat';
  // Flat districts are part of each cue's text; channels and linked modules split the cues into groups.
  const groupOf = (c: PinCue) => (flat ? '' : (c.sub ?? ''));
  const groups: { key: string; cues: PinCue[] }[] = [];
  for (const c of cues) {
    const key = groupOf(c);
    const g = groups.find((x) => x.key === key);
    if (g) g.cues.push(c);
    else groups.push({ key, cues: [c] });
  }
  const noun = cues.length === 1 ? 'Cue' : 'Cues';
  return groups
    .map((g, i) => {
      const text = flat ? cueRun(g.cues) : cueRun(g.cues.map((c) => ({ ...c, sub: null })));
      const head = g.key ? `${g.key}: ` : '';
      return i === 0 ? `${noun} ${head}${text}` : `${head}${text}`;
    })
    .join(' · ');
}

export function buildModuleLabels(show: Show): ModuleLabel[] {
  return show.firing.modules.map((m) => ({
    moduleId: m.id,
    name: m.name,
    positionId: m.positionId,
    pins: m.cueCount <= MAX_SPACED_PINS ? Array.from({ length: m.cueCount }, (_, i) => pinCue(show, m.id, i + 1)) : null,
    cues: moduleCuesText(show, m.id),
  }));
}

/**
 * The fireworks an igniter lights, first to fire first: lead fuses of cakes, candles and rockets,
 * and loaded rack tubes, found by following fuse from the igniter (through cakes' exit fuses).
 * Untimed fireworks keep the order they are reached in.
 */
export function igniterFireworks(show: Show, timing: TimingResult | null, igniterId: string): string[] {
  const node = show.fuseNodes.find((n) => n.id === igniterId);
  if (!node) return [];
  const catalog = new Map(show.catalog.map((c) => [c.id, c]));
  const placed = new Map(show.placed.map((p) => [p.id, p]));
  const segs = show.fuseSegments.filter((s) => s.positionId === node.positionId);
  const start = nodeKey(igniterId);
  const visited = new Set([start]);
  const queue = [start];
  const found: { key: string; name: string; order: number }[] = [];
  const nameOf = (catalogId: string, label?: string) => {
    const name = catalog.get(catalogId)?.name ?? 'Missing item';
    return label ? `${name} “${label}”` : name;
  };
  const visit = (key: string) => {
    if (visited.has(key)) return;
    visited.add(key);
    queue.push(key);
  };
  while (queue.length) {
    const key = queue.shift()!;
    const e = parseEndpoint(key);
    if (e?.kind === 'in') {
      const p = placed.get(e.placedId);
      const item = catalog.get(p?.catalogId ?? '');
      if (p && isFuseable(item)) {
        found.push({ key, name: nameOf(p.catalogId, p.label), order: found.length });
        if (item.kind === 'cake' && item.hasExitFuse) visit(outKey(p.id));
      }
    } else if (e?.kind === 'tube') {
      const shellId = placed.get(e.placedId)?.tubes?.[e.index];
      if (shellId && isTubeLoadable(catalog.get(shellId))) found.push({ key, name: nameOf(shellId), order: found.length });
    } else if (e?.kind === 'out') {
      // Fire coming back up an exit fuse still lights the cake.
      visit(inKey(e.placedId));
    }
    for (const s of segs) {
      if (s.from === key) visit(s.to);
      else if (s.to === key) visit(s.from);
    }
  }
  const t = (k: string) => timing?.arrivals.get(k)?.t ?? Infinity;
  return found.sort((a, b) => t(a.key) - t(b.key) || a.order - b.order).map((f) => f.name);
}

/** One label per placed igniter, by module and pin. */
export function buildEmatchLabels(show: Show, timing: TimingResult | null): EmatchLabel[] {
  const ctrl = show.firing.controller;
  const modOrder = new Map(show.firing.modules.map((m, i) => [m.id, i]));
  const labels: EmatchLabel[] = [];
  for (const n of show.fuseNodes) {
    if (n.kind !== 'igniter') continue;
    const mod = show.firing.modules.find((m) => m.id === n.moduleId);
    if (!mod) continue;
    const [first, ...rest] = igniterFireworks(show, timing, n.id);
    labels.push({
      igniterId: n.id,
      moduleId: mod.id,
      positionId: n.positionId,
      moduleName: mod.name,
      pin: n.pin,
      positionName: show.positions.find((p) => p.id === n.positionId)?.name ?? '',
      cue: describeAddress(ctrl, show.firing.modules, pinAddress(ctrl, mod, n.pin)).label,
      firework: first ?? null,
      more: rest.length,
    });
  }
  return labels.sort((a, b) => modOrder.get(a.moduleId)! - modOrder.get(b.moduleId)! || a.pin - b.pin);
}
