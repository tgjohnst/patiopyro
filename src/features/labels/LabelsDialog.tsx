import clsx from 'clsx';
import { useMemo } from 'react';
import { Button, Field, Modal, NumberInput } from '../../components/ui';
import { useDerived, useShow } from '../../store/showStore';
import { useUi, type LabelKind } from '../../store/uiStore';
import { labelRun } from './labelRun';
import { LabelSheets } from './LabelSheets';
import { labelStocks, PAGE_H, PAGE_W, perSheet } from './stocks';

const PREVIEW_SCALE = 0.5;
const PX_PER_IN = 96;

/** Choose module or e-match labels, the label stock and which modules, then print. */
export function LabelsDialog({ onClose }: { onClose: () => void }) {
  const show = useShow((s) => s);
  const { timing } = useDerived();
  const options = useUi((u) => u.labels);
  const setLabels = useUi((u) => u.setLabels);
  const setPrintView = useUi((u) => u.setPrintView);
  const run = useMemo(() => labelRun(show, timing, options), [show, timing, options]);
  const igniter = show.firing.controller.igniterKind === 'talon' ? 'Talon' : 'E-match';
  const stocks = labelStocks(options.kind);
  const excluded = new Set(options.excludedModules);
  const modules = show.firing.modules;

  // Labels each module adds to the run: itself, or its placed igniters.
  const count = (moduleId: string) =>
    options.kind === 'module' ? 1 : show.fuseNodes.filter((n) => n.kind === 'igniter' && n.moduleId === moduleId).length;
  const groups = [
    ...show.positions.map((p) => ({ id: p.id, name: p.name, color: p.color, modules: modules.filter((m) => m.positionId === p.id) })),
    { id: '', name: 'No position', color: '#64748b', modules: modules.filter((m) => !show.positions.some((p) => p.id === m.positionId)) },
  ].filter((g) => g.modules.length > 0);
  const setIncluded = (ids: string[], on: boolean) =>
    setLabels({
      excludedModules: on ? options.excludedModules.filter((id) => !ids.includes(id)) : [...new Set([...options.excludedModules, ...ids])],
    });

  const kinds: { id: LabelKind; label: string; detail: string }[] = [
    { id: 'module', label: 'Module labels', detail: 'Module name along the bottom; on 4-cue modules, each terminal\u2019s cue across the top.' },
    { id: 'ematch', label: `${igniter} labels`, detail: 'Fold-over wire flags: cue, module and position, and the first firework it lights.' },
  ];
  const n = run.labels.length;

  return (
    <Modal
      title="Print labels"
      wide
      onClose={onClose}
      footer={
        <div className="flex w-full items-center justify-between gap-3">
          <span className="text-xs text-slate-500">
            {n === 0
              ? 'No labels to print.'
              : `${n} label${n === 1 ? '' : 's'} on ${run.pages} sheet${run.pages === 1 ? '' : 's'}. Print at 100% (actual size), no margins.`}
          </span>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={n === 0}
              onClick={() => {
                onClose();
                setPrintView('labels');
              }}
            >
              🖨 Print / save PDF
            </Button>
          </div>
        </div>
      }
    >
      <div className="flex gap-4" data-testid="labels-dialog">
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <fieldset className="flex flex-col gap-1">
            <legend className="mb-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">Labels</legend>
            {kinds.map((k) => (
              <label key={k.id} className="flex cursor-pointer items-start gap-2.5 rounded-md px-2 py-1.5 hover:bg-slate-800/60">
                <input
                  type="radio"
                  name="label-kind"
                  className="mt-0.5 accent-amber-500"
                  checked={options.kind === k.id}
                  onChange={() => setLabels({ kind: k.id })}
                />
                <span>
                  <span className="text-sm font-medium text-slate-200">{k.label}</span>
                  <span className="block text-xs text-slate-500">{k.detail}</span>
                </span>
              </label>
            ))}
          </fieldset>

          <fieldset className="flex flex-col gap-1">
            <legend className="mb-1 text-xs font-semibold tracking-wide text-slate-500 uppercase">Print on</legend>
            {stocks.map((s) => (
              <label key={s.id} className="flex cursor-pointer items-baseline gap-2.5 rounded-md px-2 py-1 hover:bg-slate-800/60">
                <input
                  type="radio"
                  name="label-stock"
                  className="accent-amber-500"
                  checked={run.stock.id === s.id}
                  onChange={() => setLabels({ stock: s.id })}
                />
                <span className="text-sm text-slate-200">{s.name}</span>
                <span className="text-xs text-slate-500">{s.detail}</span>
              </label>
            ))}
          </fieldset>

          {!run.stock.cutLines && (
            <Field label="Skip labels already used" hint="Start partway into the first sheet, left to right, top to bottom.">
              <NumberInput
                className="w-24"
                integer
                min={0}
                max={perSheet(run.stock) - 1}
                value={run.skip}
                onChange={(skip) => setLabels({ skip })}
                aria-label="Skip labels"
              />
            </Field>
          )}

          <fieldset className="flex flex-col gap-1">
            <legend className="mb-1 flex w-full items-center text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Modules
            </legend>
            {modules.length === 0 && <p className="text-xs text-slate-500">Add firing modules on the Firing tab.</p>}
            {groups.map((g) => {
              const ids = g.modules.map((m) => m.id);
              const all = ids.every((id) => !excluded.has(id));
              const some = ids.some((id) => !excluded.has(id));
              return (
                <div key={g.id} className="flex flex-col">
                  <label className="flex cursor-pointer items-center gap-2 py-0.5 text-sm font-medium text-slate-200">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-amber-500"
                      checked={all}
                      ref={(el) => {
                        if (el) el.indeterminate = some && !all;
                      }}
                      onChange={(e) => setIncluded(ids, e.target.checked)}
                    />
                    <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: g.color }} />
                    {g.name}
                  </label>
                  <div className="ml-6 flex flex-wrap gap-x-4">
                    {g.modules.map((m) => {
                      const c = count(m.id);
                      return (
                        <label
                          key={m.id}
                          className={clsx('flex cursor-pointer items-center gap-1.5 py-0.5 text-sm', c ? 'text-slate-300' : 'text-slate-500')}
                        >
                          <input
                            type="checkbox"
                            className="h-3.5 w-3.5 accent-amber-500"
                            checked={!excluded.has(m.id)}
                            onChange={(e) => setIncluded([m.id], e.target.checked)}
                          />
                          {m.name}
                          {options.kind === 'ematch' && <span className="text-xs text-slate-500">({c})</span>}
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </fieldset>
        </div>

        <div className="flex shrink-0 flex-col gap-1">
          <span className="text-xs text-slate-500">First sheet{run.pages > 1 ? ` of ${run.pages}` : ''}</span>
          <div
            className="overflow-hidden rounded bg-white shadow-lg"
            style={{ width: PAGE_W * PX_PER_IN * PREVIEW_SCALE, height: PAGE_H * PX_PER_IN * PREVIEW_SCALE }}
            data-testid="labels-preview"
          >
            {n > 0 && (
              <div style={{ transform: `scale(${PREVIEW_SCALE})`, transformOrigin: 'top left' }}>
                <LabelSheets run={run} preview maxPages={1} />
              </div>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
