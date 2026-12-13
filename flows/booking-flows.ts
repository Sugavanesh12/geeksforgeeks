import { expect, type Page } from '@playwright/test';
import { confirmation, trips } from '../apps/booking/src/fixtures.ts';

export async function prepareBooking(page: Page) {
  await page.clock.setFixedTime(new Date('2027-01-10T10:00:00Z'));
  await page.route('**/api/trips', route => route.fulfill({ json: trips }));
  await page.route('**/api/quote', route => route.fulfill({ json: { accepted: true } }));
  await page.route('**/api/confirm', route => route.fulfill({ json: confirmation }));
}

export async function openStep(page: Page, step: number, heading: string) {
  await page.goto(`/booking/step-${step}?replay=1`);
  await expect(page.getByRole('heading', { level: 1, name: heading })).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

type Checkpoint = (page: Page, id: string) => Promise<void>;

async function chooseTrip(page: Page, checkpoint: Checkpoint) {
  await openStep(page, 1, 'Choose your trip');
  await page.getByRole('radio', { name: /Coastliner/ }).focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('radio', { name: /Alpine Express/ })).toBeChecked();
  const summary = page.getByRole('complementary');
  await expect(summary).toContainText('19 January 2027');
  await expect(summary).toContainText('£150');
  await checkpoint(page, 'trip-selected');
}

async function editTravellers(page: Page, checkpoint: Checkpoint) {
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
}

async function selectExtras(page: Page, checkpoint: Checkpoint) {
  await openStep(page, 3, 'Travel extras');
  const bike = page.getByRole('checkbox', { name: 'Reserve a bike space' });
  await bike.focus();
  await page.keyboard.press('Space');
  await expect(bike).toBeChecked();
  await expect(page.getByRole('complementary')).toContainText('£150');
  await checkpoint(page, 'extra-selected');
}

async function reviewBooking(page: Page, checkpoint: Checkpoint) {
  await openStep(page, 4, 'Review your booking');
  await checkpoint(page, 'review-total');
  await expect(page.getByTestId('total')).toHaveText('£120');
  const submit = page.waitForRequest(r => r.url().endsWith('/api/confirm') && r.method() === 'POST');
  await page.getByRole('button', { name: 'Confirm booking' }).click();
  expect((await submit).postDataJSON()).toEqual({ tripId: 'coast', travellers: 1, bike: false, total: 120 });
  await expect(page.getByRole('status')).toContainText('WL-270118');
  await checkpoint(page, 'booking-confirmed');
}

export const bookingFlows = {
  '/booking/step-1': { run: chooseTrip, checkpoints: ['trip-selected'] },
  '/booking/step-2': { run: editTravellers, checkpoints: ['travellers-saved'] },
  '/booking/step-3': { run: selectExtras, checkpoints: ['extra-selected'] },
  '/booking/step-4': { run: reviewBooking, checkpoints: ['review-total', 'booking-confirmed'] },
};
