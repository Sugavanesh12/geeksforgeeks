import { expect } from '@playwright/test';
import { checkpoint, openStep, test } from './booking';

test('choose a scheduled trip with the keyboard', async ({ page }) => {
  await openStep(page, 1, 'Choose your trip');
  await page.getByRole('radio', { name: /Coastliner/ }).focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('radio', { name: /Alpine Express/ })).toBeChecked();
  const summary = page.getByRole('complementary');
  await expect(summary).toContainText('19 January 2027');
  await expect(summary).toContainText('£150');
  await checkpoint(page, 'trip-selected');
});
