import { test, expect, type Page } from '@playwright/test';

const pixelId = '1464091732348995';
const sdkUrl = 'https://connect.facebook.net/en_US/fbevents.js';
test.use({ reducedMotion: 'reduce' });

async function mockPixel(page: Page) {
  const hits: URL[] = [];
  let loads = 0;
  await page.route(sdkUrl, async route => {
    loads++;
    await route.fulfill({ contentType: 'application/javascript', body: `
      var pixel, broadcastPageViewSent = false;
      window.__metaTestCalls = [];
      var call = function() {
        var args = Array.from(arguments);
        window.__metaTestCalls.push(args);
        if (args[0] === 'init') pixel = args[1];
        var broadcast = args[0] === 'track' && args[1] === 'PageView';
        var targeted = args[0] === 'trackSingle' && args[1] === pixel && args[2] === 'PageView';
        if (targeted || (broadcast && !broadcastPageViewSent)) {
          if (broadcast) broadcastPageViewSent = true;
          fetch('https://www.facebook.com/tr/?id=' + pixel + '&ev=PageView&dl=' + encodeURIComponent(location.href), { mode: 'no-cors' });
        }
      };
      window.fbq.callMethod = call;
      window.fbq.queue.forEach(function(args) { call.apply(null, Array.from(args)); });
      window.fbq.queue = [];
    ` });
  });
  await page.route(/^https:\/\/www\.facebook\.com\/tr\/?\?/, async route => {
    hits.push(new URL(route.request().url()));
    await route.fulfill({ status: 200, body: '' });
  });
  return { hits, loads: () => loads };
}

test('Meta Pixel initializes once and sends a single PageView for each public navigation under CSP', async ({ page }) => {
  const pixel = await mockPixel(page);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (/content security policy|refused to/i.test(message.text())) errors.push(message.text()); });
  const response = await page.goto('/');
  const policy = response!.headers()['content-security-policy'];
  expect(policy).toContain('https://connect.facebook.net');
  expect(policy).toContain('https://www.facebook.com');
  expect(policy).toContain("'strict-dynamic'");
  expect(policy).toContain("frame-ancestors 'none'");
  expect(policy).not.toContain("'unsafe-eval'");
  const nonce = policy.match(/'nonce-([^']+)'/)![1];
  await expect.poll(() => pixel.hits.length).toBe(1);
  expect(await page.locator('#passira-meta-pixel').evaluate(element => element.nonce)).toBe(nonce);
  expect(pixel.hits[0].searchParams.get('id')).toBe(pixelId);
  expect(pixel.hits[0].searchParams.get('ev')).toBe('PageView');
  await page.locator('a[href^="/produto/"]').first().click();
  await expect(page).toHaveURL(/\/produto\//);
  await expect.poll(() => pixel.hits.length).toBe(2);
  expect(new URL(pixel.hits[1].searchParams.get('dl')!).pathname).toContain('/produto/');
  await page.goBack();
  await expect.poll(() => pixel.hits.length).toBe(3);
  expect(pixel.loads()).toBe(1);
  await page.getByRole('link', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Entrar na minha conta', exact: true })).toBeVisible();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  expect(pixel.hits).toHaveLength(3);
  const calls = await page.evaluate(() => (window as unknown as { __metaTestCalls: unknown[][] }).__metaTestCalls);
  expect(calls.filter(call => call[0] === 'init')).toEqual([['init', pixelId]]);
  expect(calls.filter(call => call[0] === 'trackSingle')).toHaveLength(3);
  expect(calls).toContainEqual(['set', 'autoConfig', false, pixelId]);
  expect(errors).toEqual([]);
});

test('direct visits to administration, accounts and private tracking do not load Meta Pixel', async ({ page }) => {
  const pixel = await mockPixel(page);
  for (const path of ['/admin/entrar/', '/entrar/', '/criar-conta/', '/rastrear-pedido/', `/pedido/${'a'.repeat(48)}/`]) {
    await page.goto(path);
    expect(await page.locator('#passira-meta-pixel').count()).toBe(0);
    expect(await page.evaluate(() => typeof window.fbq)).toBe('undefined');
  }
  expect(pixel.loads()).toBe(0);
  expect(pixel.hits).toHaveLength(0);
});

test('an advertising blocker does not interrupt the storefront or product navigation', async ({ page }) => {
  await page.route(sdkUrl, route => route.abort('blockedbyclient'));
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.locator('#passira-meta-pixel')).toHaveCount(1);
  await page.locator('a[href^="/produto/"]').first().click();
  await expect(page).toHaveURL(/\/produto\//);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(errors).toEqual([]);
});

test('the noscript image sends PageView when JavaScript is disabled', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL: 'http://127.0.0.1:3100' });
  try {
    const page = await context.newPage();
    const pixel = await mockPixel(page);
    await page.goto('/');
    await expect.poll(() => pixel.hits.length).toBe(1);
    expect(pixel.hits[0].searchParams.get('id')).toBe(pixelId);
    expect(pixel.hits[0].searchParams.get('noscript')).toBe('1');
    expect(pixel.loads()).toBe(0);
    await page.goto('/admin/entrar/');
    expect(pixel.hits).toHaveLength(1);
  } finally { await context.close(); }
});
