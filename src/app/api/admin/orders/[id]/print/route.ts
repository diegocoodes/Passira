import { z } from 'zod';
import { api, checkOrigin } from '@/server/http';
import { manualPrintLines } from '@/server/manual-print';
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) { return api(async () => {
  checkOrigin(request); return manualPrintLines(z.coerce.number().int().positive().parse((await params).id));
}, request); }
