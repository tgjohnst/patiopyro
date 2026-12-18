import type { CSSProperties, ReactNode } from 'react';
import type { EmatchLabel, ModuleLabel } from '../../engine/labels';
import type { LabelRun } from './labelRun';
import { PAGE_H, PAGE_W, perSheet, type LabelStock } from './stocks';

const CUT = '0.5pt dashed #737373';

function ModuleLabelBody({ label }: { label: ModuleLabel }) {
  return (
    <div className="flex h-full flex-col" style={{ padding: '0.04in 0.06in' }} data-testid="module-label">
      <div className="flex min-h-0 flex-1 items-center">
        {label.pins ? (
          // One cue per terminal, evenly spaced to line up with a small module's terminal strip.
          label.pins.map((p, i) => (
            <div
              key={p.pin}
              className="flex h-full flex-1 flex-col items-center justify-center leading-none"
              style={i > 0 ? { borderLeft: '0.5pt solid #a3a3a3' } : undefined}
            >
              <span className="font-bold tabular-nums" style={{ fontSize: '1.7em' }}>
                {p.main}
              </span>
              {p.sub && <span style={{ fontSize: '0.85em', marginTop: '0.15em' }}>{p.sub}</span>}
            </div>
          ))
        ) : (
          <div className="max-h-full w-full overflow-hidden text-center leading-tight">{label.cues}</div>
        )}
      </div>
      <div className="truncate text-center leading-tight font-bold" style={{ fontSize: '1.15em', borderTop: '0.75pt solid black' }}>
        {label.name}
      </div>
    </div>
  );
}

function FlagHalf({ label, second, compact }: { label: EmatchLabel; second?: boolean; compact: boolean }) {
  return (
    <div
      className="flex min-w-0 flex-1 flex-col justify-center overflow-hidden leading-tight"
      style={{ padding: '0 0.05in', borderLeft: second ? CUT : undefined }}
    >
      <div className="truncate font-bold" style={{ fontSize: '1.15em' }}>
        {label.cue}
      </div>
      <div className="truncate">{[label.moduleName, label.positionName].filter(Boolean).join(' · ')}</div>
      <div className="flex min-w-0 gap-[0.3em]">
        <span className="truncate">{label.firework ?? 'Nothing connected'}</span>
        {label.more > 0 && (
          <span className="shrink-0 font-semibold">
            +{label.more}
            {compact ? '' : ' more'}
          </span>
        )}
      </div>
    </div>
  );
}

/** A fold-over wire flag: the same text on both halves, folded around the e-match lead at the dashed line. */
function EmatchLabelBody({ label, compact }: { label: EmatchLabel; compact: boolean }) {
  return (
    <div className="flex h-full" data-testid="ematch-label">
      <FlagHalf label={label} compact={compact} />
      <FlagHalf label={label} compact={compact} second />
    </div>
  );
}

function cellStyle(stock: LabelStock, slot: number): CSSProperties {
  const col = slot % stock.cols;
  const row = Math.floor(slot / stock.cols);
  return {
    position: 'absolute',
    left: `${stock.left + col * stock.pitchX}in`,
    top: `${stock.top + row * stock.pitchY}in`,
    width: `${stock.w}in`,
    height: `${stock.h}in`,
    overflow: 'hidden',
    // Each cell draws its right and bottom edges; the first row and column also draw the outside.
    ...(stock.cutLines && {
      borderRight: CUT,
      borderBottom: CUT,
      borderTop: row === 0 ? CUT : undefined,
      borderLeft: col === 0 ? CUT : undefined,
    }),
  };
}

/**
 * Label sheets at full size, one Letter page each. `preview` outlines the Avery labels and marks
 * the skipped ones, and can stop after a few pages.
 */
export function LabelSheets({ run, preview, maxPages }: { run: LabelRun; preview?: boolean; maxPages?: number }) {
  const { stock, skip } = run;
  const n = perSheet(stock);
  const bodies: ReactNode[] =
    run.kind === 'module'
      ? run.labels.map((l) => <ModuleLabelBody key={l.moduleId} label={l} />)
      : // Small labels leave the firework's name more room.
        run.labels.map((l) => <EmatchLabelBody key={l.igniterId} label={l} compact={stock.w < 2} />);
  const pages = Math.min(run.pages, maxPages ?? Infinity);

  return (
    <div data-testid="label-sheets" className="text-black">
      {Array.from({ length: pages }, (_, page) => (
        <div
          key={page}
          data-testid="label-page"
          className="relative overflow-hidden bg-white"
          style={{
            width: `${PAGE_W}in`,
            height: `${PAGE_H}in`,
            fontSize: `${stock.fontPt}pt`,
            fontFamily: 'system-ui, sans-serif',
            breakAfter: page < pages - 1 ? 'page' : 'auto',
          }}
        >
          {Array.from({ length: n }, (_, slot) => {
            const i = page * n + slot - skip;
            const body = i >= 0 ? bodies[i] : undefined;
            if (body) return <div key={slot} style={cellStyle(stock, slot)}>{body}</div>;
            if (!preview || stock.cutLines) return null;
            return (
              <div
                key={slot}
                style={{
                  ...cellStyle(stock, slot),
                  border: '1px dashed #d4d4d8',
                  borderRadius: '0.06in',
                  background: i < 0 ? 'repeating-linear-gradient(45deg, #f4f4f5 0 4px, #e4e4e7 4px 8px)' : undefined,
                }}
              />
            );
          })}
          {preview &&
            !stock.cutLines &&
            // Outline used labels too, so the sheet reads as a sheet.
            Array.from({ length: n }, (_, slot) => {
              const i = page * n + slot - skip;
              return i >= 0 && i < bodies.length ? (
                <div
                  key={`o${slot}`}
                  className="pointer-events-none"
                  style={{ ...cellStyle(stock, slot), overflow: 'visible', outline: '1px solid #d4d4d8', borderRadius: '0.06in' }}
                />
              ) : null;
            })}
        </div>
      ))}
    </div>
  );
}
