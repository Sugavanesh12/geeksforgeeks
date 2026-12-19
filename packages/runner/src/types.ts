import type { Page } from 'playwright';
import type { trace } from '../../tracer/src/trace.ts';

export type Trace = ReturnType<typeof trace>;
export type Side = 'base' | 'head';
export type Bounds = {x: number; y: number; width: number; height: number};
export type Observation = { label: string; value: string; bounds: Bounds; labelBounds?: Bounds };
export type Flow = {
  observe?(page: Page, id: string): Promise<Observation | undefined>;
  checkpoints: readonly string[];
  run(page: Page, checkpoint: (page: Page, id: string, observation?: Observation) => Promise<void>): Promise<void>;
};
export type FlowRegistry = Record<string, Flow>;
export type Checkpoint = {
  route: string; flowRoute?: string; id: string; screenshot: string;
  observation?: Observation;
  requests: { route?: string; method: string; pathAndQuery: string; body: string | null; count: number }[];
  consoleErrors: { route?: string; message: string; count: number }[];
  violations: { rule: string; target: string }[];
};
export type Coverage = { route: string; status: 'passed' | 'not checked' | 'error'; required: string[] };
export type Capture = {
  revision: string; side: Side; status: 'complete' | 'incomplete';
  coverage: Coverage[]; checkpoints: Checkpoint[];
  errors: { route: string | null; checkpoint: string | null; message: string; nextAction: string }[];
};
