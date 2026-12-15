'use client';
import { useState } from 'react';
import type { AdminIdentity } from '@/lib/admin';
import { requestJson } from '@/lib/api-client';
import { StaffHeader } from './staff-header';

export function AdminAccountPage({ user }: { user: AdminIdentity }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  return <div className="staff-page"><StaffHeader user={user} title="Minha conta" /><main className="staff-container staff-account-page">
    <section className="admin-surface"><h2>{user.name}</h2><p>{user.email}</p><p>{user.roleName}</p><h3>Alterar minha senha</h3>
      <form className="staff-dialog-form" onSubmit={async event => {
        event.preventDefault(); if (busy) return; setBusy(true); setError(''); const fields = new FormData(event.currentTarget);
        if (fields.get('password') !== fields.get('confirmation')) { setError('As senhas precisam ser iguais.'); setBusy(false); return; }
        try { await requestJson('/api/admin/password/', { method: 'POST', body: JSON.stringify({ current: fields.get('current'), password: fields.get('password') }) }); window.location.assign('/admin/entrar/'); }
        catch (error) { setError(error instanceof Error ? error.message : 'Não foi possível alterar.'); setBusy(false); }
      }}>
        <label className="field"><span>Minha senha atual</span><input type="password" name="current" required autoComplete="current-password" maxLength={256} /></label>
        <label className="field"><span>Minha nova senha</span><input type="password" name="password" required minLength={12} maxLength={128} autoComplete="new-password" /></label>
        <label className="field"><span>Confirmar minha nova senha</span><input type="password" name="confirmation" required minLength={12} maxLength={128} autoComplete="new-password" /></label>
        {error && <p className="form-error" role="alert">{error}</p>}<button className="button primary" disabled={busy}>{busy ? 'Salvando…' : 'Alterar minha senha'}</button>
      </form>
      <button className="button secondary" disabled={busy} onClick={async () => {
        if (!window.confirm('Encerrar seus acessos em todos os dispositivos?')) return;
        setBusy(true); setError('');
        try { await requestJson('/api/admin/sessions/', { method: 'DELETE' }); window.location.assign('/admin/entrar/'); }
        catch (error) { setError(error instanceof Error ? error.message : 'Não foi possível encerrar.'); setBusy(false); }
      }}>Encerrar meus acessos</button>
    </section>
  </main></div>;
}
