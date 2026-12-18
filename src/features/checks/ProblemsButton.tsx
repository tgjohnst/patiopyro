import { useState } from 'react';
import { Badge, Button } from '../../components/ui';
import { useDerived } from '../../store/showStore';
import { useUi } from '../../store/uiStore';
import { AREA_LABEL, useGoToIssue } from './goTo';

/** Header count of errors and warnings, opening a list that jumps to where each is fixed. */
export function ProblemsButton() {
  const { issues } = useDerived();
  const goTo = useGoToIssue();
  const setTab = useUi((u) => u.setTab);
  const [open, setOpen] = useState(false);
  const problems = issues.filter((i) => i.level !== 'info');
  const errors = problems.filter((i) => i.level === 'error').length;

  if (problems.length === 0) {
    return (
      <span className="px-2 text-sm text-emerald-400/80" title="No errors or warnings in the show's checks">
        ✓ No problems
      </span>
    );
  }

  return (
    <div className="relative">
      <Button
        variant="ghost"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={errors ? 'text-rose-300' : 'text-amber-300'}
        title="Errors and warnings in the show's checks"
      >
        ⚠ {problems.length} problem{problems.length === 1 ? '' : 's'}
      </Button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div
            className="absolute right-0 z-50 mt-1 flex max-h-[70vh] w-[28rem] flex-col overflow-hidden rounded-lg border border-slate-700 bg-slate-900 shadow-xl"
            data-testid="problems-list"
          >
            <ul className="min-h-0 flex-1 divide-y divide-slate-800 overflow-auto">
              {problems.map((i, n) => (
                <li key={n}>
                  <button
                    className="flex w-full items-start gap-2 px-3 py-2 text-left hover:bg-slate-800"
                    onClick={() => {
                      setOpen(false);
                      goTo(i);
                    }}
                  >
                    <Badge tone={i.level === 'error' ? 'rose' : 'amber'} className="mt-0.5 w-16 shrink-0 justify-center">
                      {i.level}
                    </Badge>
                    <span className="flex-1 text-sm text-slate-200">{i.message}</span>
                    <span className="mt-0.5 shrink-0 text-xs whitespace-nowrap text-slate-500">
                      {AREA_LABEL[i.area]} →
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <button
              className="border-t border-slate-700 px-3 py-2 text-left text-xs text-slate-400 hover:bg-slate-800 hover:text-white"
              onClick={() => {
                setOpen(false);
                setTab('reports');
              }}
            >
              All checks on Summary
            </button>
          </div>
        </>
      )}
    </div>
  );
}
