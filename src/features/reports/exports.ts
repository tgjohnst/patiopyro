import type * as XLSXTypes from 'xlsx';
import { buildCueList } from '../../engine/cues';
import { sceneAt } from '../../engine/scenes';
import type { TimingResult } from '../../engine/timing';
import { downloadBlob, safeFilename } from '../../lib/file';
import { formatTime } from '../../lib/format';
import { sheetRows, type Cell, type Sheet } from '../../lib/sheet';
import { KIND_LABEL, costPerSecond, costPerShot, effectDurationSec, isFuseable, isTubeLoadable, itemUnitCost } from '../../model/catalog';
import type { Show } from '../../model/schema';
import type { Derived } from '../../store/showStore';

const MONEY = '"$"#,##0.00';

function moneyCols(XLSX: typeof XLSXTypes, ws: XLSXTypes.WorkSheet, cols: number[], fromRow: number) {
  const range = XLSX.utils.decode_range(ws['!ref'] ?? 'A1');
  for (let r = fromRow; r <= range.e.r; r++) {
    for (const c of cols) {
      const cell = ws[XLSX.utils.encode_cell({ r, c })];
      if (cell && typeof cell.v === 'number') cell.z = MONEY;
    }
  }
}

function showCostSheet(show: Show, d: Derived): Sheet {
  return {
    name: 'Show cost',
    head: ['Category', 'Item', 'Detail', 'Qty', 'Unit', 'Duration (s)', 'Unit cost', 'Cost / shot', 'Cost / sec', 'Total'],
    money: [6, 7, 8, 9],
    rows: d.cost.lines.map((l) => [
      l.category, l.name, l.detail, l.qty, l.unit, l.durationSec ?? '', l.unitCost, l.perShot ?? '', l.perSec ?? '', l.total,
    ]),
    foot: [
      ...d.cost.subtotals.map((s) => ['Subtotal', s.category, '', '', '', '', '', '', '', s.total]),
      ['TOTAL', show.meta.name, '', '', '', '', '', '', '', d.cost.total],
    ],
  };
}

export function cueSheet(show: Show, timing: TimingResult): Sheet {
  const rows: Cell[][] = [];
  for (const c of buildCueList(show, timing)) {
    rows.push([
      c.time === null ? '—' : formatTime(c.time),
      c.time ?? '',
      c.label,
      sceneAt(show.scenes, c.time)?.name ?? '',
      c.district?.label ?? '',
      c.pins.map((p) => `${p.moduleName} #${p.pin}`).join(', '),
      c.positionIds.map((id) => show.positions.find((p) => p.id === id)?.name).join(', '),
      c.effects.map((e) => e.name + (e.tubeIndex !== null ? ` #${e.tubeIndex + 1}` : '')).join(', '),
      c.note,
    ]);
  }
  return {
    name: 'Cues',
    head: ['Time', 'Seconds', 'Cue', 'Scene', 'District', 'Module cues', 'Positions', 'Fires', 'Note'],
    money: [],
    rows,
  };
}

function inventoryValueSheet(show: Show, d: Derived): Sheet {
  const rows: Cell[][] = [];
  for (const item of show.catalog) {
    const use = d.totals.inventory.find((u) => u.catalogId === item.id)?.used ?? 0;
    const unit = itemUnitCost(item, show);
    const timed = item.kind === 'cake' || item.kind === 'candle';
    const duration = isFuseable(item) || isTubeLoadable(item) ? effectDurationSec(item) : '';
    rows.push([
      KIND_LABEL[item.kind],
      item.name,
      item.qtyOwned,
      use,
      item.qtyOwned - use,
      unit,
      timed ? item.shots : '',
      duration,
      costPerShot(item, show) ?? '',
      costPerSecond(item, show) ?? '',
      unit * item.qtyOwned,
      unit * use,
      item.url,
    ]);
    if (item.kind === 'cake') {
      for (const sub of item.subCakes) {
        rows.push([
          'Sub cake',
          `  ↳ ${sub.name} (+${sub.offsetSec}s)`,
          '',
          '',
          '',
          '',
          sub.shots,
          sub.durationSec,
          '',
          '',
          '',
          '',
          sub.effectNotes,
        ]);
      }
    }
  }
  for (const sup of show.supplies) {
    rows.push([
      'Supply',
      sup.name,
      sup.qtyOwned,
      sup.qtyNeeded,
      sup.qtyOwned - sup.qtyNeeded,
      sup.unitCost,
      '',
      '',
      '',
      '',
      sup.unitCost * sup.qtyOwned,
      sup.unitCost * sup.qtyNeeded,
      sup.url,
    ]);
  }
  return {
    name: 'Inventory',
    head: ['Kind', 'Name', 'Owned', 'Used', 'Remaining', 'Unit cost', 'Shots', 'Duration (s)', 'Cost / shot', 'Cost / sec', 'Value owned', 'Value used', 'Link'],
    money: [5, 8, 9, 10, 11],
    rows,
    foot: [['TOTAL', '', '', '', '', '', '', '', '', '', d.cost.inventoryValue, '']],
  };
}

function fuseSheet(show: Show, d: Derived): Sheet {
  const ig = d.totals.igniters;
  const unit = show.settings.igniterUnitCost;
  return {
    name: 'Fuse & igniters',
    head: ['Fuse type', 'Runs', 'Drawn (ft)', 'Needed incl. allowance/waste (ft)', 'Roll (ft)', 'Rolls', 'Roll cost', 'Cost'],
    money: [6, 7],
    rows: d.totals.fuse.map((f) => [
      f.name, f.segments, +(f.rawIn / 12).toFixed(2), +(f.totalIn / 12).toFixed(2), f.rollLengthFt, f.rolls, f.rollCost, f.rolls * f.rollCost,
    ]),
    foot: [[ig.kind === 'talon' ? 'Talon igniters' : 'E-matches', ig.count, `+${ig.spares} spare`, `= ${ig.total}`, '', '', unit, ig.total * unit]],
  };
}

/** Every table in the cost export: the spreadsheet's sheets and the PDF's sections. */
export function costSheets(show: Show, d: Derived): Sheet[] {
  return [showCostSheet(show, d), inventoryValueSheet(show, d), fuseSheet(show, d), cueSheet(show, d.timing)];
}

/** Spreadsheet column widths, in characters, for each of `costSheets`. */
const COST_WIDTHS = [
  [14, 32, 48, 8, 16, 12, 12, 12, 12, 12],
  [12, 32, 8, 8, 10, 12, 8, 12, 12, 12, 12, 12, 40],
  [24, 8, 12, 30, 10, 8, 12, 12],
  [8, 8, 18, 18, 12, 20, 18, 60, 30],
];

export async function exportCostXlsx(show: Show, d: Derived) {
  // Loaded on demand: SheetJS is large and only needed for this export.
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  costSheets(show, d).forEach((sheet, i) => {
    const title =
      i === 0
        ? [[`${show.meta.name}: show cost`], [[show.meta.date, show.meta.location].filter(Boolean).join(' · ')], []]
        : [];
    const ws = XLSX.utils.aoa_to_sheet([...title, ...sheetRows(sheet)]);
    ws['!cols'] = COST_WIDTHS[i].map((wch) => ({ wch }));
    moneyCols(XLSX, ws, sheet.money, title.length + 1);
    XLSX.utils.book_append_sheet(wb, ws, sheet.name);
  });
  XLSX.writeFile(wb, safeFilename(`${show.meta.name} cost`, 'xlsx'));
}

function csvCell(v: string | number | undefined) {
  const s = v === undefined ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function exportCostCsv(show: Show, d: Derived) {
  const csv = sheetRows(showCostSheet(show, d))
    .map((r) => r.map((v) => csvCell(typeof v === 'number' ? Math.round(v * 100) / 100 : v)).join(','))
    .join('\n');
  downloadBlob(safeFilename(`${show.meta.name} cost`, 'csv'), new Blob([csv], { type: 'text/csv' }));
}
