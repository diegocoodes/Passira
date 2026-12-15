'use client';
import Link from 'next/link';
import { LogOut, Settings2, Users } from 'lucide-react';
import type { AdminIdentity } from '@/lib/admin';
import { can } from '@/lib/admin';
import { requestJson } from '@/lib/api-client';
import { BrandLogo } from '../brand-logo';

export function StaffHeader({ user, title }: { user: AdminIdentity; title: string }) {
  return <header className="staff-header">
    <Link href="/admin/" aria-label="Painel Passira"><BrandLogo /></Link>
    <div className="staff-heading"><p className="eyebrow">PASSIRA SAN MARTIN</p><h1>{title}</h1></div>
    <nav aria-label="Conta administrativa" className="staff-account">
      <span><strong>{user.name}</strong><small>{user.roleName}</small></span>
      {can(user, 'employees.manage') && <Link className="button secondary" href="/admin/funcionarios/"><Users size={18} />Funcionários</Link>}
      <Link className="button secondary" href="/admin/conta/"><Settings2 size={18} />Minha conta</Link>
      <button className="button secondary" onClick={async () => { await requestJson('/api/admin/logout/', { method: 'POST' }); window.location.assign('/admin/entrar/'); }}><LogOut size={18} />Sair</button>
    </nav>
  </header>;
}
