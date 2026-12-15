'use client';
import Link from 'next/link';
import { useState } from 'react';
import { ArrowUpRight, Printer } from 'lucide-react';
import type { Order, OrderStatus } from '@/data/types';
import { brl } from '@/lib/format';
import { nextStatuses, statusLabels } from '@/lib/order-status';
import { requestJson } from '@/lib/api-client';
import { printTextLines } from '@/lib/print-order';
import { Notification } from './ui';

const labels: Partial<Record<OrderStatus, string>> = { accepted: 'Aceitar pedido', preparing: 'Iniciar preparo', ready: 'Marcar como pronto', out_for_delivery: 'Saiu para entrega', completed: 'Concluir pedido', cancelled: 'Cancelar pedido' };
export function OrderCard({ order, change, busy }: { order: Order; change: (order: Order, status: OrderStatus) => void; busy: boolean }) {
  const [printing, setPrinting] = useState(false), [error, setError] = useState('');
  const print = async () => {
    if (printing) return;
    setPrinting(true); setError('');
    try {
      const result = await requestJson<{ lines: string[] }>(`/api/admin/orders/${order.number}/print/`, { method: 'POST' });
      printTextLines(result.lines);
    } catch (error) { setError((error as Error).message); }
    finally { setPrinting(false); }
  };
  return <details className="admin-order">
    <summary><strong>Pedido {order.id}</strong><span>{order.customer.name}</span><span className={`order-status status-${order.status}`}>{statusLabels[order.status as OrderStatus]}</span><b>{brl(order.totalCents)}</b></summary>
    <div className="admin-order-body">
      <div className="admin-order-meta"><span>{new Date(order.createdAt).toLocaleString('pt-BR', { timeZone: 'America/Recife' })}</span><span>{order.fulfillment === 'pickup' ? 'Retirada na loja' : 'Entrega'}</span><a href={`tel:${order.customer.phone.replace(/\D/g, '')}`}>{order.customer.phone}</a></div>
      {order.fulfillment === 'delivery' && <p>{order.customer.street}, {order.customer.number} · {order.customer.neighborhood} · {order.customer.cep}{order.customer.complement && ` · ${order.customer.complement}`}</p>}
      <ul className="admin-order-items">{order.items.map(item => <li key={item.configuration.id}><div><strong>{item.configuration.quantity}× {item.title}</strong>{item.details.map((detail, index) => <small key={index}>{detail}</small>)}</div><strong>{brl(item.configuration.quantity * item.unitCents)}</strong></li>)}</ul>
      <p>Pagamento no recebimento: {order.customer.payment === 'pix' ? 'Pix' : order.customer.payment === 'credit' ? 'Crédito' : 'Débito'}</p>
      {order.customer.note && <p className="notice">Observação: {order.customer.note}</p>}
      <Notification error>{error}</Notification>
      <div className="admin-order-actions">
        <button type="button" className="button secondary" disabled={printing} onClick={() => void print()}><Printer size={16} />{printing ? 'Preparando comanda…' : 'Imprimir comanda'}</button>
        {nextStatuses(order.status as OrderStatus, order.fulfillment).map(status => <button disabled={busy} key={status} className={`button ${status === 'cancelled' ? 'secondary danger' : 'primary'}`} onClick={() => change(order, status)}>{labels[status]}</button>)}
        <Link href={`/pedido/${order.token}/`} target="_blank" className="text-button">Ver acompanhamento<ArrowUpRight size={15} /></Link>
      </div>
    </div>
  </details>;
}
