'use client';
import {integrationResultLabels} from '@/lib/cardapio-web-contracts';
import { useEffect, useState } from 'react';
import type { AdminIdentity, StaffOrder } from '@/lib/admin';
import { can } from '@/lib/admin';
import { requestJson } from '@/lib/api-client';
import { statusLabels, nextStatuses } from '@/lib/order-status';
import { brl } from '@/lib/format';
import type { Fulfillment, OrderStatus } from '@/data/types';
import type { PermissionKey } from '@/lib/permissions';
import { printTextLines } from '@/lib/print-order';
import { Modal } from './ui';
import { todayInRecife } from '@/lib/order-status';

const actions: Partial<Record<OrderStatus, { label: string; permission: PermissionKey }>> = {
  accepted: { label: 'Aceitar pedido', permission: 'orders.accept' }, preparing: { label: 'Iniciar preparo', permission: 'orders.prepare' },
  ready: { label: 'Marcar como pronto', permission: 'orders.ready' }, out_for_delivery: { label: 'Despachar', permission: 'orders.dispatch' },
  completed: { label: 'Concluir pedido', permission: 'orders.complete' }, cancelled: { label: 'Cancelar pedido', permission: 'orders.cancel' },
};
export function StaffHome({ user, history = false, filters = '', compact = false }: { user: AdminIdentity; history?: boolean; filters?: string; compact?: boolean }) {
  const [orders, setOrders] = useState<StaffOrder[]>([]), [error, setError] = useState(''), [loading, setLoading] = useState(true), [busy, setBusy] = useState<number | null>(null);
  const [timeline,setTimeline]=useState<{number:number;events:{eventType?:string;id:string;status:string;createdAt:string;actor:string;reason:string|null}[]}|null>(null),[syncedAt,setSyncedAt]=useState(''),[now,setNow]=useState(0),[lastReceived,setLastReceived]=useState(0);
  useEffect(()=>{setNow(Date.now());const t=window.setInterval(()=>setNow(Date.now()),30000);return()=>clearInterval(t);},[]);
  const [revision, setRevision] = useState(0);
  const [day, setDay] = useState(todayInRecife), [before, setBefore] = useState<number | null>(null), [next, setNext] = useState<number | null>(null);
  useEffect(() => {
    const controller = new AbortController(); let timer: number;
    const refresh = async () => {
      try { const result = await requestJson<{ orders: StaffOrder[]; nextCursor: number | null; syncedAt:string }>(`/api/admin/orders/?mode=${history ? 'history' : 'active'}&day=${day}&${filters}${before ? `&before=${before}` : ''}`, { signal: controller.signal }); if (!controller.signal.aborted) { setOrders(result.orders);setSyncedAt(result.syncedAt);setLastReceived(Date.now()); setNext(result.nextCursor); setError(''); } }
      catch (error) { if (!controller.signal.aborted) setError(error instanceof Error ? error.message : 'Não foi possível atualizar.'); }
      finally { if (!controller.signal.aborted) { setLoading(false); timer = window.setTimeout(refresh, 15000); } }
    };
    void refresh(); return () => { controller.abort(); window.clearTimeout(timer); };
  }, [revision, day, before, history, filters]);
  const kitchen = user.roleSlug === 'KITCHEN';
  return <div className="staff-page"><section className="staff-container">
    <div className="staff-page-heading" hidden={compact}><div><h2>{kitchen ? 'Cada preparo no seu tempo' : history ? 'Histórico de pedidos' : 'Pedidos em andamento'}</h2><p>Atualização automática. As ações seguem seu perfil de acesso.</p></div>{history && <label className="field"><span>Data do relatório</span><input type="date" value={day} onChange={event => { if (event.target.value) { setDay(event.target.value); setBefore(null); } }} /></label>}<button className="button secondary" onClick={() => setRevision(value => value + 1)}>Atualizar pedidos</button></div>
    <p role="status">{error?'Conexão interrompida':syncedAt&&now-lastReceived>45000?'Atualização atrasada':syncedAt?'Pedidos sincronizados · '+new Date(syncedAt).toLocaleTimeString('pt-BR'):'Conectando'}</p>{error && <p className="admin-alert" role="alert">{error}</p>}{loading && <p role="status">Carregando pedidos…</p>}
    {!loading && !orders.length && <div className="admin-surface admin-empty"><h3>Nenhum pedido nesta fila</h3><p>Os pedidos disponíveis para seu perfil aparecem aqui.</p></div>}
    <div className="staff-order-grid">{orders.map(order => <article className="admin-surface" key={order.number}>
      <header className="staff-order-heading"><h3>Pedido #{order.number}</h3><span className="order-status">{statusLabels[order.status as OrderStatus]}</span></header>
      <p>{order.fulfillment === 'delivery' ? 'Entrega' : 'Retirada'} · {new Date(order.createdAt).toLocaleTimeString('pt-BR', { timeZone: 'America/Recife', hour: '2-digit', minute: '2-digit' })}</p>
      <p>{order.source} · {now?Math.max(0,Math.floor((now-new Date(order.createdAt).getTime())/60000)):0} min desde a entrada · {now?Math.max(0,Math.floor((now-new Date(order.stageStartedAt||order.createdAt).getTime())/60000)):0} min nesta etapa</p>
      {order.customer && <><p>{order.customer.name} · <a href={'tel:'+order.customer.phone.replace(/\D/g,'')}>{order.customer.phone}</a></p>{order.fulfillment==='delivery'&&<p>{order.customer.street}, {order.customer.number} · {order.customer.neighborhood} · {order.customer.cep} · {order.customer.complement}</p>}{order.customer.note&&<p>{order.customer.note}</p>}</>}
      <ul className="staff-order-items">{order.items.map(item => <li key={item.id}><strong>{item.quantity}× {item.title}</strong>{item.details.map((detail, index) => <p key={index}>{detail}</p>)}{item.note && !item.details.some(detail => detail.includes(item.note)) && <p className="notice">{item.note}</p>}</li>)}</ul>
      {order.totalCents !== undefined && <p><strong>{brl(order.totalCents)}</strong></p>}
      <p>{order.paymentStatus==='PAID'?'Recebimento confirmado':order.paymentStatus==='PENDING'?'Pagamento pendente no recebimento':''}</p>{order.tenderedCents!==undefined&&order.tenderedCents!==null&&<p>Receber: {brl(order.tenderedCents)} · Troco: {brl(order.changeCents||0)}</p>}
      <div className="staff-actions">{can(user,'orders.payment')&&order.paymentStatus==='PENDING'&&order.status!=='cancelled'&&<button className="button secondary" disabled={busy===order.number} onClick={async()=>{if(!window.confirm('Você conferiu o recebimento de '+brl(order.totalCents||0)+' deste pedido?'))return;setBusy(order.number);setError('');try{await requestJson('/api/admin/orders/'+order.number+'/payment/',{method:'POST',body:JSON.stringify({version:order.version})});}catch(e){setError((e as Error).message);}finally{setBusy(null);setRevision(v=>v+1);}}}>Confirmar pagamento recebido</button>}<button className="button secondary" onClick={async()=>{try{const data=await requestJson<{events:NonNullable<typeof timeline>['events']}>('/api/admin/orders/'+order.number+'/history/');setTimeline({number:order.number,...data});}catch(e){setError((e as Error).message);}}}>Ver histórico</button>{can(user, 'orders.print') && <button className="button secondary" disabled={busy === order.number} onClick={async () => {
        setBusy(order.number); setError('');
        try { const result = await requestJson<{ lines: string[] }>(`/api/admin/orders/${order.number}/print/`, { method: 'POST' }); printTextLines(result.lines); }
        catch (error) { setError(error instanceof Error ? error.message : 'Não foi possível imprimir.'); }
        finally { setBusy(null); }
      }}>Imprimir comanda</button>}{nextStatuses(order.status as OrderStatus, order.fulfillment as Fulfillment).map(status => {
        const action = actions[status]; if (!action || !can(user, action.permission)) return null;
        return <button className={`button ${status === 'cancelled' ? 'secondary' : 'primary'}`} disabled={busy === order.number} key={status} onClick={async () => {
          const reason=status==='cancelled'?window.prompt('Motivo do cancelamento (mínimo de 3 caracteres)'):null;
          if(status==='cancelled'&&(!reason||reason.trim().length<3))return;
          setBusy(order.number); setError('');
          try { await requestJson(`/api/admin/orders/${order.number}/`, { method: 'PATCH', body: JSON.stringify({ expected: order.status, status, version: order.version, ...(reason?{reason}:{}) }) }); setRevision(value => value + 1); }
          catch (error) { setError(error instanceof Error ? error.message : 'Não foi possível atualizar.');setRevision(value=>value+1); }
          finally { setBusy(null); }
        }}>{action.label}</button>;
      })}</div>
    </article>)}</div>
    <nav className="staff-pagination" aria-label="Paginação dos pedidos"><button className="button secondary" disabled={!before} onClick={() => setBefore(null)}>Voltar ao início</button><button className="button secondary" disabled={!next} onClick={() => setBefore(next)}>Próximos pedidos</button></nav>
  {timeline&&<Modal title={'Histórico do pedido #'+timeline.number} close={()=>setTimeline(null)}><ol>{timeline.events.map(e=><li key={e.id}><strong>{e.eventType==='PAYMENT_CONFIRMED'?'Pagamento confirmado':statusLabels[e.status as OrderStatus]}</strong><p>{new Date(e.createdAt).toLocaleString('pt-BR')} · {e.actor}</p>{e.reason&&<p>{e.reason}</p>}</li>)}</ol></Modal>}
  </section></div>;
}
