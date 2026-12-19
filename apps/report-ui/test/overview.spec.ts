import {test, expect} from '@playwright/test';
import axe from 'axe-core';
import {createHash} from 'node:crypto';
import type {Page} from '@playwright/test';
import {readFileSync, mkdirSync, readdirSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import type {ReportV1} from '../src/report';

function plant(): ReportV1 {
  return JSON.parse(readFileSync('apps/report-ui/public/sample/report.json', 'utf8'));
}

test('evidence map, keyboard-operated slider, raw details and responsive capture', async ({page}, info) => {
  await page.goto('/?report=replay/report.json');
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
  await page.goto('/?report=replay/report.json');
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
  await page.route('https://api.github.com/**/pulls?**', route => route.fulfill({json: []}));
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
  await page.goto('/?report=replay/report.json');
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
  const discovery: string[] = [];
  await page.route('https://api.github.com/**', route => {
    discovery.push(route.request().url());
    return route.abort();
  });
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
  expect(discovery).toEqual([]);
});


const githubRepo = {full_name:'Sugavanesh12/ripple'};
const sum = (value: string | Buffer) => createHash('sha256').update(value).digest('hex');
const fixtureReport = readFileSync('apps/report-ui/public/replay/report.json');
const fixtureHead = JSON.parse(fixtureReport.toString()).trace.head;
const prBody = 'ripple-intent: /booking/step-2';

async function currentFixture(page: Page, {
  mode = 'current',
}: {mode?: 'current' | 'pending' | 'failed-run' | 'no-index' | 'legacy' | 'attempt' | 'edited' | 'stale-head' | 'stale-base' | 'checksum' | 'index-error' | 'github-error' | 'no-pr'} = {}) {
  const older = {number:17, state:'open', body:prBody, head:{sha:fixtureHead, ref:'older', repo:githubRepo},
    base:{sha:'b'.repeat(40), ref:'main', repo:githubRepo}};
  const current = {...older, number:21, head:{...older.head, ref:'newest'}};
  const fork = {...current, number:25, head:{...current.head, repo:{full_name:'fork/ripple'}}};
  const newestRun = {id:107, run_number:7, run_attempt:mode === 'attempt' ? 2 : 1,
    head_sha: fixtureHead, head_branch:'newest', head_repository:githubRepo,
    pull_requests:[{number:21}], status:mode === 'pending' ? 'in_progress' : 'completed', conclusion:mode === 'failed-run' ? 'failure' : 'success'};
  const olderRun = {...newestRun, id:106, run_number:6, status:'completed'};
  const files = Object.fromEntries(
    readdirSync('apps/report-ui/public/replay/assets').map(name =>
      ['assets/'+name, sum(readFileSync('apps/report-ui/public/replay/assets/'+name))]));
  files['report.json'] = mode === 'checksum' ? 'c'.repeat(64) : sum(fixtureReport);
  const entry = {pr:21, run:107, attempt:1, head:mode === 'stale-head' ? 'a'.repeat(40) : fixtureHead,
    base:mode === 'stale-base' ? 'a'.repeat(40) : older.base.sha,
    bodyDigest:sum(mode === 'edited' ? prBody + ' old' : prBody), files};
  const requested: string[] = [];
  await page.route('https://api.github.com/**', route => {
    const url = new URL(route.request().url());
    requested.push(url.pathname);
    if (mode === 'github-error') return route.fulfill({status:403});
    if (url.pathname.endsWith('/pulls')) return route.fulfill({json:mode === 'no-pr' ? [fork] : [fork,current,older]});
    if (url.searchParams.get('branch') !== 'newest') throw Error('Selected a different PR');
    return route.fulfill({json:{total_count:2, workflow_runs:[olderRun,newestRun]}});
  });
  await page.route('**/reports/index.json', route => {
    if (mode === 'no-index') return route.fulfill({status:404});
    if (mode === 'index-error') return route.fulfill({json:{bad:true}});
    const published = mode === 'legacy' ? {pr:21, run:107, files} : entry;
    return route.fulfill({json:[{...entry,pr:17,run:106},published]});
  });
  await page.route('**/reports/pr-21/**', route => {
    const url = new URL(route.request().url());
    const file = url.pathname.slice('/reports/pr-21/'.length);
    requested.push(file);
    return route.fulfill({path:join('apps/report-ui/public/replay', file)});
  });
  return requested;
}

test('defaults to evidence for the newest qualifying PR and identifies what was checked', async ({page}) => {
  await currentFixture(page);
  await page.goto('/');
  await expect(page.getByText('PR #21 · verified at load')).toBeVisible();
  await expect(page.locator('.card')).toHaveCount(4);
  await expect(page.locator('.card img').first()).toHaveAttribute('src', /pr-21\/assets\/.*\?evidence=[a-f0-9]{64}$/);
  await expect(page.getByRole('link',{name:'Open the sample report'})).toHaveAttribute('href','?report=replay/report.json');
});

for (const [mode, message] of [
  ['no-pr','No qualifying open pull requests.'],
  ['pending','Waiting for Ripple to finish checking PR #21.'],
  ['failed-run','The latest Ripple run for PR #21 did not succeed.'],
  ['no-index','Waiting for current evidence for PR #21 to be published.'],
  ['legacy','Waiting for current evidence for PR #21 to be published.'],
  ['attempt','Waiting for current evidence for PR #21 to be published.'],
  ['edited','Waiting for current evidence for PR #21 to be published.'],
  ['stale-head','Waiting for current evidence for PR #21 to be published.'],
  ['stale-base','Waiting for current evidence for PR #21 to be published.'],
  ['index-error','The published evidence index is invalid.'],
  ['github-error','GitHub could not verify current PR evidence'],
  ['checksum','The published report does not match its evidence index.'],
] as const) {
  test('keeps stale or unavailable evidence out of the default view: '+mode, async ({page}) => {
    const requested = await currentFixture(page, {mode});
    await page.goto('/');
    await expect(page.getByText(message, {exact:false})).toBeVisible();
    await expect(page.locator('.card')).toHaveCount(0);
    await expect(page.getByText('Planted-bug sample')).toHaveCount(0);
    if (mode !== 'checksum') expect(requested).not.toContain('report.json');
  });
}
