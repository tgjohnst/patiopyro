import clsx from 'clsx';
import { useEffect, useState } from 'react';
import { Button } from './components/ui';
import { ProblemsButton } from './features/checks/ProblemsButton';
import { ChecklistTab } from './features/checklist/ChecklistTab';
import { ExportsDialog } from './features/exports/ExportsDialog';
import { InventoryPanel } from './features/inventory/InventoryPanel';
import { InventoryTab } from './features/inventory/InventoryTab';
import { FiringTab } from './features/firing/FiringTab';
import { LabelsDialog } from './features/labels/LabelsDialog';
import { PositionsTab } from './features/positions/PositionsTab';
import { OverviewDialog } from './features/reports/OverviewDialog';
import { PrintView } from './features/reports/PrintViews';
import { ReportsTab } from './features/reports/ReportsTab';
import { ShowMode } from './features/reports/ShowMode';
import { SettingsDialog } from './features/settings/SettingsDialog';
import { SiteMapTab } from './features/site/SiteMapTab';
import { TimelineTab } from './features/timeline/TimelineTab';
import { openShowFile, saveShowFile } from './lib/file';
import { createDemoShow } from './model/demo';
import { createEmptyShow } from './model/defaults';
import { updateMeta } from './store/actions';
import { getShow, redo, replaceShow, undo, useShow, useTemporal } from './store/showStore';
import { useUi, type Tab } from './store/uiStore';

/** Tabs grouped by the phase of the show they belong to, in the order the work happens. */
const PHASES: { label: string; tabs: { id: Tab; label: string }[]; showMode?: boolean }[] = [
  {
    label: 'Plan',
    tabs: [
      { id: 'inventory', label: 'Inventory' },
      { id: 'site', label: 'Site Map' },
      // Modules come before positions: igniters are placed on module cues.
      { id: 'firing', label: 'Firing System' },
      { id: 'positions', label: 'Positions' },
    ],
  },
  { label: 'Design', tabs: [{ id: 'timeline', label: 'Timeline' }] },
  { label: 'Show day', tabs: [{ id: 'checklist', label: 'Checklist' }], showMode: true },
  { label: 'Review', tabs: [{ id: 'reports', label: 'Summary' }] },
];

function isTyping(e: KeyboardEvent) {
  const t = e.target as HTMLElement | null;
  return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
}

export default function App() {
  const { tab, setTab, inventoryOpen, toggleInventory, showMode, setShowMode, dialog, openDialog, openExports } = useUi();
  const name = useShow((s) => s.meta.name);
  const canUndo = useTemporal((t) => t.pastStates.length > 0);
  const canRedo = useTemporal((t) => t.futureStates.length > 0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [fileMenu, setFileMenu] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || isTyping(e)) return;
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((k === 'z' && e.shiftKey) || k === 'y') {
        e.preventDefault();
        redo();
      } else if (k === 's') {
        e.preventDefault();
        saveShowFile(getShow());
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const confirmReplace = () =>
    window.confirm('Replace the current show? Save it first if you want to keep it.');

  const fileActions = [
    {
      label: 'New show',
      run: () => confirmReplace() && replaceShow(createEmptyShow()),
    },
    {
      label: 'Open show file…',
      run: async () => {
        try {
          const show = await openShowFile();
          if (show && confirmReplace()) replaceShow(show);
        } catch (err) {
          window.alert((err as Error).message);
        }
      },
    },
    { label: 'Save show file (Ctrl+S)', run: () => saveShowFile(getShow()) },
    { label: 'Load demo show', run: () => confirmReplace() && replaceShow(createDemoShow()) },
  ];

  const sidePanel = inventoryOpen && (tab === 'site' || tab === 'positions');

  return (
    <>
      <div className="app-root flex h-full flex-col">
        <header className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-slate-800 bg-slate-950 px-4 py-2">
          <div className="flex items-center gap-2">
            <span className="text-xl" aria-hidden>
              🎆
            </span>
            <span className="font-bold tracking-tight text-amber-400">PatioPyro</span>
          </div>
          <input
            aria-label="Show name"
            className="w-56 rounded-md border border-transparent bg-transparent px-2 py-1 text-sm font-medium text-slate-100 hover:border-slate-700 focus:border-amber-500 focus:outline-none"
            value={name}
            onChange={(e) => updateMeta({ name: e.target.value })}
          />
          <div className="relative">
            <Button variant="ghost" onClick={() => setFileMenu((v) => !v)}>
              File ▾
            </Button>
            {fileMenu && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setFileMenu(false)} />
                <div className="absolute left-0 z-50 mt-1 w-56 overflow-hidden rounded-lg border border-slate-700 bg-slate-900 shadow-xl">
                  {fileActions.map((a) => (
                    <button
                      key={a.label}
                      className="block w-full px-3 py-2 text-left text-sm text-slate-200 hover:bg-slate-800"
                      onClick={() => {
                        setFileMenu(false);
                        void a.run();
                      }}
                    >
                      {a.label}
                    </button>
                  ))}
                  <a
                    href="https://github.com/tgjohnst/patiopyro"
                    target="_blank"
                    rel="noreferrer"
                    className="block border-t border-slate-700 px-3 py-2 text-sm text-slate-200 hover:bg-slate-800"
                    onClick={() => setFileMenu(false)}
                  >
                    GitHub repo ↗
                  </a>
                </div>
              </>
            )}
          </div>
          <Button variant="ghost" onClick={undo} disabled={!canUndo} title="Undo (Ctrl+Z)">
            ↶ Undo
          </Button>
          <Button variant="ghost" onClick={redo} disabled={!canRedo} title="Redo (Ctrl+Shift+Z)">
            ↷ Redo
          </Button>
          <Button variant="ghost" onClick={() => setSettingsOpen(true)}>
            ⚙ Settings
          </Button>
          <div className="ml-auto flex items-center gap-1">
            <ProblemsButton />
            <Button onClick={() => openExports()} title="Every printout and export: inventory, cost, worksheet, labels, show plan…">
              🖨 Print &amp; export
            </Button>
          </div>
          <nav aria-label="Sections" className="flex w-full flex-wrap items-center gap-x-4 gap-y-1">
            {PHASES.map((phase) => (
              <div key={phase.label} role="group" aria-label={phase.label} className="flex items-center gap-1">
                <span className="mr-1 text-[10px] font-semibold tracking-widest text-slate-500 uppercase">{phase.label}</span>
                {phase.tabs.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setTab(t.id)}
                    aria-current={tab === t.id ? 'page' : undefined}
                    className={clsx(
                      'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                      tab === t.id
                        ? 'bg-amber-500/15 text-amber-300'
                        : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100',
                    )}
                  >
                    {t.label}
                  </button>
                ))}
                {phase.showMode && (
                  <button
                    onClick={() => setShowMode(true)}
                    title="Full-screen countdown to run the show, with a dry run to practise"
                    className="rounded-md px-3 py-1.5 text-sm font-medium text-amber-400 transition-colors hover:bg-amber-500/15"
                  >
                    ▶ Show mode
                  </button>
                )}
              </div>
            ))}
          </nav>
        </header>

        <div className="flex min-h-0 flex-1">
          {(tab === 'site' || tab === 'positions') && (
            <div
              className={clsx(
                'flex shrink-0 flex-col border-r border-slate-800 bg-slate-950 transition-all',
                sidePanel ? 'w-72' : 'w-9',
              )}
            >
              <button
                className="flex h-9 items-center justify-center border-b border-slate-800 text-xs text-slate-400 hover:text-white"
                onClick={toggleInventory}
                title={sidePanel ? 'Hide inventory' : 'Show inventory'}
              >
                {sidePanel ? '◀ Inventory' : '▶'}
              </button>
              {sidePanel && <InventoryPanel />}
            </div>
          )}
          <main className="min-w-0 flex-1 overflow-auto">
            {tab === 'inventory' && <InventoryTab />}
            {tab === 'site' && <SiteMapTab />}
            {tab === 'positions' && <PositionsTab />}
            {tab === 'firing' && <FiringTab />}
            {tab === 'timeline' && <TimelineTab />}
            {tab === 'checklist' && <ChecklistTab />}
            {tab === 'reports' && <ReportsTab />}
          </main>
        </div>
        {settingsOpen && <SettingsDialog onClose={() => setSettingsOpen(false)} />}
        {dialog?.kind === 'exports' && <ExportsDialog focus={dialog.focus} />}
        {dialog?.kind === 'overview' && <OverviewDialog onClose={() => openDialog(null)} />}
        {dialog?.kind === 'labels' && <LabelsDialog onClose={() => openDialog(null)} />}
        {showMode && <ShowMode />}
      </div>
      <PrintView />
    </>
  );
}
