import { expect, test, type Locator, type Page } from '@playwright/test';

async function drag(page: Page, handle: Locator, target: Locator, where: 'above' | 'below') {
  await target.scrollIntoViewIfNeeded();
  await handle.scrollIntoViewIfNeeded();
  const from = (await handle.boundingBox())!;
  const to = (await target.boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + 40, where === 'above' ? to.y + 3 : to.y + to.height - 3, { steps: 8 });
  await expect(page.getByTestId('drop-line')).toHaveCount(1);
  await page.mouse.up();
}

test('pre-show checklist: sections, tasks, dragging, and the setup worksheet', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByRole('button', { name: 'Checklist', exact: true }).click();

  const sections = page.getByTestId('checklist-section');
  const names = () => page.getByLabel('Section name').evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value));
  const tasks = (s: Locator) => s.getByLabel('Task', { exact: true }).evaluateAll((els) => els.map((e) => (e as HTMLTextAreaElement).value));
  expect(await names()).toEqual(['Day before', 'Day of', '2 hours before', 'Final checks']);
  expect(await tasks(sections.nth(3))).toHaveLength(9);

  // Typing a task and pressing Enter starts the next one.
  await sections.nth(0).getByRole('button', { name: '+ Add task' }).click();
  await page.keyboard.type('Charge batteries');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Check the weather');
  expect(await tasks(sections.nth(0))).toEqual(['Charge batteries', 'Check the weather']);

  // Reorder within a section, then into an empty one; each drag is one undo step.
  await drag(page, page.getByLabel('Move task Check the weather'), sections.nth(0).getByTestId('checklist-task').first(), 'above');
  expect(await tasks(sections.nth(0))).toEqual(['Check the weather', 'Charge batteries']);
  await drag(page, page.getByLabel('Move task Charge batteries'), sections.nth(1), 'below');
  expect(await tasks(sections.nth(0))).toEqual(['Check the weather']);
  expect(await tasks(sections.nth(1))).toEqual(['Charge batteries']);
  await page.getByRole('button', { name: '↶ Undo' }).click();
  expect(await tasks(sections.nth(0))).toEqual(['Check the weather', 'Charge batteries']);

  // Arrow keys on the handle move too.
  await page.getByLabel('Move task Charge batteries').press('ArrowDown');
  expect(await tasks(sections.nth(1))).toEqual(['Charge batteries']);

  // A new section, named and dragged to the top.
  await page.getByRole('button', { name: '+ Add section' }).click();
  await page.keyboard.type('Week before');
  await drag(page, page.getByLabel('Move section Week before'), sections.nth(0), 'above');
  expect(await names()).toEqual(['Week before', 'Day before', 'Day of', '2 hours before', 'Final checks']);

  // It survives a reload and prints on the worksheet, without the empty sections.
  await page.reload();
  expect(await names()).toEqual(['Week before', 'Day before', 'Day of', '2 hours before', 'Final checks']);
  await page.getByRole('button', { name: /^Reports/ }).click();
  await page.getByRole('button', { name: 'Setup worksheet', exact: true }).click();
  const printed = page.getByTestId('worksheet-checklist-section');
  await expect(printed.getByRole('heading')).toHaveText(['Day before', 'Day of', 'Final checks']);
  await expect(printed.nth(0)).toContainText('Check the weather');
  await expect(printed.nth(2)).toContainText('Continuity check passes on every wired cue');
  expect(errors).toEqual([]);
});
