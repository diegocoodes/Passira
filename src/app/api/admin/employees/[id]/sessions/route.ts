import { api, checkOrigin } from '@/server/http';
import { revokeEmployeeSessions } from '@/server/employees';
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) { return api(async () => { checkOrigin(request); return revokeEmployeeSessions((await params).id); }, request); }
