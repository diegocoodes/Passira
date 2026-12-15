'use client';
import { useEffect, useState } from 'react';
import type { AdminIdentity, StaffOrder } from '@/lib/admin';
import { can } from '@/lib/admin';
import { requestJson } from '@/lib/api-client';
import { statusLabels, nextStatuses } from '@/lib/order-status';
import { brl } from '@/lib/format';
import type { Fulfillment, OrderStatus } from '@/data/types';
import type { PermissionKey } from '@/lib/permissions';
import { printTextLines } from '@/lib/print-order';
import { todayInRecife } from '@/lib/order-status';

const actions: Partial<Record<OrderStatus, { label: string; permission: PermissionKey }>> = {
  accepted: { label: 'Aceitar pedido', permission: 'orders.accept' }, preparing: { label: 'Iniciar preparação', permission: 'orders.prepare' },
  ready: { label: 'Marcar como pronto', permission: 'orders.ready' }, out_for_delivery: { label: 'Despachar', permission: 'orders.dispatch' },
  completed: { label: 'Finalizar pedido', permission: 'orders.complete' }, cancelled: { label: 'Cancelar pedido', permission: 'orders.cancel' },
};
export function StaffHome({ user, history = false }: { user: AdminIdentity; history?: boolean }) {
  const [orders, setOrders] = useState<StaffOrder[]>([]), [error, setError] = useState(''), [loading, setLoading] = useState(true), [busy, setBusy] = useState<number | null>(null);
  const [revision, setRevision] = useState(0);
  const [day, setDay] = useState(todayInRecife), [before, setBefore] = useState<number | null>(null), [next, setNext] = useState<number | null>(null);
  useEffect(() => {
    const controller = new AbortController(); let timer: number;
    const refresh = async () => {
      try { const result = await requestJson<{ orders: StaffOrder[]; nextCursor: number | null }>(`/api/admin/orders/?mode=${history ? 'history' : 'active'}&day=${day}${before ? `&before=${before}` : ''}`, { signal: controller.signal }); if (!controller.signal.aborted) { setOrders(result.orders); setNext(result.nextCursor); setError(''); } }
      catch (error) { if (!controller.signal.aborted) setError(error instanceof Error ? error.message : 'Não foi possível atualizar.'); }
      finally { if (!controller.signal.aborted) { setLoading(false); timer = window.setTimeout(refresh, 15000); } }
    };
    void refresh(); return () => { controller.abort(); window.clearTimeout(timer); };
  }, [revision, day, before, history]);
  const kitchen = user.roleSlug === 'KITCHEN';
  return <div className="staff-page"><main className="staff-container">
    <div className="staff-page-heading"><div><h2>{kitchen ? 'Cada preparo no seu tempo' : history ? 'Histórico de pedidos' : 'Pedidos em andamento'}</h2><p>Atualização automática. As ações seguem seu perfil de acesso.</p></div>{history && <label className="field"><span>Data do relatório</span><input type="date" value={day} onChange={event => { if (event.target.value) { setDay(event.target.value); setBefore(null); } }} /></label>}<button className="button secondary" onClick={() => setRevision(value => value + 1)}>Atualizar pedidos</button></div>
    {error && <p className="admin-alert" role="alert">{error}</p>}{loading && <p role="status">Carregando pedidos…</p>}
    {!loading && !orders.length && <div className="admin-surface admin-empty"><h3>Nenhum pedido nesta fila</h3><p>Os pedidos disponíveis para seu perfil aparecem aqui.</p></div>}
    <div className="staff-order-grid">{orders.map(order => <article className="admin-surface" key={order.number}>
      <header className="staff-order-heading"><h3>Pedido #{order.number}</h3><span className="order-status">{statusLabels[order.status as OrderStatus]}</span></header>
      <p>{order.fulfillment === 'delivery' ? 'Entrega' : 'Retirada'} · {new Date(order.createdAt).toLocaleTimeString('pt-BR', { timeZone: 'America/Recife', hour: '2-digit', minute: '2-digit' })}</p>
      {order.customer && <p>{order.customer.name}</p>}
      <ul className="staff-order-items">{order.items.map(item => <li key={item.id}><strong>{item.quantity}× {item.title}</strong>{item.details.map((detail, index) => <p key={index}>{detail}</p>)}{item.note && !item.details.some(detail => detail.includes(item.note)) && <p className="notice">{item.note}</p>}</li>)}</ul>
      {order.totalCents !== undefined && <p><strong>{brl(order.totalCents)}</strong></p>}
      <div className="staff-actions">{can(user, 'orders.print') && <button className="button secondary" disabled={busy === order.number} onClick={async () => {
        setBusy(order.number); setError('');
        try { const result = await requestJson<{ lines: string[] }>(`/api/admin/orders/${order.number}/print/`, { method: 'POST' }); printTextLines(result.lines); }
        catch (error) { setError(error instanceof Error ? error.message : 'Não foi possível imprimir.'); }
        finally { setBusy(null); }
      }}>Imprimir comanda</button>}{nextStatuses(order.status as OrderStatus, order.fulfillment as Fulfillment).map(status => {
        const action = actions[status]; if (!action || !can(user, action.permission)) return null;
        return <button className={`button ${status === 'cancelled' ? 'secondary' : 'primary'}`} disabled={busy === order.number} key={status} onClick={async () => {
          if (status === 'cancelled' && !window.confirm(`Cancelar pedido #${order.number}?`)) return;
          setBusy(order.number); setError('');
          try { await requestJson(`/api/admin/orders/${order.number}/`, { method: 'PATCH', body: JSON.stringify({ expected: order.status, status, version: order.version }) }); setRevision(value => value + 1); }
          catch (error) { setError(error instanceof Error ? error.message : 'Não foi possível atualizar.'); }
          finally { setBusy(null); }
        }}>{action.label}</button>;
      })}</div>
    </article>)}</div>
    <nav className="staff-pagination" aria-label="Paginação dos pedidos"><button className="button secondary" disabled={!before} onClick={() => setBefore(null)}>Voltar ao início</button><button className="button secondary" disabled={!next} onClick={() => setBefore(next)}>Próximos pedidos</button></nav>
  </main></div>;
}
