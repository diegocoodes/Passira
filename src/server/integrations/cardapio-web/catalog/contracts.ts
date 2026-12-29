import { z } from 'zod';

export const externalId = z.union([z.string().min(1).max(100),z.number().int().nonnegative().safe()]).transform(String);
const money = z.number().finite().min(0).max(1000000).refine(v => Math.abs(v*100-Math.round(v*100))<0.000001, 'Valor externo com mais de duas casas decimais.');
const status = z.enum(['ACTIVE','INACTIVE','MISSING']);
const option = z.object({ id:externalId, name:z.string().min(1), external_code:z.string().nullable().optional(), status, price:money, max_quantity:z.number().int().nullable().optional(), active_stock_control:z.boolean().optional(), stock:z.number().nullable().optional() });
const group = z.object({ id:externalId, name:z.string(), status, choice_type:z.enum(['SINGLE','MULTIPLE','SUMMABLE']), price_calculation_type:z.enum(['SUM','MEAN','MAX','MIN']), minimum_quantity:z.number().int().min(0), maximum_quantity:z.number().int().min(1), options:z.array(option).max(1000) });
export const externalItemSchema = z.object({ id:externalId, name:z.string().min(1), external_code:z.string().nullable().optional(), price:money, status,
  kind:z.enum(['regular_item','combo']), available_for:z.array(z.string()), promotional_price_active:z.boolean().optional(), promotional_price:money.nullable().optional(), allowed_times:z.array(z.unknown()).optional(),
  active_stock_control:z.boolean().optional(),stock:z.number().optional(), image:z.object({image_url:z.string().optional()}).nullable().optional(),option_groups:z.array(group).max(1000), combo_steps:z.array(z.unknown()).optional() });
export const catalogSchema = z.object({categories:z.array(z.object({id:externalId,name:z.string(),status,allowed_times:z.array(z.unknown()).optional(),items:z.array(externalItemSchema).max(10000)})).max(1000)});
export const itemPageSchema = z.object({items:z.array(externalItemSchema),meta:z.object({page:z.number().int().positive(),per_page:z.number().int().min(1).max(100),total:z.number().int().min(0),total_pages:z.number().int().min(0)})});
export const paymentMethodsSchema = z.array(z.object({id:z.number().int().positive(),name:z.string(),kind:z.enum(['money','credit_card','debit_card','food_voucher','meal_voucher','pix']),brands:z.array(z.object({id:z.number().int().positive(),name:z.string()}))})).max(1000);
export const cents = (value:number) => Math.round(value*100);
export type ExternalCatalog = z.infer<typeof catalogSchema>;
export type ExternalItem = z.infer<typeof externalItemSchema>;
