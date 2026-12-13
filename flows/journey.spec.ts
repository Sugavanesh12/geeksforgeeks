import { expect } from '@playwright/test';
import { test } from './booking';

test('complete a standalone booking and start again', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('radio', { name: /Alpine Express/ }).check();
  await page.getByRole('link', { name: 'Continue to travellers' }).click();
  await page.getByLabel('Number of travellers').selectOption('2');
  await page.getByRole('button', { name: 'Continue to extras' }).click();
  await page.getByRole('checkbox').check();
  await page.getByRole('link', { name: 'Review booking' }).click();
  await expect(page.getByTestId('total')).toHaveText('£330');
  await page.getByRole('button', { name: 'Confirm booking' }).click();
  await expect(page.getByRole('status')).toContainText('WL-270118');
  await page.getByRole('link', { name: 'Book another trip' }).click();
  await expect(page.getByRole('complementary')).toContainText('£120');
});
