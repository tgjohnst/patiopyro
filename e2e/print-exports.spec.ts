import { expect, test } from '@playwright/test';

test('inventory and cost PDFs print the same tables as the spreadsheets', async ({ page }) => {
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
  await page.goto('/');
  // Fonts differ between machines: leave room for one much wider than this one's.
  await page.addStyleTag({ content: '.print-root { letter-spacing: 0.1em }' });
  await page.getByRole('button', { name: 'File ▾' }).click();
  await page.getByRole('button', { name: 'Load demo show' }).click();

  await page.getByRole('button', { name: '🖨 Print & export', exact: true }).click();
  await page.getByTestId('doc-inventory').getByRole('button', { name: '🖨 PDF' }).click();
  await printed(1);
  await page.emulateMedia({ media: 'print' });
  const inventory = page.getByTestId('print-inventory');
  await expect(inventory.getByRole('heading', { level: 2 })).toHaveText([
    /^Cakes/, /^Sub cakes/, /^Roman candles/, /^Rockets/, /^Shells/, /^Racks/, /^Assortments/, /^Supplies/, /^Fuse/,
  ]);
  await expect(inventory.getByRole('row', { name: /^Night Owl/ })).toContainText('$45.00');
  // Notes go on a line of their own under the item.
  await expect(inventory).toContainText('Notes: Two per cake board corner');
  // So do columns that are blank for most cakes.
  await expect(inventory).toContainText('Compound: 3 sub cakes');
  // Nothing runs off the side of a landscape Letter page (11in less the margins).
  await page.setViewportSize({ width: 965, height: 700 });
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(await overflow()).toBeLessThanOrEqual(0);
  await page.pdf({ path: test.info().outputPath('inventory.pdf'), preferCSSPageSize: true });

  await page.emulateMedia({ media: 'screen' });
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await expect(inventory).toHaveCount(0);

  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Summary' }).click();
  await page.getByRole('button', { name: '🖨 Print & export', exact: true }).click();
  await page.getByTestId('doc-cost').getByRole('button', { name: '🖨 PDF' }).click();
  await printed(2);
  await page.emulateMedia({ media: 'print' });
  const cost = page.getByTestId('print-cost');
  await expect(cost.getByRole('heading', { level: 2 })).toHaveText([/^Show cost/, /^Inventory/, /^Fuse & igniters/, /^Cues/]);
  await expect(cost.getByRole('row', { name: /^Cakes Night Owl/ })).toContainText('$1.80');
  await expect(cost.getByRole('row', { name: /^TOTAL Backyard Fourth/ })).toContainText('$');
  await page.setViewportSize({ width: 965, height: 700 });
  expect(await overflow()).toBeLessThanOrEqual(0);
  await page.pdf({ path: test.info().outputPath('cost.pdf'), preferCSSPageSize: true });
  expect(errors).toEqual([]);
});
