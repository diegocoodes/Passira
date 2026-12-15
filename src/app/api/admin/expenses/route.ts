import { api, readJson, checkOrigin } from '@/server/http';
import { createExpense, deleteExpense, listExpenses } from '@/server/admin-queries';
export async function GET(request: Request) { return api(() => listExpenses(Object.fromEntries(new URL(request.url).searchParams)), request); }
export async function POST(request: Request) { return api(async () => createExpense(await readJson(request)), request); }
export async function DELETE(request: Request) { return api(async () => { checkOrigin(request); return deleteExpense(new URL(request.url).searchParams.get('id') || ''); }, request); }
