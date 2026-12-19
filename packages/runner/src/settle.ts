import type { Page, Request } from 'playwright';

declare global {
  interface Window {
    rippleRender?: { version: number; checkpoint?: string; url?: string; sampled?: number; frames?: number };
  }
}

export function installRenderTracking() {
  const state = { version: 0 };
  window.rippleRender = state;
  new MutationObserver(() => state.version++).observe(document, {
    attributes: true, characterData: true, childList: true, subtree: true,
  });
}

export function trackPageActivity(page: Page) {
  const pending = new Set<Request>();
  let revision = 0;
  let checkpoint = 0;
  let idle: (() => void) | undefined;

  page.on('request', request => {
    pending.add(request);
    revision++;
  });
  function finish(request: Request) {
    if (pending.delete(request) && !pending.size) idle?.();
  }
  page.on('requestfinished', finish);
  page.on('requestfailed', finish);
  page.on('framenavigated', frame => {
    if (frame === page.mainFrame()) revision++;
  });

  async function waitForNetwork(timeout: number) {
    if (!pending.size) return;
    await new Promise<void>((resolve, reject) => {
      const deadline = setTimeout(() => reject(Error('Network requests did not settle')), timeout);
      idle = () => { clearTimeout(deadline); resolve(); };
    }).finally(() => { idle = undefined; });
  }

  return {
    revision: () => revision,
    async settle(timeout = 10000) {
      const deadline = performance.now() + timeout;
      function remaining() {
        const time = Math.ceil(deadline - performance.now());
        if (time <= 0) throw Error('Page did not settle before capture');
        return time;
      }
      for (;;) {
        await waitForNetwork(remaining());
        if (pending.size) continue;
        const version = revision;
        const handle = await page.waitForFunction(token => {
          const state = window.rippleRender;
          if (!state || document.readyState !== 'complete' || document.fonts.status !== 'loaded') return false;
          if (state.checkpoint !== token || state.sampled !== state.version || state.url !== location.href) {
            state.checkpoint = token;
            state.sampled = state.version;
            state.url = location.href;
            state.frames = 0;
            return false;
          }
          state.frames = (state.frames ?? 0) + 1;
          return state.frames >= 3;
        }, String(++checkpoint), { polling: 'raf', timeout: remaining() });
        await handle.dispose();
        if (!pending.size && version === revision) return version;
      }
    },
  };
}
