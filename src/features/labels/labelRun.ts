import { buildEmatchLabels, buildModuleLabels, type EmatchLabel, type ModuleLabel } from '../../engine/labels';
import type { TimingResult } from '../../engine/timing';
import type { Show } from '../../model/schema';
import type { LabelOptions } from '../../store/uiStore';
import { labelStock, perSheet, type LabelStock } from './stocks';

export type LabelRun =
  | { kind: 'module'; stock: LabelStock; skip: number; labels: ModuleLabel[]; pages: number }
  | { kind: 'ematch'; stock: LabelStock; skip: number; labels: EmatchLabel[]; pages: number };

/** The labels a print run prints, after leaving out modules, on the chosen stock. */
export function labelRun(show: Show, timing: TimingResult | null, o: LabelOptions): LabelRun {
  const stock = labelStock(o.kind, o.stock);
  // Plain paper has no used labels to skip.
  const skip = stock.cutLines ? 0 : Math.max(0, Math.min(perSheet(stock) - 1, o.skip));
  const out = new Set(o.excludedModules);
  const pages = (n: number) => (n === 0 ? 0 : Math.ceil((n + skip) / perSheet(stock)));
  if (o.kind === 'module') {
    const labels = buildModuleLabels(show).filter((l) => !out.has(l.moduleId));
    return { kind: 'module', stock, skip, labels, pages: pages(labels.length) };
  }
  const labels = buildEmatchLabels(show, timing).filter((l) => !out.has(l.moduleId));
  return { kind: 'ematch', stock, skip, labels, pages: pages(labels.length) };
}

/** Page CSS while printing labels: the sheet's own layout, edge to edge, at full size. */
export const labelPageCss = '@page { size: letter portrait; margin: 0; }';
