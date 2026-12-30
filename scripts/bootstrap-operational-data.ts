import './load-env.cjs';
import { db } from '../src/server/db';
import { bootstrapOperationalData } from '../src/server/database-bootstrap';
import { databaseIssue } from '../src/server/database-health';

async function main() {
  if (!process.argv.includes('--apply')) { console.log('Simulação: prepara quatro perfis, permissões e configurações seguras. Nenhuma conta sem perfil será promovida. Use --apply para gravar no banco explicitamente configurado.'); return; }
  if (!process.env.DATABASE_URL?.trim()) throw new Error('DATABASE_URL_REQUIRED');
  await db().$transaction(tx => bootstrapOperationalData(tx), { timeout: 60000 });
  console.log('Perfis e configurações preparados. Contas, credenciais e opções existentes preservadas.');
}
main().catch(error => { console.error('Não foi possível preparar os dados:', databaseIssue(error)); process.exitCode = 1; }).finally(async () => { if (process.argv.includes('--apply') && process.env.DATABASE_URL?.trim()) await db().$disconnect(); });
