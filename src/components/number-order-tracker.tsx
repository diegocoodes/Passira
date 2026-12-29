'use client';
import Link from 'next/link';
import {useRouter,useSearchParams} from 'next/navigation';
import {useEffect,useState} from 'react';
import {ArrowLeft,Clock3,PackageSearch,Search} from 'lucide-react';
import type {PublicOrderTracking} from '@/data/types';
import {statusLabels} from '@/lib/order-status';
import store from '@/data/store.json';
import {BrandLogo} from './brand-logo';
import {OrderProgress,orderStatusMessage} from './order-progress';
import {useOrderPolling} from './use-order-polling';

export function NumberOrderTracker(){
  const params=useSearchParams(),router=useRouter(),value=params.get('numero')||'';
  const number=/^\d{1,10}$/.test(value)&&Number(value)>0&&Number(value)<=2147483647?Number(value):null;
  const [input,setInput]=useState(value),[error,setError]=useState('');
  const {data:order,error:pollingError,loading}=useOrderPolling<PublicOrderTracking>(number?`/api/orders/number/${number}/`:null);
  useEffect(()=>{setInput(value);setError(value&&!number?'Informe um número de pedido válido.':'');},[value,number]);
  const terminal=order&&['completed','cancelled'].includes(order.status);
  return <div className="tracking-page"><header className="site-header"><div className="header-inner"><Link href="/" className="brand" aria-label="Passira, início"><BrandLogo/></Link><Link href="/#cardapio" className="checkout-back"><ArrowLeft size={18}/>Voltar ao cardápio</Link></div></header><main className="tracking-container">
    <section className="tracking-lookup" aria-labelledby="tracking-title"><div className="tracking-lookup-icon"><PackageSearch size={29}/></div><p className="eyebrow">DA COZINHA ATÉ VOCÊ</p><h1 id="tracking-title">Rastrear pedido</h1><p>Digite o número recebido na confirmação para acompanhar cada etapa.</p>
      <form onSubmit={event=>{event.preventDefault();const normalized=input.trim().replace(/^#\s*/,''),parsed=Number(normalized);if(!/^\d{1,10}$/.test(normalized)||!Number.isInteger(parsed)||parsed<1||parsed>2147483647){setError('Informe um número de pedido válido.');return;}setError('');router.replace(`/rastrear-pedido/?numero=${parsed}`,{scroll:false});}}><label className="field"><span>Número do pedido</span><input inputMode="numeric" autoComplete="off" maxLength={12} placeholder="Ex.: 2" value={input} onChange={e=>setInput(e.target.value)} required/></label><button className="button primary" disabled={loading}><Search size={18}/>{loading?'Buscando…':'Rastrear pedido'}</button></form>
    </section>
    {(error||pollingError)&&<div className="admin-alert" role="alert">{error||pollingError}</div>}{loading&&<p className="admin-empty" role="status">Buscando seu pedido…</p>}
    {order&&<section className="tracking-result" aria-label={`Acompanhamento do pedido ${order.id}`}><div className="tracking-heading"><h2>Pedido {order.id}</h2><span className={`order-status status-${order.status}`} role="status">{statusLabels[order.status]}</span><p>{orderStatusMessage(order.status,order.fulfillment)}</p></div>
      <p>Última atualização: {order.updatedAt?new Date(order.updatedAt).toLocaleString('pt-BR',{timeZone:'America/Recife'}):'Não registrada'}</p>
      {order.estimatedAt&&!terminal&&<p>Previsão informada: {new Date(order.estimatedAt).toLocaleTimeString('pt-BR',{timeZone:'America/Recife',hour:'2-digit',minute:'2-digit'})}. O prazo pode mudar durante o atendimento.</p>}
      <OrderProgress status={order.status} fulfillment={order.fulfillment} events={order.events}/><p className="tracking-refresh"><Clock3 size={16}/>{terminal?'Acompanhamento finalizado.':'Atualização automática a cada 15 segundos.'}</p><a className="text-button" href={'https://wa.me/55'+store.whatsapp}>Falar com o restaurante</a>
    </section>}
  </main></div>;
}
