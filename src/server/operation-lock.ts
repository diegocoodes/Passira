import type { Prisma } from '@/generated/prisma/client';
// A real UPDATE acquires the singleton row lock on every supported connector.
// It serializes admission and settings changes without changing the revision.
export const lockOperation = (tx: Prisma.TransactionClient) => tx.storeSettings.update({ where: { id: 'store' }, data: { revision: { increment: 0 } } });
