import { test as base, type Page } from '@playwright/test';
import { prepareBooking } from './booking-flows';

export const test = base.extend({
  page: async ({ page }, use) => {
    await prepareBooking(page);
    await use(page);
  },
});

export async function checkpoint(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await test.info().attach(name, {
    body: await page.screenshot({ animations: 'disabled', caret: 'hide' }),
    contentType: 'image/png',
  });
}
