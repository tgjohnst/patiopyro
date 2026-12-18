import clsx from 'clsx';
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Button, EmptyState } from '../../components/ui';
import { stepTask, tagsOf } from '../../model/checklist';
import type { ChecklistSection } from '../../model/schema';
import {
  addChecklistSection,
  addChecklistTask,
  moveChecklistSection,
  moveChecklistTask,
  removeChecklistSection,
  removeChecklistTask,
  renameChecklistSection,
  updateChecklistTask,
} from '../../store/actions';
import { useShow } from '../../store/showStore';
import { useUi } from '../../store/uiStore';
import { TagEditor, TagPicker } from './ChecklistTags';
import { TagChip } from './TagChip';

/** `index` counts the tasks (or sections) around the drop without the dragged one. */
type Drag =
  | { kind: 'task'; id: string; sectionId: string; index: number }
  | { kind: 'section'; id: string; index: number };

/** Dragging this close to the top or bottom of the page scrolls it. */
const EDGE_PX = 60;

const DropLine = () => <div className="h-0.5 rounded bg-amber-400" data-testid="drop-line" />;

export function ChecklistTab() {
  const sections = useShow((s) => s.checklist);
  const tags = useShow((s) => s.checklistTags);
  const openExports = useUi((u) => u.openExports);
  const [drag, setDrag] = useState<Drag | null>(null);
  /** The task or section just added, which takes the cursor. */
  const [focusId, setFocusId] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const pointerY = useRef(0);

  /** Where the dragged thing would land with the pointer at `y`. */
  const locate = (d: Drag, y: number): Drag => {
    const cards = [...(listRef.current?.querySelectorAll<HTMLElement>('[data-section-id]') ?? [])];
    const above = (els: HTMLElement[]) =>
      els.filter((el) => {
        const r = el.getBoundingClientRect();
        return r.top + r.height / 2 < y;
      }).length;
    if (d.kind === 'section') return { ...d, index: above(cards.filter((c) => c.dataset.sectionId !== d.id)) };
    const card = cards.filter((c) => c.getBoundingClientRect().top <= y).pop() ?? cards[0];
    if (!card) return d;
    const rows = [...card.querySelectorAll<HTMLElement>('[data-task-id]')].filter((r) => r.dataset.taskId !== d.id);
    return { ...d, sectionId: card.dataset.sectionId!, index: above(rows) };
  };

  const dragging = drag !== null;
  useEffect(() => {
    if (!dragging) return;
    const scroller = listRef.current?.closest('main');
    const timer = setInterval(() => {
      if (!scroller) return;
      const r = scroller.getBoundingClientRect();
      const y = pointerY.current;
      const by = y < r.top + EDGE_PX ? -10 : y > r.bottom - EDGE_PX ? 10 : 0;
      if (by) {
        scroller.scrollTop += by;
        setDrag((d) => d && locate(d, y));
      }
    }, 16);
    const cancel = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && setDrag(null);
    window.addEventListener('keydown', cancel);
    return () => {
      clearInterval(timer);
      window.removeEventListener('keydown', cancel);
    };
  }, [dragging]);

  /** Pointer events rather than HTML drag and drop, so dragging works on phones and tablets too. */
  const handleProps = (start: Drag) => ({
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      pointerY.current = e.clientY;
      setDrag(start);
    },
    onPointerMove: (e: PointerEvent) => {
      if (!drag) return;
      pointerY.current = e.clientY;
      setDrag(locate(drag, e.clientY));
    },
    onPointerUp: (e: PointerEvent) => {
      if (!drag) return;
      const d = locate(drag, e.clientY);
      if (d.kind === 'task') moveChecklistTask(d.id, d.sectionId, d.index);
      else moveChecklistSection(d.id, d.index);
      setDrag(null);
    },
    onPointerCancel: () => setDrag(null),
  });

  const onArrow = (move: (dir: -1 | 1) => void) => (e: KeyboardEvent) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    move(e.key === 'ArrowUp' ? -1 : 1);
  };

  const removeSection = (s: ChecklistSection) => {
    const n = s.tasks.filter((t) => t.text.trim()).length;
    if (n && !window.confirm(`Delete "${s.name}" and its ${n} ${n === 1 ? 'task' : 'tasks'}?`)) return;
    removeChecklistSection(s.id);
  };

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-64 flex-1">
          <h2 className="text-lg font-semibold text-slate-100">Pre-show checklist</h2>
          <p className="text-sm text-slate-500">
            Prints at the end of the setup worksheet, one page per section. Drag ⠿ to reorder tasks and sections. Empty sections don't print.
          </p>
        </div>
        <Button onClick={() => openExports('worksheet')} title="The checklist prints at the end of the setup worksheet">
          🖨 Print &amp; export…
        </Button>
      </div>

      <TagEditor />

      {sections.length === 0 && (
        <EmptyState title="No checklist yet">Add a section, such as "Day before", then fill in its tasks.</EmptyState>
      )}

      <div ref={listRef} className={clsx('flex flex-col gap-3', dragging && 'select-none')}>
        {sections.map((s, si) => {
          const others = sections.filter((x) => drag?.kind !== 'section' || x.id !== drag.id);
          const lineBefore = drag?.kind === 'section' && others[drag.index]?.id === s.id;
          const lineAfter = drag?.kind === 'section' && drag.index === others.length && si === sections.length - 1;
          const drop = drag?.kind === 'task' && drag.sectionId === s.id ? drag : null;
          const rest = s.tasks.filter((t) => t.id !== drop?.id);
          return (
            <div key={s.id} className="flex flex-col gap-3">
              {lineBefore && <DropLine />}
              <section
                data-section-id={s.id}
                data-testid="checklist-section"
                className={clsx(
                  'rounded-xl border border-slate-800 bg-slate-900/60',
                  drag?.kind === 'section' && drag.id === s.id && 'opacity-40',
                )}
              >
                <header className="flex items-center gap-2 border-b border-slate-800 px-3 py-2">
                  <Handle
                    label={`Move section ${s.name}`}
                    {...handleProps({ kind: 'section', id: s.id, index: si })}
                    onKeyDown={onArrow((dir) => {
                      if (sections[si + dir]) moveChecklistSection(s.id, si + dir);
                    })}
                  />
                  <input
                    aria-label="Section name"
                    placeholder="Section name"
                    autoFocus={s.id === focusId}
                    onFocus={(e) => s.id === focusId && e.target.select()}
                    className="min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-2 py-1 text-sm font-semibold text-slate-100 placeholder:text-slate-600 hover:border-slate-700 focus:border-amber-500 focus:outline-none"
                    value={s.name}
                    onChange={(e) => renameChecklistSection(s.id, e.target.value)}
                  />
                  <Button variant="ghost" size="sm" aria-label={`Delete section ${s.name}`} onClick={() => removeSection(s)}>
                    ✕
                  </Button>
                </header>
                <div className="flex flex-col gap-1 p-3">
                  {s.tasks.map((t) => (
                    <div key={t.id} className="flex flex-col gap-1">
                      {drop && rest[drop.index]?.id === t.id && <DropLine />}
                      <div
                        data-task-id={t.id}
                        data-testid="checklist-task"
                        className={clsx('flex items-start gap-2', drag?.id === t.id && 'opacity-40')}
                      >
                        <Handle
                          label={`Move task ${t.text}`}
                          {...handleProps({ kind: 'task', id: t.id, sectionId: s.id, index: s.tasks.indexOf(t) })}
                          onKeyDown={onArrow((dir) => {
                            const to = stepTask(sections, t.id, dir);
                            if (to) moveChecklistTask(t.id, to.sectionId, to.index);
                          })}
                        />
                        <div className="flex min-w-0 flex-1 flex-col gap-1">
                          <textarea
                            aria-label="Task"
                            placeholder="What needs doing?"
                            rows={1}
                            autoFocus={t.id === focusId}
                            className="field-sizing-content w-full resize-none rounded-md border border-slate-800 bg-slate-900 px-2 py-1 text-sm text-slate-100 placeholder:text-slate-600 focus:border-amber-500 focus:outline-none"
                            value={t.text}
                            onChange={(e) => updateChecklistTask(t.id, e.target.value.replace(/\s*\n\s*/g, ' '))}
                            onKeyDown={(e) => {
                              if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
                              e.preventDefault();
                              if (t.text.trim()) setFocusId(addChecklistTask(s.id, t.id));
                            }}
                          />
                          {tagsOf(t, tags).length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {tagsOf(t, tags).map((tag) => (
                                <TagChip key={tag.id} tag={tag} />
                              ))}
                            </div>
                          )}
                        </div>
                        <TagPicker task={t} />
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Delete task ${t.text}`}
                          onClick={() => removeChecklistTask(t.id)}
                        >
                          ✕
                        </Button>
                      </div>
                    </div>
                  ))}
                  {drop && drop.index >= rest.length && <DropLine />}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="self-start"
                    onClick={() => setFocusId(addChecklistTask(s.id))}
                  >
                    + Add task
                  </Button>
                </div>
              </section>
              {lineAfter && <DropLine />}
            </div>
          );
        })}
      </div>

      <Button className="self-start" onClick={() => setFocusId(addChecklistSection())}>
        + Add section
      </Button>
    </div>
  );
}

function Handle({
  label,
  onKeyDown,
  ...pointer
}: {
  label: string;
  onKeyDown: (e: KeyboardEvent) => void;
  onPointerDown: (e: PointerEvent<HTMLButtonElement>) => void;
  onPointerMove: (e: PointerEvent) => void;
  onPointerUp: (e: PointerEvent) => void;
  onPointerCancel: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title="Drag to move, or use ↑ ↓"
      className="flex h-7 w-6 shrink-0 cursor-grab touch-none items-center justify-center rounded text-slate-500 hover:bg-slate-800 hover:text-slate-200 active:cursor-grabbing"
      onKeyDown={onKeyDown}
      {...pointer}
    >
      ⠿
    </button>
  );
}
