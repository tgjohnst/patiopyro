import type { LabelKind, LabelStockId } from '../../store/uiStore';

/** A sheet of labels on US Letter paper. All lengths in inches. */
export interface LabelStock {
  id: LabelStockId;
  name: string;
  detail: string;
  cols: number;
  rows: number;
  w: number;
  h: number;
  /** Page edge to the first label. */
  top: number;
  left: number;
  /** Label to label, including the gap between them. */
  pitchX: number;
  pitchY: number;
  /** Text size the label's layout is scaled from. */
  fontPt: number;
  /** Plain paper: draw lines to cut along. */
  cutLines: boolean;
}

export const PAGE_W = 8.5;
export const PAGE_H = 11;

const avery = (
  id: LabelStockId,
  name: string,
  detail: string,
  s: Omit<LabelStock, 'id' | 'name' | 'detail' | 'cutLines'>,
): LabelStock => ({ id, name, detail, cutLines: false, ...s });

const AVERY: LabelStock[] = [
  avery('5160', 'Avery 5160', '1" × 2⅝", 30 per sheet', {
    cols: 3, rows: 10, w: 2.625, h: 1, top: 0.5, left: 0.1875, pitchX: 2.75, pitchY: 1, fontPt: 9,
  }),
  avery('5195', 'Avery 5195', '⅔" × 1¾", 60 per sheet', {
    cols: 4, rows: 15, w: 1.75, h: 2 / 3, top: 0.5, left: 0.3, pitchX: 2.05, pitchY: 2 / 3, fontPt: 7,
  }),
  avery('5167', 'Avery 5167', '½" × 1¾", 80 per sheet', {
    cols: 4, rows: 20, w: 1.75, h: 0.5, top: 0.5, left: 0.3, pitchX: 2.05, pitchY: 0.5, fontPt: 6,
  }),
];

/** Plain paper, centred on the page, with labels sized for what they're for. */
function sheet(kind: LabelKind): LabelStock {
  const [w, h, cols, rows, fontPt] = kind === 'module' ? [3.5, 1.25, 2, 8, 11] : [3.5, 0.75, 2, 13, 8];
  return {
    id: 'sheet',
    name: 'Plain paper',
    detail: `${w}" × ${h}" with cut lines, ${cols * rows} per sheet`,
    cols,
    rows,
    w,
    h,
    top: (PAGE_H - rows * h) / 2,
    left: (PAGE_W - cols * w) / 2,
    pitchX: w,
    pitchY: h,
    fontPt,
    cutLines: true,
  };
}

export function labelStocks(kind: LabelKind): LabelStock[] {
  return [...AVERY, sheet(kind)];
}

export function labelStock(kind: LabelKind, id: LabelStockId): LabelStock {
  return labelStocks(kind).find((s) => s.id === id) ?? AVERY[0];
}

export const perSheet = (s: LabelStock) => s.cols * s.rows;
