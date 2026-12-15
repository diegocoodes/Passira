'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, ChevronRight, CreditCard, Download, MapPin, MessageCircle, Pencil, QrCode, ShoppingBag, Store, Trash2, Truck } from 'lucide-react';
import { useMenu } from './menu-provider';

import type { Customer, Fulfillment, Order } from '@/data/types';
import { useCart } from '@/lib/cart';
import { brl, formatCep, formatCpf, formatPhone } from '@/lib/format';
import { storeOpen } from '@/lib/menu';
import { downloadOrder, paymentLabels, pickupAddress, validateCustomer, whatsappLink } from '@/lib/orders';
import { Quantity } from './quantity';
import { ApiError, requestJson } from '@/lib/api-client';
import { accountLoginHref, blankCustomer, customerForAccount, type AccountUser } from '@/lib/account';
import { useAccount } from './account-provider';
import type { PostalAddress } from '@/server/postal-code';
import { RepeatOrderButton } from './repeat-order-button';
import { CartNotice } from './cart-notice';
import { metaCheckoutId, metaCommerce, trackMetaEvent, trackMetaPurchase } from '@/lib/meta-events';

export function MethodChoice() {
  const method = useCart(s => s.method), setMethod = useCart(s => s.setMethod);
  return <div className="method-choice" role="group" aria-label="Como receber seu pedido">{(['pickup', 'delivery'] as Fulfillment[]).map(m => <button type="button" key={m} className={method === m ? 'active' : ''} aria-pressed={method === m} onClick={() => setMethod(m)}>{m === 'pickup' ? <Store size={17} /> : <Truck size={17} />}{m === 'pickup' ? 'Retirada' : 'Entrega'}</button>)}</div>;
}
export function CartRows() {
  const { productById, cartTotals, itemDetails } = useMenu();
  const items = useCart(s => s.items), method = useCart(s => s.method), quantity = useCart(s => s.quantity), remove = useCart(s => s.remove);
  const totals = cartTotals(items, method, '');
  return <div className="cart-rows">{totals.rows.map(({ item, cents, error }) => { const p = productById[item.productId]; return <article className="cart-row" key={item.id}>
    <div className="cart-row-top"><strong>{p?.name ?? 'Produto indisponível'}</strong><button className="icon-button small" aria-label={`Remover ${p?.name ?? 'item'}`} onClick={() => { remove(item.id); if (!useCart.getState().items.length) metaCheckoutId(true); }}><Trash2 size={16} /></button></div>
    <div className="cart-item-details">{itemDetails(item).map((t, i) => <p key={i}>{t}</p>)}</div>{error && <p className="form-error">{error}</p>}
    <div className="cart-row-bottom"><div className="row-actions"><Quantity value={item.quantity} label={`quantidade de ${p?.name.trim() ?? 'item'}`} change={n => {
      quantity(item.id, n);
      if (n > item.quantity && cents !== null && !error) {
        const data = metaCommerce([{ productId: item.productId, quantity: n - item.quantity, unitCents: cents }]);
        if (data) trackMetaEvent('AddToCart', data);
      }
    }} />{p && <Link className="text-button" href={`/produto/${p.id}/?editar=${encodeURIComponent(item.id)}`} aria-label={`Editar ${p.name.trim()}`}><Pencil size={14} /></Link>}</div><strong>{cents === null ? 'Revisar' : brl(cents * item.quantity)}</strong></div>
  </article>; })}</div>;
}
export function EmptyCart() { return <div className="empty-cart"><div className="empty-icon"><ShoppingBag size={31} strokeWidth={1.2} /></div><h3>Seu pedido está vazio</h3><p>Adicione itens do cardápio para começar.</p></div>; }
export function CartSummary({ neighborhood = '' }: { neighborhood?: string }) {
  const { cartTotals } = useMenu();
  const items = useCart(s => s.items), method = useCart(s => s.method);
  const totals = cartTotals(items, method, neighborhood);
  return <div className="cart-summary"><div><span>Subtotal</span><span>{brl(totals.subtotal)}</span></div><div><span>{method === 'pickup' ? 'Retirada no balcão' : 'Taxa de entrega'}</span><span>{totals.fee === null ? 'A definir' : totals.fee === 0 ? 'Sem taxa' : brl(totals.fee)}</span></div><div className="summary-total"><strong>Total</strong><strong>{totals.total === null ? 'A confirmar' : brl(totals.total)}</strong></div>{method === 'delivery' && totals.fee === null && <p className="helper">A taxa precisa estar definida para seu bairro antes de confirmar a entrega.</p>}</div>;
}
export function CartPanel() {
  const items = useCart(s => s.items), method = useCart(s => s.method);
  return <aside className="cart-panel"><div className="cart-panel-title"><ShoppingBag size={20} /><h2>Seu pedido</h2><span className="count">{items.reduce((n, i) => n + i.quantity, 0)}</span></div><MethodChoice />{items.length ? <><CartRows /><CartSummary /><Link href="/finalizar/" className="button primary full-width">Finalizar pedido<ArrowRight size={18} /></Link></> : <EmptyCart />}<div className="pickup-note"><MapPin size={17} /><div><strong>{method === 'pickup' ? 'Retire na Passira' : 'Entrega para você'}</strong><p>{method === 'pickup' ? 'Av. General San Martin, 1656' : 'Consulte a disponibilidade do seu bairro.'}</p></div></div><p className="payment-note"><CreditCard size={15} />Pagamento {method === 'pickup' ? 'na retirada' : 'no recebimento'}</p></aside>;
}
export function Checkout({ initialStep = 'cart' }: { initialStep?: 'cart' | 'details' | 'review' }) {
  const { user, loading: accountLoading, refresh: refreshAccount } = useAccount();
  const { productById, cartTotals, itemDetails, deliveryRegions, businessHours, storeStatus } = useMenu();
  const items = useCart(s => s.items), method = useCart(s => s.method), saveOrder = useCart(s => s.saveOrder);
  const [step, setStep] = useState<'cart' | 'details' | 'review'>(() => {
    if (!user || initialStep === 'cart' || cartTotals(items, method, '').hasErrors) return 'cart';
    const draft = useCart.getState().customerDraft;
    return initialStep === 'review' && draft && !validateCustomer(draft, method === 'delivery') ? 'review' : 'details';
  });
  const [customer, setCustomer] = useState<Customer>(() => {
    const cart = useCart.getState();
    return user ? customerForAccount(user, cart.customerDraft, cart.customerDraftAccountId) : { ...blankCustomer, ...cart.customerDraft };
  });
  const [customerOwnerId, setCustomerOwnerId] = useState(user?.id || null);
  const [checkingAccount, setCheckingAccount] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [order, setOrder] = useState<Order | null>(null);
  const [postalMessage, setPostalMessage] = useState('');
  const [postalLoading, setPostalLoading] = useState(false);
  const lastPostalCode = useRef('');
  const [now, setNow] = useState(new Date());
  const heading = useRef<HTMLHeadingElement>(null);
  const previousStep = useRef(step);
  useEffect(() => {
    const cep = customer.cep.replace(/\D/g, '');
    if (method !== 'delivery' || step !== 'details' || cep.length !== 8) { setPostalMessage(''); setPostalLoading(false); return; }
    if (lastPostalCode.current === cep) return;
    const snapshot = { ...customer };
    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      setPostalLoading(true); setPostalMessage('Buscando endereço pelo CEP…');
      try {
        const address = await requestJson<PostalAddress>(`/api/cep/${cep}/`, { signal: controller.signal });
        if (controller.signal.aborted) return;
        lastPostalCode.current = cep;
        setCustomer(current => {
          if (current.cep.replace(/\D/g, '') !== cep) return current;
          const draft = { ...current,
            street: current.street === snapshot.street && address.street ? address.street : current.street,
            neighborhood: current.neighborhood === snapshot.neighborhood && address.neighborhood ? address.neighborhood : current.neighborhood,
          };
          return draft;
        });
        setPostalMessage(`CEP encontrado em ${address.city}, ${address.state}. Confira o endereço, o bairro e o número.`);
      } catch (error) { if (!controller.signal.aborted) setPostalMessage(error instanceof Error ? error.message : 'Preencha seu endereço manualmente.'); }
      finally { if (!controller.signal.aborted) setPostalLoading(false); }
    }, 350);
    return () => { window.clearTimeout(timeout); controller.abort(); };
    // Address fields are captured once so typing during the lookup is preserved.
  }, [customer.cep, method, step]);
  useEffect(() => { if (!order && step !== 'cart') useCart.getState().setCustomerDraft(customer, customerOwnerId); }, [customer, customerOwnerId, order, step]);
  useEffect(() => { const id = window.setInterval(() => setNow(new Date()), 30000); return () => window.clearInterval(id); }, []);
  useEffect(() => {
    if (previousStep.current === step) return;
    previousStep.current = step;
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, [step]);
  const totals = cartTotals(items, method, customer.neighborhood, now);
  useEffect(() => {
    if (order || !items.length || totals.hasErrors) return;
    const data = metaCommerce(totals.rows.map(row => ({ productId: row.item.productId, quantity: row.item.quantity, unitCents: row.cents })));
    if (!data) return;
    const journey = metaCheckoutId();
    trackMetaEvent('InitiateCheckout', data, { onceKey: `checkout.${journey}` });
    if (step === 'review' && totals.total !== null && user) {
      trackMetaEvent('AddPaymentInfo', { ...data, value: totals.total / 100, payment_method: customer.payment === 'cash' ? undefined : customer.payment }, { onceKey: `payment.${journey}.${customer.payment}` });
    }
  }, [order, items, totals.hasErrors, totals.total, step, customer.payment, user]);
  const continueToDetails = async () => {
    if (checkingAccount || totals.hasErrors) return;
    setCheckingAccount(true); setError('');
    try {
      const account = await refreshAccount();
      if (!account) { window.location.assign(accountLoginHref('/finalizar/?etapa=dados')); return; }
      const cart = useCart.getState();
      setCustomer(customerForAccount(account, cart.customerDraft, cart.customerDraftAccountId));
      setCustomerOwnerId(account.id);
      setStep('details');
    } catch (error) { setError(error instanceof Error ? error.message : 'Não foi possível verificar sua conta. Tente novamente.'); }
    finally { setCheckingAccount(false); }
  };
  const setField = (key: keyof Customer, value: string) => { setCustomer(current => ({ ...current, [key]: value })); setError(''); };
  const validate = () => {
    if(storeStatus&&!storeStatus.open)return storeStatus.message;
    const customerError = validateCustomer(customer, method === 'delivery');
    if (customerError) return customerError;
    if (!items.length) return 'Seu carrinho está vazio.';
    if (totals.hasErrors) return 'Revise os itens indisponíveis no carrinho.';
    if (totals.fee === null) return totals.deliveryError || 'A taxa de entrega deste bairro ainda não foi definida. Selecione retirada para continuar.';
    if (!storeOpen(new Date(), businessHours)) return 'A pizzaria está fora do horário de atendimento. Volte durante o funcionamento para finalizar.';
    return null;
  };
  const reviewOrder = async () => {
    if (savingProfile) return;
    const reason = validate(); if (reason) { setError(reason); return; }
    setSavingProfile(true); setError('');
    try {
      const { user: account } = await requestJson<{ user: AccountUser }>('/api/account/profile/', { method: 'PATCH', body: JSON.stringify({ name: customer.name, cpf: customer.cpf, phone: customer.phone }) });
      setCustomer(current => ({ ...current, name: account.name, cpf: account.cpf || '', phone: account.phone }));
      setCustomerOwnerId(account.id);
      setStep('review');
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) { window.location.assign(accountLoginHref('/finalizar/?etapa=dados')); return; }
      setError(error instanceof Error ? error.message : 'Não foi possível salvar seus dados. Tente novamente.');
    } finally { setSavingProfile(false); }
  };
  const confirm = async () => {
    if (submitting) return;
    if (!user) { useCart.getState().setCustomerDraft(customer, customerOwnerId); window.location.assign(accountLoginHref('/finalizar/?etapa=dados')); return; }
    const reason = validate(); if (reason) { setError(reason); return; }
    setSubmitting(true); setError('');
    let whatsappWindow: Window | null = null;
    try {
      // Open during the click so the browser permits the later WhatsApp navigation.
      try { whatsappWindow = window.open('about:blank', '_blank'); if (whatsappWindow) whatsappWindow.opener = null; } catch {}
      const finalCustomer = { ...customer, name: customer.name.trim(), phone: formatPhone(customer.phone), cpf: formatCpf(customer.cpf), note: customer.note.trim() };
      if (method === 'pickup') Object.assign(finalCustomer, { cep: '', street: '', number: '', neighborhood: '', complement: '' });
      const payload = { fulfillment: method, customer: finalCustomer, items, expectedTotalCents: totals.total };
      const serialized = JSON.stringify(payload);
      let requestKey = crypto.randomUUID();
      try { const previous = JSON.parse(sessionStorage.getItem('passira-pending-order') || 'null'); if (previous?.accountId === user.id && previous?.payload === serialized) requestKey = previous.key; } catch {}
      sessionStorage.setItem('passira-pending-order', JSON.stringify({ key: requestKey, payload: serialized, accountId: user.id }));
      const saved = await requestJson<Order>('/api/orders/', { method: 'POST', body: JSON.stringify({ ...payload, requestKey }) });
      trackMetaPurchase(saved);
      metaCheckoutId(true);
      saveOrder(saved); setOrder(saved); sessionStorage.removeItem('passira-pending-order');
      const destination = whatsappLink(saved);
      try {
        if (whatsappWindow && !whatsappWindow.closed) whatsappWindow.location.replace(destination);
        else window.location.assign(destination);
      } catch { whatsappWindow?.close(); }
    } catch (error) {
      whatsappWindow?.close();
      if (error instanceof ApiError && error.status === 401) { useCart.getState().setCustomerDraft(customer, customerOwnerId); window.location.assign(accountLoginHref('/finalizar/?etapa=dados')); return; }
      setError(error instanceof Error ? error.message : 'Não foi possível enviar o pedido. Tente novamente.'); window.dispatchEvent(new Event('focus'));
    }
    finally { setSubmitting(false); }
  };
  if (order) return <section className="checkout-complete" aria-label="Pedido recebido"><OrderReceipt order={order} /><Link href="/#cardapio" className="button secondary full-width">Voltar ao cardápio<ArrowRight size={18} /></Link></section>;
  if (!items.length) return <section className="checkout-empty"><EmptyCart /><Link href="/#cardapio" className="button primary">Explorar o cardápio<ArrowRight size={18} /></Link></section>;
  return <section className="checkout-flow" aria-label="Finalização do pedido">
    <CartNotice />
    {step === 'review' && <div className="checkout-account-notice"><strong>{user ? `Pedido na conta de ${user.name}` : 'Entre na sua conta para concluir'}</strong><p>{user ? 'Você poderá acompanhar este pedido em Meus pedidos.' : 'Seu carrinho e seus dados estão guardados. Entre ou crie uma conta para enviar o pedido.'}</p></div>}
    <ol className="checkout-steps" aria-label="Etapas do pedido">{['Carrinho', 'Seus dados', 'Conferência'].map((s, i) => <li className={i <= ['cart', 'details', 'review'].indexOf(step) ? 'active' : ''} aria-current={i === ['cart', 'details', 'review'].indexOf(step) ? 'step' : undefined} key={s}><b>{i < ['cart', 'details', 'review'].indexOf(step) ? <Check size={15} /> : i + 1}</b>{s}</li>)}</ol>
    <div className="checkout-layout"><div className="checkout-form-panel"><div className="checkout-section-heading"><span className="eyebrow">PASSO {['cart', 'details', 'review'].indexOf(step) + 1} DE 3</span><h2 ref={heading} tabIndex={-1}>{step === 'cart' ? 'Confira os itens' : step === 'details' ? 'Dados do cliente' : 'Revise seu pedido'}</h2><p>{step === 'cart' ? 'Revise as quantidades e escolha retirada ou entrega.' : step === 'details' ? 'Informe seu contato e a forma de pagamento.' : 'Revise os detalhes antes de enviar à Passira.'}</p></div>
    <div className="checkout-body">
      {step === 'cart' && <><MethodChoice /><CartRows />{totals.hasErrors && <p className="form-error">Há itens que precisam ser revisados.</p>}<Link href="/#cardapio" className="text-button checkout-add-more"><ArrowLeft size={15} />Adicionar mais itens</Link></>}
      {step === 'details' && <form id="customer-form" onSubmit={event => { event.preventDefault(); void reviewOrder(); }}><MethodChoice /><div className="notice neutral"><MapPin size={19} /><div><strong>{method === 'pickup' ? 'Retirada no estabelecimento' : 'Endereço de entrega'}</strong><p>{method === 'pickup' ? pickupAddress : 'Preencha seu endereço. A taxa será apresentada antes da confirmação.'}</p>{method === 'pickup' && <p>Prox. a Praça de eventos</p>}</div></div>
        <div className="form-grid"><label className="field span-two"><span>Seu nome</span><input name="name" autoComplete="name" required minLength={2} maxLength={100} value={customer.name} onChange={e => setField('name', e.target.value)} placeholder="Nome completo" /></label><label className="field span-two"><span>CPF</span><input name="cpf" required inputMode="numeric" autoComplete="off" maxLength={14} pattern="[0-9]{3}[.][0-9]{3}[.][0-9]{3}-[0-9]{2}" value={customer.cpf} onChange={event => setField('cpf', formatCpf(event.target.value))} placeholder="000.000.000-00" /></label><label className="field span-two"><span>Telefone com DDD</span><input name="phone" type="tel" inputMode="tel" autoComplete="tel-national" required maxLength={15} value={customer.phone} onChange={e => setField('phone', formatPhone(e.target.value))} placeholder="(81) 99999-9999" /></label>
          {method === 'delivery' && <><label className="field span-two"><span id="postal-code-label">CEP</span><input name="cep" aria-labelledby="postal-code-label" inputMode="numeric" autoComplete="postal-code" required pattern="[0-9]{5}-[0-9]{3}" value={customer.cep} onChange={e => setField('cep', formatCep(e.target.value))} placeholder="00000-000" aria-describedby="postal-lookup-status" /><small id="postal-lookup-status" className="postal-lookup-status" role="status" aria-busy={postalLoading}>{postalMessage || 'O CEP sugere a rua e o bairro. Você pode editar os dados.'}</small></label><label className="field span-two"><span>Endereço</span><input name="street" autoComplete="address-line1" required minLength={2} maxLength={150} value={customer.street} onChange={e => setField('street', e.target.value)} placeholder="Rua ou avenida" /></label><label className="field"><span>Número</span><input name="number" required maxLength={20} value={customer.number} onChange={e => setField('number', e.target.value)} placeholder="Número ou S/N" /></label><label className="field"><span>Bairro</span><input name="neighborhood" required minLength={2} maxLength={300} list="neighborhoods" value={customer.neighborhood} onChange={e => setField('neighborhood', e.target.value)} placeholder="Seu bairro" /><datalist id="neighborhoods">{deliveryRegions.flatMap(r => r.neighborhoods.map(n => <option key={r.id + n} value={n} />))}</datalist></label><label className="field span-two"><span>Complemento <small>opcional</small></span><input name="complement" autoComplete="address-line2" maxLength={150} value={customer.complement} onChange={e => setField('complement', e.target.value)} placeholder="Apartamento, bloco, ponto de referência" /></label></>}
        </div><p className="helper">Ao conferir o pedido, nome, CPF e telefone ficam salvos na sua conta para as próximas compras.</p><fieldset className="option-section"><legend>Forma de pagamento {method === 'pickup' ? 'na retirada' : 'no recebimento'}</legend><p className="helper">Selecione como pretende pagar. Nenhum valor será cobrado agora.</p><label className="field"><span>Quando deseja pagar?</span><select value={customer.paymentTiming||'delivery'} onChange={e=>setCustomer(c=>({...c,paymentTiming:e.target.value as 'delivery'|'prepaid'}))}><option value="delivery">Na entrega ou retirada</option><option value="prepaid" disabled>Online antecipado (em breve)</option></select></label><div className="payment-options">{(['pix', 'debit', 'credit'] as const).map(payment => <label key={payment} className={customer.payment === payment ? 'selected' : ''}><input type="radio" name="payment" value={payment} checked={customer.payment === payment} onChange={() => setField('payment', payment)} />{payment === 'pix' ? <QrCode size={20} /> : <CreditCard size={20} />}<span>{paymentLabels[payment]}</span>{customer.payment === payment && <Check size={16} />}</label>)}</div></fieldset><label className="field"><span>Observação do pedido <small>opcional</small></span><textarea name="note" maxLength={1000} rows={3} value={customer.note} onChange={e => setField('note', e.target.value)} placeholder="Algo que a equipe precisa saber?" /></label>
      </form>}
      {step === 'review' && <><div className="review-block"><span className="eyebrow">{method === 'pickup' ? 'RETIRADA NO BALCÃO' : 'ENTREGA'}</span><h3>{customer.name}</h3><p>{customer.phone}</p><p>CPF: {customer.cpf}</p><p>{method === 'pickup' ? pickupAddress : `${customer.street}, ${customer.number} · ${customer.neighborhood} · ${customer.cep}${customer.complement ? ' · ' + customer.complement : ''}`}</p></div><CartRows /><div className="review-block"><strong>{paymentLabels[customer.payment]}</strong><p>Pagamento {method === 'pickup' ? 'na retirada' : 'no recebimento'}. Sem cobrança online.</p>{customer.note && <p>Observação: {customer.note}</p>}</div><p className="helper">Ao concluir, seu pedido será registrado e abriremos o WhatsApp com o resumo. Confira a mensagem e toque em Enviar para encaminhá-la à loja.</p></>}
      {error && <p className="form-error" role="alert">{error}</p>}
    </div><footer className="checkout-actions">{step !== 'cart' && <button className="text-button back" onClick={() => { setStep(step === 'review' ? 'details' : 'cart'); setError(''); }}><ArrowLeft size={16} />Voltar</button>}{step === 'cart' ? <button type="button" className="button primary" disabled={totals.hasErrors || checkingAccount} onClick={() => { void continueToDetails(); }}>{checkingAccount ? 'Verificando sua conta…' : 'Continuar para meus dados'}<ArrowRight size={18} /></button> : step === 'details' ? <button type="submit" form="customer-form" className="button primary" disabled={savingProfile}>{savingProfile ? 'Salvando seus dados…' : 'Conferir pedido'}<ChevronRight size={18} /></button> : <button className="button primary" disabled={submitting || accountLoading} onClick={confirm}>{submitting ? 'Confirmando pedido…' : !user ? 'Entrar para concluir pedido' : 'Concluir pedido'} · {totals.total === null ? 'A confirmar' : brl(totals.total)}<MessageCircle size={18} /></button>}</footer></div>
    <aside className="checkout-summary"><div className="cart-panel-title"><ShoppingBag size={21} /><h2>Resumo do pedido</h2><span className="count">{items.reduce((count, item) => count + item.quantity, 0)}</span></div><div className="checkout-summary-items">{items.map(item => <div key={item.id}><span>{item.quantity}× {productById[item.productId]?.name ?? 'Produto indisponível'}</span></div>)}</div><CartSummary neighborhood={customer.neighborhood} />{totals.estimatedMinutes&&<p>Prazo estimado de entrega: {totals.estimatedMinutes} minutos</p>}<div className="pickup-note"><MapPin size={18} /><div><strong>{method === 'pickup' ? 'Endereço para retirada' : 'Endereço de entrega'}</strong><p>{method === 'pickup' ? 'Av. General San Martin, 1656' : 'Confira o endereço e a taxa de entrega.'}</p></div></div><p className="payment-note"><CreditCard size={16} />Pagamento {method === 'pickup' ? 'na retirada' : 'no recebimento'}</p></aside></div>
  </section>;
}
export function OrderReceipt({ order }: { order: Order }) {
  return <div className="receipt">
    <div className="receipt-icon"><Check size={30} /></div>
    <span className="eyebrow">{order.token ? 'RECEBIDO PELA PASSIRA' : 'RESUMO ANTIGO DESTE NAVEGADOR'}</span>
    <h3>{order.token ? 'Seu pedido chegou!' : 'Resumo do pedido'}</h3>
    <p>Pedido <strong>{order.id}</strong>. {order.token ? 'Aguarde a aceitação da equipe e acompanhe o preparo.' : 'Este resumo antigo não foi enviado pelo sistema.'}</p>
    <div className="receipt-lines">{order.items.map(item => <div key={item.configuration.id}><span>{item.configuration.quantity}× {item.title}</span><strong>{brl(item.configuration.quantity * item.unitCents)}</strong></div>)}<div className="receipt-total"><strong>Total</strong><strong>{brl(order.totalCents)}</strong></div></div>
    <p className="receipt-customer">{order.customer.name}{order.customer.cpf && <> · CPF: {order.customer.cpf}</>}</p>
    <p><strong>{paymentLabels[order.customer.payment]}</strong> · {order.fulfillment === 'pickup' ? 'Na retirada' : 'No recebimento'}</p>
    {order.fulfillment === 'pickup' && <p className="receipt-address"><MapPin size={17} />{pickupAddress}</p>}
    {order.token && <Link className="button primary full-width" href={order.number ? `/minha-conta/pedidos/${order.number}/` : `/pedido/${order.token}/`}>Acompanhar pedido<ArrowRight size={18} /></Link>}
    <a className="button secondary full-width" href={whatsappLink(order)} target="_blank" rel="noopener noreferrer"><MessageCircle size={19} />Enviar pelo WhatsApp</a>
    <button className="button secondary full-width" onClick={() => downloadOrder(order)}><Download size={18} />Baixar resumo</button>
    <RepeatOrderButton order={order} />
    <p className="whatsapp-checkout-note"><MessageCircle size={17} /><span>O WhatsApp abre com seu pedido preenchido. Toque em Enviar na conversa. Se precisar abrir novamente, use o botão acima.</span></p><p className="helper">Pagamento no recebimento. Nenhuma cobrança foi feita pelo site.</p>
  </div>;
}
