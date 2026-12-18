import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SoundMode } from '../lib/sound';

export type Tab = 'inventory' | 'site' | 'positions' | 'firing' | 'timeline' | 'checklist' | 'reports';
export type PrintView = 'worksheet' | 'plan' | 'overview' | 'sweep' | 'inventory' | 'cost' | 'labels' | null;
export type TimelineGraph = 'shots' | 'cost';

/** The documents in Print & export. */
export type DocId = 'inventory' | 'cost' | 'overview' | 'worksheet' | 'labels' | 'plan' | 'sweep';

/** The app-wide dialog that is open: Print & export (optionally pointing at one document) or a document's options. */
export type Dialog = { kind: 'exports'; focus: DocId | null } | { kind: 'overview' } | { kind: 'labels' } | null;

/** What goes in the show overview PDF. The at-a-glance page is always included. */
export interface OverviewOptions {
  scenes: boolean;
  lineup: boolean;
  /** Cost section, and prices and cost totals everywhere else. */
  cost: boolean;
  safety: boolean;
  /** Product links, with a QR code for each on paper. */
  links: boolean;
  paper: 'letter' | 'a4';
  orientation: 'landscape' | 'portrait';
}

export const DEFAULT_OVERVIEW: OverviewOptions = {
  scenes: true,
  lineup: true,
  cost: false,
  safety: false,
  links: true,
  paper: 'letter',
  orientation: 'landscape',
};

export type LabelKind = 'module' | 'ematch';
export type LabelStockId = '5160' | '5167' | '5195' | 'sheet';

/** What a label print run prints, and on what. */
export interface LabelOptions {
  kind: LabelKind;
  stock: LabelStockId;
  /** Labels already used on the first Avery sheet. */
  skip: number;
  /** Modules left out of the run (with their e-matches). */
  excludedModules: string[];
}

export const DEFAULT_LABELS: LabelOptions = { kind: 'module', stock: '5160', skip: 0, excludedModules: [] };

interface UiState {
  tab: Tab;
  positionId: string | null;
  rackPlacedId: string | null;
  inventoryOpen: boolean;
  showMode: boolean;
  printView: PrintView;
  dialog: Dialog;
  /** Timeline graph rows: bin size and which are shown. */
  graphBinSec: number;
  graphs: Record<TimelineGraph, boolean>;
  overview: OverviewOptions;
  labels: LabelOptions;
  /** Show mode cue callouts on this device. */
  showSound: SoundMode;
  setTab: (tab: Tab) => void;
  setPositionId: (id: string | null) => void;
  openRack: (placedId: string | null) => void;
  toggleInventory: () => void;
  setShowMode: (on: boolean) => void;
  setPrintView: (v: PrintView) => void;
  openDialog: (d: Dialog) => void;
  /** Print & export, with `focus` picked. */
  openExports: (focus?: DocId) => void;
  setGraphBinSec: (sec: number) => void;
  toggleGraph: (g: TimelineGraph) => void;
  setOverview: (patch: Partial<OverviewOptions>) => void;
  setLabels: (patch: Partial<LabelOptions>) => void;
  setShowSound: (mode: SoundMode) => void;
}

export const useUi = create<UiState>()(
  persist(
    (set) => ({
      tab: 'inventory',
      positionId: null,
      rackPlacedId: null,
      inventoryOpen: true,
      showMode: false,
      printView: null,
      dialog: null,
      graphBinSec: 5,
      graphs: { shots: true, cost: true },
      overview: DEFAULT_OVERVIEW,
      labels: DEFAULT_LABELS,
      showSound: 'off',
      setTab: (tab) => set({ tab }),
      setPositionId: (positionId) => set({ positionId }),
      openRack: (rackPlacedId) => set({ rackPlacedId }),
      toggleInventory: () => set((s) => ({ inventoryOpen: !s.inventoryOpen })),
      setShowMode: (showMode) => set({ showMode }),
      setPrintView: (printView) => set({ printView }),
      openDialog: (dialog) => set({ dialog }),
      openExports: (focus) => set({ dialog: { kind: 'exports', focus: focus ?? null } }),
      setGraphBinSec: (graphBinSec) => set({ graphBinSec }),
      toggleGraph: (g) => set((s) => ({ graphs: { ...s.graphs, [g]: !s.graphs[g] } })),
      setOverview: (patch) => set((s) => ({ overview: { ...s.overview, ...patch } })),
      setLabels: (patch) => set((s) => ({ labels: { ...s.labels, ...patch } })),
      setShowSound: (showSound) => set({ showSound }),
    }),
    {
      name: 'patiopyro:ui',
      partialize: (s) => ({
        tab: s.tab,
        positionId: s.positionId,
        inventoryOpen: s.inventoryOpen,
        graphBinSec: s.graphBinSec,
        graphs: s.graphs,
        overview: s.overview,
        // The label type and stock carry over; which labels and the sheet offset are per run.
        labels: { ...DEFAULT_LABELS, kind: s.labels.kind, stock: s.labels.stock },
        showSound: s.showSound,
      }),
      // Options added in later versions fall back to their defaults.
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<UiState>;
        return {
          ...current,
          ...p,
          overview: { ...current.overview, ...p.overview },
          labels: { ...current.labels, ...p.labels },
        };
      },
    },
  ),
);

/** MIME type used when dragging catalog items out of the inventory panel. */
export const DND_CATALOG = 'application/x-patiopyro-catalog';
