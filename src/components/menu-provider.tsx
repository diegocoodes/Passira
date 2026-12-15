'use client';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { usePathname } from 'next/navigation';
import { indexCatalog, initialCatalog } from '@/data/menu';
import type { Catalog } from '@/data/types';
import type { StoreStatus } from '@/lib/automation';
import { createMenu } from '@/lib/menu';

function prepare(catalog: Catalog, bestSellerIds: string[] = [],storeStatus?:StoreStatus) { return { storeStatus, businessHours:catalog.businessHours, ...indexCatalog(catalog), ...createMenu(catalog), bestSellerIds }; }
const MenuContext = createContext(prepare(initialCatalog));
export function MenuProvider({ initial, children }: { initial: Catalog; children: React.ReactNode }) {
  const [catalog, setCatalog] = useState(initial);
  const [bestSellerIds, setBestSellerIds] = useState<string[]>([]);
  const pathname = usePathname();
  const [storeStatus,setStoreStatus]=useState<StoreStatus>();
  useEffect(()=>{const controller=new AbortController();let timer:number;const refresh=async()=>{try{const response=await fetch('/api/store/status/',{cache:'no-store',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(10000)])});if(response.ok&&!controller.signal.aborted)setStoreStatus(await response.json());}catch{}finally{if(!controller.signal.aborted)timer=window.setTimeout(refresh,15000);}};void refresh();return()=>{controller.abort();window.clearTimeout(timer);};},[]);
  useEffect(() => {
    const controller = new AbortController();
    const refresh = () => fetch('/api/menu/', { cache: 'no-store', signal: controller.signal }).then(response => response.ok ? response.json() : null).then(data => { if (data) setCatalog(previous => JSON.stringify(previous) === JSON.stringify(data) ? previous : data); }).catch(() => {});
    refresh();
    const interval = window.setInterval(refresh, 30000);
    window.addEventListener('focus', refresh);
    return () => { controller.abort(); window.clearInterval(interval); window.removeEventListener('focus', refresh); };
  }, [pathname]);
  useEffect(() => {
    if (pathname.startsWith('/admin')) return;
    const controller = new AbortController();
    const refresh = () => fetch('/api/menu/highlights/', { cache: 'no-store', signal: controller.signal }).then(response => response.ok ? response.json() : null).then(data => {
      if (Array.isArray(data?.productIds) && data.productIds.every((id: unknown) => typeof id === 'string')) setBestSellerIds(data.productIds);
    }).catch(() => {});
    refresh();
    const interval = window.setInterval(refresh, 60000);
    window.addEventListener('focus', refresh);
    return () => { controller.abort(); window.clearInterval(interval); window.removeEventListener('focus', refresh); };
  }, [pathname]);
  const value = useMemo(() => prepare(catalog, bestSellerIds,storeStatus), [catalog, bestSellerIds,storeStatus]);
  return <MenuContext.Provider value={value}>{storeStatus&&!storeStatus.open&&<div className="store-admission-notice" role="status"><strong>{storeStatus.paused?'Pedidos pausados':'Atendimento indisponível'}</strong><p>{storeStatus.message}</p></div>}{children}</MenuContext.Provider>;
}
export function MenuScope({catalog,children}:{catalog:Catalog;children:React.ReactNode}){const value=useMemo(()=>prepare(catalog),[catalog]);return <MenuContext.Provider value={value}>{children}</MenuContext.Provider>;}
export const useMenu = () => useContext(MenuContext);
