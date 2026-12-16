import clsx from 'clsx';
import { formatMoney, round } from '../../lib/format';
import type { Cell, Sheet } from '../../lib/sheet';
import { safeHref } from '../../model/catalog';
import { useDerived, useShow } from '../../store/showStore';
import { inventorySheets } from '../inventory/inventoryExport';
import { costSheets } from './exports';
import { tablesPageCss } from './overviewPage';
import { DocHeader } from './PrintViews';

/**
 * Printed on a labelled line under the row, to leave the other columns room: long text, and
 * columns that are blank for most items. Without this the cakes table is wider than the page.
 */
const UNDER_ROW = new Set(['Compound', 'Assortment', 'Per assortment', 'Effect notes', 'Contents', 'Notes', 'Link']);

function cellText(sheet: Sheet, v: Cell | undefined, col: number) {
  if (typeof v !== 'number') return v ?? '';
  return sheet.money.includes(col) ? formatMoney(v) : round(v);
}

function UnderRow({ label, text }: { label: string; text: string }) {
  const href = safeHref(text);
  if (href) {
    return (
      <a href={href} className="mr-4 break-all underline">
        {text}
      </a>
    );
  }
  return (
    <span className="mr-4 whitespace-pre-line">
      {label !== 'Link' && <span className="font-semibold">{label}: </span>}
      {text}
    </span>
  );
}

function SheetTable({ sheet }: { sheet: Sheet }) {
  const all = sheet.head.map((_, i) => i);
  const cols = all.filter((i) => !UNDER_ROW.has(sheet.head[i]));
  const under = all.filter((i) => UNDER_ROW.has(sheet.head[i]));
  const numeric = new Set(
    cols.filter((i) => sheet.money.includes(i) || sheet.rows.some((r) => typeof r[i] === 'number')),
  );
  const cell = (i: number) => clsx('px-1.5 py-0.5 align-top', numeric.has(i) && 'text-right tabular-nums');

  return (
    <section className="mb-5" data-testid="print-sheet">
      <h2 className="mb-1 break-after-avoid text-base font-bold">
        {sheet.name}
        {!sheet.foot && <span className="ml-1 text-sm font-normal text-gray-600">({sheet.rows.length})</span>}
      </h2>
      {sheet.rows.length === 0 && !sheet.foot ? (
        <p className="text-xs text-gray-600">None.</p>
      ) : (
        <table className="w-full border-collapse text-[7.5pt] leading-tight">
          {/* Browsers repeat the header on every page the table runs onto. */}
          <thead>
            <tr className="border-b border-black">
              {cols.map((i) => (
                <th key={i} className={clsx('px-1.5 py-0.5 align-bottom font-semibold', numeric.has(i) ? 'text-right' : 'text-left')}>
                  {sheet.head[i]}
                </th>
              ))}
            </tr>
          </thead>
          {sheet.rows.map((row, r) => {
            const extra = under.filter((i) => String(row[i] ?? '').trim() !== '');
            return (
              <tbody key={r} className="avoid-break border-b border-gray-300">
                <tr>
                  {cols.map((i) => (
                    <td key={i} className={clsx(cell(i), sheet.head[i] === 'Name' && 'font-semibold')}>
                      {cellText(sheet, row[i], i)}
                    </td>
                  ))}
                </tr>
                {extra.length > 0 && (
                  <tr>
                    <td colSpan={cols.length} className="px-1.5 pb-1 pl-4 text-gray-700">
                      {extra.map((i) => (
                        <UnderRow key={i} label={sheet.head[i]} text={String(row[i])} />
                      ))}
                    </td>
                  </tr>
                )}
              </tbody>
            );
          })}
          {/* Not a tfoot: browsers would repeat the totals on every page. */}
          {sheet.foot && (
            <tbody className="avoid-break border-t border-black font-semibold">
              {sheet.foot.map((row, r) => (
                <tr key={r}>
                  {cols.map((i) => (
                    <td key={i} className={cell(i)}>
                      {cellText(sheet, row[i], i)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          )}
        </table>
      )}
    </section>
  );
}

/** The inventory or cost export as a document: the same tables as the spreadsheet, for paper. */
export function PrintTables({ doc }: { doc: 'inventory' | 'cost' }) {
  const show = useShow((s) => s);
  const d = useDerived();
  const used = (id: string) => d.totals.inventory.find((u) => u.catalogId === id)?.used ?? 0;
  const title = doc === 'inventory' ? 'Inventory' : 'Show cost';
  const sheets = doc === 'inventory' ? inventorySheets(show, used) : costSheets(show, d);

  return (
    <div data-testid={`print-${doc}`}>
      <style>{tablesPageCss(show, title)}</style>
      <DocHeader show={show} title={title} />
      {sheets.map((s) => (
        <SheetTable key={s.name} sheet={s} />
      ))}
    </div>
  );
}
