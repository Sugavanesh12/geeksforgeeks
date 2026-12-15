import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import {overview, type ReportV1} from './report';
import {folderReport, hostedReport, type ReportSource} from './load-report';
import {visualEvidenceIds} from '../../../packages/contracts/src/report-summary.ts';

@Component({
  selector: 'ripple-overview',
  templateUrl: './overview.html',
})
class Overview {
  readonly mainAnchor = location.pathname + location.search + '#main';
  readonly data = signal<{ report: ReportV1; view: ReturnType<typeof overview>; source: ReportSource } | null>(null);
  readonly error = signal('');
  readonly selectedGroup = signal<ReturnType<typeof overview>['groups'][number] | undefined>(undefined);
  filename(path: string) { return path.split('#')[0].split('/').pop(); }
  readonly sample = signal(!new URLSearchParams(location.search).has('report'));
  readonly busy = signal(true);
  readonly signals = {visual: 'Screenshot', request: 'API request', console: 'Console error', axe: 'Accessibility', route: 'Route'};
  readonly relations: Record<string, string> = {
    import: 'Imported by', inject: 'Injected into', style: 'Style used by',
    template: 'Template used by', lazy: 'Lazy-loaded by', route: 'Route'
  };
  constructor() {
    const path = new URLSearchParams(location.search).get('report') ?? 'shared-state/report.json';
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
      this.selectedGroup.set(view.groups[0]);
      this.data.set({report, view, source});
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
