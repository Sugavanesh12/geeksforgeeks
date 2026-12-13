import type { Page } from 'playwright';
import type { trace } from '../../tracer/src/trace.ts';

export type Trace = ReturnType<typeof trace>;
export type Side = 'base' | 'head';
export type Flow = {
  checkpoints: readonly string[];
  run(page: Page, checkpoint: (page: Page, id: string) => Promise<void>): Promise<void>;
};
export type FlowRegistry = Record<string, Flow>;
export type Checkpoint = {
  route: string; id: string; screenshot: string;
  requests: { method: string; pathAndQuery: string; body: string | null; count: number }[];
  consoleErrors: { message: string; count: number }[];
  violations: { rule: string; target: string }[];
};
export type Coverage = { route: string; status: 'passed' | 'not checked' | 'error'; required: string[] };
export type Capture = {
  revision: string; side: Side; status: 'complete' | 'incomplete';
  coverage: Coverage[]; checkpoints: Checkpoint[];
  errors: { route: string | null; checkpoint: string | null; message: string; nextAction: string }[];
};
