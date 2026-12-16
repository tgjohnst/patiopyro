import { pinAddress } from '../model/addressing';
import { itemUnitCost, normalizeCake, tubeCount } from '../model/catalog';
import { moveSectionIn, moveTaskIn } from '../model/checklist';
import { MAX_POSITIONS, newPosition, uid } from '../model/defaults';
import { endpointPlacedId, inKey, nodeKey, outKey, tubeKey } from '../model/endpoints';
import { controllerFromPreset, presetById, type ModuleModel } from '../model/presets';
import {
  alignDown,
  alignUp,
  cueBlockSize,
  enforceBlockProgramming,
  restorePinTimes,
  snapshotPinTimes,
} from '../model/programming';
import type {
  Assortment,
  Board,
  CatalogItem,
  ChecklistTag,
  Controller,
  FiringModule,
  FuseType,
  PlacedItem,
  Position,
  Scene,
  Settings,
  Show,
  SiteMap,
  Supply,
} from '../model/schema';
import { clampSceneRange, moveSceneIn, nextSceneColor, nextSceneName } from '../engine/scenes';
import { mutate } from './showStore';

// ---------- helpers (operate on drafts) ----------

function removeSegmentsTouching(s: Show, predicate: (endpointKey: string) => boolean) {
  s.fuseSegments = s.fuseSegments.filter((seg) => !predicate(seg.from) && !predicate(seg.to));
}

function removePlaced(s: Show, ids: Set<string>) {
  s.placed = s.placed.filter((p) => !ids.has(p.id));
  removeSegmentsTouching(s, (k) => {
    const pid = endpointPlacedId(k);
    return pid !== null && ids.has(pid);
  });
}

function removeNodes(s: Show, ids: Set<string>) {
  s.fuseNodes = s.fuseNodes.filter((n) => !ids.has(n.id));
  removeSegmentsTouching(s, (k) => ids.has(k.slice(2)) && k.startsWith('n:'));
}

function withAddressingChange(s: Show, change: () => void) {
  const snap = snapshotPinTimes(s);
  change();
  restorePinTimes(s, snap);
}

// ---------- meta & settings ----------

export function updateMeta(patch: Partial<Show['meta']>) {
  mutate((s) => void Object.assign(s.meta, patch));
}

export function updateSettings(patch: Partial<Settings>) {
  mutate((s) => void Object.assign(s.settings, patch));
}

// ---------- catalog ----------

export function upsertCatalogItem(input: CatalogItem) {
  const item = input.kind === 'cake' ? normalizeCake(input) : input;
  mutate((s) => {
    const i = s.catalog.findIndex((c) => c.id === item.id);
    if (i >= 0) {
      const prev = s.catalog[i];
      s.catalog[i] = item;
      if (prev.kind === 'rack' && item.kind === 'rack') {
        const n = tubeCount(item);
        for (const p of s.placed) {
          if (p.catalogId !== item.id) continue;
          const tubes = p.tubes ?? [];
          p.tubes = Array.from({ length: n }, (_, t) => tubes[t] ?? null);
        }
        removeSegmentsTouching(s, (k) => {
          const m = /^t:(.+):(\d+)$/.exec(k);
          return !!m && s.placed.some((p) => p.id === m[1] && p.catalogId === item.id) && Number(m[2]) >= n;
        });
      }
    } else {
      s.catalog.push(item);
    }
  });
}

export function deleteCatalogItem(id: string) {
  mutate((s) => {
    s.catalog = s.catalog.filter((c) => c.id !== id);
    removePlaced(s, new Set(s.placed.filter((p) => p.catalogId === id).map((p) => p.id)));
    for (const p of s.placed) {
      if (p.tubes) p.tubes = p.tubes.map((t) => (t === id ? null : t));
    }
  });
}

// ---------- assortments ----------

export function upsertAssortment(a: Assortment) {
  mutate((s) => {
    const i = s.assortments.findIndex((x) => x.id === a.id);
    if (i >= 0) s.assortments[i] = a;
    else s.assortments.push(a);
  });
}

/** Removes the assortment; its cakes keep their share of its price as their own cost. */
export function deleteAssortment(id: string) {
  mutate((s) => {
    const shares = new Map(s.catalog.map((c) => [c.id, itemUnitCost(c, s)]));
    for (const c of s.catalog) {
      if (c.kind !== 'cake' || c.assortmentId !== id) continue;
      c.unitCost = Math.round((shares.get(c.id) ?? 0) * 100) / 100;
      c.assortmentId = null;
      c.assortmentQty = 1;
    }
    s.assortments = s.assortments.filter((a) => a.id !== id);
  });
}

// ---------- supplies ----------

export function upsertSupply(sup: Supply) {
  mutate((s) => {
    const i = s.supplies.findIndex((x) => x.id === sup.id);
    if (i >= 0) s.supplies[i] = sup;
    else s.supplies.push(sup);
  });
}

export function addSupplies(list: Supply[]) {
  mutate((s) => void s.supplies.push(...list));
}

export function deleteSupply(id: string) {
  mutate((s) => {
    s.supplies = s.supplies.filter((x) => x.id !== id);
  });
}

// ---------- fuse types ----------

export function upsertFuseType(ft: FuseType) {
  mutate((s) => {
    const i = s.fuseTypes.findIndex((f) => f.id === ft.id);
    if (i >= 0) s.fuseTypes[i] = ft;
    else s.fuseTypes.push(ft);
  });
}

export function deleteFuseType(id: string) {
  mutate((s) => {
    if (s.fuseTypes.length <= 1) return;
    s.fuseTypes = s.fuseTypes.filter((f) => f.id !== id);
    if (s.settings.defaultFuseTypeId === id) s.settings.defaultFuseTypeId = s.fuseTypes[0].id;
    for (const seg of s.fuseSegments) {
      if (seg.fuseTypeId === id) seg.fuseTypeId = s.settings.defaultFuseTypeId;
    }
  });
}

/** Apply one fuse type to every segment (optionally only within a position). */
export function applyFuseTypeToAll(fuseTypeId: string, positionId?: string) {
  mutate((s) => {
    for (const seg of s.fuseSegments) {
      if (!positionId || seg.positionId === positionId) seg.fuseTypeId = fuseTypeId;
    }
  });
}

// ---------- site map & positions ----------

export function updateSiteMap(patch: Partial<SiteMap>) {
  mutate((s) => void Object.assign(s.siteMap, patch));
}

export function addPosition(): string | null {
  let id: string | null = null;
  mutate((s) => {
    if (s.positions.length >= MAX_POSITIONS) return;
    const used = new Set(s.positions.map((p) => p.name));
    let i = 0;
    let pos = newPosition(i, s.siteMap.widthFt);
    while (used.has(pos.name) && i < 26) pos = newPosition(++i, s.siteMap.widthFt);
    pos.x = Math.min(pos.x, s.siteMap.widthFt);
    s.positions.push(pos);
    id = pos.id;
  });
  return id;
}

export function updatePosition(id: string, patch: Partial<Position>) {
  mutate((s) => {
    const p = s.positions.find((x) => x.id === id);
    if (p) Object.assign(p, patch);
  });
}

export function deletePosition(id: string) {
  mutate((s) => {
    if (s.positions.length <= 1) return;
    s.positions = s.positions.filter((p) => p.id !== id);
    removePlaced(s, new Set(s.placed.filter((p) => p.positionId === id).map((p) => p.id)));
    removeNodes(s, new Set(s.fuseNodes.filter((n) => n.positionId === id).map((n) => n.id)));
    s.boards = s.boards.filter((b) => b.positionId !== id);
    for (const m of s.firing.modules) if (m.positionId === id) m.positionId = null;
  });
}

// ---------- placed items ----------

export function placeItem(
  catalogId: string,
  positionId: string,
  x?: number,
  y?: number,
  boardId: string | null = null,
): string {
  const id = uid('pl');
  mutate((s) => {
    const item = s.catalog.find((c) => c.id === catalogId);
    if (!item || item.kind === 'shell') return;
    const count = s.placed.filter((p) => p.positionId === positionId).length;
    const placed: PlacedItem = {
      id,
      catalogId,
      positionId,
      x: x ?? 80 + (count % 4) * 220,
      y: y ?? 60 + Math.floor(count / 4) * 180,
      label: '',
    };
    if (boardId && s.boards.some((b) => b.id === boardId && b.positionId === positionId)) placed.boardId = boardId;
    if (item.kind === 'rack') placed.tubes = Array(tubeCount(item)).fill(null);
    s.placed.push(placed);
  });
  return id;
}

export function updatePlaced(id: string, patch: Partial<Pick<PlacedItem, 'x' | 'y' | 'label'>>) {
  mutate((s) => {
    const p = s.placed.find((x) => x.id === id);
    if (p) Object.assign(p, patch);
  });
}

export function movePlacedToPosition(id: string, positionId: string) {
  mutate((s) => {
    const p = s.placed.find((x) => x.id === id);
    if (!p || p.positionId === positionId) return;
    p.positionId = positionId;
    p.boardId = null;
    removeSegmentsTouching(s, (k) => endpointPlacedId(k) === id);
  });
}

export function deleteElements(placedIds: string[], nodeIds: string[], segmentIds: string[], boardIds: string[] = []) {
  mutate((s) => {
    removeBoards(s, new Set(boardIds));
    removePlaced(s, new Set(placedIds));
    removeNodes(s, new Set(nodeIds));
    const segs = new Set(segmentIds);
    s.fuseSegments = s.fuseSegments.filter((x) => !segs.has(x.id));
  });
}

export function setTubeShell(placedId: string, index: number, shellId: string | null) {
  mutate((s) => {
    const p = s.placed.find((x) => x.id === placedId);
    if (!p?.tubes || index < 0 || index >= p.tubes.length) return;
    p.tubes[index] = shellId;
  });
}

export function fillEmptyTubes(placedId: string, shellId: string) {
  mutate((s) => {
    const p = s.placed.find((x) => x.id === placedId);
    if (p?.tubes) p.tubes = p.tubes.map((t) => t ?? shellId);
  });
}

// ---------- fuse graph ----------

export function addIgniter(positionId: string, moduleId: string, pin: number, x: number, y: number) {
  const id = uid('ig');
  mutate((s) => {
    const mod = s.firing.modules.find((m) => m.id === moduleId);
    if (!mod) return;
    s.fuseNodes.push({ id, kind: 'igniter', positionId, moduleId, pin, x, y });
    const addr = pinAddress(s.firing.controller, mod, pin);
    if (s.cueTimes[addr] === undefined) {
      const times = Object.values(s.cueTimes);
      s.cueTimes[addr] = times.length ? Math.ceil(Math.max(...times)) + 5 : 0;
    }
  });
  return id;
}

export function updateIgniter(id: string, moduleId: string, pin: number) {
  mutate((s) => {
    const n = s.fuseNodes.find((x) => x.id === id);
    if (n?.kind !== 'igniter') return;
    n.moduleId = moduleId;
    n.pin = pin;
    const mod = s.firing.modules.find((m) => m.id === moduleId);
    if (!mod) return;
    const addr = pinAddress(s.firing.controller, mod, pin);
    if (s.cueTimes[addr] === undefined) {
      const times = Object.values(s.cueTimes);
      s.cueTimes[addr] = times.length ? Math.ceil(Math.max(...times)) + 5 : 0;
    }
  });
}

export function addJunction(positionId: string, x: number, y: number) {
  const id = uid('jn');
  mutate((s) => void s.fuseNodes.push({ id, kind: 'junction', positionId, x, y }));
  return id;
}

export function moveNode(id: string, x: number, y: number) {
  mutate((s) => {
    const n = s.fuseNodes.find((x) => x.id === id);
    if (n) Object.assign(n, { x, y });
  });
}

/** Batch position update after dragging several nodes. */
/**
 * Move canvas elements. A placed item's board follows `boardId` when given (null takes it off
 * any board); a moved board carries the items on it along with it.
 */
export function moveCanvasElements(moves: { id: string; x: number; y: number; boardId?: string | null }[]) {
  mutate((s) => {
    const moved = new Set(moves.map((m) => m.id));
    for (const m of moves) {
      const board = s.boards.find((b) => b.id === m.id);
      if (board) {
        const [dx, dy] = [m.x - board.x, m.y - board.y];
        Object.assign(board, { x: m.x, y: m.y });
        for (const p of s.placed) {
          if (p.boardId === board.id && !moved.has(p.id)) Object.assign(p, { x: p.x + dx, y: p.y + dy });
        }
        continue;
      }
      const placed = s.placed.find((p) => p.id === m.id);
      if (placed) {
        Object.assign(placed, { x: m.x, y: m.y });
        if (m.boardId !== undefined) placed.boardId = m.boardId;
        continue;
      }
      const node = s.fuseNodes.find((n) => n.id === m.id);
      if (node) Object.assign(node, { x: m.x, y: m.y });
    }
  });
}

// ---------- boards ----------

function removeBoards(s: Show, ids: Set<string>) {
  if (!ids.size) return;
  s.boards = s.boards.filter((b) => !ids.has(b.id));
  for (const p of s.placed) if (p.boardId && ids.has(p.boardId)) p.boardId = null;
}

export function addBoard(positionId: string, x: number, y: number): string {
  const id = uid('board');
  mutate((s) => {
    const n = s.boards.filter((b) => b.positionId === positionId).length;
    s.boards.push({ id, positionId, name: `Board ${n + 1}`, widthIn: 48, depthIn: 24, x: Math.round(x), y: Math.round(y) });
  });
  return id;
}

export function updateBoard(id: string, patch: Partial<Pick<Board, 'name' | 'widthIn' | 'depthIn'>>) {
  mutate((s) => {
    const b = s.boards.find((x) => x.id === id);
    if (b) Object.assign(b, patch);
  });
}

/** Put a placed item on a board (moving it onto the board if it sits outside), or take it off. */
export function setPlacedBoard(placedId: string, boardId: string | null, at?: { x: number; y: number }) {
  mutate((s) => {
    const p = s.placed.find((x) => x.id === placedId);
    if (!p) return;
    const board = boardId ? s.boards.find((b) => b.id === boardId && b.positionId === p.positionId) : undefined;
    p.boardId = board?.id ?? null;
    if (board && at) Object.assign(p, at);
  });
}

function pushSegment(
  s: Show,
  positionId: string,
  from: string,
  to: string,
  fuseTypeId?: string,
  lengthIn?: number,
) {
  if (from === to) return;
  // Igniter leads light instantly and use no fuse, so they carry no length.
  const igniterEnd = [from, to].some((k) => s.fuseNodes.some((n) => n.kind === 'igniter' && k === `n:${n.id}`));
  if (igniterEnd) lengthIn = 0;
  const dup = s.fuseSegments.some(
    (x) => (x.from === from && x.to === to) || (x.from === to && x.to === from),
  );
  if (dup) return;
  s.fuseSegments.push({
    id: uid('fz'),
    positionId,
    from,
    to,
    fuseTypeId: fuseTypeId ?? s.settings.defaultFuseTypeId,
    lengthIn: lengthIn ?? s.settings.defaultSegmentLengthIn,
  });
}

export function addSegment(
  positionId: string,
  from: string,
  to: string,
  fuseTypeId?: string,
  lengthIn?: number,
) {
  mutate((s) => pushSegment(s, positionId, from, to, fuseTypeId, lengthIn));
}

export function updateSegment(id: string, patch: { fuseTypeId?: string; lengthIn?: number }) {
  mutate((s) => {
    const seg = s.fuseSegments.find((x) => x.id === id);
    if (seg) Object.assign(seg, patch);
  });
}

/** Cake exit fuse -> next cake lead, in the given order. Cakes without exit fuse are skipped. */
export function chainSequential(placedIds: string[], fuseTypeId: string, lengthIn: number) {
  mutate((s) => {
    for (let i = 0; i < placedIds.length - 1; i++) {
      const a = s.placed.find((p) => p.id === placedIds[i]);
      const b = s.placed.find((p) => p.id === placedIds[i + 1]);
      if (!a || !b) continue;
      pushSegment(s, a.positionId, outKey(a.id), inKey(b.id), fuseTypeId, lengthIn);
    }
  });
}

/** One junction feeding every selected item's lead fuse. Returns the junction id. */
export function fanOut(placedIds: string[], fuseTypeId: string, lengthIn: number) {
  const id = uid('jn');
  mutate((s) => {
    const items = placedIds
      .map((pid) => s.placed.find((p) => p.id === pid))
      .filter((p): p is PlacedItem => !!p);
    if (!items.length) return;
    const x = items.reduce((n, p) => n + p.x, 0) / items.length;
    const y = Math.min(...items.map((p) => p.y)) - 90;
    s.fuseNodes.push({ id, kind: 'junction', positionId: items[0].positionId, x, y });
    for (const p of items) {
      const cat = s.catalog.find((c) => c.id === p.catalogId);
      const target = cat?.kind === 'rack' ? tubeKey(p.id, 0) : inKey(p.id);
      pushSegment(s, p.positionId, nodeKey(id), target, fuseTypeId, lengthIn);
    }
  });
  return id;
}

/** Fuse rack tubes in series in the order given. */
export function fuseTubesSeries(
  placedId: string,
  indices: number[],
  fuseTypeId: string,
  lengthIn: number,
) {
  mutate((s) => {
    const p = s.placed.find((x) => x.id === placedId);
    if (!p) return;
    for (let i = 0; i < indices.length - 1; i++) {
      pushSegment(s, p.positionId, tubeKey(p.id, indices[i]), tubeKey(p.id, indices[i + 1]), fuseTypeId, lengthIn);
    }
  });
}

export function clearTubeFuse(placedId: string) {
  mutate((s) => {
    s.fuseSegments = s.fuseSegments.filter((seg) => {
      const a = /^t:(.+):\d+$/.exec(seg.from)?.[1];
      const b = /^t:(.+):\d+$/.exec(seg.to)?.[1];
      return !(a === placedId && b === placedId);
    });
  });
}

// ---------- firing system ----------

export function setControllerPreset(presetId: string) {
  mutate((s) => {
    withAddressingChange(s, () => {
      const preset = presetById(presetId);
      s.firing.controller = controllerFromPreset(preset);
      for (const m of s.firing.modules) m.pinOverrides = {};
    });
    // Block-coded receivers (Bilusocn) move onto block boundaries.
    enforceBlockProgramming(s);
  });
}

export function updateController(patch: Partial<Controller>) {
  mutate((s) => withAddressingChange(s, () => Object.assign(s.firing.controller, patch)));
}

export function addModule(model: ModuleModel): string {
  const id = uid('mod');
  mutate((s) => {
    const ctrl = s.firing.controller;
    const mods = s.firing.modules;
    const block = cueBlockSize(ctrl);
    const end = mods.reduce((n, m) => Math.max(n, m.startCue + m.cueCount), 1);
    const nextFlat = block ? alignUp(end, block) : end;
    const usedChannels = mods.flatMap((m) => m.bankChannels);
    let ch = usedChannels.length ? Math.max(...usedChannels) + 1 : 1;
    const bankChannels = Array.from({ length: model.banks }, () => Math.min(ch++, ctrl.channels));
    const mod: FiringModule = {
      id,
      name: `M${mods.length + 1}`,
      modelName: model.name,
      cueCount: model.cueCount,
      positionId: s.positions[0]?.id ?? null,
      startCue: nextFlat,
      bankChannels,
      pinOverrides: {},
    };
    mods.push(mod);
  });
  return id;
}

export function updateModule(id: string, patch: Partial<FiringModule>) {
  mutate((s) =>
    withAddressingChange(s, () => {
      const m = s.firing.modules.find((x) => x.id === id);
      if (!m) return;
      // Igniter wiring stays put when a module moves; validation flags position mismatches.
      Object.assign(m, patch);
      const block = cueBlockSize(s.firing.controller);
      if (block) m.startCue = alignDown(m.startCue, block);
    }),
  );
}

export function deleteModule(id: string) {
  mutate((s) => {
    s.firing.modules = s.firing.modules.filter((m) => m.id !== id);
    removeNodes(
      s,
      new Set(s.fuseNodes.filter((n) => n.kind === 'igniter' && n.moduleId === id).map((n) => n.id)),
    );
  });
}

/**
 * Link or unlink a pin to a controller address. Pass null to restore the default.
 * Block-coded receivers (Bilusocn) can't remap single cues, so this does nothing there.
 */
export function setPinOverride(moduleId: string, pin: number, addressId: string | null) {
  mutate((s) => {
    const m = s.firing.modules.find((x) => x.id === moduleId);
    if (!m || cueBlockSize(s.firing.controller)) return;
    const oldAddr = pinAddress(s.firing.controller, m, pin);
    const oldTime = s.cueTimes[oldAddr];
    if (addressId === null) delete m.pinOverrides[String(pin)];
    else m.pinOverrides[String(pin)] = addressId;
    const newAddr = pinAddress(s.firing.controller, m, pin);
    if (s.cueTimes[newAddr] === undefined && oldTime !== undefined) s.cueTimes[newAddr] = oldTime;
  });
}

/**
 * Code receivers to the given start cues (from suggestModuleProgramming) and drop single-cue
 * links. Wired pins keep their fire times.
 */
export function applyModuleProgramming(starts: Record<string, number>) {
  mutate((s) =>
    withAddressingChange(s, () => {
      for (const m of s.firing.modules) {
        m.pinOverrides = {};
        if (starts[m.id] !== undefined) m.startCue = starts[m.id];
      }
    }),
  );
}

// ---------- cues ----------

export function setCueTime(addressId: string, t: number) {
  mutate((s) => void (s.cueTimes[addressId] = Math.max(0, t)));
}

export function setCueTimes(times: Record<string, number>) {
  mutate((s) => {
    for (const [k, v] of Object.entries(times)) s.cueTimes[k] = Math.max(0, v);
  });
}

export function setCueNote(addressId: string, note: string) {
  mutate((s) => {
    if (note) s.cueNotes[addressId] = note;
    else delete s.cueNotes[addressId];
  });
}

/**
 * Re-point every wired pin currently firing on `from` so it fires on `to` (links the cues).
 * Not available on block-coded receivers, which only link as whole receivers.
 */
export function moveAddressPins(from: string, to: string) {
  mutate((s) => {
    const ctrl = s.firing.controller;
    if (from === to || cueBlockSize(ctrl)) return;
    for (const n of s.fuseNodes) {
      if (n.kind !== 'igniter') continue;
      const m = s.firing.modules.find((x) => x.id === n.moduleId);
      if (m && pinAddress(ctrl, m, n.pin) === from) m.pinOverrides[String(n.pin)] = to;
    }
    if (s.cueTimes[to] === undefined && s.cueTimes[from] !== undefined) {
      s.cueTimes[to] = s.cueTimes[from];
    }
  });
}

// ---------- show night: what didn't go off ----------

const toggleIn = (list: string[], item: string) => {
  const i = list.indexOf(item);
  if (i >= 0) list.splice(i, 1);
  else list.push(item);
};

/** Mark or unmark a remote cue that didn't fire. */
export function toggleMisfire(addressId: string) {
  mutate((s) => toggleIn(s.sweep.misfires, addressId));
}

/** Mark or unmark an effect (endpoint key) that was lit but didn't go off. */
export function toggleDud(key: string) {
  mutate((s) => toggleIn(s.sweep.duds, key));
}

export function clearSweepMarks() {
  mutate((s) => void (s.sweep = { misfires: [], duds: [] }));
}

// ---------- scenes ----------

export function addScene(startSec: number, endSec: number) {
  const id = uid('scene');
  mutate((s) => {
    s.scenes.push({ id, name: nextSceneName(s.scenes), color: nextSceneColor(s.scenes), startSec, endSec, note: '' });
  });
  return id;
}

export function updateScene(id: string, patch: Partial<Pick<Scene, 'name' | 'color' | 'note'>>) {
  mutate((s) => {
    const scene = s.scenes.find((x) => x.id === id);
    if (scene) Object.assign(scene, patch);
  });
}

/** Change a scene's span. Its cues stay put, so cues can enter or leave it. */
export function setSceneRange(id: string, startSec: number, endSec: number) {
  mutate((s) => {
    const scene = s.scenes.find((x) => x.id === id);
    if (scene) Object.assign(scene, clampSceneRange(s.scenes, id, startSec, endSec));
  });
}

/** Move a scene along with its cues. */
export function moveScene(id: string, dt: number) {
  mutate((s) => void Object.assign(s, moveSceneIn(s, id, dt)));
}

/** Delete a scene. Its cues keep their times. */
export function removeScene(id: string) {
  mutate((s) => {
    s.scenes = s.scenes.filter((x) => x.id !== id);
  });
}

// ---------- pre-show checklist ----------

export function addChecklistSection() {
  const id = uid('check');
  mutate((s) => void s.checklist.push({ id, name: 'New section', tasks: [] }));
  return id;
}

export function renameChecklistSection(id: string, name: string) {
  mutate((s) => {
    const section = s.checklist.find((x) => x.id === id);
    if (section) section.name = name;
  });
}

export function removeChecklistSection(id: string) {
  mutate((s) => void (s.checklist = s.checklist.filter((x) => x.id !== id)));
}

export function moveChecklistSection(id: string, index: number) {
  mutate((s) => moveSectionIn(s.checklist, id, index));
}

/** Add an empty task after another one, or at the end of the section. */
export function addChecklistTask(sectionId: string, afterId?: string) {
  const id = uid('task');
  mutate((s) => {
    const tasks = s.checklist.find((x) => x.id === sectionId)?.tasks;
    if (!tasks) return;
    const after = tasks.findIndex((t) => t.id === afterId);
    tasks.splice(after < 0 ? tasks.length : after + 1, 0, { id, text: '', tagIds: [] });
  });
  return id;
}

export function updateChecklistTask(id: string, text: string) {
  mutate((s) => {
    const task = s.checklist.flatMap((x) => x.tasks).find((t) => t.id === id);
    if (task) task.text = text;
  });
}

export function removeChecklistTask(id: string) {
  mutate((s) => {
    for (const section of s.checklist) section.tasks = section.tasks.filter((t) => t.id !== id);
  });
}

export function moveChecklistTask(id: string, sectionId: string, index: number) {
  mutate((s) => moveTaskIn(s.checklist, id, sectionId, index));
}

/** Add a tag in the next unused color, and put it on a task if one is given. */
export function addChecklistTag(name: string, taskId?: string) {
  const id = uid('tag');
  mutate((s) => {
    s.checklistTags.push({ id, name, color: nextSceneColor(s.checklistTags) });
    s.checklist.flatMap((x) => x.tasks).find((t) => t.id === taskId)?.tagIds.push(id);
  });
  return id;
}

export function updateChecklistTag(id: string, patch: Partial<Omit<ChecklistTag, 'id'>>) {
  mutate((s) => {
    const tag = s.checklistTags.find((t) => t.id === id);
    if (tag) Object.assign(tag, patch);
  });
}

/** Delete a tag and take it off every task. */
export function removeChecklistTag(id: string) {
  mutate((s) => {
    s.checklistTags = s.checklistTags.filter((t) => t.id !== id);
    for (const task of s.checklist.flatMap((x) => x.tasks)) {
      if (task.tagIds.includes(id)) task.tagIds = task.tagIds.filter((t) => t !== id);
    }
  });
}

export function setChecklistTaskTag(taskId: string, tagId: string, on: boolean) {
  mutate((s) => {
    const task = s.checklist.flatMap((x) => x.tasks).find((t) => t.id === taskId);
    if (!task || task.tagIds.includes(tagId) === on) return;
    task.tagIds = on ? [...task.tagIds, tagId] : task.tagIds.filter((t) => t !== tagId);
  });
}
