'use client';
import { useEffect, useState } from 'react';
import { useAdminResource } from './use-admin-resource';
import { requestJson } from '@/lib/api-client';
import { PageHeader, Notification, LoadingState } from './ui';
import type { HoursConfig } from '@/lib/business-hours';
const days = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
const time = (v: number) => String(Math.floor(v / 60)).padStart(2, '0') + ':' + String(v % 60).padStart(2, '0');
const minutes = (v: string) => { const [h, m] = v.split(':').map(Number); return h * 60 + m; };
export function HoursPage() {
    const resource = useAdminResource<HoursConfig>('/api/admin/business-hours/');
    const [form, setForm] = useState<HoursConfig | null>(null), [error, setError] = useState(''), [busy, setBusy] = useState(false), [saved, setSaved] = useState(false);
    useEffect(() => { if (resource.data)
        setForm(resource.data); }, [resource.data]);
    if (!form)
        return <main>
<LoadingState />
<Notification error>{resource.error}</Notification>
</main>;
    const shifts = (rows: HoursConfig['exceptions'][number]['shifts'], change: (rows: HoursConfig['exceptions'][number]['shifts']) => void) => <>{rows.map((s, i) => <div className="shift-row" key={i}>
<label className="field">
<span>Abre</span>
<input required type="time" value={time(s.openingMinute)} onChange={e => change(rows.map((r, j) => j === i ? { ...r, openingMinute: minutes(e.target.value) } : r))}/>
</label>
<label className="field">
<span>Fecha</span>
<input required type="time" value={time(s.closingMinute)} onChange={e => change(rows.map((r, j) => j === i ? { ...r, closingMinute: minutes(e.target.value) } : r))}/>
</label>
<label>
<input type="checkbox" checked={s.endsNextDay} onChange={e => change(rows.map((r, j) => j === i ? { ...r, endsNextDay: e.target.checked } : r))}/> Fecha no dia seguinte</label>
<button type="button" className="text-button" onClick={() => change(rows.filter((_, j) => j !== i))}>Remover turno</button>
</div>)}<button type="button" className="button secondary" onClick={() => change([...rows, { openingMinute: 600, closingMinute: 1380, endsNextDay: false }])}>Adicionar turno</button>
</>;
    return <main>
<PageHeader title="Horários de atendimento" description="Horário de Recife. Intervalos sem turno ficam fechados. Exceções substituem o dia inteiro, inclusive turnos da véspera."/>
<Notification error>{error || resource.error}</Notification>{saved && <Notification>Horários salvos.</Notification>}<form onSubmit={async (e) => { e.preventDefault(); setBusy(true); setError(''); setSaved(false); try {
        setForm(await requestJson('/api/admin/business-hours/', { method: 'PUT', body: JSON.stringify(form) }));
        setSaved(true);
    }
    catch (e) {
        setError((e as Error).message);
    }
    finally {
        setBusy(false);
    } }}>
<section className="admin-surface">
<label>
<input type="checkbox" checked={form.enabled} onChange={e => setForm({ ...form, enabled: e.target.checked })}/> Aplicar estes horários no atendimento</label>
<p>Enquanto desativado, permanecem os horários anteriores.</p>
</section>{days.map((day, index) => <section className="admin-surface" key={day}>
<h3>{day}</h3>{shifts(form.weekly.filter(s => s.dayOfWeek === index + 1), rows => setForm({ ...form, weekly: [...form.weekly.filter(s => s.dayOfWeek !== index + 1), ...rows.map(s => ({ ...s, dayOfWeek: index + 1, enabled: true }))] }))}</section>)}<section className="admin-surface">
<h3>Datas especiais</h3>{form.exceptions.map((exception, i) => <div className="admin-surface" key={i}>
<label className="field">
<span>Data especial</span>
<input required type="date" value={exception.date} onChange={e => setForm({ ...form, exceptions: form.exceptions.map((r, j) => i === j ? { ...r, date: e.target.value } : r) })}/>
</label>
<label>
<input type="checkbox" checked={exception.closed} onChange={e => setForm({ ...form, exceptions: form.exceptions.map((r, j) => i === j ? { ...r, closed: e.target.checked, shifts: [] } : r) })}/> Fechado neste dia</label>{!exception.closed && shifts(exception.shifts, rows => setForm({ ...form, exceptions: form.exceptions.map((r, j) => i === j ? { ...r, shifts: rows } : r) }))}<button type="button" className="text-button" onClick={() => setForm({ ...form, exceptions: form.exceptions.filter((_, j) => i !== j) })}>Remover data</button>
</div>)}<button type="button" className="button secondary" onClick={() => setForm({ ...form, exceptions: [...form.exceptions, { date: '', closed: true, shifts: [] }] })}>Adicionar data especial</button>
</section>
<button disabled={busy} className="button primary">Salvar horários</button>
<button type="button" className="button secondary" onClick={resource.refresh}>Recarregar configuração</button>
</form>
</main>;
}
