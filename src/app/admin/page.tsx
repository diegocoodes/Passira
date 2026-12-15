import { redirect } from 'next/navigation';
import { currentAdmin } from '@/server/auth';
import { hasPermission } from '@/server/authorization';
import { OverviewPage } from '@/components/admin/overview-page';
export const metadata = { title: 'Painel administrativo | Passira', robots: { index: false, follow: false } };
export default async function AdminPage() {
  const admin = await currentAdmin(); if (!admin) redirect('/admin/entrar/');
  if (!hasPermission(admin, 'dashboard.view')) redirect(hasPermission(admin, 'orders.view') ? '/admin/pedidos/' : '/admin/cozinha/');
  return <OverviewPage />;
}
