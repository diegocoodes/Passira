'use client';

import Script from 'next/script';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef } from 'react';
import { isMetaPixelPage, META_PIXEL_ID } from '@/lib/meta-pixel';

type Pixel = ((command: string, ...parameters: unknown[]) => void) & {
  callMethod?: (...parameters: unknown[]) => void;
};
declare global { interface Window { fbq?: Pixel } }

const readyEvent = 'passira:meta-pixel-ready';
const bootstrap = `
!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];n.disablePushState=!0;t=b.createElement(e);t.async=!0;
t.nonce=b.currentScript?b.currentScript.nonce:'';
t.onload=function(){f.dispatchEvent(new Event('${readyEvent}'))};
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window,document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
fbq('set','autoConfig',false,'${META_PIXEL_ID}');
fbq('init','${META_PIXEL_ID}');
`;

export function MetaPixel({ nonce }: { nonce?: string }) {
  const pathname = usePathname();
  const enabled = isMetaPixelPage(pathname);
  const lastPage = useRef<string | null>(null);
  const pageView = useCallback(() => {
    // Wait for the SDK so a queued event cannot pick up a private URL after
    // navigation. History tracking is handled here, once per public page.
    if (!enabled || !window.fbq?.callMethod || lastPage.current === pathname
      || window.location.pathname.replace(/\/$/, '') !== pathname.replace(/\/$/, '')) return;
    // trackSingle accepts subsequent public SPA views, while the broadcast
    // track command is deduplicated to one PageView per document by the SDK.
    window.fbq('trackSingle', META_PIXEL_ID, 'PageView');
    lastPage.current = pathname;
  }, [enabled, pathname]);

  useEffect(() => {
    if (!enabled) { lastPage.current = null; return; }
    pageView();
    window.addEventListener(readyEvent, pageView);
    return () => window.removeEventListener(readyEvent, pageView);
  }, [enabled, pageView]);

  if (!enabled) return null;
  return <>
    <Script id="passira-meta-pixel" nonce={nonce} strategy="afterInteractive" onReady={pageView}>{bootstrap}</Script>
    <noscript><img height="1" width="1" style={{ display: 'none' }} alt="" src={`https://www.facebook.com/tr?id=${META_PIXEL_ID}&ev=PageView&noscript=1`} /></noscript>
  </>;
}
