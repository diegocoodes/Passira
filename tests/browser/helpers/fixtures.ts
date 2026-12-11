import { test as base } from '@playwright/test';
export * from '@playwright/test';

// Every browser context blocks real advertising traffic. Pixel-specific tests
// override these context routes with their page-scoped SDK and beacon mocks.
export const test = base.extend<{}, { isolateMeta: void }>({
  isolateMeta: [async ({ browser }, use) => {
    const createContext = browser.newContext.bind(browser);
    browser.newContext = async (...args: Parameters<typeof createContext>) => {
      const context = await createContext(...args);
      await context.route(/^https:\/\/(?:connect\.facebook\.net|www\.facebook\.com)\//, route => route.abort('blockedbyclient'));
      return context;
    };
    try { await use(); } finally { browser.newContext = createContext; }
  }, { scope: 'worker', auto: true }],
});
