'use client';
import { useState } from 'react';
import { todayInRecife } from '@/lib/order-status';
import type { AdminIdentity } from '@/lib/admin';
import { can } from '@/lib/admin';
import type { Order, OrderStatus } from '@/data/types';
import type { listLegacyOrders } from '@/server/admin-queries';
import { requestJson } from '@/lib/api-client';
import { StaffHome } from './staff-home';
import { OrderCard } from './order-card';
import { useAdminResource } from './use-admin-resource';
import { ConfirmationDialog, EmptyState, LoadingState, Notification, PageHeader, Pagination } from './ui';
export function OrdersPage({ user, history = false }: { user: AdminIdentity; history?: boolean }) {
  if (!can(user, 'finance.view')) return <StaffHome user={user} history={history} />;
  return <FullOrdersPage history={history} />;
}
function FullOrdersPage({ history }: { history: boolean }) {
  const [day, setDay] = useState(todayInRecife), [page, setPage] = useState(1), [busy, setBusy] = useState(false), [error, setError] = useState(''), [cancel, setCancel] = useState<Order | null>(null);
  const resource = useAdminResource<Awaited<ReturnType<typeof listLegacyOrders>>>(`/api/admin/orders/?format=full&mode=${history ? 'history' : 'active'}&day=${day}&page=${page}`, history ? 0 : 15000);
  const change = async (order: Order, status: OrderStatus, confirmed = false) => {
    if (busy) return; if (status === 'cancelled' && !confirmed) { setCancel(order); return; }
    setBusy(true); setError('');
    try { await requestJson(`/api/admin/orders/${order.number}/`, { method: 'PATCH', body: JSON.stringify({ expected: order.status, status, version: order.version }) }); setCancel(null); resource.refresh(); }
    catch (error) { setError((error as Error).message); } finally { setBusy(false); }
  };
  return <main><PageHeader title={history ? 'Histórico de pedidos' : 'Acompanhe cada pedido'} description={history ? 'Consulte os pedidos da data selecionada.' : 'Atualização automática a cada 15 segundos.'}>{history ? <label className="field"><span>Data do relatório</span><input type="date" value={day} onChange={event => { if (event.target.value) { setDay(event.target.value); setPage(1); } }} /></label> : <button className="button secondary" onClick={resource.refresh}>Atualizar pedidos</button>}</PageHeader><Notification error>{error || resource.error}</Notification>{resource.loading && <LoadingState />}
    <section className="admin-surface">{resource.data?.orders.map(order => <OrderCard key={order.id} order={order} busy={busy} change={change} />)}{resource.data && !resource.data.orders.length && <EmptyState title="Nenhum pedido nesta visualização" />}{resource.data && <Pagination {...resource.data} change={setPage} />}</section>
    {cancel && <ConfirmationDialog title="Cancelar pedido" close={() => setCancel(null)} confirm={() => void change(cancel, 'cancelled', true)} busy={busy}>Cancelar o pedido {cancel.id}?</ConfirmationDialog>}
  </main>;
}
