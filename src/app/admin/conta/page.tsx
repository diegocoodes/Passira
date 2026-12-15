import { AdminAccountPage } from '@/components/admin/account-page';
import { adminIdentity, currentAdmin } from '@/server/auth';
import { redirect } from 'next/navigation';
export const metadata = { title: 'Minha conta | Passira', robots: { index: false, follow: false } };
export default async function Page() { const admin = await currentAdmin(); if (!admin) redirect('/admin/entrar/'); return <AdminAccountPage user={adminIdentity(admin)} />; }
