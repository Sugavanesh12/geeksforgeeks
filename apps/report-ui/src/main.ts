import { Component, signal } from '@angular/core';
import {screenCards} from './screens';
import {JsonPipe} from '@angular/common';
import { bootstrapApplication } from '@angular/platform-browser';
import {overview, type ReportV1} from './report';
import {folderReport, hostedReport, type ReportSource} from './load-report';
import {visualEvidenceIds} from '../../../packages/contracts/src/report-summary.ts';

@Component({
  imports: [JsonPipe],
  selector: 'ripple-overview',
  templateUrl: './overview.html',
})
class Overview {
  readonly mainAnchor = location.pathname + location.search + '#main';
  readonly data = signal<{ report: ReportV1; view: ReturnType<typeof overview>; source: ReportSource; cards: ReturnType<typeof screenCards> } | null>(null);
  readonly error = signal('');
  readonly opened = signal('');
  readonly sourceIndex = signal(0);
  openScreen(url: string, focus = false) {
    this.opened.set(this.opened() === url && !focus ? '' : url);
    if (focus) document.getElementById('screen-' + url)?.focus();
  }
  readonly isPossible = (card: ReturnType<typeof screenCards>[number]) => card.possible;
  readonly isUnchecked = (card: ReturnType<typeof screenCards>[number]) => !!card.reason;
  readonly hasChanges = (card: ReturnType<typeof screenCards>[number]) => !!card.records.length;
  linked(targets: {url:string}[] | undefined, url:string) {
    return targets?.some(t => t.url === url);
  }
  linkedFiles(targets: ReturnType<typeof overview>['sources'][number]['targets']) {
    return [...new Set(targets.flatMap(t => t.paths.flatMap(p => p.edges.filter(e =>
      e.via !== 'route' && !e.to.includes('#') && e.to !== p.changedFile).map(e => e.to))))];
  }
  readonly channels = [
    {key:'requests', label:'API requests'}, {key:'consoleErrors', label:'Console errors'},
    {key:'violations', label:'Accessibility violations'}
  ] as const;
  filename(path: string) { return path.split('#')[0].split('/').pop(); }
  readonly sample = signal(!new URLSearchParams(location.search).has('report'));
  readonly busy = signal(true);
  readonly signals = {visual: 'Screenshot', request: 'API request', console: 'Console error', axe: 'Accessibility', route: 'Route'};
  constructor() {
    const path = new URLSearchParams(location.search).get('report') ?? 'replay/report.json';
    void this.open(() => hostedReport(new URL(path, document.baseURI)), this.sample());
  }

  selectFolder(input: HTMLInputElement) {
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (files.length) void this.open(() => folderReport(files), false);
  }

  private async open(load: () => Promise<ReportSource>, sample: boolean) {
    this.busy.set(true);
    this.error.set('');
    let pending: ReportSource | undefined;
    try {
      const source = pending = await load();
      const report = source.report;
      const view = overview(report, await visualEvidenceIds(report, source.read));
      this.data()?.source.close();
      this.opened.set('');
      this.sourceIndex.set(0);
      this.data.set({report, view, source, cards:screenCards(report, view)});
      this.sample.set(sample);
      pending = undefined;
    } catch (e) {
      this.error.set(e instanceof SyntaxError ? 'The report file contains invalid JSON.' :
        e instanceof Error ? e.message : 'The report could not be loaded.');
    } finally {
      pending?.close();
      this.busy.set(false);
    }
  }
}
bootstrapApplication(Overview).catch(console.error);
