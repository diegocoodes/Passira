'use client';
import { useCallback, useEffect, useState } from 'react';
import { KeyRound, LogOut, Pencil, Plus, Search, ShieldCheck } from 'lucide-react';
import type { AdminIdentity } from '@/lib/admin';
import type { EmployeePage, EmployeeRow } from '@/lib/employees';
import { createEmployeeSchema, employeeSchema, employeePasswordSchema } from '@/lib/employees';
import { roleLabels, roleSlugs } from '@/lib/permissions';
import { requestJson } from '@/lib/api-client';
import { Dialog } from '../dialog';
import { StaffHeader } from './staff-header';

export function EmployeesPage({ user }: { user: AdminIdentity }) {
  const [data, setData] = useState<EmployeePage | null>(null);
  const [query, setQuery] = useState(''), [role, setRole] = useState(''), [status, setStatus] = useState(''), [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true), [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [editor, setEditor] = useState<EmployeeRow | 'new' | null>(null), [passwordTarget, setPasswordTarget] = useState<EmployeeRow | null>(null);
  const load = useCallback(async (signal?: AbortSignal) => {
    const params = new URLSearchParams({ q: query, role, status, page: String(page) });
    const result = await requestJson<EmployeePage>(`/api/admin/employees/?${params}`, { signal });
    if (!signal?.aborted) setData(result);
  }, [query, role, status, page]);
  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true);
      load(controller.signal).catch(error => { if (!controller.signal.aborted) setError(error.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }, 200);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [load]);
  const run = async (operation: () => Promise<void>, self = false) => {
    if (busy) return; setBusy(true); setError(''); setNotice('');
    try {
      await operation(); setEditor(null); setPasswordTarget(null);
      if (self) { window.location.assign('/admin/entrar/'); return; }
      await load(); setNotice('Alterações salvas. As sessões afetadas foram encerradas.');
    } catch (error) { setError(error instanceof Error ? error.message : 'Não foi possível salvar.'); }
    finally { setBusy(false); }
  };
  return <div className="staff-page">
    <StaffHeader user={user} title="Funcionários" />
    <main className="staff-container">
      <div className="staff-page-heading"><div><h2>A equipe certa em cada tarefa</h2><p>Defina os acessos e acompanhe quem cuida da operação.</p></div><button className="button primary" onClick={() => { setError(''); setEditor('new'); }}><Plus size={18} />Cadastrar funcionário</button></div>
      {error && !editor && !passwordTarget && <p className="admin-alert" role="alert">{error}</p>}{notice && <p className="admin-success" role="status">{notice}</p>}
      <section className="admin-surface">
        <div className="staff-filters">
          <label className="field"><span>Pesquisar funcionário</span><div className="staff-search"><Search size={18} /><input value={query} onChange={event => { setQuery(event.target.value); setPage(1); }} placeholder="Nome ou email" /></div></label>
          <label className="field"><span>Perfil</span><select value={role} onChange={event => { setRole(event.target.value); setPage(1); }}><option value="">Todos os perfis</option>{roleSlugs.map(slug => <option key={slug} value={slug}>{roleLabels[slug]}</option>)}</select></label>
          <label className="field"><span>Status</span><select value={status} onChange={event => { setStatus(event.target.value); setPage(1); }}><option value="">Todos</option><option value="active">Ativos</option><option value="inactive">Inativos</option></select></label>
        </div>
        {loading && <p role="status" className="admin-empty">Carregando funcionários…</p>}
        {!loading && !data?.entries.length && <div className="admin-empty"><ShieldCheck size={32} aria-hidden="true" /><h3>Nenhum funcionário encontrado</h3><p>Revise a pesquisa ou cadastre um integrante da equipe.</p></div>}
        {!!data?.entries.length && <div className="staff-table-wrap"><table className="staff-table"><caption className="sr-only">Funcionários e permissões de acesso</caption><thead><tr><th scope="col">Funcionário</th><th scope="col">Perfil</th><th scope="col">Status</th><th scope="col">Último acesso</th><th scope="col">Ações</th></tr></thead><tbody>
          {data.entries.map(employee => <tr key={employee.id}>
            <td data-label="Funcionário"><strong>{employee.name || 'Nome não informado'}</strong><small>{employee.email}</small>{employee.id === user.id && <small>Sua conta</small>}</td>
            <td data-label="Perfil">{employee.role?.name || 'Sem acesso atribuído'}</td>
            <td data-label="Status"><span className={`staff-status ${employee.enabled ? 'active' : ''}`}>{employee.enabled ? 'Ativo' : 'Inativo'}</span></td>
            <td data-label="Último acesso">{employee.lastLoginAt ? new Date(employee.lastLoginAt).toLocaleString('pt-BR', { timeZone: 'America/Recife', dateStyle: 'short', timeStyle: 'short' }) : 'Sem acesso registrado'}</td>
            <td data-label="Ações"><div className="staff-actions">
              <button className="button secondary" aria-label={`Editar ${employee.name || employee.email}`} onClick={() => { setError(''); setEditor(employee); }}><Pencil size={16} />Editar</button>
              <button className="button secondary" aria-label={`Redefinir senha de ${employee.name || employee.email}`} onClick={() => { setError(''); setPasswordTarget(employee); }}><KeyRound size={16} />Senha</button>
              <button className="button secondary" disabled={busy} aria-label={`Encerrar sessões de ${employee.name || employee.email}`} onClick={() => { if (window.confirm('Encerrar todos os acessos deste funcionário?')) void run(async () => { await requestJson(`/api/admin/employees/${employee.id}/sessions/`, { method: 'DELETE' }); }, employee.id === user.id); }}><LogOut size={16} />Sessões</button>
            </div></td>
          </tr>)}
        </tbody></table></div>}
        {data && <nav className="staff-pagination" aria-label="Paginação dos funcionários"><span>{data.total} funcionário(s) · Página {data.page}</span><div><button className="button secondary" disabled={loading || page === 1} onClick={() => setPage(value => value - 1)}>Anterior</button><button className="button secondary" disabled={loading || page * data.pageSize >= data.total} onClick={() => setPage(value => value + 1)}>Próxima</button></div></nav>}
      </section>
    </main>
    {editor && <Dialog title={editor === 'new' ? 'Cadastrar funcionário' : 'Editar funcionário'} close={() => { if (!busy) setEditor(null); }}>
      <form className="staff-dialog-form" onSubmit={event => {
        event.preventDefault(); const fields = new FormData(event.currentTarget);
        const input = { name: fields.get('name'), email: fields.get('email'), roleSlug: fields.get('roleSlug'), enabled: fields.get('enabled') === 'on', ...(editor === 'new' ? { password: fields.get('password') } : {}) };
        const result = (editor === 'new' ? createEmployeeSchema : employeeSchema).safeParse(input);
        if (!result.success) { setError(result.error.issues[0].message); return; }
        void run(async () => { await requestJson(editor === 'new' ? '/api/admin/employees/' : `/api/admin/employees/${editor.id}/`, { method: editor === 'new' ? 'POST' : 'PATCH', body: JSON.stringify(result.data) }); }, editor !== 'new' && editor.id === user.id);
      }}>
        <label className="field"><span>Nome do funcionário</span><input name="name" required minLength={2} maxLength={100} defaultValue={editor === 'new' ? '' : editor.name || ''} /></label>
        <label className="field"><span>Email do funcionário</span><input name="email" type="email" required maxLength={191} autoComplete="off" defaultValue={editor === 'new' ? '' : editor.email} /></label>
        <label className="field"><span>Perfil de acesso</span><select name="roleSlug" defaultValue={editor === 'new' ? 'ATTENDANT' : editor.role?.slug || 'ATTENDANT'}>{roleSlugs.map(slug => <option value={slug} key={slug}>{roleLabels[slug]}</option>)}</select></label>
        <label className="admin-checkbox"><input name="enabled" type="checkbox" defaultChecked={editor === 'new' || editor.enabled} />Conta ativa</label>
        {editor === 'new' && <label className="field"><span id="employee-password-label">Senha inicial</span><input name="password" aria-labelledby="employee-password-label" aria-describedby="employee-password-help" type="password" required minLength={12} maxLength={128} autoComplete="new-password" /><small id="employee-password-help">Use pelo menos 12 caracteres e entregue por um canal privado.</small></label>}
        {error && <p role="alert" className="form-error">{error}</p>}
        <p className="admin-help">Alterar dados de acesso encerra as sessões desse funcionário. O último administrador ativo fica protegido.</p>
        <div className="staff-dialog-actions"><button type="button" className="button secondary" disabled={busy} onClick={() => setEditor(null)}>Cancelar</button><button className="button primary" disabled={busy}>{busy ? 'Salvando…' : 'Salvar funcionário'}</button></div>
      </form>
    </Dialog>}
    {passwordTarget && <Dialog title="Redefinir senha" close={() => { if (!busy) setPasswordTarget(null); }}><form className="staff-dialog-form" onSubmit={event => {
      event.preventDefault(); const fields = new FormData(event.currentTarget), password = String(fields.get('password'));
      const result = employeePasswordSchema.safeParse(password);
      if (!result.success || password !== fields.get('confirmation')) { setError(result.success ? 'As senhas precisam ser iguais.' : result.error.issues[0].message); return; }
      void run(async () => { await requestJson(`/api/admin/employees/${passwordTarget.id}/password/`, { method: 'POST', body: JSON.stringify({ password }) }); }, passwordTarget.id === user.id);
    }}>
      <p>Uma nova senha para <strong>{passwordTarget.name || passwordTarget.email}</strong>. Todas as sessões atuais serão encerradas.</p>
      <label className="field"><span>Nova senha do funcionário</span><input name="password" type="password" required minLength={12} maxLength={128} autoComplete="new-password" /></label>
      <label className="field"><span>Confirmar nova senha</span><input name="confirmation" type="password" required minLength={12} maxLength={128} autoComplete="new-password" /></label>
      {error && <p role="alert" className="form-error">{error}</p>}
      <div className="staff-dialog-actions"><button type="button" className="button secondary" disabled={busy} onClick={() => setPasswordTarget(null)}>Cancelar</button><button className="button primary" disabled={busy}>{busy ? 'Salvando…' : 'Redefinir senha'}</button></div>
    </form></Dialog>}
  </div>;
}
