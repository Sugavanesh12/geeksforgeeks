import {test, expect} from '@playwright/test';
import axe from 'axe-core';
import {readFileSync, mkdirSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import type {ReportV1} from '../src/report';

function plant(): ReportV1 {
  return JSON.parse(readFileSync('apps/report-ui/public/sample/report.json', 'utf8'));
}

test('evidence map, keyboard-operated slider, raw details and responsive capture', async ({page}, info) => {
  await page.goto('/');
  await expect(page.getByRole('heading', {name: '2 screens have possible side effects'})).toBeVisible();
  await expect(page.locator('.card')).toHaveCount(4);
  await expect(page.locator('.source')).toContainText('booking-state.ts');
  await expect(page.locator('.patch .plus')).toContainText('10');
  await expect(page.locator('.summary').last()).toContainText('Total due: £120 → £130');
  await expect(page.locator('.summary .amber')).toHaveCount(2);
  await expect(page.getByText('Screen files that use it')).toBeVisible();
  await expect(page.locator('.card img')).toHaveCount(8);
  for (const img of await page.locator('.card img').all()) await img.evaluate(async e => (e as HTMLImageElement).decode());
  const screenshot = (name:string) => page.screenshot({path:'test-results/report-ui/' + info.project.name + '-' + name + '.png',fullPage:true});
  await screenshot('side-effect');
  await page.getByRole('button', {name:/^Review \/booking/}).click();
  await expect(page.locator('.summary').first()).toBeFocused();
  const slider = page.getByRole('slider');
  await slider.focus();
  await page.keyboard.press('ArrowRight');
  await expect(slider).toHaveValue('51');
  await expect(page.locator('.overlay')).toHaveCSS('clip-path','inset(0px 0px 0px 51%)');
  for (const label of ['API requests','Console errors','Accessibility violations','Code path']) {
    await page.getByText(label,{exact:true}).click();
  }
  await expect(page.locator('.evidence')).toContainText('/api/trips');
  await expect(page.locator('.evidence')).toContainText('None recorded');
  await expect(page.locator('.evidence')).toContainText('booking-state.ts');
  await page.addScriptTag({content:axe.source});
  const issues = await page.evaluate(async () => (await (window as unknown as {axe:typeof axe}).axe.run(document,
    {runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']})).violations.map(v=>[v.id,v.nodes.map(n=>n.target)]));
  expect(issues).toEqual([]);
  await page.getByText('Show technical details').click();
  await expect(page.getByRole('link',{name:/View raw report/})).toBeVisible();
  if (info.project.name === 'mobile') await page.setViewportSize({width:320,height:700});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('archived incomplete report gives the reason and fallback for missing code', async ({page}, info) => {
  await page.goto('/?report=sample/report.json');
  await expect(page.locator('.hero h2')).toContainText('Check incomplete');
  await expect(page.locator('.verdict')).toContainText('£120');
  await expect(page.getByText('Code lines not available for this report')).toBeVisible();
  await page.screenshot({path:'test-results/report-ui/'+info.project.name+'-incomplete.png',fullPage:true});
  await page.locator('.summary').click();
  await expect(page.locator('.evidence .alert')).toContainText('Not checked');
});

test('clear verdict requires full coverage and renders diff text literally', async ({page},info) => {
  const report = JSON.parse(readFileSync('apps/report-ui/public/replay/report.json','utf8'));
  report.findings = [];
  report.verdict = 'clear';
  report.trace.changedFiles[0].patch.text = '+<b id="raw-patch">literal diff</b>';
  await page.route('**/replay/report.json',route=>route.fulfill({json:report}));
  await page.goto('/');
  await expect(page.getByRole('heading',{name:'All clear'})).toBeVisible();
  await expect(page.locator('.patch')).toContainText('<b id="raw-patch">');
  await expect(page.locator('#raw-patch')).toHaveCount(0);
  report.captures.head.coverage[0].status='not checked';
  await page.reload();
  await expect(page.locator('.hero h2')).toContainText('Check incomplete');
  await expect(page.getByRole('heading',{name:'All clear'})).toHaveCount(0);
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

test('opens the extracted planted report offline and preserves all raw records', async ({page, context}) => {
  const folder = resolve(process.env.RIPPLE_IMPORT_FOLDER ?? 'apps/report-ui/public/shared-state');
  await page.goto('/');
  const button = page.getByRole('button', {name:'Open report'});
  await expect(button).toBeEnabled();
  await expect(button).toHaveAccessibleDescription('Extract the report ZIP, then select its folder.');
  await context.setOffline(true);
  const chooser = page.waitForEvent('filechooser');
  await button.click();
  await (await chooser).setFiles(folder);
  await expect(page.getByText('Planted-bug sample')).toHaveCount(0);
  await page.getByText('Show technical details').click();
  await expect(page.locator('.technical')).toContainText('6 changes');
  await expect(page.locator('.card')).toHaveCount(4);
  await expect(page.locator('.coverage b')).toHaveText(['4','4','0','0']);
  const raw = page.getByRole('link', {name:'View raw report (9 findings)'});
  await expect(raw).toHaveAttribute('href', /^blob:/);
  const report = await raw.evaluate(async a => (await fetch((a as HTMLAnchorElement).href)).json());
  await expect(page.locator('.technical')).toContainText(report.trace.head.slice(0,7));
  for (const img of await page.getByRole('img').all()) {
    await expect(img).toHaveAttribute('src', /^blob:/);
    await expect.poll(() => img.evaluate(el => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  }
});

test('invalid folder selections explain the error and preserve the current report', async ({page}, info) => {
  const dir = info.outputPath('folder');
  mkdirSync(dir, {recursive:true});
  writeFileSync(join(dir, 'readme.txt'), '');
  await page.goto('/');
  await expect(page.getByRole('button', {name:'Open report'})).toBeEnabled();
  const pick = async (reason: string) => {
    await page.locator('input[type=file]').setInputFiles(dir);
    await expect(page.getByRole('alert')).toContainText(reason);
    await expect(page.getByText('Planted-bug sample')).toBeVisible();
  };
  await pick('No report.json');
  const json = join(dir, 'report.json');
  writeFileSync(json, '{');
  await pick('invalid JSON');
  writeFileSync(json, '{}');
  await pick('Ripple v1 report format');
  const report = plant();
  writeFileSync(json, JSON.stringify(report));
  await pick('Missing image');
  report.captures.base.checkpoints.length = 0;
  report.captures.head.checkpoints.length = 0;
  report.findings[0].baseEvidence = '../outside.png';
  writeFileSync(json, JSON.stringify(report));
  await pick('unsafe image path');
  mkdirSync(join(dir, 'another'));
  writeFileSync(join(dir, 'another/report.json'), '{}');
  await pick('Multiple reports');
});


test('a direct PR report link opens evidence and resolves assets under the same PR', async ({page}) => {
  await page.route('**/reports/pr-7/**', async route => {
    const path = new URL(route.request().url()).pathname.slice('/reports/pr-7/'.length);
    await route.fulfill({path: join('apps/report-ui/public/replay', path)});
  });
  await page.goto('/?report=reports/pr-7/report.json');
  await expect(page.getByRole('heading', {name:'2 screens have possible side effects'})).toBeVisible();
  await expect(page.getByText('Planted-bug sample')).toHaveCount(0);
  const image = page.locator('.card img').first();
  await expect(image).toHaveAttribute('src', /\/reports\/pr-7\/assets\//);
  await expect.poll(() => image.evaluate(el => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await page.locator('.summary').first().click();
  await expect(page.getByRole('slider')).toBeVisible();
});
