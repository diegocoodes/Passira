import 'dotenv/config';
import { db } from '../src/server/db';
import { importDeliveryRegions } from '../src/server/delivery-import';
import { databaseIssue } from '../src/server/database-health';

const option = (name: string) => process.argv.find(value => value.startsWith(`--${name}=`))?.slice(name.length + 3);
async function main() {
  if (!process.env.DATABASE_URL?.trim()) throw new Error('DATABASE_URL_REQUIRED');
  console.log(JSON.stringify(await importDeliveryRegions({ city: option('city'), state: option('state'), apply: process.argv.includes('--apply') }), null, 2));
}
main().catch(error => { console.error('Não foi possível analisar a importação:', databaseIssue(error)); process.exitCode = 1; }).finally(async () => { if (process.env.DATABASE_URL?.trim()) await db().$disconnect(); });
