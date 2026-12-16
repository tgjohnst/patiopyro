import { useEffect, useRef, useState } from 'react';
import { Button, Checkbox, Panel, TextInput } from '../../components/ui';
import type { ChecklistSection, ChecklistTag } from '../../model/schema';
import { addChecklistTag, removeChecklistTag, setChecklistTaskTag, updateChecklistTag } from '../../store/actions';
import { useShow } from '../../store/showStore';

/** Create, rename, recolor and delete the show's checklist tags. */
export function TagEditor() {
  const tags = useShow((s) => s.checklistTags);
  const sections = useShow((s) => s.checklist);
  const [focusId, setFocusId] = useState<string | null>(null);

  const remove = (tag: ChecklistTag) => {
    const n = sections.flatMap((s) => s.tasks).filter((t) => t.tagIds.includes(tag.id)).length;
    if (n && !window.confirm(`Delete the tag "${tag.name}" and take it off ${n} ${n === 1 ? 'task' : 'tasks'}?`)) return;
    removeChecklistTag(tag.id);
  };

  return (
    <Panel
      title="Tags"
      actions={
        <Button size="sm" onClick={() => setFocusId(addChecklistTag('New tag'))}>
          + New tag
        </Button>
      }
    >
      {tags.length === 0 ? (
        <p className="text-sm text-slate-500">Colored labels for tasks, such as who does them or what they need.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {tags.map((tag) => (
            <div key={tag.id} className="flex items-center gap-1" data-testid="tag-editor">
              <input
                type="color"
                aria-label={`Color of tag ${tag.name}`}
                className="h-8 w-8 shrink-0 cursor-pointer rounded border border-slate-700 bg-slate-900"
                value={tag.color}
                onChange={(e) => updateChecklistTag(tag.id, { color: e.target.value })}
              />
              <TextInput
                aria-label="Tag name"
                placeholder="Tag name"
                className="max-w-36"
                autoFocus={tag.id === focusId}
                onFocus={(e) => tag.id === focusId && e.target.select()}
                value={tag.name}
                onChange={(name) => updateChecklistTag(tag.id, { name })}
              />
              <Button variant="ghost" size="sm" aria-label={`Delete tag ${tag.name}`} onClick={() => remove(tag)}>
                ✕
              </Button>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}

/** The button on a task that opens a menu of tags to put on it, or to make a new one. */
export function TagPicker({ task }: { task: ChecklistSection['tasks'][number] }) {
  const tags = useShow((s) => s.checklistTags);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    // The last tasks' menus can open below the fold.
    menuRef.current?.scrollIntoView({ block: 'nearest' });
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const create = () => {
    const wanted = name.trim();
    if (!wanted) return;
    const existing = tags.find((t) => t.name.trim().toLowerCase() === wanted.toLowerCase());
    if (existing) setChecklistTaskTag(task.id, existing.id, true);
    else addChecklistTag(wanted, task.id);
    setName('');
  };

  return (
    <div className="relative">
      <Button
        variant="ghost"
        size="sm"
        aria-label={`Tags for task ${task.text}`}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        + Tag
      </Button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div
            ref={menuRef}
            data-testid="tag-menu"
            className="absolute right-0 z-50 mt-1 flex w-60 flex-col gap-2 rounded-lg border border-slate-700 bg-slate-900 p-3 shadow-xl"
          >
            {tags.length > 0 && (
              <div className="flex max-h-60 flex-col gap-2 overflow-auto">
                {tags.map((tag) => (
                  <div key={tag.id} className="flex items-center gap-2">
                    <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: tag.color }} />
                    <Checkbox
                      label={tag.name.trim() || 'Untitled'}
                      checked={task.tagIds.includes(tag.id)}
                      onChange={(on) => setChecklistTaskTag(task.id, tag.id, on)}
                    />
                  </div>
                ))}
              </div>
            )}
            <div className="flex gap-1">
              <TextInput
                aria-label="New tag name"
                placeholder="New tag"
                autoFocus
                value={name}
                onChange={setName}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) create();
                }}
              />
              <Button onClick={create} disabled={!name.trim()}>
                Add
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
