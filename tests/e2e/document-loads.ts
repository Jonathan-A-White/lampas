// tests/e2e/document-loads.ts: how a spec counts reloads. Playwright's 'framenavigated' also fires for history.pushState and replaceState, which the app does of its own accord
// (History gives the address's entry its stop's id, src/history/recorder.ts), so a count of it is one too many or a false sign of a reload (mw-fi2wq9i.20).
import type { Page } from '@playwright/test';

/** Each document the page's own window has asked for from now on: a reload or a move to a new document, never a change of address alone. The array grows as they are asked for. */
export function documentLoads(page: Page): string[] {
  const loads: string[] = [];
  page.on('request', (request) => request.isNavigationRequest() && request.frame() === page.mainFrame() && loads.push(request.url()));
  return loads;
}
