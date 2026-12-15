import { z } from 'zod';

export const capacityStatuses = ['accepted', 'preparing', 'ready', 'out_for_delivery'];
export const automationSchema = z.object({
  revision: z.number().int().positive(),
  automaticAcceptanceEnabled: z.boolean(),
  acceptPendingPayment: z.boolean(),
  orderLimitEnabled: z.boolean(),
  maxConcurrentOrders: z.number().int().min(1).max(10000).nullable(),
  overflowPolicy: z.enum(['ACCEPT', 'HOLD', 'REJECT']),
  manualCpfRequired: z.boolean(),
  manualCashEnabled: z.boolean(),
}).refine(v => !v.orderLimitEnabled || v.maxConcurrentOrders !== null, 'Informe o limite de pedidos simultâneos.');
export type AutomationConfig = z.infer<typeof automationSchema>;
export type StoreStatus = { open: boolean; paused: boolean; capacityReached: boolean; message: string; resumesAt: string | null };
