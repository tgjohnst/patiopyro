import { textOn } from '../../model/checklist';
import type { ChecklistTag } from '../../model/schema';

/** A checklist tag, on screen and on the printed worksheet. */
export function TagChip({ tag }: { tag: ChecklistTag }) {
  return (
    <span
      data-testid="checklist-tag"
      className="inline-block max-w-full rounded px-1.5 py-0.5 text-[11px] leading-tight font-medium break-words"
      style={{ background: tag.color, color: textOn(tag.color) }}
    >
      {tag.name.trim() || 'Untitled'}
    </span>
  );
}
