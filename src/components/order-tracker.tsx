'use client';
import Link from 'next/link';
import {useState} from 'react';
import {ArrowLeft,Clipboard,Clock3,ShoppingBag} from 'lucide-react';
import type {Order,OrderStatus} from '@/data/types';
import {statusLabels} from '@/lib/order-status';
import {brl} from '@/lib/format';
import store from '@/data/store.json';
import {AccountLink} from './account-link';
import {BrandLogo} from './brand-logo';
import {OrderProgress,orderStatusMessage} from './order-progress';
import {useOrderPolling} from './use-order-polling';

export function OrderTracker({token,orderNumber}:{token?:string;orderNumber?:number}){
  const {data:order,error:pollingError}=useOrderPolling<Order>(orderNumber?`/api/account/orders/${orderNumber}/`:token?`/api/orders/${token}/`:null,orderNumber?`/minha-conta/pedidos/${orderNumber}/`:undefined);
  const [error,setError]=useState(''),[copied,setCopied]=useState(false);
  const status=order?.status as OrderStatus,terminal=['completed','cancelled'].includes(status);
  return <div className="tracking-page"><header className="site-header"><div className="header-inner"><Link href="/" className="brand" aria-label="Passira, início"><BrandLogo/></Link><div className="account-header-actions"><Link href={orderNumber?'/minha-conta/':'/#cardapio'} className="checkout-back"><ArrowLeft size={18}/>{orderNumber?'Meus pedidos':'Voltar ao cardápio'}</Link><AccountLink/></div></div></header><main className="tracking-container">
    {(error||pollingError)&&<div className="admin-alert" role="alert">{error||pollingError}</div>}
    {!order?!(error||pollingError)&&<p className="admin-empty" role="status">Buscando seu pedido…</p>:<>
      <section className="tracking-heading"><p className="eyebrow">SEU PEDIDO NA PASSIRA</p><h1>Pedido {order.id}</h1><span className={`order-status status-${status}`} role="status">{statusLabels[status]}</span><p>{orderStatusMessage(status,order.fulfillment)}</p></section>
      <p>Última atualização: {order.updatedAt?new Date(order.updatedAt).toLocaleString('pt-BR',{timeZone:'America/Recife'}):'Não registrada'}</p>
      {order.estimatedAt&&!terminal&&<p>Previsão informada: {new Date(order.estimatedAt).toLocaleTimeString('pt-BR',{timeZone:'America/Recife',hour:'2-digit',minute:'2-digit'})}. O prazo pode mudar durante o atendimento.</p>}
      <OrderProgress status={status} fulfillment={order.fulfillment} events={order.events||[]}/>
      {order.fulfillment==='pickup'&&<p>Retire na loja quando o estado indicar Pronto.</p>}
      <a className="text-button" href={'https://wa.me/55'+store.whatsapp}>Falar com o restaurante</a>
      <section className="tracking-summary"><h2><ShoppingBag size={21}/>Resumo do pedido</h2>{order.items.map(item=><div className="tracking-item" key={item.configuration.id}><div><strong>{item.configuration.quantity}× {item.title}</strong>{item.details.map((detail,index)=><small key={index}>{detail}</small>)}</div><strong>{brl(item.unitCents*item.configuration.quantity)}</strong></div>)}<div className="tracking-totals"><p><span>Subtotal</span><strong>{brl(order.subtotalCents)}</strong></p><p><span>{order.fulfillment==='pickup'?'Retirada':'Entrega'}</span><strong>{brl(order.deliveryCents)}</strong></p><p><span>Total</span><strong>{brl(order.totalCents)}</strong></p></div><p className="admin-help">Pagamento no recebimento. Este site não realiza cobranças online.</p></section>
      <div className="tracking-share"><Clock3 size={16}/><span>{terminal?'Acompanhamento finalizado.':'Atualização automática a cada 15 segundos.'}</span><button className="text-button" onClick={async()=>{try{await navigator.clipboard.writeText(window.location.href);setCopied(true);}catch{setError('Copie o endereço desta página para guardar seu acompanhamento.');}}}><Clipboard size={16}/>{copied?'Link copiado':'Copiar acompanhamento'}</button></div>
      <Link className="button primary full-width" href="/#cardapio">Fazer outro pedido<ShoppingBag size={18}/></Link>
    </>}
  </main></div>;
}
