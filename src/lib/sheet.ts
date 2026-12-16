export type Cell = string | number;

/** A table that can be exported as a spreadsheet sheet, as CSV or in print. */
export interface Sheet {
  name: string;
  head: string[];
  rows: Cell[][];
  /** Totals, set apart from the rows above. */
  foot?: Cell[][];
  /** Column indexes holding money. */
  money: number[];
}

/** The whole table as rows: header, rows, then any totals after a blank row. */
export function sheetRows(s: Sheet): Cell[][] {
  return [s.head, ...s.rows, ...(s.foot ? [[], ...s.foot] : [])];
}
