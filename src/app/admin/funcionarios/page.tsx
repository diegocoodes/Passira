import { EmployeesPage } from '@/components/admin/employees-page';
import { adminIdentity, currentAdmin } from '@/server/auth';
import { hasPermission } from '@/server/authorization';
import { redirect } from 'next/navigation';
export const metadata = { title: 'Funcionários | Passira', robots: { index: false, follow: false } };
export default async function Page() {
  const admin = await currentAdmin(); if (!admin) redirect('/admin/entrar/');
  if (!hasPermission(admin, 'employees.manage')) redirect('/admin/');
  return <EmployeesPage user={adminIdentity(admin)} />;
}
