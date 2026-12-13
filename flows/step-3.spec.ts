import { expect } from '@playwright/test';
import { checkpoint, openStep, test } from './booking';

test('add a bike space with the keyboard', async ({ page }) => {
  await openStep(page, 3, 'Travel extras');
  const bike = page.getByRole('checkbox', { name: 'Reserve a bike space' });
  await bike.focus();
  await page.keyboard.press('Space');
  await expect(bike).toBeChecked();
  await expect(page.getByRole('complementary')).toContainText('£150');
  await checkpoint(page, 'extra-selected');
});
