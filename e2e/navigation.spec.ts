import { expect, test } from '@playwright/test';

test('tabs grouped by phase, problems in the header, and one Print & export list', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('dialog', (d) => d.accept());
  await page.goto('/');
  await page.getByRole('button', { name: 'File ▾' }).click();
  await page.getByRole('button', { name: 'Load demo show' }).click();

  // Tabs in the order the work happens, grouped by phase; Show mode sits with the show-day tabs.
  const nav = page.getByRole('navigation', { name: 'Sections' });
  await expect(nav.getByRole('group', { name: 'Plan' }).getByRole('button')).toHaveText([
    'Inventory',
    'Site Map',
    'Firing System',
    'Positions',
  ]);
  await expect(nav.getByRole('group', { name: 'Show day' }).getByRole('button')).toHaveText(['Checklist', '▶ Show mode']);
  await expect(nav.getByRole('group', { name: 'Review' }).getByRole('button')).toHaveText(['Summary']);

  // The demo show passes its checks. A module with no position is a warning, fixed on the Firing tab.
  await expect(page.getByText('✓ No problems')).toBeVisible();
  await nav.getByRole('button', { name: 'Firing System' }).click();
  await page.getByRole('button', { name: /^\+ Bilusocn 4-cue/ }).click();
  await page.getByRole('combobox', { name: 'Position' }).last().selectOption({ label: '— unassigned —' });
  await nav.getByRole('button', { name: 'Timeline' }).click();
  await page.getByRole('button', { name: '⚠ 1 problem' }).click();
  const list = page.getByTestId('problems-list');
  await page.screenshot({ path: test.info().outputPath('problems.png') });
  await expect(list.getByRole('button', { name: /is not assigned to a position/ })).toContainText('Firing system →');
  await list.getByRole('button', { name: /is not assigned to a position/ }).click();
  await expect(nav.getByRole('button', { name: 'Firing System' })).toHaveAttribute('aria-current', 'page');
  await expect(list).toHaveCount(0);

  // Summary links each check to its fix too.
  await nav.getByRole('button', { name: 'Summary' }).click();
  await page.getByTestId('issues').getByRole('button', { name: 'Firing system →' }).click();
  await expect(nav.getByRole('button', { name: 'Firing System' })).toHaveAttribute('aria-current', 'page');

  // Print & export lists every document by phase; a tab's shortcut opens it at that tab's document.
  await page.getByRole('button', { name: '🖨 Print & export', exact: true }).click();
  const dialog = page.getByTestId('exports-dialog');
  await expect(dialog.getByRole('heading', { level: 3 })).toHaveText(['Planning', 'Setup', 'After the show']);
  await expect(dialog.locator('[data-testid^="doc-"]')).toHaveCount(7);
  await expect(dialog.locator('[aria-current]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await nav.getByRole('button', { name: 'Inventory' }).click();
  await page.getByRole('button', { name: '🖨 Print & export…' }).click();
  await expect(dialog.getByTestId('doc-inventory')).toHaveAttribute('aria-current', 'true');
  await page.screenshot({ path: test.info().outputPath('exports.png') });
  // Document options replace the list.
  await dialog.getByTestId('doc-labels').getByRole('button', { name: 'Choose labels…' }).click();
  await expect(page.getByTestId('labels-dialog')).toBeVisible();
  await expect(dialog).toHaveCount(0);
  expect(errors).toEqual([]);
});
