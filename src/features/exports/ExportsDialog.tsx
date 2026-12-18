import clsx from 'clsx';
import { useEffect, useRef } from 'react';
import { Button, Modal } from '../../components/ui';
import { useDerived, useShow } from '../../store/showStore';
import { useUi, type DocId } from '../../store/uiStore';
import { DOCUMENTS, PHASES, type DocContext } from './documents';

/** Every printout and export in one place, by when in the show you need it. */
export function ExportsDialog({ focus }: { focus: DocId | null }) {
  const show = useShow((s) => s);
  const d = useDerived();
  const setPrintView = useUi((u) => u.setPrintView);
  const openDialog = useUi((u) => u.openDialog);
  const ctx: DocContext = { show, d, setPrintView, openDialog };
  const focused = useRef<HTMLElement | null>(null);
  const close = () => openDialog(null);

  useEffect(() => {
    focused.current?.scrollIntoView({ block: 'nearest' });
  }, []);

  return (
    <Modal title="Print & export" wide onClose={close}>
      <div className="flex flex-col gap-5" data-testid="exports-dialog">
        {PHASES.map((phase) => (
          <section key={phase.id} aria-labelledby={`phase-${phase.id}`}>
            <h3 id={`phase-${phase.id}`} className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              {phase.label}
            </h3>
            <p className="mb-2 text-xs text-slate-500">{phase.detail}</p>
            <ul className="flex flex-col gap-1.5">
              {DOCUMENTS.filter((doc) => doc.phase === phase.id).map((doc) => (
                <li
                  key={doc.id}
                  ref={doc.id === focus ? (el) => void (focused.current = el) : undefined}
                  data-testid={`doc-${doc.id}`}
                  aria-current={doc.id === focus || undefined}
                  className={clsx(
                    'flex flex-wrap items-center gap-3 rounded-lg border px-3 py-2',
                    doc.id === focus ? 'border-amber-500/70 bg-amber-500/5' : 'border-slate-800',
                  )}
                >
                  <div className="min-w-56 flex-1">
                    <div className="text-sm font-medium text-slate-100">{doc.title}</div>
                    <div className="text-xs text-slate-500">{doc.detail}</div>
                  </div>
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label={doc.title}>
                    {doc.actions(ctx).map((a) => (
                      <Button
                        key={a.label}
                        size="sm"
                        variant={a.danger ? 'ghost' : 'secondary'}
                        title={a.title}
                        onClick={() => {
                          // Printing and document options take over from this dialog; clearing marks stays in it.
                          if (!a.danger) close();
                          a.run(ctx);
                        }}
                      >
                        {a.label}
                      </Button>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <p className="text-xs text-slate-500">The show file itself is saved from File ▸ Save show file (Ctrl+S).</p>
      </div>
    </Modal>
  );
}
