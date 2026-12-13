import { expect } from '@playwright/test';
import { checkpoint, openStep, test } from './booking';

test('confirm the reviewed total', async ({ page }) => {
  await openStep(page, 4, 'Review your booking');
  await expect(page.getByTestId('total')).toHaveText('£120');
  const submit = page.waitForRequest(r => r.url().endsWith('/api/confirm') && r.method() === 'POST');
  await page.getByRole('button', { name: 'Confirm booking' }).click();
  expect((await submit).postDataJSON()).toEqual({ tripId: 'coast', travellers: 1, bike: false, total: 120 });
  await expect(page.getByRole('status')).toContainText('WL-270118');
  await checkpoint(page, 'booking-confirmed');
});
