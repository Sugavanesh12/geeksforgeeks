import { expect, type Locator, type Page } from '@playwright/test';
import type {Observation} from '../packages/runner/src/types.ts';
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

type Checkpoint = (page: Page, id: string, observation?: Observation) => Promise<void>;

async function chooseTrip(page: Page, checkpoint: Checkpoint, assertTotals = true) {
  await openStep(page, 1, 'Choose your trip');
  await page.getByRole('radio', { name: /Coastliner/ }).focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('radio', { name: /Alpine Express/ })).toBeChecked();
  const summary = page.getByRole('complementary');
  await expect(summary).toContainText('19 January 2027');
  if (assertTotals) await expect(summary).toContainText('£150');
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

async function selectExtras(page: Page, checkpoint: Checkpoint, assertTotals = true) {
  await openStep(page, 3, 'Travel extras');
  const bike = page.getByRole('checkbox', { name: 'Reserve a bike space' });
  await bike.focus();
  await page.keyboard.press('Space');
  await expect(bike).toBeChecked();
  if (assertTotals) await expect(page.getByRole('complementary')).toContainText('£150');
  await checkpoint(page, 'extra-selected');
}

async function reviewBooking(page: Page, checkpoint: Checkpoint, assertTotals = true) {
  await openStep(page, 4, 'Review your booking');
  const total = page.getByTestId('total');
  await checkpoint(page, 'review-total');
  if (assertTotals) await expect(total).toHaveText('£120');
  const submit = page.waitForRequest(r => r.url().endsWith('/api/confirm') && r.method() === 'POST');
  await page.getByRole('button', { name: 'Confirm booking' }).click();
  const request = await submit;
  if (assertTotals) expect(request.postDataJSON()).toEqual({ tripId: 'coast', travellers: 1, bike: false, total: 120 });
  await expect(page.getByRole('status')).toContainText('WL-270118');
  await checkpoint(page, 'booking-confirmed');
}

export const bookingFlows = {
  '/booking/step-1': { run: chooseTrip, checkpoints: ['trip-selected'] },
  '/booking/step-2': { run: editTravellers, checkpoints: ['travellers-saved'] },
  '/booking/step-3': { run: selectExtras, checkpoints: ['extra-selected'] },
  '/booking/step-4': { run: reviewBooking, checkpoints: ['review-total', 'booking-confirmed'] },
};

async function observePrice(locator: Locator, required = false): Promise<Observation | undefined> {
  if (!required && !await locator.count()) return;
  return locator.evaluate(el => {
    const labelElement = el.previousElementSibling;
    const label = labelElement?.textContent?.trim();
    if (!labelElement || !label) throw Error('The booking total has no visible label');
    const range = document.createRange();
    range.selectNodeContents(labelElement);
    const boundsOf = ({x,y,width,height}: DOMRect) => ({x,y,width,height});
    return {label, value: (el as HTMLElement).innerText.trim(),
      bounds: boundsOf(el.getBoundingClientRect()), labelBounds: boundsOf(range.getBoundingClientRect())};
  });
}

const observeSummary = (page: Page) => observePrice(page.locator('.ticket-total strong'));

// The app specs verify prices. Ripple records them on both revisions and compares the evidence.
export const rippleBookingFlows = {
  '/booking/step-1': {...bookingFlows['/booking/step-1'], observe: observeSummary, run: (p: Page, cp: Checkpoint) => chooseTrip(p, cp, false)},
  '/booking/step-2': {...bookingFlows['/booking/step-2'], observe: observeSummary},
  '/booking/step-3': {...bookingFlows['/booking/step-3'], observe: observeSummary, run: (p: Page, cp: Checkpoint) => selectExtras(p, cp, false)},
  '/booking/step-4': {...bookingFlows['/booking/step-4'], run: (p: Page, cp: Checkpoint) => reviewBooking(p, cp, false),
    observe: (page: Page, id: string) => observePrice(page.getByTestId('total'), id === 'review-total')},
};
