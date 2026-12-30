import './load-env.cjs';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, relative, isAbsolute } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { inspectCardapioWebEnvironment } from '../src/server/integrations/cardapio-web/diagnostics';

// Local read-only audit. No network, token requests, migrations or writes.
function localDatabaseReady() {
  const url = process.env.DATABASE_URL || '';
  if (!url.startsWith('file:') || /[?#]/.test(url)) return false;
  const file = resolve(url.slice(5));
  const withinPrisma = relative(resolve('prisma'), file);
  if (withinPrisma.startsWith('..') || isAbsolute(withinPrisma) || !existsSync(file)) return false;
  let database: DatabaseSync | undefined;
  try {
    database = new DatabaseSync(file, { readOnly: true });
    const applied = database.prepare('SELECT migration_name, checksum, finished_at, rolled_back_at FROM _prisma_migrations').all();
    if (applied.some(row => !row.finished_at && !row.rolled_back_at)) return false;
    const migrations = 'prisma/sqlite/migrations';
    for (const name of readdirSync(migrations).filter(name => /^\d/.test(name))) {
      const checksum = createHash('sha256').update(readFileSync(`${migrations}/${name}/migration.sql`)).digest('hex');
      if (!applied.some(row => row.migration_name === name && row.finished_at && !row.rolled_back_at && row.checksum === checksum)) return false;
    }
    const tables = ['IntegrationConnection', 'IntegrationToken', 'IntegrationOAuthState', 'SystemLog',
      'IntegrationWebhookEvent', 'IntegrationProductMapping', 'IntegrationOptionMapping', 'IntegrationPaymentMapping',
      'IntegrationCatalogSnapshot', 'IntegrationOrder', 'IntegrationJob', 'IntegrationJobAttempt'];
    for (const table of tables) database.prepare(`SELECT 1 FROM "${table}" LIMIT 1`).get();
    return true;
  } catch { return false; }
  finally { database?.close(); }
}

const option = (name: string) => process.argv.find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const result = inspectCardapioWebEnvironment(process.env, {
  executionOrigin: option('origin') || 'http://127.0.0.1:3000',
  registeredCallback: option('registered-callback'),
  databaseReady: localDatabaseReady(),
});
console.log(JSON.stringify(result, null, 2));
if (result.integracao !== 'pronta') process.exitCode = 2;
