import {test, expect} from '@playwright/test';
import axe from 'axe-core';
import {readFileSync, mkdirSync} from 'node:fs';
import type {ReportV1} from '../src/report';

function plant(): ReportV1 {
  return JSON.parse(readFileSync('apps/report-ui/public/sample/report.json', 'utf8'));
}

test('default planted run renders trace, coverage, accessible evidence and responsive screenshots', async ({page}, info) => {
  await page.goto('/');
  await expect(page.getByRole('heading', {name: '1 screen has a possible side effect'})).toBeVisible();
  await expect(page.locator('.metric strong')).toHaveText(['4','4','0','0']);
  await expect(page.locator('.record[open] .observation')).toContainText('Total due: £120 → £130');
  await expect(page.locator('.totals')).toContainText('6 changes');
  await expect(page.locator('.groups button')).toHaveText([/step-4.*3 changes on step 4/, /step-2.*3 changes on step 2.*Changed on intended route, please review/]);
  await expect(page.locator('.record')).toHaveCount(3);
  await expect(page.locator('.screen-changes')).toHaveText('3 changes on step 4');
  await expect(page.getByRole('link', {name:'View raw report (9 findings)'})).toBeVisible();
  await expect(page.locator('.root-node')).toHaveCount(1);
  await expect(page.locator('.root-node')).toContainText('booking-state.ts');
  await expect(page.locator('.branch-row')).toHaveText([/step-1.*No change/, /step-2.*Changed on intended route, please review/, /step-3.*No change/, /step-4.*Possible side effect/]);
  for (const image of await page.getByRole('img').all()) {
    await expect.poll(() => image.evaluate(el => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  }
  const overlay = await page.getByRole('link', {name: 'View pixel difference', exact:false}).first().getAttribute('href');
  expect((await page.request.get(overlay!)).headers()['content-type']).toContain('image/png');
  await page.addScriptTag({content: axe.source});
  const violations = await page.evaluate(async () => {
    const api = (window as unknown as {axe: typeof axe}).axe;
    return (await api.run(document, {runOnly: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']})).violations;
  });
  expect(violations.map(v => [v.id, v.nodes.map(n => n.target)])).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  mkdirSync('test-results/report-ui', {recursive: true});
  await page.screenshot({path: 'test-results/report-ui/' + info.project.name + '.png', fullPage: true});
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', {name: 'Skip to overview'})).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(page.locator('.groups button').first()).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', {name: 'Open full image, before screenshot for /booking/step-4'})).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/assets\/base-.*\.png$/);
  expect(await page.locator('img').evaluate(el => el.naturalWidth)).toBe(1280);
  await page.goBack();
  const repeated = page.locator('.record').nth(1);
  await repeated.locator('summary').click();
  await expect(repeated.locator('.raw-evidence')).toContainText(/Finding 6.*booking-confirmed.*Finding 9.*flow-end.*Repeated screenshot/s);
  const request = page.locator('.record').nth(2);
  await request.locator('summary').click();
  await expect(request.locator('summary')).toContainText('changed');
  await expect(request.locator('.observation')).toHaveText('POST /api/confirm');
  await expect(request.locator('figure').first()).toContainText('120');
  await expect(request.locator('figure').last()).toContainText('130');
  const file = page.locator('.file').first();
  await file.focus();
  await expect(file.locator('small')).toHaveText('apps/booking/src/booking-state.ts');
  await expect(file.locator('small')).toBeVisible();
  await file.blur();
  await file.hover();
  await expect(file.locator('small')).toBeVisible();
  await page.locator('.groups button').last().click();
  await expect(page.locator('.record')).toHaveCount(3);
  await page.locator('.witness summary').first().focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.witness').first()).toHaveAttribute('open', '');
  await expect(page.locator('.witness').first()).toContainText('step-1.ts');
  if (info.project.name === 'mobile') {
    await page.setViewportSize({width:320,height:700});
    await expect(page.locator('.branch-row')).toHaveCount(4);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  }
});

test('reads a supplied run with textual evidence and fallback reason', async ({page}) => {
  const r = plant();
  r.trace.routes[0].paths = [];
  r.trace.mode = 'all';
  r.trace.unresolved = [{file:'shared.ts', reason:'Dynamic component reference'}];
  r.findings = (['request','console','axe'] as const).map(signal => ({
    ...r.findings[0], signal, detail: signal + ' changed', baseEvidence: 'Original ' + signal,
    headEvidence: 'Updated ' + signal, diffImage: null
  }));
  await page.route('**/other/report.json', route => route.fulfill({json:r}));
  await page.goto('/?report=other/report.json');
  await expect(page.getByRole('heading', {name: '1 screen has a possible side effect · Check incomplete'})).toBeVisible();
  await expect(page.locator('.verdict.warning .reason')).toContainText('/booking/step-4');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\?report=other\/report.json#main$/);
  await expect(page.getByText('Planted-bug sample')).toHaveCount(0);
  await expect(page.getByText(/Dynamic component reference/)).toBeVisible();
  for (const [i, f] of r.findings.entries()) {
    if (i) await page.locator('.record summary').nth(i).click();
    await expect(page.getByText(f.baseEvidence!, {exact:true})).toBeVisible();
    await expect(page.getByText(f.headEvidence!, {exact:true})).toBeVisible();
  }
});

test('archived incomplete run displays the actual failed assertion on the verdict card', async ({page}, info) => {
  await page.goto('/?report=sample/report.json');
  await expect(page.getByRole('heading', {name:'1 screen has a possible side effect · Check incomplete'})).toBeVisible();
  await expect(page.locator('.verdict.warning .reason')).toContainText('The flow expected "£120" and received "£130".');
  await expect(page.locator('.metric strong')).toHaveText(['1','0','0','1']);
  await page.locator('.verdict').screenshot({path:'test-results/report-ui/incomplete-' + info.project.name + '.png'});
});

test('rejects unsupported and malformed reports without showing a clear verdict', async ({page}) => {
  await page.route('**/bad.json', route => route.fulfill({json: {schemaVersion: 2}}));
  await page.goto('/?report=bad.json');
  await expect(page.getByRole('alert')).toContainText('Check incomplete');
  await expect(page.getByText('No side effects found')).toHaveCount(0);
  const malformed = plant();
  await page.route('**/malformed.json', route => route.fulfill({json:{
    ...malformed, findings: [{...malformed.findings[0], diffImage: '../outside.png'}]
  }}));
  await page.goto('/?report=malformed.json');
  await expect(page.getByRole('alert')).toContainText('Ripple v1 report format');
});
