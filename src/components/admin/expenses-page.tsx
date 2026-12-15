'use client';
import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { brl } from '@/lib/format';
import { todayInRecife } from '@/lib/order-status';
import { moneyToCents, requestJson } from '@/lib/api-client';
import type { listExpenses } from '@/server/admin-queries';
import { useAdminResource } from './use-admin-resource';
import { ConfirmationDialog, DataTable, EmptyState, LoadingState, Notification, PageHeader, Pagination } from './ui';
export function ExpensesPage() {
  const [day, setDay] = useState(todayInRecife), [page, setPage] = useState(1), [busy, setBusy] = useState(false), [error, setError] = useState(''), [target, setTarget] = useState<string | null>(null);
  const resource = useAdminResource<Awaited<ReturnType<typeof listExpenses>>>(`/api/admin/expenses/?day=${day}&page=${page}`);
  return <main><PageHeader title="Despesas do dia" description="Gastos operacionais, taxas e impostos."><label className="field"><span>Data do relatório</span><input type="date" value={day} onChange={event => { if (event.target.value) { setDay(event.target.value); setPage(1); } }} /></label></PageHeader><Notification error>{error || resource.error}</Notification>
    <section className="admin-surface"><form className="admin-expense-form" onSubmit={async event => { event.preventDefault(); if (busy) return; const form = event.currentTarget, fields = new FormData(form); setBusy(true); setError(''); try { await requestJson('/api/admin/expenses/', { method: 'POST', body: JSON.stringify({ day, title: fields.get('title'), cents: moneyToCents(String(fields.get('value'))) }) }); form.reset(); resource.refresh(); } catch (error) { setError((error as Error).message); } finally { setBusy(false); } }}><label className="field"><span>Descrição</span><input name="title" required minLength={2} maxLength={150} /></label><label className="field"><span>Valor (R$)</span><input name="value" required inputMode="decimal" /></label><button className="button primary" disabled={busy}><Plus size={18} />Adicionar despesa</button></form>
    {resource.loading && <LoadingState />}{resource.data && <><p className="module-total">Total do dia: <strong>{brl(resource.data.totalCents)}</strong></p><DataTable caption="Despesas cadastradas" rows={resource.data.entries} rowKey={row => row.id} columns={[{ label: 'Descrição', render: row => row.title }, { label: 'Valor', render: row => brl(row.cents) }, { label: 'Ações', render: row => <button className="button secondary danger" aria-label={`Excluir despesa ${row.title}`} onClick={() => setTarget(row.id)}><Trash2 size={16} />Excluir</button> }]} />{!resource.data.entries.length && <EmptyState title="Nenhuma despesa nesta data" />}<Pagination {...resource.data} change={setPage} /></>}
    </section>{target && <ConfirmationDialog title="Excluir despesa" close={() => setTarget(null)} busy={busy} confirm={async () => { setBusy(true); try { await requestJson(`/api/admin/expenses/?id=${target}`, { method: 'DELETE' }); setTarget(null); resource.refresh(); } catch (error) { setError((error as Error).message); } finally { setBusy(false); } }}>Confirma a exclusão desta despesa?</ConfirmationDialog>}
  </main>;
}
