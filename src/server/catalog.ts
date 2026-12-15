import { readHours } from './business-hours';
import { db } from './db';
import { initialCatalog } from '@/data/menu';
import type { Catalog, Product, Price } from '@/data/types';
import type { Prisma } from '@/generated/prisma/client';

export const json = (value: unknown) => JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
export async function seedCatalog() {
  if (await db().catalogSetting.findUnique({ where: { id: 'catalog' } })) return;
  await db().$transaction(async tx => {
    const categories = new Set((await tx.category.findMany({ select: { id: true } })).map(row => row.id));
    const products = new Set((await tx.product.findMany({ select: { id: true } })).map(row => row.id));
    const variants = new Set((await tx.variant.findMany({ select: { id: true } })).map(row => row.id));
    const newCategories = initialCatalog.categories.filter(row => !categories.has(row.id)).map(category => ({ id: category.id, name: category.name, data: json(category) }));
    const newProducts = initialCatalog.products.filter(row => !products.has(row.id)).map(product => ({ id: product.id, categoryId: product.categoryId, name: product.name, data: json(product) }));
    const newVariants = initialCatalog.prices.filter(row => !variants.has(row.id)).map(price => ({ id: price.id, productId: price.productId, data: json(price) }));
    if (newCategories.length) await tx.category.createMany({ data: newCategories });
    if (newProducts.length) await tx.product.createMany({ data: newProducts });
    if (newVariants.length) await tx.variant.createMany({ data: newVariants });
    const { products: _products, prices: _prices, categories: _categories, ...settings } = initialCatalog;
    await tx.catalogSetting.create({ data: { id: 'catalog', data: json(settings) } });
  }, { timeout: 60000 });
}

export async function getCatalog(client: Prisma.TransactionClient = db()): Promise<Catalog> {
  const [categories, products, variants, settings] = await Promise.all([
    client.category.findMany(), client.product.findMany({ where: { deletedAt: null }, orderBy: { id: 'asc' } }),
    client.variant.findMany({ where: { product: { deletedAt: null } } }), client.catalogSetting.findUnique({ where: { id: 'catalog' } }),
  ]);
  if (!settings) throw new Error('Banco não inicializado. Execute npm run db:setup.');
  const [hours,operational,zones]=await Promise.all([readHours(client),client.storeSettings.findUnique({where:{id:'store'}}),client.deliveryZone.findMany({where:{enabled:true,deliveryFeeCents:{not:null}},orderBy:{id:'asc'}})]);
  return { ...settings.data as unknown as Omit<Catalog, 'categories' | 'products' | 'prices'>,
    businessHours:hours, deliveryZones:operational?.deliveryZonesEnabled?zones.map(({id,neighborhood,city,state,deliveryFeeCents,minimumOrderCents,freeDeliveryThresholdCents,estimatedMinutes})=>({id,neighborhood,city,state,deliveryFeeCents,minimumOrderCents,freeDeliveryThresholdCents,estimatedMinutes})):undefined,
    categories: categories.map(row => row.data as unknown as Catalog['categories'][number]),
    products: products.map(row => row.data as unknown as Product),
    ...(operational?.deliveryZonesEnabled?{deliveryRegions:zones.map(z=>({id:z.id,name:z.neighborhood,neighborhoods:[z.neighborhood+', '+z.city+', '+z.state],feeCents:z.deliveryFeeCents}))}:{}),
    prices: variants.map(row => row.data as unknown as Price),
  };
}
