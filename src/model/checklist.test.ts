import { describe, expect, it } from 'vitest';
import { defaultChecklist, moveSectionIn, moveTaskIn, printableChecklist, stepTask, tagsOf, textOn } from './checklist';
import { createEmptyShow } from './defaults';
import { parseShow, type ChecklistSection } from './schema';

const make = (): ChecklistSection[] => [
  { id: 'a', name: 'A', tasks: ['1', '2', '3'].map((id) => ({ id, text: `Task ${id}`, tagIds: [] })) },
  { id: 'b', name: 'B', tasks: [{ id: '4', text: ' ', tagIds: [] }] },
  { id: 'c', name: 'C', tasks: [] },
];
const ids = (s: ChecklistSection[]) => s.map((x) => x.id + x.tasks.map((t) => t.id).join(''));

describe('checklist', () => {
  it('gives shows saved before checklists the default final checks', () => {
    const { checklist, ...old } = createEmptyShow();
    expect(parseShow(old).checklist).toEqual(checklist);
    expect(printableChecklist(checklist).map((s) => s.name)).toEqual(['Final checks']);
    expect(printableChecklist(checklist)[0].tasks).toHaveLength(9);
  });

  it('keeps an emptied checklist empty', () => {
    expect(parseShow({ ...createEmptyShow(), checklist: [] }).checklist).toEqual([]);
    expect(defaultChecklist()).not.toBe(defaultChecklist());
  });

  it('moves tasks within and between sections', () => {
    const s = make();
    moveTaskIn(s, '1', 'a', 2);
    expect(ids(s)).toEqual(['a231', 'b4', 'c']);
    moveTaskIn(s, '3', 'b', 0);
    expect(ids(s)).toEqual(['a21', 'b34', 'c']);
    moveTaskIn(s, '3', 'gone', 0);
    expect(ids(s)).toEqual(['a21', 'b34', 'c']);
  });

  it('moves sections', () => {
    const s = make();
    moveSectionIn(s, 'a', 1);
    expect(ids(s)).toEqual(['b4', 'a123', 'c']);
  });

  it('steps a task across section edges and stops at the ends', () => {
    const s = make();
    expect(stepTask(s, '2', -1)).toEqual({ sectionId: 'a', index: 0 });
    expect(stepTask(s, '3', 1)).toEqual({ sectionId: 'b', index: 0 });
    expect(stepTask(s, '4', -1)).toEqual({ sectionId: 'a', index: 3 });
    expect(stepTask(s, '1', -1)).toBeNull();
  });

  it('opens checklists saved before tags existed', () => {
    const { checklistTags, ...old } = createEmptyShow();
    const checklist = [{ id: 'a', name: 'A', tasks: [{ id: '1', text: 'Task 1' }] }];
    const show = parseShow({ ...old, checklist });
    expect(show.checklistTags).toEqual(checklistTags);
    expect(show.checklist[0].tasks[0].tagIds).toEqual([]);
  });

  it('lists a task\'s tags in tag order and picks readable text for them', () => {
    const tags = ['x', 'y', 'z'].map((id) => ({ id, name: id, color: '#000000' }));
    expect(tagsOf({ tagIds: ['z', 'gone', 'x'] }, tags).map((t) => t.id)).toEqual(['x', 'z']);
    expect(textOn('#facc15')).toBe('#000000');
    expect(textOn('#4f46e5')).toBe('#ffffff');
  });

  it('prints only tasks with text', () => {
    expect(ids(printableChecklist(make()))).toEqual(['a123']);
  });
});
