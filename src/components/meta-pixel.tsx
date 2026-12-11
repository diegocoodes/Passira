'use client';

import Script from 'next/script';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { isMetaAccountLanding, isMetaCheckoutPage, isMetaPixelPage, META_PIXEL_ID } from '@/lib/meta-pixel';
import { flushMetaEvents, hasPendingMetaEvents, META_EVENT_QUEUED, META_EVENT_READY } from '@/lib/meta-events';
const bootstrap = `
!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];n.disablePushState=!0;t=b.createElement(e);t.async=!0;
t.nonce=b.currentScript?b.currentScript.nonce:'';
t.onload=function(){f.dispatchEvent(new Event('${META_EVENT_READY}'))};
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window,document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
fbq('set','autoConfig',false,'${META_PIXEL_ID}');
fbq('init','${META_PIXEL_ID}');
`;

export function MetaPixel({ nonce }: { nonce?: string }) {
  const pathname = usePathname();
  const publicPage = isMetaPixelPage(pathname);
  const [pendingLead, setPendingLead] = useState(false);
  const enabled = publicPage || isMetaCheckoutPage(pathname) || (pendingLead && isMetaAccountLanding(pathname));
  const lastPage = useRef<string | null>(null);
  const ready = useCallback(() => {
    // Wait for the SDK so a queued event cannot pick up a private URL after
    // navigation. History tracking is handled here, once per public page.
    setPendingLead(hasPendingMetaEvents('Lead'));
    if (!window.fbq?.callMethod) return;
    // trackSingle accepts subsequent public SPA views, while the broadcast
    // track command is deduplicated to one PageView per document by the SDK.
    if (publicPage && lastPage.current !== pathname && window.location.pathname.replace(/\/$/, '') === pathname.replace(/\/$/, '')) {
      window.fbq('trackSingle', META_PIXEL_ID, 'PageView');
      lastPage.current = pathname;
    }
    flushMetaEvents();
    setPendingLead(hasPendingMetaEvents('Lead'));
  }, [publicPage, pathname]);

  useEffect(() => {
    if (!publicPage) lastPage.current = null;
    ready();
    window.addEventListener(META_EVENT_READY, ready);
    window.addEventListener(META_EVENT_QUEUED, ready);
    return () => { window.removeEventListener(META_EVENT_READY, ready); window.removeEventListener(META_EVENT_QUEUED, ready); };
  }, [publicPage, ready]);

  if (!enabled) return null;
  return <>
    <Script id="passira-meta-pixel" nonce={nonce} strategy="afterInteractive" onReady={ready}>{bootstrap}</Script>
    {publicPage && <noscript><img height="1" width="1" style={{ display: 'none' }} alt="" src={`https://www.facebook.com/tr?id=${META_PIXEL_ID}&ev=PageView&noscript=1`} /></noscript>}
  </>;
}
