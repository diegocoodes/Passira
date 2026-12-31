import { z } from 'zod';
import { normalize } from './format';

export const orderSources = ['UNKNOWN', 'WEBSITE', 'WHATSAPP', 'PHONE', 'COUNTER', 'OTHER', 'CW_HOMOLOGATION'] as const;
export const paymentStatuses = ['UNKNOWN', 'PENDING', 'PAID', 'FAILED', 'CANCELLED', 'REFUNDED'] as const;
export const printJobStatuses = ['PENDING', 'PROCESSING', 'DISPATCHED', 'CONFIRMED', 'FAILED', 'UNKNOWN', 'CANCELLED'] as const;
export const normalizeLocality = (value: string) => normalize(value).trim().replace(/\s+/g, ' ');
export const normalizeCustomerPhone = (value: string) => value.replace(/\D/g, '');
export const optionalCents = z.number().int().min(0).max(100000000).nullable();
export const localDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
  const date = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, 'Informe uma data válida.');
export const deliveryZoneSchema = z.object({
  neighborhood: z.string().trim().min(2).max(100), city: z.string().trim().min(2).max(100),
  state: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/),
  deliveryFeeCents: optionalCents, minimumOrderCents: optionalCents.default(null),
  freeDeliveryThresholdCents: optionalCents.default(null), estimatedMinutes: z.number().int().min(1).max(1440).nullable().default(null),
  enabled: z.boolean().default(false),
}).refine(value => !value.enabled || value.deliveryFeeCents !== null, 'Defina a taxa antes de ativar o bairro.');
export const businessHourSchema = z.object({
  dayOfWeek: z.number().int().min(1).max(7), openingMinute: z.number().int().min(0).max(1439),
  closingMinute: z.number().int().min(0).max(1439), endsNextDay: z.boolean(), enabled: z.boolean(),
}).refine(value => value.endsNextDay ? value.closingMinute <= value.openingMinute : value.closingMinute > value.openingMinute, 'Confira a duração e a virada do dia.');
