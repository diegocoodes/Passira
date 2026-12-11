import type { Page } from '@playwright/test';

export const pixelId = '1464091732348995';
export const sdkUrl = 'https://connect.facebook.net/en_US/fbevents.js';

export async function mockMetaPixel(page: Page, sdkReady: Promise<void> = Promise.resolve()) {
  const hits: URL[] = [];
  let loads = 0;
  await page.route(sdkUrl, async route => {
    loads++;
    await sdkReady;
    await route.fulfill({ contentType: 'application/javascript', body: `
      var pixel, broadcastPageViewSent = false;
      window.__metaTestCalls = [];
      var call = function() {
        var args = Array.from(arguments);
        window.__metaTestCalls.push(args);
        if (args[0] === 'init') pixel = args[1];
        var broadcast = args[0] === 'track';
        var targeted = args[0] === 'trackSingle' && args[1] === pixel;
        var event = targeted ? args[2] : args[1];
        if ((targeted || broadcast) && (event !== 'PageView' || targeted || !broadcastPageViewSent)) {
          if (broadcast && event === 'PageView') broadcastPageViewSent = true;
          var data = (targeted ? args[3] : args[2]) || {};
          var options = (targeted ? args[4] : args[3]) || {};
          fetch('https://www.facebook.com/tr/?id=' + pixel + '&ev=' + event + '&dl=' + encodeURIComponent(location.href) + '&cd=' + encodeURIComponent(JSON.stringify(data)) + '&eid=' + encodeURIComponent(options.eventID || ''), { mode: 'no-cors' });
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
  return {
    hits, loads: () => loads,
    events: (name: string) => hits.filter(hit => hit.searchParams.get('ev') === name),
    pageViews: () => hits.filter(hit => hit.searchParams.get('ev') === 'PageView'),
  };
}
