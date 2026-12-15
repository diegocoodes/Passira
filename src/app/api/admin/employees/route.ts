import { api, readJson } from '@/server/http';
import { createEmployee, listEmployees } from '@/server/employees';
export async function GET(request: Request) { return api(() => listEmployees(Object.fromEntries(new URL(request.url).searchParams)), request); }
export async function POST(request: Request) { return api(async () => createEmployee(await readJson(request)), request); }
