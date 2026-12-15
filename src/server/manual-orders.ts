import { validateCustomer } from '@/lib/orders';
import { HttpError } from './auth';
import { manualQuoteSchema } from '@/lib/order-contracts';
import { requirePermission } from './authorization';
import { prepareOrderQuote } from './quote-order';
import { readAutomation } from './admission';

export async function manualOrderOptions() {
  await requirePermission('orders.create');
  const config = await readAutomation();
  return { manualCpfRequired: config.manualCpfRequired, manualCashEnabled: config.manualCashEnabled };
}
export async function quoteManualOrder(input: unknown, date = new Date()) {
  await requirePermission('orders.create');
  const data = manualQuoteSchema.parse(input), config=await readAutomation();
  if(data.customer.paymentTiming==='prepaid')throw new HttpError(409,'O pagamento online ainda não está disponível.');
  const reason=validateCustomer(data.customer,data.fulfillment==='delivery',{requireCpf:config.manualCpfRequired,cash:config.manualCashEnabled});
  if(reason)throw new HttpError(400,reason);
  const quote=await prepareOrderQuote(data,date);
  if(data.customer.payment==='cash'&&(data.tenderedCents===null||data.tenderedCents<quote.totalCents))throw new HttpError(400,'Informe um valor em dinheiro suficiente para o pedido.');
  return {
    subtotalCents: quote.subtotalCents, deliveryCents: quote.deliveryCents, totalCents: quote.totalCents,
    items: quote.items.map(({ title, quantity, details, unitCents }) => ({ title, quantity, details, unitCents })),
  };
}
