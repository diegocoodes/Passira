'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { CartItem, Catalog, Customer, Fulfillment, Order, Product } from '@/data/types';
import type { AdminIdentity } from '@/lib/admin';
import { can } from '@/lib/admin';
import { ApiError, requestJson, moneyToCents } from '@/lib/api-client';
import { brl, formatPhone, formatCpf, formatCep } from '@/lib/format';
import { orderText, paymentLabels } from '@/lib/orders';
import type { ManualOrderInput } from '@/lib/order-contracts';
import type { quoteManualOrder } from '@/server/manual-orders';
import type { listCustomerAddresses, listOperationalCustomers } from '@/server/operational-customers';
import { MenuScope } from '../menu-provider';
import { ProductCustomizer } from '../product-customizer';
import { useAdminResource } from './use-admin-resource';
import { Modal, PageHeader, Notification, LoadingState } from './ui';

type Contact = Customer & { city: string; state: string };
type Quote = Awaited<ReturnType<typeof quoteManualOrder>>;
type Address = Awaited<ReturnType<typeof listCustomerAddresses>>['entries'][number];
const emptyContact: Contact = { name: '', phone: '', cpf: '',paymentTiming:'delivery', cep: '', street: '', number: '', neighborhood: '', complement: '', note: '', payment: 'pix', city: '', state: 'PE' };
const sourceLabels = { WHATSAPP: 'WhatsApp', PHONE: 'Telefone', COUNTER: 'Balcão' };

export function ManualOrderPage({ user }: { user: AdminIdentity }) {
  const resource = useAdminResource<{ catalog: Catalog }>('/api/admin/catalog/');
  const options = useAdminResource<{ manualCpfRequired: boolean; manualCashEnabled: boolean }>('/api/admin/orders/quote/');
  return <main><PageHeader title="Novo pedido manual" description="Monte um pedido de WhatsApp, telefone ou balcão. Confira as opções e os valores antes de registrar."><button className="button secondary" onClick={()=>{resource.refresh();options.refresh();}}>Atualizar cardápio</button></PageHeader>
    <Notification error>{resource.error || options.error}</Notification>
    {resource.data && options.data ? <ManualComposer catalog={resource.data.catalog} options={options.data} user={user} /> : <LoadingState />}
  </main>;
}

function ManualComposer({ catalog, options, user }: { catalog: Catalog; options: { manualCpfRequired: boolean; manualCashEnabled: boolean }; user: AdminIdentity }) {
  const [source, setSource] = useState<ManualOrderInput['source']>('WHATSAPP'), [method, setMethod] = useState<Fulfillment>('pickup');
  const [customer, setCustomer] = useState<Contact>({ ...emptyContact }), [customerId, setCustomerId] = useState<string | null>(null);
  const [saveCustomer, setSaveCustomer] = useState(can(user, 'customers.write')), [saveAddress, setSaveAddress] = useState(false);
  const [query, setQuery] = useState(''), [results, setResults] = useState<Awaited<ReturnType<typeof listOperationalCustomers>> | null>(null), [addresses, setAddresses] = useState<Address[]>([]);
  const [searchBusy, setSearchBusy] = useState(false), [searchPage, setSearchPage] = useState(1);
  const [productQuery, setProductQuery] = useState(''), [productPage, setProductPage] = useState(1), [product, setProduct] = useState<Product | null>(null), [editing, setEditing] = useState<CartItem | undefined>();
  const [items, setItems] = useState<CartItem[]>([]), [cash, setCash] = useState(''), [quote, setQuote] = useState<{ data: Quote; fingerprint: string } | null>(null);
  const [error, setError] = useState(''), [busy, setBusy] = useState(false), [pending, setPending] = useState<string | null>(null), [order, setOrder] = useState<Order | null>(null);
  const key = useRef(''), submitting = useRef(false);
  useEffect(() => { key.current = crypto.randomUUID(); }, []);
  const payload = { source, fulfillment: method, customer, customerId, saveCustomer, saveAddress, items, tenderedCents: customer.payment === 'cash' ? cash : null };
  let cashPreview:number|null=null;try{cashPreview=moneyToCents(cash);}catch{}
  const fingerprint = JSON.stringify(payload), confirmedQuote = quote?.fingerprint === fingerprint ? quote.data : null;
  const contactField = (field: keyof Contact, value: string) => setCustomer(previous => ({ ...previous, [field]: value }));
  const search = async (page = 1) => {
    setSearchBusy(true); setError('');
    try { setResults(await requestJson('/api/admin/customers/?' + new URLSearchParams({ q: query, page: String(page) }))); setSearchPage(page); }
    catch (e) { setError((e as Error).message); } finally { setSearchBusy(false); }
  };
  const chooseCustomer = async (row: { id: string; name: string; phone: string }) => {
    setSearchBusy(true); setError('');
    try {
      const data = await requestJson<Awaited<ReturnType<typeof listCustomerAddresses>>>(`/api/admin/customers/${row.id}/addresses/`);
      setCustomerId(row.id); setCustomer({ ...emptyContact, name: row.name, phone: formatPhone(row.phone) }); setAddresses(data.entries); setResults(null); setSaveAddress(false);
    } catch (e) { setError((e as Error).message); } finally { setSearchBusy(false); }
  };
  const body = () => ({ ...payload, tenderedCents: customer.payment === 'cash' ? moneyToCents(cash) : null });
  const review = async () => {
    setBusy(true); setError('');
    try { const data = await requestJson<Quote>('/api/admin/orders/quote/', { method: 'POST', body: JSON.stringify(body()) }); setQuote({ data, fingerprint }); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const submit = async () => {
    if (submitting.current) return;
    if (!pending && !confirmedQuote) return;
    submitting.current = true; setBusy(true); setError('');
    try {
      const serialized = pending || JSON.stringify({ ...body(), requestKey: key.current, expectedTotalCents: confirmedQuote!.totalCents });
      setPending(serialized);
      const saved = await requestJson<Order>('/api/admin/orders/', { method: 'POST', body: serialized });
      setOrder(saved); setPending(null);
    } catch (e) {
      setError((e as Error).message);
      if (e instanceof ApiError && e.status < 500) { setPending(null); setQuote(null); key.current = crypto.randomUUID(); }
    } finally { submitting.current = false; setBusy(false); }
  };
  if (order) return <section className="admin-surface"><h3>Pedido {order.id} registrado</h3><p>{brl(order.totalCents)} · {order.status === 'accepted' ? 'Aceito automaticamente' : 'Recebido para conferência'}</p><p>O pagamento continua pendente de recebimento.</p><pre className="manual-summary">{orderText(order)}</pre><div className="staff-dialog-actions">
    <a className="button primary" target="_blank" rel="noopener noreferrer" href={`https://wa.me/55${order.customer.phone.replace(/\D/g, '')}?text=${encodeURIComponent(orderText(order))}`}>Compartilhar resumo no WhatsApp</a>
    <Link className="button secondary" href="/admin/pedidos/">Abrir central de pedidos</Link>
    <button className="button secondary" onClick={() => { setOrder(null); setItems([]); setQuote(null); setCustomer({ ...emptyContact }); setCustomerId(null); setAddresses([]); setCash(''); setSaveAddress(false); key.current = crypto.randomUUID(); }}>Criar outro pedido</button>
  </div></section>;
  const filtered = catalog.products.filter(p => p.enabled && !p.blocked && p.name.toLocaleLowerCase('pt-BR').includes(productQuery.toLocaleLowerCase('pt-BR')));
  return <MenuScope catalog={catalog}>
    <Notification error>{error}</Notification>{pending && <Notification>Resultado ainda não confirmado. Os dados ficaram protegidos contra edição. Use Consultar tentativa para repetir o mesmo envio sem duplicar o pedido.</Notification>}
    <fieldset className="manual-composer" disabled={busy || pending !== null}><legend className="sr-only">Composição do pedido manual</legend>
      <section className="admin-surface"><h3>Origem e modalidade</h3><div className="admin-form-grid">
        <label className="field"><span>Origem do pedido</span><select value={source} onChange={e => setSource(e.target.value as ManualOrderInput['source'])}>{Object.entries(sourceLabels).map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></label>
        <label className="field"><span>Modalidade do pedido</span><select value={method} onChange={e => setMethod(e.target.value as Fulfillment)}><option value="pickup">Retirada</option><option value="delivery">Entrega</option></select></label>
      </div></section>
      {can(user, 'customers.view') && <section className="admin-surface"><h3>Buscar cliente cadastrado</h3><div className="manual-search"><label className="field"><span>Nome ou telefone do cliente</span><input type="search" minLength={2} value={query} onChange={e => { setQuery(e.target.value); setResults(null); }} /></label><button className="button secondary" disabled={searchBusy || query.trim().length < 2} onClick={() => void search()}>Buscar cliente</button></div>
        {results?.entries.map(row => <button className="manual-customer button secondary" key={row.id} onClick={() => void chooseCustomer(row)} disabled={searchBusy}>{row.name} · {row.phone}</button>)}{results && !results.entries.length && <p>Nenhum cliente encontrado.</p>}
        {results && <div className="staff-dialog-actions"><button className="button secondary" disabled={searchBusy || searchPage === 1} onClick={() => void search(searchPage - 1)}>Clientes anteriores</button><button className="button secondary" disabled={searchBusy || !results.nextPage} onClick={() => void search(results.nextPage!)}>Próximos clientes</button></div>}
        {customerId && <><p>Usando cliente cadastrado. Edições abaixo valem para este pedido.</p><button className="text-button" onClick={() => { setCustomerId(null); setCustomer({ ...emptyContact }); setAddresses([]); setSaveAddress(false); }}>Usar novo cliente</button></>}
      </section>}
      <section className="admin-surface"><h3>Dados do cliente</h3><div className="admin-form-grid">
        <label className="field"><span>Nome do cliente</span><input required minLength={2} maxLength={100} autoComplete="off" value={customer.name} onChange={e => contactField('name', e.target.value)} /></label>
        <label className="field"><span>Telefone do cliente</span><input required inputMode="tel" autoComplete="off" value={customer.phone} onChange={e => contactField('phone', formatPhone(e.target.value))} /></label>
        <label className="field"><span>CPF do cliente {options.manualCpfRequired ? '(obrigatório)' : '(opcional)'}</span><input required={options.manualCpfRequired} inputMode="numeric" autoComplete="off" value={customer.cpf} onChange={e => contactField('cpf', formatCpf(e.target.value))} /></label>
      </div>{can(user, 'customers.write') && !customerId && <label className="operation-toggle"><input type="checkbox" checked={saveCustomer} onChange={e => setSaveCustomer(e.target.checked)} />Guardar este cliente para próximos pedidos</label>}</section>
      {method === 'delivery' && <section className="admin-surface"><h3>Endereço de entrega</h3>
        {!!addresses.length && <label className="field"><span>Endereço salvo</span><select defaultValue="" onChange={e => { const a = addresses.find(a => a.id === e.target.value); if (a) setCustomer(c => ({ ...c, cep: formatCep(a.postalCode), street: a.street, number: a.number, neighborhood: a.neighborhood, city: a.city, state: a.state, complement: a.complement || '' })); setSaveAddress(false); }}><option value="">Escolha um endereço</option>{addresses.map(a => <option key={a.id} value={a.id}>{a.street}, {a.number} · {a.neighborhood}</option>)}</select></label>}
        <div className="admin-form-grid">{(['cep', 'street', 'number', 'neighborhood', 'city', 'state', 'complement'] as const).map((field, index) => <label className="field" key={field}><span>{['CEP da entrega', 'Rua da entrega', 'Número da entrega', 'Bairro da entrega', 'Cidade da entrega', 'UF da entrega', 'Complemento da entrega'][index]}</span><input required={!['complement', 'city', 'state'].includes(field) || saveAddress} maxLength={field === 'state' ? 2 : field === 'neighborhood' ? 300 : 150} value={customer[field]} onChange={e => contactField(field, field === 'cep' ? formatCep(e.target.value) : e.target.value)} list={field === 'neighborhood' ? 'manual-neighborhoods' : undefined} /></label>)}</div>
        <datalist id="manual-neighborhoods">{catalog.deliveryRegions.flatMap(r => r.neighborhoods.map(n => <option key={r.id + n} value={n} />))}</datalist>
        {can(user, 'customers.write') && <label className="operation-toggle"><input type="checkbox" checked={saveAddress} onChange={e => setSaveAddress(e.target.checked)} />Salvar este endereço para próximos pedidos</label>}
      </section>}
      <section className="admin-surface"><h3>Produtos</h3><label className="field"><span>Buscar produto para o pedido</span><input type="search" value={productQuery} onChange={e => { setProductQuery(e.target.value); setProductPage(1); }} /></label>
        <div className="manual-products">{filtered.slice((productPage - 1) * 12, productPage * 12).map(p => <button className="button secondary" key={p.id} onClick={() => { setProduct(p); setEditing(undefined); }}>{p.name}</button>)}</div>
        {!filtered.length && <p>Nenhum produto encontrado.</p>}<div className="staff-dialog-actions"><button className="button secondary" disabled={productPage <= 1} onClick={() => setProductPage(productPage - 1)}>Produtos anteriores</button><span>Página {productPage}</span><button className="button secondary" disabled={productPage * 12 >= filtered.length} onClick={() => setProductPage(productPage + 1)}>Próximos produtos</button></div>
        <ul className="manual-items">{items.map(item => <li key={item.id}><strong>{item.quantity}× {catalog.products.find(p => p.id === item.productId)?.name}</strong><p>{item.note}</p><div className="staff-dialog-actions"><button className="text-button" onClick={() => { setEditing(item); setProduct(catalog.products.find(p => p.id === item.productId) ?? null); }}>Editar item</button><button className="text-button" onClick={() => setItems(items.filter(i => i.id !== item.id))}>Remover item</button></div></li>)}</ul>
      </section>
      <section className="admin-surface"><h3>Pagamento e observações</h3><label className="field"><span>Quando o cliente vai pagar?</span><select value={customer.paymentTiming||'delivery'} onChange={e=>contactField('paymentTiming',e.target.value)}><option value="delivery">Na entrega ou retirada</option><option value="prepaid" disabled>Online antecipado (em breve)</option></select></label><label className="field"><span>Forma de pagamento</span><select value={customer.payment} onChange={e => contactField('payment', e.target.value)}>{Object.entries(paymentLabels).filter(([value]) => value !== 'cash' || options.manualCashEnabled).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        {customer.payment === 'cash' && <label className="field"><span id="manual-cash-label">Valor em dinheiro a receber (R$)</span><input aria-labelledby="manual-cash-label" aria-describedby="manual-cash-help" inputMode="decimal" value={cash} onChange={e => setCash(e.target.value)} /><small id="manual-cash-help">O troco será calculado após conferir o total.</small></label>}
        <label className="field"><span>Observações do pedido</span><textarea maxLength={1000} value={customer.note} onChange={e => contactField('note', e.target.value)} /></label>
      </section>
      <button className="button secondary" disabled={busy || !items.length} onClick={() => void review()}>Conferir pedido</button>
    </fieldset>
    {confirmedQuote && <section className="admin-surface"><h3>Conferência do pedido</h3><p>{sourceLabels[source]} · {method === 'pickup' ? 'Retirada' : 'Entrega'} · {customer.name} · {customer.phone}</p><p>{customer.cpf && 'CPF: ' + customer.cpf}</p>{method === 'delivery' && <p>{customer.street}, {customer.number} · {customer.neighborhood} · {customer.cep} · {customer.complement}</p>}
      <ul>{confirmedQuote.items.map((item, i) => <li key={i}><strong>{item.quantity}× {item.title} · {brl(item.quantity * item.unitCents)}</strong>{(item.details as string[]).map((detail, j) => <p key={j}>{detail}</p>)}</li>)}</ul>
      <p>Subtotal: {brl(confirmedQuote.subtotalCents)} · Entrega: {brl(confirmedQuote.deliveryCents)}</p><p><strong>Total: {brl(confirmedQuote.totalCents)}</strong></p><p>{paymentLabels[customer.payment]} no recebimento</p>
      {customer.payment === 'cash' && <p>Troco previsto: {brl((cashPreview ?? 0) - confirmedQuote.totalCents)}</p>}{customer.note && <p>{customer.note}</p>}
      <button className="button primary" disabled={busy || pending !== null} onClick={() => void submit()}>Registrar pedido manual</button>
    </section>}
    {pending && <button className="button primary" disabled={busy} onClick={() => void submit()}>Consultar tentativa</button>}
    {product && <Modal title={editing ? 'Editar item do pedido' : 'Adicionar produto ao pedido'} close={() => setProduct(null)}><ProductCustomizer key={editing?.id || product.id} product={product} edit={editing} manual={{ method }} added={(configuration, quantity) => { setItems(current => editing ? current.map(item => item.id === editing.id ? { ...configuration, quantity, id: item.id } : item) : [...current, { ...configuration, quantity, id: crypto.randomUUID() }]); setProduct(null); }} /></Modal>}
  </MenuScope>;
}
