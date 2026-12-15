import { api, readJson } from '@/server/http';
import { resetEmployeePassword } from '@/server/employees';
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) { return api(async () => resetEmployeePassword((await params).id, await readJson(request)), request); }
