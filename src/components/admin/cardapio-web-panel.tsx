'use client';
import { useState } from 'react';
import { Plug, RefreshCw, Unplug, ShieldCheck } from 'lucide-react';
import { requestJson } from '@/lib/api-client';
import { cardapioWebStatusLabels, type CardapioWebStatus } from '@/lib/cardapio-web';

const date = (value: string | null) => value ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Recife' }).format(new Date(value)) : 'Ainda não registrada';

export function CardapioWebPanel({ initial }: { initial: CardapioWebStatus }) {
  const [data, setData] = useState(initial), [busy, setBusy] = useState(false);
  const [error, setError] = useState(''), [notice, setNotice] = useState('');
  const load = async () => setData(await requestJson<CardapioWebStatus>('/api/admin/integrations/cardapio-web/status/'));
  const run = async (action: 'connect' | 'reconnect' | 'test' | 'disconnect' | 'status') => {
    if (busy) return;
    if (action === 'disconnect' && !window.confirm('Desconectar o Cardápio Web e revogar a autorização?')) return;
    setBusy(true); setError(''); setNotice('');
    try {
      if (action === 'status') { await load(); return; }
      const result = await requestJson<{ authorizationUrl?: string; message?: string }>(`/api/admin/integrations/cardapio-web/${action}/`, { method: 'POST' });
      if (result.authorizationUrl) { window.location.assign(result.authorizationUrl); return; }
      setNotice(result.message || 'Conexão verificada com sucesso.');
      await load();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Não foi possível concluir a operação.');
      try { await load(); } catch { /* Keep the last confirmed server status. */ }
    } finally { setBusy(false); }
  };
  return <div className="cw-panel" id="cw-connection" aria-busy={busy}>
    <p className={data.status === 'CONNECTED' ? 'cw-connected' : undefined}><strong>{cardapioWebStatusLabels[data.status] || 'Estado indisponível'}</strong></p>
    <p>Autorize com a conta de Proprietário do estabelecimento no Cardápio Web. Envios exigem liberação no servidor e na política administrativa.</p>
    {data.error && <p className="form-error" role="alert">{data.error}</p>}
    {error && <p className="form-error" role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    <dl className="cw-status-grid">
      <div><dt>Ambiente</dt><dd>{data.environment === 'production' ? 'Produção' : 'Sandbox'}</dd></div>
      <div><dt>Loja</dt><dd>{data.storeName || 'Nenhuma loja vinculada'}</dd></div>
      <div><dt>Identificador da loja</dt><dd>{data.storeId || 'Não disponível'}</dd></div>
      <div><dt>Conectado em</dt><dd>{date(data.connectedAt)}</dd></div>
      <div><dt>Última comunicação confirmada</dt><dd>{date(data.lastSuccessfulConnectionAt)}</dd></div>
      <div><dt>Última verificação</dt><dd>{date(data.lastCheckedAt)}</dd></div>
      <div><dt>Escopos autorizados</dt><dd>{data.scopes.join(', ') || 'Nenhum escopo confirmado'}</dd></div>
    </dl>
    <div className="cw-actions">
      {!data.storeId && data.status !== 'CONNECTING' && <button className="button primary" disabled={busy || !data.available} onClick={() => void run('connect')}><Plug size={18} aria-hidden="true" />Conectar Cardápio Web</button>}
      {(data.storeId || data.status === 'CONNECTING' || data.status === 'REAUTH_REQUIRED') && <button className="button primary" disabled={busy || !data.available} onClick={() => void run('reconnect')}><Plug size={18} aria-hidden="true" />Reconectar</button>}
      <button className="button secondary" disabled={busy || !data.available || !['CONNECTED', 'ERROR'].includes(data.status) || !data.canDisconnect} onClick={() => void run('test')}><ShieldCheck size={18} aria-hidden="true" />Testar conexão</button>
      <button className="button secondary" disabled={busy} onClick={() => void run('status')}><RefreshCw size={18} aria-hidden="true" />Atualizar status</button>
      <button className="button secondary" disabled={busy || !data.available || !data.canDisconnect} onClick={() => void run('disconnect')}><Unplug size={18} aria-hidden="true" />Desconectar</button>
    </div>
    {busy && <p role="status">Processando solicitação…</p>}
    <details id="cw-history"><summary>Histórico técnico da integração</summary>
      {data.history.length ? <ul className="cw-history">{data.history.map(entry => <li key={entry.id}><time dateTime={entry.createdAt}>{date(entry.createdAt)}</time><span>{entry.summary}</span>{entry.code && <code>{entry.code}</code>}</li>)}</ul> : <p>Nenhum evento registrado neste ambiente.</p>}
    </details>
  </div>;
}
