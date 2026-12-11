import type { Order } from '@/data/types';
import { canSendMetaEvents, META_PIXEL_ID } from './meta-pixel';

export const META_EVENT_READY = 'passira:meta-pixel-ready';
export const META_EVENT_QUEUED = 'passira:meta-event-queued';
export type MetaEventName = 'ViewContent' | 'AddToCart' | 'InitiateCheckout' | 'AddPaymentInfo' | 'Purchase' | 'Lead';
export type MetaRow = { productId: string; quantity: number; unitCents: number | null };
type MetaData = {
  content_ids?: string[]; content_type?: 'product'; content_name?: string;
  contents?: { id: string; quantity: number; item_price?: number }[];
  currency?: 'BRL'; value?: number; num_items?: number; payment_method?: 'pix' | 'credit' | 'debit';
};
type PendingEvent = { id: string; name: MetaEventName; data: MetaData; createdAt: number; once: boolean; deferDocument?: string };
type Pixel = ((command: string, ...parameters: unknown[]) => void) & { callMethod?: (...parameters: unknown[]) => void };
declare global { interface Window { fbq?: Pixel } }

const names = new Set<MetaEventName>(['ViewContent', 'AddToCart', 'InitiateCheckout', 'AddPaymentInfo', 'Purchase', 'Lead']);
const queueKey = 'passira-meta-events-v1', sentKey = 'passira-meta-sent-v1', journeyKey = 'passira-meta-checkout-v1';
const ttl = 30 * 60000, sentTtl = 7 * 86400000;
let memory: PendingEvent[] = [], documentId = '', journeyId = '';
const sent = new Map<string, number>();
const browser = () => typeof window !== 'undefined';
const currentDocument = () => documentId ||= crypto.randomUUID();
const identifier = (value: unknown): value is string => typeof value === 'string' && /^[a-zA-Z0-9_.:-]{1,100}$/.test(value);
const amount = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100000000;

// Rebuild persisted payloads from a small allowlist. Form values, order tokens,
// customer identifiers, notes and addresses never enter the event queue.
function safeData(value: unknown): MetaData {
  const input = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  const data: MetaData = {};
  if (input.currency === 'BRL') data.currency = 'BRL';
  if (amount(input.value)) data.value = input.value;
  if (input.content_type === 'product') data.content_type = 'product';
  if (typeof input.content_name === 'string') data.content_name = input.content_name.slice(0, 160);
  if (Number.isSafeInteger(input.num_items) && Number(input.num_items) > 0 && Number(input.num_items) <= 7920) data.num_items = Number(input.num_items);
  if (['pix', 'credit', 'debit'].includes(String(input.payment_method))) data.payment_method = input.payment_method as MetaData['payment_method'];
  if (Array.isArray(input.content_ids)) data.content_ids = input.content_ids.filter(identifier).slice(0, 80);
  if (Array.isArray(input.contents)) data.contents = input.contents.slice(0, 80).flatMap(row => {
    if (!row || typeof row !== 'object' || !identifier(row.id) || !Number.isSafeInteger(row.quantity) || row.quantity < 1 || row.quantity > 99) return [];
    return [{ id: row.id, quantity: row.quantity, ...(amount(row.item_price) ? { item_price: row.item_price } : {}) }];
  });
  return data;
}

function readQueue() {
  let raw: unknown = memory;
  try { raw = JSON.parse(sessionStorage.getItem(queueKey) || 'null') || memory; } catch {}
  if (!Array.isArray(raw)) return [];
  const now = Date.now();
  return raw.slice(-50).flatMap((entry): PendingEvent[] => {
    if (!entry || !identifier(entry.id) || !names.has(entry.name) || typeof entry.createdAt !== 'number' || entry.createdAt < now - ttl || entry.createdAt > now + 30000) return [];
    const data = safeData(entry.data);
    if (entry.name === 'Purchase' && (data.currency !== 'BRL' || data.value === undefined || !data.contents?.length)) return [];
    return [{ id: entry.id, name: entry.name, data, createdAt: entry.createdAt, once: entry.once === true, ...(identifier(entry.deferDocument) ? { deferDocument: entry.deferDocument } : {}) }];
  });
}

function writeQueue(queue: PendingEvent[]) {
  memory = queue;
  try { if (queue.length) sessionStorage.setItem(queueKey, JSON.stringify(queue)); else sessionStorage.removeItem(queueKey); } catch {}
}

function wasSent(id: string) {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(sentKey) || '[]');
    if (Array.isArray(stored)) for (const row of stored.slice(-200)) {
      if (Array.isArray(row) && identifier(row[0]) && typeof row[1] === 'number' && row[1] > Date.now() - sentTtl) sent.set(row[0], row[1]);
    }
  } catch {}
  for (const [key, time] of sent) if (time < Date.now() - sentTtl) sent.delete(key);
  return sent.has(id);
}

export function hasPendingMetaEvents(name?: MetaEventName) {
  return browser() && readQueue().some(event => (!name || event.name === name) && (!event.once || !wasSent(event.id)));
}

export function flushMetaEvents() {
  if (!browser() || !canSendMetaEvents(window.location.pathname) || !window.fbq?.callMethod) return;
  const keep: PendingEvent[] = [];
  for (const event of readQueue()) {
    if (event.once && wasSent(event.id)) continue;
    if (event.deferDocument === currentDocument()) { keep.push(event); continue; }
    try {
      window.fbq('trackSingle', META_PIXEL_ID, event.name, event.data, { eventID: event.id });
      if (event.once) {
        sent.set(event.id, Date.now());
        try { localStorage.setItem(sentKey, JSON.stringify([...sent].slice(-200))); } catch {}
      }
    } catch { keep.push(event); }
  }
  writeQueue(keep);
}

export function trackMetaEvent(name: MetaEventName, data: MetaData = {}, options: { onceKey?: string; afterNavigation?: boolean } = {}) {
  if (!browser()) return;
  const id = options.onceKey || crypto.randomUUID();
  if (options.onceKey && wasSent(id)) return;
  const queue = readQueue();
  if (queue.some(event => event.id === id)) return;
  queue.push({ id, name, data: safeData(data), createdAt: Date.now(), once: !!options.onceKey, ...(options.afterNavigation ? { deferDocument: currentDocument() } : {}) });
  writeQueue(queue.slice(-50));
  window.dispatchEvent(new Event(META_EVENT_QUEUED));
}

export function metaCommerce(rows: MetaRow[], totalCents?: number): MetaData | null {
  if (!rows.length || rows.length > 80 || rows.some(row => !identifier(row.productId) || !Number.isSafeInteger(row.quantity) || row.quantity < 1 || row.quantity > 99 || (row.unitCents !== null && (!Number.isSafeInteger(row.unitCents) || row.unitCents < 0)))) return null;
  const known = rows.every(row => row.unitCents !== null);
  const cents = totalCents ?? (known ? rows.reduce((sum, row) => sum + row.unitCents! * row.quantity, 0) : null);
  return {
    content_ids: [...new Set(rows.map(row => row.productId))], content_type: 'product', currency: 'BRL',
    contents: rows.map(row => ({ id: row.productId, quantity: row.quantity, ...(row.unitCents === null ? {} : { item_price: row.unitCents / 100 }) })),
    num_items: rows.reduce((sum, row) => sum + row.quantity, 0),
    ...(cents !== null && Number.isSafeInteger(cents) && cents >= 0 ? { value: cents / 100 } : {}),
  };
}

export function metaCheckoutId(reset = false) {
  if (!browser()) return '';
  if (reset) { journeyId = ''; try { sessionStorage.removeItem(journeyKey); } catch {} }
  try { const stored = sessionStorage.getItem(journeyKey); if (!reset && identifier(stored)) return stored; } catch {}
  journeyId ||= crypto.randomUUID();
  try { sessionStorage.setItem(journeyKey, journeyId); } catch {}
  return journeyId;
}

export function trackMetaPurchase(order: Order) {
  if (!Number.isSafeInteger(order.number) || order.number! < 1 || !Number.isSafeInteger(order.totalCents) || order.totalCents < 0) return;
  const data = metaCommerce(order.items.map(item => ({ productId: item.configuration.productId, quantity: item.configuration.quantity, unitCents: item.unitCents })), order.totalCents);
  if (data?.value !== undefined) trackMetaEvent('Purchase', data, { onceKey: `purchase.${order.number}` });
}
