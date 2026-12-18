import { expect, test } from '@playwright/test';

test('prints module labels and e-match flags on Avery sheets or plain paper', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('dialog', (d) => d.accept());
  await page.addInitScript(() => {
    (window as unknown as { __printed: number }).__printed = 0;
    window.print = () => {
      (window as unknown as { __printed: number }).__printed++;
    };
  });
  const printed = (n: number) =>
    page.waitForFunction((n) => (window as unknown as { __printed: number }).__printed === n, n);
  const afterPrint = async () => {
    await page.emulateMedia({ media: 'screen' });
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  };
  await page.goto('/');
  await page.getByRole('button', { name: 'File ▾' }).click();
  await page.getByRole('button', { name: 'Load demo show' }).click();
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Summary' }).click();

  // Module labels on Avery 5160: the demo's 4-cue modules get a cue per terminal.
  await page.getByRole('button', { name: '🖨 Print & export', exact: true }).click();
  await page.getByTestId('doc-labels').getByRole('button', { name: 'Choose labels…' }).click();
  const dialog = page.getByTestId('labels-dialog');
  await dialog.getByLabel('Module labels').check();
  await dialog.getByLabel('Avery 5160').check();
  const preview = page.getByTestId('labels-preview');
  await expect(preview.getByTestId('module-label')).toHaveCount(4);
  await expect(preview.getByTestId('module-label').nth(1)).toContainText('2-1');
  await expect(page.getByText('4 labels on 1 sheet')).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('dialog-modules.png') });

  // Leaving a module out, and starting partway into a used sheet.
  await dialog.getByLabel('M4').uncheck();
  await dialog.getByLabel('Skip labels').fill('29');
  await dialog.getByLabel('Skip labels').press('Enter');
  await expect(page.getByText('3 labels on 2 sheets')).toBeVisible();
  await dialog.getByLabel('M4').check();
  await dialog.getByLabel('Skip labels').fill('0');
  await dialog.getByLabel('Skip labels').press('Enter');

  await page.getByRole('button', { name: '🖨 Print / save PDF' }).click();
  await printed(1);
  await page.emulateMedia({ media: 'print' });
  const sheets = page.locator('.print-root').getByTestId('label-sheets');
  await expect(sheets.getByTestId('module-label')).toHaveText([/M1/, /M2/, /M3/, /M4/]);
  await expect(sheets.getByTestId('module-label').first()).toContainText('1-1');
  await page.pdf({ path: test.info().outputPath('modules-5160.pdf'), preferCSSPageSize: true });
  await afterPrint();
  await expect(sheets).toHaveCount(0);

  // E-match flags on Avery 5167: both halves say the same, with the first firework and the rest counted.
  await page.getByRole('button', { name: '🖨 Print & export', exact: true }).click();
  await page.getByTestId('doc-labels').getByRole('button', { name: 'Choose labels…' }).click();
  await dialog.getByLabel('E-match labels').check();
  await dialog.getByLabel('Avery 5167').check();
  await page.screenshot({ path: test.info().outputPath('dialog-ematch.png') });
  await page.getByRole('button', { name: '🖨 Print / save PDF' }).click();
  await printed(2);
  await page.emulateMedia({ media: 'print' });
  const first = sheets.getByTestId('ematch-label').first();
  await expect(first).toContainText('Cue 1 (1-1)');
  await expect(first).toContainText('Night Owl');
  await expect(first).toContainText('+1');
  await page.pdf({ path: test.info().outputPath('ematch-5167.pdf'), preferCSSPageSize: true });
  await afterPrint();

  // Plain paper with cut lines.
  await page.getByRole('button', { name: '🖨 Print & export', exact: true }).click();
  await page.getByTestId('doc-labels').getByRole('button', { name: 'Choose labels…' }).click();
  await dialog.getByLabel('Plain paper').check();
  await expect(dialog.getByLabel('Skip labels')).toHaveCount(0);
  await page.getByRole('button', { name: '🖨 Print / save PDF' }).click();
  await printed(3);
  await page.emulateMedia({ media: 'print' });
  await expect(sheets.getByTestId('label-page')).toHaveCount(1);
  await expect(sheets.getByTestId('ematch-label').first()).toContainText('+1 more');
  await page.pdf({ path: test.info().outputPath('ematch-sheet.pdf'), preferCSSPageSize: true });
  expect(errors).toEqual([]);
});
