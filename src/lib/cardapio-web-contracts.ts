import { z } from 'zod';

export const externalStatuses = ['waiting_confirmation','pending_payment','pending_online_payment','scheduled_confirmed','confirmed','ready','released','waiting_to_catch','delivered','canceling','canceled','closed'] as const;
export const jobStatuses = ['PENDING','PROCESSING','SENT','CONFIRMED','FAILED','RETRY_SCHEDULED','UNKNOWN','CANCELLED','REQUIRES_REVIEW'] as const;
export const integrationResultLabels: Record<string, string> = { PENDING:'Aguardando envio', PROCESSING:'Enviando', SENT:'Recebido pelo Cardápio Web', CONFIRMED:'Confirmado externamente', FAILED:'Erro de integração', RETRY_SCHEDULED:'Nova tentativa agendada', UNKNOWN:'Resultado desconhecido', CANCELLED:'Envio cancelado', REQUIRES_REVIEW:'Necessita conferência' };
export const deliveryContextSchema = z.object({ city:z.string().trim().min(2).max(100), state:z.string().regex(/^[A-Z]{2}$/), latitude:z.number().min(-90).max(90), longitude:z.number().min(-180).max(180) }).strict();
export const syncSettingsSchema = z.object({ revision:z.number().int().positive(), paused:z.boolean(), statusSyncEnabled:z.boolean(), channels:z.array(z.enum(['WEBSITE','WHATSAPP','PHONE','COUNTER'])).max(4) }).strict();
