import { test as base, expect, type Page } from '@playwright/test';
import { confirmation, trips } from '../apps/booking/src/fixtures';

export const test = base.extend({
  page: async ({ page }, use) => {
    await page.clock.setFixedTime(new Date('2027-01-10T10:00:00Z'));
    await page.route('**/api/trips', route => route.fulfill({ json: trips }));
    await page.route('**/api/quote', route => route.fulfill({ json: { accepted: true } }));
    await page.route('**/api/confirm', route => route.fulfill({ json: confirmation }));
    await use(page);
  },
});

export async function openStep(page: Page, step: number, heading: string) {
  await page.goto(`/booking/step-${step}?replay=1`);
  await expect(page.getByRole('heading', { level: 1, name: heading })).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

export async function checkpoint(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await test.info().attach(name, {
    body: await page.screenshot({ animations: 'disabled', caret: 'hide' }),
    contentType: 'image/png',
  });
}
