'use client';
import {integrationResultLabels} from '@/lib/cardapio-web-contracts';
import Link from 'next/link';
import { useState } from 'react';
import type { AdminIdentity } from '@/lib/admin';
import type { OrderStatus } from '@/data/types';
import { statusLabels } from '@/lib/order-status';
import { StaffHome } from './staff-home';
import { PageHeader } from './ui';
export function OrderCenter({ user }: {
    user: AdminIdentity;
}) {
    const [integration,setIntegration]=useState('');
    const [view, setView] = useState('list'), [status, setStatus] = useState(''), [fulfillment, setFulfillment] = useState(''), [source, setSource] = useState(''), [id, setId] = useState(''), [from, setFrom] = useState(''), [to, setTo] = useState('');
    const filters = new URLSearchParams({ integration,status, fulfillment, source, ...(id ? { id } : {}), ...(from ? { from } : {}), ...(to ? { to } : {}) });
    const statuses = user.permissionKeys.includes('orders.view') ? ['received', 'accepted', 'preparing', 'ready', 'out_for_delivery'] : ['accepted', 'preparing', 'ready'];
    return <main>
<PageHeader title="Central de pedidos" description="Atualização automática a cada 15 segundos. Até 50 pedidos por página em cada coluna.">{user.permissionKeys.includes('orders.create')&&<Link className="button primary" href="/admin/novo-pedido/">Novo pedido manual</Link>}</PageHeader>
<section className="admin-surface">
<div className="module-filters">
<label className="field">
<span>Visualização</span>
<select value={view} onChange={e => setView(e.target.value)}>
<option value="list">Lista</option>
<option value="kanban">Kanban</option>
</select>
</label>
<label className="field">
<span>Etapa</span>
<select value={status} onChange={e => setStatus(e.target.value)}>
<option value="">Todas em andamento</option>{statuses.map(s => <option key={s} value={s}>{statusLabels[s as OrderStatus]}</option>)}</select>
</label>
<label className="field">
<span>Modalidade</span>
<select value={fulfillment} onChange={e => setFulfillment(e.target.value)}>
<option value="">Todas</option>
<option value="delivery">Entrega</option>
<option value="pickup">Retirada</option>
</select>
</label>
<label className="field">
<span>Origem</span>
<select value={source} onChange={e => setSource(e.target.value)}>{['', 'WEBSITE', 'WHATSAPP', 'PHONE', 'COUNTER', 'UNKNOWN'].map(s => <option key={s} value={s}>{s || 'Todas'}</option>)}</select>
</label>
<label className="field">
<span>Número do pedido</span>
<input type="number" min="1" value={id} onChange={e => setId(e.target.value)}/>
</label>
<label className="field">
<span>Desde</span>
<input type="date" value={from} onChange={e => setFrom(e.target.value)}/>
</label>
<label className="field">
<span>Até</span>
<input type="date" value={to} onChange={e => setTo(e.target.value)}/>
</label>
{user.permissionKeys.includes('orders.view')&&<label className="field"><span>Integração dos pedidos</span><select value={integration} onChange={e=>setIntegration(e.target.value)}><option value="">Todas</option><option value="NOT_APPLICABLE">Não aplicável</option>{Object.entries(integrationResultLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>}
</div>
</section>{view === 'list' ? <StaffHome key={filters.toString()} user={user} filters={filters.toString()}/> : <div className="order-board">{(status ? [status] : statuses).map(s => { const f = new URLSearchParams(filters); f.set('status', s); return <section className="order-column" key={s + filters.toString()}>
<h3>{statusLabels[s as OrderStatus]}</h3>
<StaffHome user={user} filters={f.toString()} compact/>
</section>; })}</div>}</main>;
}
