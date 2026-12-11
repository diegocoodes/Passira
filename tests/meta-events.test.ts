import test from 'node:test';
import assert from 'node:assert/strict';
import type { Order } from '../src/data/types';
import { flushMetaEvents, hasPendingMetaEvents, metaCommerce, trackMetaEvent, trackMetaPurchase } from '../src/lib/meta-events';

test('commerce metrics use BRL, real quantities and cents without inventing unknown prices', () => {
  const data = metaCommerce([{ productId: 'item-1', quantity: 2, unitCents: 4990 }, { productId: 'item-2', quantity: 1, unitCents: 1250 }]);
  assert.equal(data?.currency, 'BRL'); assert.equal(data?.value, 112.3); assert.equal(data?.num_items, 3);
  assert.deepEqual(data?.contents, [{ id: 'item-1', quantity: 2, item_price: 49.9 }, { id: 'item-2', quantity: 1, item_price: 12.5 }]);
  assert.equal(metaCommerce([{ productId: 'item-1', quantity: 1, unitCents: null }])?.value, undefined);
  assert.equal(metaCommerce([{ productId: 'item-1', quantity: 1, unitCents: 0 }])?.value, 0);
  assert.equal(metaCommerce([{ productId: 'item-1', quantity: 0, unitCents: 100 }]), null);
  assert.equal(metaCommerce([{ productId: 'item-1', quantity: 1, unitCents: -100 }]), null);
  assert.equal(metaCommerce([]), null);
});

test('queued conversions wait for the SDK, protect private routes and deduplicate confirmed purchases', () => {
  class Store {
    values = new Map<string, string>();
    getItem(key: string) { return this.values.get(key) ?? null; }
    setItem(key: string, value: string) { this.values.set(key, value); }
    removeItem(key: string) { this.values.delete(key); }
  }
  const session = new Store(), local = new Store(), calls: unknown[][] = [];
  const target = new EventTarget() as EventTarget & { location: { pathname: string }; fbq?: Window['fbq'] };
  target.location = { pathname: '/admin/' };
  const original = new Map(['window', 'sessionStorage', 'localStorage'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  Object.defineProperty(globalThis, 'window', { configurable: true, value: target });
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: session });
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: local });
  try {
    const data = metaCommerce([{ productId: 'item-1', quantity: 2, unitCents: 4990 }])!;
    trackMetaEvent('AddToCart', data);
    flushMetaEvents(); assert.equal(calls.length, 0); assert.equal(hasPendingMetaEvents(), true);
    target.fbq = Object.assign((...args: unknown[]) => { calls.push(args); }, { callMethod() {} });
    flushMetaEvents(); assert.equal(calls.length, 0, 'Administrative routes cannot flush customer events.');
    target.location.pathname = '/finalizar/';
    flushMetaEvents(); flushMetaEvents();
    assert.equal(calls.length, 1); assert.equal(calls[0][2], 'AddToCart');
    const order = {
      number: 991, id: '#991', totalCents: 10480, token: 'private-tracking-token',
      customer: { name: 'Private customer', cpf: '529.982.247-25', phone: '(81) 99999-9999', note: 'private note' },
      items: [{ unitCents: 4990, title: 'Product', configuration: { productId: 'item-1', quantity: 2, note: 'private item note' } }],
    } as Order;
    trackMetaPurchase(order); trackMetaPurchase(order);
    flushMetaEvents(); trackMetaPurchase(order); flushMetaEvents();
    assert.equal(calls.filter(args => args[2] === 'Purchase').length, 1);
    assert.equal((calls.find(args => args[2] === 'Purchase')![3] as { value: number }).value, 104.8);
    for (const secret of [order.token!, order.customer.name, order.customer.cpf, order.customer.phone, 'private note']) assert.ok(!JSON.stringify(calls).includes(secret));
    trackMetaPurchase({ ...order, number: undefined }); flushMetaEvents();
    assert.equal(calls.length, 2, 'Legacy local receipts are not completed purchases.');
    trackMetaEvent('Lead', { content_name: 'Cadastro concluído' }, { afterNavigation: true, onceKey: 'lead.deferred-test' });
    flushMetaEvents(); assert.equal(calls.length, 2, 'Registration redirects must not discard a deferred lead.');
    session.setItem('passira-meta-events-v1', JSON.stringify([{ id: 'tampered', name: 'Purchase', data: { currency: 'BRL', value: -10, cpf: order.customer.cpf }, createdAt: Date.now() }]));
    flushMetaEvents(); assert.equal(calls.length, 2, 'Invalid persisted purchases are rejected.');
    session.getItem = () => { throw new Error('storage blocked'); };
    session.setItem = () => { throw new Error('storage blocked'); };
    target.fbq = Object.assign(() => { throw new Error('SDK blocked'); }, { callMethod() {} });
    assert.doesNotThrow(() => { trackMetaEvent('AddToCart', data); flushMetaEvents(); });
    target.fbq = Object.assign((...args: unknown[]) => { calls.push(args); }, { callMethod() {} });
    flushMetaEvents(); assert.equal(calls.length, 3, 'Memory fallback preserves events when storage is unavailable.');
  } finally {
    for (const [key, descriptor] of original) { if (descriptor) Object.defineProperty(globalThis, key, descriptor); else Reflect.deleteProperty(globalThis, key); }
  }
});
