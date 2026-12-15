import { api, readJson } from '@/server/http';
import { updateEmployee } from '@/server/employees';
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) { return api(async () => updateEmployee((await params).id, await readJson(request)), request); }
