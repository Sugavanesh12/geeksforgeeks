import { expect } from '@playwright/test';
import { checkpoint, openStep, test } from './booking';

test('traveller count survives back navigation', async ({ page }) => {
  await openStep(page, 2, 'Travellers');
  const count = page.getByLabel('Number of travellers');
  await count.selectOption('2');
  await page.getByRole('link', { name: 'Back' }).click();
  await page.getByRole('link', { name: 'Continue to travellers' }).click();
  await expect(count).toHaveValue('2');
  await checkpoint(page, 'travellers-saved');
  const quote = page.waitForRequest(r => r.url().endsWith('/api/quote') && r.method() === 'POST');
  await page.getByRole('button', { name: 'Continue to extras' }).click();
  expect((await quote).postDataJSON().travellers).toBe(2);
  await expect(page.getByRole('heading', { name: 'Travel extras' })).toBeVisible();
});
