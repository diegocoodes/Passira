import { HistoryPage } from '@/components/admin/history-page';
import { ManualOrderPage } from '@/components/admin/manual-order-page';
import { AutomationPage } from '@/components/admin/automation-page';
import { PausesPage } from '@/components/admin/pause-control';
import { OrderCenter } from '@/components/admin/order-center';
import { DeliveryPage } from '@/components/admin/delivery-page';
import { HoursPage } from '@/components/admin/hours-page';
import { notFound, redirect } from 'next/navigation';
import { adminIdentity, currentAdmin } from '@/server/auth';
import { hasPermission } from '@/server/authorization';
import { adminNavigation } from '@/lib/admin-navigation';
import { ProductsPage } from '@/components/admin/products-page';
import { OrdersPage } from '@/components/admin/orders-page';
import { ExpensesPage } from '@/components/admin/expenses-page';
import { OverviewPage } from '@/components/admin/overview-page';
import { CatalogModule } from '@/components/admin/catalog-module';
import { AdminLogs } from '@/components/admin-logs';
import { StaffHome } from '@/components/admin/staff-home';
export const metadata = { robots: { index: false, follow: false } };
export default async function ModulePage({ params }: { params: Promise<{ module: string }> }) {
  const { module } = await params;
  const item = adminNavigation.find(item => item.href === `/admin/${module}/`);
  if (!item) notFound();
  const actor = await currentAdmin(); if (!actor) redirect('/admin/entrar/');
  if (!hasPermission(actor, item.permission)) redirect('/admin/');
  const user = adminIdentity(actor);
  switch (module) {
    case 'novo-pedido': return <ManualOrderPage user={user}/>;
    case 'automacao':return <AutomationPage/>;
    case 'pausas':return <PausesPage/>;
    case 'produtos': return <ProductsPage user={user} />;
    case 'pedidos': return <OrderCenter user={user} />;
    case 'historico': return <HistoryPage user={user}/>;
    case 'cozinha': return <OrderCenter user={user} />;
    case 'despesas': return <ExpensesPage />;
    case 'registros': return <main><AdminLogs /></main>;
    case 'conteudo': return <CatalogModule module="content" />;
    case 'entrega': return <DeliveryPage />;
    case 'horarios': return <HoursPage />;
    case 'custos': return <><OverviewPage /><CatalogModule module="costs" /></>;
    default: notFound();
  }
}
