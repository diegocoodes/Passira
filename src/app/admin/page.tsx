import { redirect } from 'next/navigation';
import { currentAdmin, adminIdentity } from '@/server/auth';
import { AdminPanel } from '@/components/admin-panel';
import { StaffHome } from '@/components/admin/staff-home';
export const metadata = { title: 'Painel administrativo | Passira', robots: { index: false, follow: false } };
export default async function AdminPage() {
  const admin = await currentAdmin(); if (!admin) redirect('/admin/entrar/');
  const user = adminIdentity(admin);
  return user.roleSlug === 'ADMIN' ? <AdminPanel email={admin.email} /> : <StaffHome user={user} />;
}
