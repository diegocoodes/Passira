'use client';
import { useEffect, useState } from 'react';
import type { AutomationConfig } from '@/lib/automation';
import { requestJson } from '@/lib/api-client';
import { useAdminResource } from './use-admin-resource';
import { PageHeader, Notification, LoadingState } from './ui';

export function AutomationPage() {
  const resource = useAdminResource<AutomationConfig>('/api/admin/automation/');
  const [form, setForm] = useState<AutomationConfig | null>(null), [error, setError] = useState(''), [saved, setSaved] = useState(false), [busy, setBusy] = useState(false);
  useEffect(() => { if (resource.data) setForm(resource.data); }, [resource.data]);
  if (!form) return <main><LoadingState /><Notification error>{resource.error}</Notification></main>;
  const toggle = (key: 'automaticAcceptanceEnabled' | 'acceptPendingPayment' | 'orderLimitEnabled' | 'manualCpfRequired' | 'manualCashEnabled', label: string) => <label className="operation-toggle"><input type="checkbox" checked={form[key]} onChange={e => { setForm({ ...form, [key]: e.target.checked }); setSaved(false); }} />{label}</label>;
  return <main><PageHeader title="Regras de atendimento" description="Defina como receber os pedidos do site, WhatsApp, telefone e balcão." />
    <Notification error>{error || resource.error}</Notification>{saved && <Notification>Regras salvas.</Notification>}
    <form onSubmit={async e => {
      e.preventDefault(); setBusy(true); setError(''); setSaved(false);
      try { setForm(await requestJson('/api/admin/automation/', { method: 'PUT', body: JSON.stringify(form) })); setSaved(true); }
      catch (e) { setError((e as Error).message); } finally { setBusy(false); }
    }}>
      <section className="admin-surface"><h3>Aceitação automática</h3>
        {toggle('automaticAcceptanceEnabled', 'Aceitar automaticamente novos pedidos')}
        {toggle('acceptPendingPayment', 'Permitir aceite com pagamento no recebimento ainda pendente')}
        <p>Pix e cartão escolhidos no pedido não comprovam pagamento. O aceite mantém o pagamento pendente. Sem a segunda opção, os pedidos aguardam aceite manual.</p>
        <p>Pedidos antigos não são aceitos ao ativar esta regra. Horário fechado e pausa bloqueiam novos pedidos.</p>
      </section>
      <section className="admin-surface"><h3>Capacidade de atendimento</h3>
        {toggle('orderLimitEnabled', 'Limitar pedidos simultâneos')}
        <p>Contam os pedidos aceitos, em preparo, prontos e em entrega. Recebidos aguardando aceite ficam fora da contagem. No modo Continuar aceitando, esse limite é apenas uma referência.</p>
        <label className="field"><span>Máximo de pedidos simultâneos</span><input type="number" min="1" max="10000" required={form.orderLimitEnabled} value={form.maxConcurrentOrders ?? ''} onChange={e => setForm({ ...form, maxConcurrentOrders: e.target.value === '' ? null : Number(e.target.value) })} /></label>
        <label className="field"><span>Ao atingir o limite</span><select value={form.overflowPolicy} onChange={e => setForm({ ...form, overflowPolicy: e.target.value as 'ACCEPT' | 'HOLD' | 'REJECT' })}><option value="ACCEPT">Continuar aceitando automaticamente</option><option value="HOLD">Manter novos pedidos como Recebidos</option><option value="REJECT">Bloquear novas compras</option></select></label>
      </section>
      <section className="admin-surface"><h3>Pedidos manuais</h3>
        {toggle('manualCpfRequired', 'Exigir CPF nos pedidos manuais')}
        {toggle('manualCashEnabled', 'Permitir dinheiro e cálculo de troco nos pedidos manuais')}
        <p>O site continua exigindo CPF. Dinheiro registra o valor a receber e o troco previsto, sem marcar pagamento como recebido.</p>
      </section>
      <div className="staff-dialog-actions"><button className="button primary" disabled={busy}>Salvar regras</button><button type="button" className="button secondary" onClick={resource.refresh}>Recarregar regras</button></div>
    </form>
  </main>;
}
