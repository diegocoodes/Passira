'use client';
import Link from 'next/link';
import { useState } from 'react';
import type { StoreStatus } from '@/lib/automation';
import type { listStorePauses } from '@/server/admission';
import { requestJson } from '@/lib/api-client';
import { useAdminResource } from './use-admin-resource';
import { Modal, Notification, PageHeader } from './ui';

export function PauseControl() {
  const status = useAdminResource<StoreStatus>('/api/store/status/', 15000);
  const pauses = useAdminResource<Awaited<ReturnType<typeof listStorePauses>>>('/api/admin/store-pauses/', 15000);
  const [dialog, setDialog] = useState(false), [reason, setReason] = useState(''), [minutes, setMinutes] = useState('30'), [message, setMessage] = useState('Estamos com os pedidos temporariamente pausados.'), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const run = async (action: () => Promise<unknown>) => { setBusy(true); setError(''); try { await action(); status.refresh(); pauses.refresh(); setDialog(false); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } };
  return <section className={`store-control ${status.data?.paused ? 'store-paused' : ''}`} aria-label="Controle do atendimento">
    <div><strong>{!status.data ? 'Verificando atendimento' : status.data.paused ? 'Loja pausada' : status.data?.open ? 'Loja recebendo pedidos' : 'Atendimento fechado'}</strong><p>{status.data?.message}</p>{status.data?.resumesAt && <p>Retomada prevista: {new Date(status.data.resumesAt).toLocaleString('pt-BR', { timeZone: 'America/Recife' })}</p>}</div>
    <div className="staff-dialog-actions">{status.data?.paused ? <button className="button primary" disabled={busy || !pauses.data?.active.length} onClick={() => void run(async () => { for (const pause of pauses.data?.active ?? []) await requestJson(`/api/admin/store-pauses/${pause.id}/end/`, { method: 'POST' }); })}>Retomar atendimento</button> : <button className="button secondary danger" disabled={busy || !status.data || !!status.error} onClick={() => { setDialog(true); setReason(''); }}>Pausar atendimento</button>}<Link className="text-button" href="/admin/pausas/">Histórico de pausas</Link></div>
    <Notification error>{error || status.error || pauses.error}</Notification>
    {dialog && <Modal title="Pausar novos pedidos" close={() => setDialog(false)}><form className="staff-dialog-form" onSubmit={e => { e.preventDefault(); void run(() => requestJson('/api/admin/store-pauses/', { method: 'POST', body: JSON.stringify({ reason, minutes: minutes === '' ? null : Number(minutes), publicMessage: message }) })); }}>
      <p>Pedidos já registrados continuam em atendimento. Site e pedidos manuais ficam bloqueados durante a pausa.</p>
      <label className="field"><span>Motivo interno da pausa</span><textarea required minLength={3} maxLength={300} value={reason} onChange={e => setReason(e.target.value)} /></label>
      <label className="field"><span>Duração da pausa</span><select value={minutes} onChange={e => setMinutes(e.target.value)}><option value="15">15 minutos</option><option value="30">30 minutos</option><option value="60">1 hora</option><option value="120">2 horas</option><option value="">Até retomar manualmente</option></select></label>
      <label className="field"><span>Mensagem aos clientes</span><textarea required maxLength={200} value={message} onChange={e => setMessage(e.target.value)} /></label>
      <button className="button primary" disabled={busy}>Confirmar pausa</button><Notification error>{error}</Notification>
    </form></Modal>}
  </section>;
}
export function PausesPage() {
  const resource = useAdminResource<Awaited<ReturnType<typeof listStorePauses>>>('/api/admin/store-pauses/', 15000);
  return <main><PageHeader title="Histórico de pausas" description="Use o controle acima para pausar ou retomar novos pedidos. Pausas com prazo expiram automaticamente." /><Notification error>{resource.error}</Notification><section className="admin-surface">{resource.data?.history.map(p => <article className="zone-row" key={p.id}><div><strong>{p.reason}</strong><p>{new Date(p.startedAt).toLocaleString('pt-BR', { timeZone: 'America/Recife' })}</p><p>{p.publicMessage}</p><p>{p.endedAt ? 'Retomada manual: ' + new Date(p.endedAt).toLocaleString('pt-BR') : p.scheduledEndAt ? 'Prazo: ' + new Date(p.scheduledEndAt).toLocaleString('pt-BR') : 'Sem prazo definido'}</p></div></article>)}{resource.data && !resource.data.history.length && <p>Nenhuma pausa registrada.</p>}</section></main>;
}
