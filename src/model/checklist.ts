import type { ChecklistSection, ChecklistTag } from './schema';

/** Final checks every show starts with. They can be edited, moved or deleted on the Checklist tab. */
const DEFAULT_FINAL_CHECKS = [
  'Every item is anchored or staked and aimed as planned',
  'All fuse runs are covered and protected from sparks and moisture',
  'Igniters are connected per the chains above, with modules disarmed',
  'Continuity check passes on every wired cue',
  'Audience is behind the audience line and the fallout area is clear',
  'Water, extinguisher and first-aid kit on hand',
  'Operators are wearing PPE',
  'Operator designated for firewatch',
  'Controller armed only when the area is clear',
];

/**
 * The checklist for new shows, and for shows saved before checklists existed: empty sections to
 * fill in, then the final checks. Empty sections don't print.
 */
export function defaultChecklist(): ChecklistSection[] {
  return [
    { id: 'check_day_before', name: 'Day before', tasks: [] },
    { id: 'check_day_of', name: 'Day of', tasks: [] },
    { id: 'check_2h_before', name: '2 hours before', tasks: [] },
    {
      id: 'check_final',
      name: 'Final checks',
      tasks: DEFAULT_FINAL_CHECKS.map((text, i) => ({ id: `task_final_${i + 1}`, text, tagIds: [] })),
    },
  ];
}

/** Move a task to a place in a section. `index` counts the section's tasks without the moved one. */
export function moveTaskIn(sections: ChecklistSection[], taskId: string, sectionId: string, index: number) {
  const from = sections.find((s) => s.tasks.some((t) => t.id === taskId));
  const to = sections.find((s) => s.id === sectionId);
  if (!from || !to) return;
  const i = from.tasks.findIndex((t) => t.id === taskId);
  if (from === to && i === index) return; // dropped where it was: no undo step
  const [task] = from.tasks.splice(i, 1);
  to.tasks.splice(index, 0, task);
}

/** Move a section. `index` counts the sections without the moved one. */
export function moveSectionIn(sections: ChecklistSection[], sectionId: string, index: number) {
  const i = sections.findIndex((s) => s.id === sectionId);
  if (i < 0 || i === index) return;
  const [section] = sections.splice(i, 1);
  sections.splice(index, 0, section);
}

/** Where a task lands one step up or down, crossing into the neighbouring section at either end. */
export function stepTask(sections: ChecklistSection[], taskId: string, dir: -1 | 1) {
  const si = sections.findIndex((s) => s.tasks.some((t) => t.id === taskId));
  if (si < 0) return null;
  const index = sections[si].tasks.findIndex((t) => t.id === taskId) + dir;
  if (index >= 0 && index < sections[si].tasks.length) return { sectionId: sections[si].id, index };
  const next = sections[si + dir];
  return next ? { sectionId: next.id, index: dir === 1 ? 0 : next.tasks.length } : null;
}

/** A task's tags, in the order the tags are listed. */
export function tagsOf(task: { tagIds: string[] }, tags: ChecklistTag[]) {
  return tags.filter((t) => task.tagIds.includes(t.id));
}

/** Black or white, whichever reads better on a #rrggbb color. */
export function textOn(color: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(color.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#000000' : '#ffffff';
}

/** What prints: tasks with text, in sections that have any. */
export function printableChecklist(sections: ChecklistSection[]): ChecklistSection[] {
  return sections
    .map((s) => ({ ...s, tasks: s.tasks.filter((t) => t.text.trim()) }))
    .filter((s) => s.tasks.length > 0);
}
