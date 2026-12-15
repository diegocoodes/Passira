import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { currentAdmin, adminIdentity } from '@/server/auth';
import { AdminShell } from '@/components/admin/admin-shell';
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const path = (await headers()).get('x-passira-path') || '';
  if (path.startsWith('/admin/entrar')) return children;
  const actor = await currentAdmin(); if (!actor) redirect('/admin/entrar/');
  return <AdminShell user={adminIdentity(actor)}>{children}</AdminShell>;
}
