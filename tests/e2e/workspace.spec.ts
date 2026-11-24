import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('keyboard search, item generation, undo, and local project reload', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Control+k');
  await page.getByRole('textbox', { name: 'Search tools, items and projects' }).fill('item generator');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Item Generator' })).toBeVisible();
  await page.getByLabel('Custom display name').fill('&aBlade');
  await expect(page.getByLabel('Generated output', { exact: true })).toContainText('Blade');
  await page.getByRole('button', { name: 'Undo editor change' }).click();
  await expect(page.getByLabel('Custom display name')).toHaveValue('');
  await page.getByRole('button', { name: 'Redo editor change' }).click();
  await page.getByRole('button', { name: 'Save project locally' }).click();
  await page.getByLabel('Project name').fill('Green Blade');
  await page.getByRole('dialog').getByRole('button', { name: 'Save project locally' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Project saved locally.' })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: /Green Blade/ }).click();
  await expect(page.getByLabel('Custom display name')).toHaveValue('&aBlade');
  await page.getByLabel('Minecraft Java version').selectOption('1.7.10');
  await expect(page.getByLabel('Generated output', { exact: true })).toContainText('/give @p 276 1 0');
});

test('banner layers, command conversion and text gradient', async ({ page }) => {
  await page.goto('/');
  const navigation = page.getByRole('navigation');
  await navigation.getByRole('button', { name: 'Banner Studio' }).click();
  await page.getByRole('button', { name: 'Add banner layer' }).click();
  await expect(page.getByLabel('Generated output', { exact: true })).toContainText('banner_patterns');
  await page.getByRole('button', { name: 'Duplicate layer 1' }).click();
  await page.getByRole('button', { name: 'Move layer 2 up' }).click();
  await expect(page.getByText('2 visible layers')).toBeVisible();
  await navigation.getByRole('button', { name: 'Text Studio' }).click();
  await page.getByLabel('Input format').selectOption('gradient');
  await expect(page.getByLabel('Generated output', { exact: true })).toContainText('<#39d353>');
  await navigation.getByRole('button', { name: 'Command Converter' }).click();
  await page.getByLabel('Minecraft command').fill('/give @p minecraft:wool 3 14');
  await page.getByRole('button', { name: 'Convert /give command' }).click();
  await expect(page.getByLabel('Generated output', { exact: true })).toHaveText('/give @p minecraft:red_wool 3');
});

test('local preferences are opt-in and removable', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Minecraft Java version').selectOption('1.20.5');
  expect(await page.evaluate(() => localStorage.getItem('craftsyntax:version'))).toBeNull();
  await page.getByRole('navigation').getByRole('button', { name: 'Settings' }).click();
  const permission = page.getByLabel('Remember preferences on this device');
  await permission.check();
  expect(await page.evaluate(() => localStorage.getItem('craftsyntax:version'))).toBe('"1.20.5"');
  await permission.uncheck();
  expect(await page.evaluate(() => localStorage.getItem('craftsyntax:version'))).toBeNull();
});

for (const width of [320,375,390,430,768,1024,1440,1920]) {
  test(`workspace fits ${width}px viewport`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Workspace overview' })).toBeVisible();
    if (width < 821) {
      await page.getByRole('button', { name: 'Open navigation' }).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Item Generator' }).click();
    } else {
      await page.getByRole('button', { name: 'Open Item Generator' }).click();
    }
    await expect(page.getByRole('heading', { name: 'Item Generator' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

test('axe checks the workspace and item editor', async ({ page }) => {
  await page.goto('/');
  const check = () => new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze();
  expect((await check()).violations).toEqual([]);
  await page.getByRole('button', { name: 'Open Item Generator' }).click();
  await expect(page.getByLabel('Item identifier')).toBeVisible();
  expect((await check()).violations).toEqual([]);
});
