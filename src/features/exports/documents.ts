import { hasSweepMarks } from '../../engine/sweep';
import type { Show } from '../../model/schema';
import { clearSweepMarks } from '../../store/actions';
import type { Derived } from '../../store/showStore';
import type { Dialog, DocId, PrintView } from '../../store/uiStore';
import { exportInventoryCsv, exportInventoryXlsx } from '../inventory/inventoryExport';
import { exportCostCsv, exportCostXlsx } from '../reports/exports';

export interface DocContext {
  show: Show;
  d: Derived;
  setPrintView: (v: PrintView) => void;
  openDialog: (d: Dialog) => void;
}

export interface DocAction {
  label: string;
  title?: string;
  /** Clears or changes show data rather than producing a document. */
  danger?: boolean;
  run: (c: DocContext) => void;
}

export type DocPhase = 'planning' | 'setup' | 'after';

export interface ExportDoc {
  id: DocId;
  phase: DocPhase;
  title: string;
  detail: string;
  actions: (c: DocContext) => DocAction[];
}

export const PHASES: { id: DocPhase; label: string; detail: string }[] = [
  { id: 'planning', label: 'Planning', detail: 'What you have, what it costs, and a summary to share.' },
  { id: 'setup', label: 'Setup', detail: 'For building and wiring the show, and running it.' },
  { id: 'after', label: 'After the show', detail: 'What is still live once it is over.' },
];

const print = (view: Exclude<PrintView, null>): DocAction => ({
  label: '🖨 PDF',
  title: 'Print, or save as PDF',
  run: (c) => c.setPrintView(view),
});

const usedCount = (d: Derived) => (id: string) => d.totals.inventory.find((u) => u.catalogId === id)?.used ?? 0;

/** Every document the app prints or exports, in the order Print & export lists them. */
export const DOCUMENTS: ExportDoc[] = [
  {
    id: 'inventory',
    phase: 'planning',
    title: 'Inventory',
    detail: 'Every section: cakes, sub cakes, candles, rockets, shells, racks, assortments, supplies and fuse, with used and owned counts.',
    actions: () => [
      { label: '⬇ .xlsx', title: 'Every section on its own sheet', run: (c) => void exportInventoryXlsx(c.show, usedCount(c.d)) },
      { label: '⬇ .csv', title: 'Every section in one file', run: (c) => exportInventoryCsv(c.show, usedCount(c.d)) },
      print('inventory'),
    ],
  },
  {
    id: 'cost',
    phase: 'planning',
    title: 'Cost',
    detail: 'Show cost by item, inventory value, fuse and igniters, and the cue sheet.',
    actions: () => [
      { label: '⬇ .xlsx', title: 'Cost, inventory, fuse and cue sheets', run: (c) => void exportCostXlsx(c.show, c.d) },
      { label: '⬇ .csv', run: (c) => exportCostCsv(c.show, c.d) },
      print('cost'),
    ],
  },
  {
    id: 'overview',
    phase: 'planning',
    title: 'Show overview',
    detail: "A summary for guests, a venue or neighbors: run time, how the show builds, and the sections you choose.",
    actions: () => [{ label: 'Choose sections…', run: (c) => c.openDialog({ kind: 'overview' }) }],
  },
  {
    id: 'worksheet',
    phase: 'setup',
    title: 'Setup worksheet',
    detail: 'Shopping list, module map, a layout and fuse chains for each position, rack loading, and the pre-show checklist.',
    actions: () => [print('worksheet')],
  },
  {
    id: 'labels',
    phase: 'setup',
    title: 'Labels',
    detail: 'Module labels and e-match wire flags, on Avery sheets or plain paper.',
    actions: () => [{ label: 'Choose labels…', run: (c) => c.openDialog({ kind: 'labels' }) }],
  },
  {
    id: 'plan',
    phase: 'setup',
    title: 'Show plan',
    detail: 'A large-type cue sheet with times, gaps and district switches, to run the show from paper.',
    actions: () => [print('plan')],
  },
  {
    id: 'sweep',
    phase: 'after',
    title: 'Sweep list',
    detail: "Everything still live: duds and misfires marked in Show mode, what they didn't light, and items never timed.",
    actions: (c) => [
      print('sweep'),
      ...(hasSweepMarks(c.show)
        ? [
            {
              label: `Clear show-night marks (${c.show.sweep.misfires.length + c.show.sweep.duds.length})`,
              danger: true,
              run: () => {
                if (window.confirm('Clear the duds and misfires marked in Show mode?')) clearSweepMarks();
              },
            },
          ]
        : []),
    ],
  },
];
