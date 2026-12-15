'use client';
import { CatalogModule } from './catalog-module';
import { useState } from 'react';
import { useAdminResource } from './use-admin-resource';
import { PageHeader, Notification, Pagination, Modal, LoadingState } from './ui';
import { requestJson } from '@/lib/api-client';
import { brl } from '@/lib/format';
import type { listDeliveryZones } from '@/server/delivery-zones';
import type { ZoneInput } from '@/lib/delivery-zones';
type Row = Awaited<ReturnType<typeof listDeliveryZones>>['entries'][number];
const blank: ZoneInput = { neighborhood: '', city: '', state: 'PE', deliveryFeeCents: null, minimumOrderCents: null, freeDeliveryThresholdCents: null, estimatedMinutes: null, enabled: false };
export function DeliveryPage() {
    const [q, setQ] = useState(''), [page, setPage] = useState(1), [status, setStatus] = useState(''), [form, setForm] = useState<ZoneInput | null>(null), [id, setId] = useState(''), [busy, setBusy] = useState(false), [message, setMessage] = useState(''), [csv, setCsv] = useState('');
    const resource = useAdminResource<Awaited<ReturnType<typeof listDeliveryZones>>>('/api/admin/delivery-zones/?' + new URLSearchParams({ q, page: String(page), status }));
    const act = async (fn: () => Promise<unknown>) => { setBusy(true); setMessage(''); try {
        await fn();
        resource.refresh();
    }
    catch (e) {
        setMessage((e as Error).message);
    }
    finally {
        setBusy(false);
    } };
    const open = (row?: Row) => { setId(row?.id || ''); setForm(row ? { ...row } : { ...blank }); };
    return <main>
<PageHeader title="Taxas de entrega" description="Mínimo e gratuidade consideram somente o subtotal dos produtos.">
<button className="button primary" onClick={() => open()}>Cadastrar bairro</button>
</PageHeader>
<Notification error>{message || resource.error}</Notification>
 <section className="admin-surface">
<p>Atendimento por bairros: <strong>{resource.data?.modernEnabled ? 'Ativado' : 'Configuração anterior'}</strong>
</p>
<button className="button secondary" disabled={busy || !resource.data} onClick={() => void act(() => requestJson('/api/admin/delivery-zones/', { method: 'PUT', body: JSON.stringify({ enabled: !resource.data?.modernEnabled }) }))}>{resource.data?.modernEnabled ? 'Usar configuração anterior' : 'Ativar novos bairros'}</button>
<div className="module-filters">
<label className="field">
<span>Pesquisar bairro</span>
<input value={q} onChange={e => { setQ(e.target.value); setPage(1); }}/>
</label>
<label className="field">
<span>Disponibilidade</span>
<select value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}>
<option value="">Todos</option>
<option value="active">Ativos</option>
<option value="inactive">Inativos</option>
</select>
</label>
</div>
 {resource.loading && <LoadingState />}{resource.data?.entries.map(row => <article className="zone-row" key={row.id}>
<div>
<h3>{row.neighborhood}</h3>
<p>{row.city}, {row.state} · {row.enabled ? 'Ativo' : 'Inativo'} · {row.deliveryFeeCents === null ? 'Taxa pendente' : brl(row.deliveryFeeCents)}</p>
<p>Mínimo: {brl(row.minimumOrderCents || 0)} · {row.estimatedMinutes ? row.estimatedMinutes + ' minutos' : 'Prazo não informado'}</p>
</div>
<button className="button secondary" onClick={() => open(row)}>Editar {row.neighborhood}</button>
</article>)}{resource.data && <Pagination {...resource.data} change={setPage}/>}</section>
 {resource.data && !resource.data.modernEnabled && <details>
<summary>Editar regiões da configuração anterior</summary>
<CatalogModule module="delivery"/>
</details>}
 <section className="admin-surface">
<h3>Importar bairros por CSV</h3>
<p>Colunas: bairro;cidade;estado;taxa_reais;pedido_minimo_reais;frete_gratis_reais;prazo_minutos;disponivel</p>
<label className="field">
<span>Arquivo CSV</span>
<input type="file" accept=".csv,text/csv" onChange={async (e) => { const file = e.target.files?.[0]; if (file) {
        if (file.size > 80000) {
            setMessage('Arquivo muito grande.');
            return;
        }
        setCsv(await file.text());
    } }}/>
</label>
<button className="button secondary" disabled={busy || !csv} onClick={() => void act(async () => { const result = await requestJson('/api/admin/delivery-zones/import/', { method: 'POST', body: JSON.stringify({ csv, apply: false }) }); const report = result as {
        candidates: number;
        unchanged: number;
        issues: {
            line: number;
            reason: string;
        }[];
    }; setMessage(report.candidates + ' novos bairros, ' + report.unchanged + ' já cadastrados. ' + report.issues.map(i => 'Linha ' + i.line + ': ' + i.reason).join(' ')); })}>Conferir arquivo</button>
<button className="button primary" disabled={busy || !csv} onClick={() => void act(async () => { await requestJson('/api/admin/delivery-zones/import/', { method: 'POST', body: JSON.stringify({ csv, apply: true }) }); setMessage('Importação concluída.'); })}>Importar</button>
<a className="button secondary" href="/api/admin/delivery-zones/export/">Exportar CSV</a>
</section>
 {form && <Modal title={id ? 'Editar bairro' : 'Cadastrar bairro'} close={() => setForm(null)}>
<form className="staff-dialog-form" onSubmit={e => { e.preventDefault(); void act(async () => { await requestJson('/api/admin/delivery-zones/' + (id ? id + '/' : ''), { method: id ? 'PATCH' : 'POST', body: JSON.stringify(form) }); setForm(null); }); }}>{(['neighborhood', 'city', 'state'] as const).map((key, i) => <label className="field" key={key}>
<span>{['Bairro', 'Cidade', 'UF'][i]}</span>
<input required maxLength={key === 'state' ? 2 : 80} value={form[key]} onChange={e => setForm({ ...form, [key]: e.target.value })}/>
</label>)}{(['deliveryFeeCents', 'minimumOrderCents', 'freeDeliveryThresholdCents', 'estimatedMinutes'] as const).map((key, i) => <label className="field" key={key}>
<span>{['Taxa em reais', 'Pedido mínimo em reais', 'Frete grátis a partir de reais', 'Prazo em minutos'][i]}</span>
<input type="number" min="0" step={i === 3 ? '1' : '0.01'} value={form[key] === null ? '' : form[key]! / (i === 3 ? 1 : 100)} onChange={e => setForm({ ...form, [key]: e.target.value === '' ? null : Math.round(Number(e.target.value) * (i === 3 ? 1 : 100)) })}/>
</label>)}<label>
<input type="checkbox" checked={form.enabled} onChange={e => setForm({ ...form, enabled: e.target.checked })}/> Bairro disponível</label>
<button className="button primary" disabled={busy}>Salvar bairro</button>
</form>
</Modal>}</main>;
}
