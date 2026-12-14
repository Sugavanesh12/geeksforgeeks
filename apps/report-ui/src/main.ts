import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import {assetUrl, overview, type ReportV1} from './report';
import {loadReport, visualEvidenceIds} from './load-report';

@Component({
  selector: 'ripple-overview',
  templateUrl: './overview.html',
})
class Overview {
  readonly mainAnchor = location.pathname + location.search + '#main';
  readonly data = signal<{ report: ReportV1; view: ReturnType<typeof overview>; url: URL } | null>(null);
  readonly error = signal('');
  readonly selectedGroup = signal<ReturnType<typeof overview>['groups'][number] | undefined>(undefined);
  filename(path: string) { return path.split('#')[0].split('/').pop(); }
  readonly sample = !new URLSearchParams(location.search).has('report');
  readonly signals = {visual: 'Screenshot', request: 'API request', console: 'Console error', axe: 'Accessibility', route: 'Route'};
  readonly relations: Record<string, string> = {
    import: 'Imported by', inject: 'Injected into', style: 'Style used by',
    template: 'Template used by', lazy: 'Lazy-loaded by', route: 'Route'
  };
  readonly assetUrl = assetUrl;

  constructor() { void this.open(); }

  private async open() {
    try {
      const source = new URLSearchParams(location.search).get('report') ?? 'shared-state/report.json';
      const url = new URL(source, document.baseURI);
      const report = await loadReport(url);
      const view = overview(report, await visualEvidenceIds(report, url));
      this.selectedGroup.set(view.groups[0]);
      this.data.set({ report, view, url });
    } catch (e) {
      this.error.set(e instanceof SyntaxError ? 'The report file contains invalid JSON.' :
        e instanceof Error ? e.message : 'The report could not be loaded.');
    }
  }
}
bootstrapApplication(Overview).catch(console.error);
