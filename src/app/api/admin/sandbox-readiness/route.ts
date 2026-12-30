import { db } from '@/server/db';
import { requireAuth } from '@/server/auth';
import { hasPermission } from '@/server/authorization';
import { sandboxEnabled, sandboxHeaders } from '@/server/sandbox';
import { api } from '@/server/http';

export async function GET(request: Request) {
  return api(async () => {
    if (!sandboxEnabled()) return new Response(null, { status: 404 });
    const actor = await requireAuth();
    if (actor.role.slug !== 'ADMIN' || !hasPermission(actor, 'settings.manage')) return new Response(null, { status: 403 });
    const client = db();
    const [identity, migrations, automation, orders, customers, accounts, jobs, printers, agents, connections] = await Promise.all([
      client.$queryRaw<{ engineVersion: string; databaseName: string }[]>`SELECT VERSION() AS engineVersion, DATABASE() AS databaseName`,
      client.$queryRaw<{ migration_name: string; finished_at: unknown; rolled_back_at: unknown }[]>`SELECT migration_name, finished_at, rolled_back_at FROM _prisma_migrations ORDER BY started_at`,
      client.automationSettings.findUnique({ where: { id: 'store' }, select: { automaticPrintingEnabled: true, automaticAcceptanceEnabled: true } }),
      client.order.count(), client.customer.count(), client.customerAccount.count(), client.integrationJob.count(),
      client.printer.count({ where: { enabled: true } }), client.printAgent.count({ where: { enabled: true } }),
      client.integrationConnection.count({ where: { enabled: true } }),
    ]);
    return Response.json({
      sandbox: true, isolatedDatabase: identity[0]?.databaseName === 'u795723691_passira_sbx',
      engineVersion: identity[0]?.engineVersion,
      migrations: { applied: migrations.filter(m => m.finished_at && !m.rolled_back_at).map(m => m.migration_name),
        failed: migrations.filter(m => !m.finished_at && !m.rolled_back_at).length },
      automation, counts: { orders, customers, accounts, jobs, printers, agents, connections },
      oauthEnabled: process.env.CARDAPIO_WEB_ENABLED === 'true',
      operatingFlagsDisabled: ['CARDAPIO_WEB_ORDER_SYNC_ENABLED', 'CARDAPIO_WEB_QUEUE_ENABLED',
        'CARDAPIO_WEB_CATALOG_SYNC_ENABLED', 'CARDAPIO_WEB_WEBHOOK_ENABLED'].every(key => process.env[key] === 'false'),
    }, { headers: sandboxHeaders });
  }, request);
}
