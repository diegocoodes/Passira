import type { Prisma } from '@/generated/prisma/client';
import { db } from './db';

export async function operationalTransaction<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try { return await db().$transaction(operation, { maxWait: 10000, timeout: 15000 }); }
    catch (error) {
      const code = (error as { code?: string }).code;
      const message = error instanceof Error ? error.message : '';
      const retryable = code === 'P2034' || /SQLITE_BUSY|database is locked|deadlock detected|Deadlock found/i.test(message);
      if (!retryable || attempt >= 3) throw error;
      await new Promise(resolve => setTimeout(resolve, 30 * 2 ** attempt));
    }
  }
}
