import type { Issue, IssueArea } from '../../engine/validation';
import { useUi, type Tab } from '../../store/uiStore';

export const AREA_LABEL: Record<IssueArea, string> = {
  inventory: 'Inventory',
  site: 'Site map',
  firing: 'Firing system',
  positions: 'Positions',
  timeline: 'Timeline',
};

const AREA_TAB: Record<IssueArea, Tab> = {
  inventory: 'inventory',
  site: 'site',
  firing: 'firing',
  positions: 'positions',
  timeline: 'timeline',
};

/** Opens the tab where a problem is fixed, at its position when it has one. */
export function useGoToIssue() {
  const setTab = useUi((u) => u.setTab);
  const setPositionId = useUi((u) => u.setPositionId);
  return (issue: Issue) => {
    if (issue.positionId && issue.area === 'positions') setPositionId(issue.positionId);
    setTab(AREA_TAB[issue.area]);
  };
}
