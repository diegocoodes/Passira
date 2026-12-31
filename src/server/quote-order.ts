import type { Prisma } from '@/generated/prisma/client';
import type { CartItem, Customer, Fulfillment, ItemConfiguration } from '@/data/types';
import { createMenu } from '@/lib/menu';
import { indexCatalog } from '@/data/menu';
import { normalize } from '@/lib/format';
import { getCatalog, json } from './catalog';
import { db } from './db';
import { HttpError } from './auth';

export type QuoteInput = { items: CartItem[]; fulfillment: Fulfillment; customer: Pick<Customer, 'neighborhood'> };
// Internal overlays are supplied only by trusted server services, never request JSON.
export async function prepareOrderQuote(input: QuoteInput, date = new Date(), tx: Prisma.TransactionClient = db(), deliveryOverlay?: NonNullable<import('@/data/types').Catalog['deliveryZones']>) {
  if (new Set(input.items.map(item => item.id)).size !== input.items.length) throw new HttpError(400, 'Há itens duplicados no pedido.');
  const stored = await getCatalog(tx);
  const catalog = deliveryOverlay ? {...stored, deliveryZones: deliveryOverlay, deliveryRegions: []} : stored;
  const menu = createMenu(catalog), { productById } = indexCatalog(catalog);
  const totals = menu.cartTotals(input.items, input.fulfillment, input.customer.neighborhood, date);
  if (totals.hasErrors) throw new HttpError(400, totals.rows.find(row => row.error)?.error || 'Revise os itens do pedido.');
  if (totals.total === null || totals.fee === null) throw new HttpError(400, totals.deliveryError || 'A taxa de entrega não está definida para este bairro.');
  const [variants, additions,settings] = await Promise.all([tx.variant.findMany(), tx.additionCost.findMany(),tx.storeSettings.findUnique({where:{id:'store'}})]);
  const costByPrice = new Map(variants.map(v => [v.id, v.unitCostCents])), costByAddition = new Map(additions.map(a => [a.id, a.costCents]));
  const costOf = (item: ItemConfiguration): number | null => {
    const price = catalog.prices.find(p => p.id === item.priceId)!;
    const flavors = productById[item.productId].kind === 'pizza' ? item.flavorIds : [];
    const ids = flavors.length ? flavors.map(id => catalog.prices.find(p => p.productId === id && p.sizeId === price.sizeId)?.id) : [price.id];
    const costs = ids.map(id => id ? costByPrice.get(id) : null);
    if (costs.some(cost => cost === undefined || cost === null)) return null;
    let cost = costs.reduce<number>((sum, c) => sum + c!, 0) / costs.length;
    for (const group of item.selections) for (const [id, quantity] of Object.entries(group.quantities)) if (quantity) {
      const addition = costByAddition.get(id);
      if (addition === undefined || addition === null) return null;
      cost += addition * quantity / (group.scope === 'flavor' ? Math.max(1, flavors.length) : 1);
    }
    return Math.round(cost);
  };
  const zone = input.fulfillment === 'delivery' ? catalog.deliveryZones?.find(z => normalize(`${z.neighborhood}, ${z.city}, ${z.state}`) === normalize(input.customer.neighborhood) || normalize(z.neighborhood) === normalize(input.customer.neighborhood)) : null;
  return {
    subtotalCents: totals.subtotal, deliveryCents: totals.fee, totalCents: totals.total, deliveryZoneId: deliveryOverlay ? null : zone?.id ?? null,
    estimatedMinutes:input.fulfillment==='delivery'?zone?.estimatedMinutes??null:settings?.estimatedPreparationMinutes??null,
    items: totals.rows.map(row => ({ productId: row.item.productId, title: productById[row.item.productId].name, quantity: row.item.quantity, categoryId: productById[row.item.productId].categoryId, categoryName: catalog.categories.find(c=>c.id===productById[row.item.productId].categoryId)?.name||null, configuration: json(row.item), details: json(menu.itemDetails(row.item)), unitCents: row.cents!, unitCostCents: costOf(row.item) })),
  };
}
