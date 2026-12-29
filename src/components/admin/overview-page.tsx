'use client';
import Link from 'next/link';
import { OperationalDashboard } from './operational-dashboard';
import { useState } from 'react';
import { ShoppingBag, Check, Wallet, TrendingUp } from 'lucide-react';
import { brl } from '@/lib/format';
import { todayInRecife } from '@/lib/order-status';
import type { readOverview } from '@/server/admin-queries';
import { useAdminResource } from './use-admin-resource';
import { PageHeader, LoadingState, Notification, EmptyState } from './ui';

export function OverviewPage() {
  const [day, setDay] = useState(todayInRecife);
  const { data, loading, error, refresh } = useAdminResource<Awaited<ReturnType<typeof readOverview>>>(`/api/admin/overview/?day=${day}`,15000);
  return <main><PageHeader title="Sua operação, à vista." description="Pedidos e resultados da data selecionada."><div className="module-toolbar"><label className="field"><span>Data do relatório</span><input type="date" value={day} onChange={event => { if (event.target.value) setDay(event.target.value); }} /></label><button className="button secondary" onClick={refresh}>Atualizar painel</button></div></PageHeader>
    <Notification error>{error}</Notification>{loading && <LoadingState />}
    {data && <><div className="admin-stats"><Stat icon={<ShoppingBag />} label="Pedidos recebidos" value={String(data.received)} detail="Criados na data selecionada" /><Stat icon={<Check />} label="Pedidos concluídos" value={String(data.completed)} detail={`${data.cancelled} cancelado(s)`} />{data.finance && <><Stat icon={<Wallet />} label="Faturamento de produtos" value={brl(data.finance.revenue)} detail="Pedidos concluídos, recebimento não comprovado" /><Stat icon={<TrendingUp />} label="Lucro estimado" value={data.finance.profit === null ? 'Pendente' : brl(data.finance.profit)} detail={`${data.finance.missingCosts} unidade(s) sem custo cadastrado`} /></>}</div>
    {data.finance&&<div className="admin-stats"><Stat icon={<ShoppingBag/>} label="Valor dos pedidos registrados" value={brl(data.finance.registeredSalesCents)} detail="Inclui entrega e retirada desde o recebimento, sem cancelados"/><Stat icon={<Wallet/>} label="Pagamentos confirmados" value={brl(data.finance.confirmedPaymentsCents)} detail="Recebimentos confirmados pela equipe nos pedidos desta data"/><Stat icon={<Wallet/>} label="A receber" value={brl(data.finance.receivableCents)} detail="Valor integral ainda pendente nos pedidos desta data"/></div>}
    <div className="admin-overview-grid"><section className="admin-surface"><h2>Os mais pedidos</h2>{data.topProducts.length ? <ol className="admin-ranking">{data.topProducts.map((product, index) => <li key={product.id}><div><b>{String(index + 1).padStart(2, '0')}</b><span>{product.name}</span><strong>{product.quantity}</strong></div><div className="admin-rank-track"><span style={{ width: `${product.quantity / data.topProducts[0].quantity * 100}%` }} /></div></li>)}</ol> : <EmptyState title="Ainda sem pedidos concluídos">Os produtos vendidos aparecem aqui.</EmptyState>}</section>
    <section className="admin-surface"><h2>Pedidos em andamento</h2><p className="module-big-number">{data.active}</p><p className="admin-help">Todos os pedidos ativos, incluindo os recebidos em dias anteriores.</p><Link className="button primary" href="/admin/pedidos/">Ver pedidos</Link></section></div>
    {data.finance && <section className="admin-surface"><h2>Entradas e custos</h2>{[['Vendas de produtos', data.finance.revenue], ['Custos conhecidos', data.finance.costs], ['Despesas cadastradas', data.finance.expenses], ['Taxas de entrega', data.finance.deliveryRevenue]].map(([label, value]) => <div className="admin-finance-row" key={label}><span>{label}</span><strong>{brl(Number(value))}</strong></div>)}<p className="admin-help">Estimativa calculada com pedidos concluídos. Não representa caixa ou pagamentos comprovados. Custos desconhecidos impedem o cálculo de lucro.</p><Link className="button secondary" href="/admin/despesas/">Lançar despesa</Link></section>}</>}
    <OperationalDashboard/>
  </main>;
}
function Stat({ icon, label, value, detail }: { icon: React.ReactNode; label: string; value: string; detail: string }) { return <article className="admin-stat"><div>{icon}<span>{label}</span></div><strong>{value}</strong><small>{detail}</small></article>; }
