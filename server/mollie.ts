import type { Config } from './config.ts';

const API = 'https://api.mollie.com/v2/payments';
export const BRON = 'klem-webshop';
export const isBetaalId = (x: unknown): x is string => typeof x === 'string' && /^tr_[A-Za-z0-9]{6,60}$/.test(x);

interface Bedrag { currency: string; value: string }
export interface Betaling {
  id: string;
  status: string;
  paidAt?: string;
  amount: Bedrag;
  amountRefunded?: Bedrag;
  amountChargedBack?: Bedrag;
  lines?: { description: string; quantity: number; totalAmount: Bedrag }[] | null;
  billingAddress?: { givenName?: string; familyName?: string; email?: string } | null;
  metadata?: unknown;
  _links?: { checkout?: { href: string } | null };
}

const vraag = (config: Config, url: string, init: RequestInit = {}) =>
  fetch(url, {
    ...init,
    redirect: 'manual', // de sleutel nooit doorsturen naar een ander adres
    signal: AbortSignal.timeout(4500),
    headers: { Authorization: `Bearer ${config.sleutel}`, 'Content-Type': 'application/json' },
  });

export async function maakBetaling(config: Config, body: unknown): Promise<{ id: string; url: string }> {
  const r = await vraag(config, API, { method: 'POST', body: JSON.stringify(body) });
  if (r.status !== 201) throw new Error(`Mollie weigert de betaling (${r.status})`);
  const b = (await r.json()) as Betaling;
  const url = new URL(b._links?.checkout?.href ?? '');
  if (!isBetaalId(b.id) || url.protocol !== 'https:' || !/(^|\.)mollie\.com$/.test(url.hostname))
    throw new Error('Onverwacht antwoord van Mollie');
  return { id: b.id, url: url.href };
}

// Null als deze betaling niet bestaat voor onze sleutel.
export async function haalBetaling(config: Config, id: string): Promise<Betaling | null> {
  const r = await vraag(config, `${API}/${encodeURIComponent(id)}`);
  if (r.status === 404 || r.status === 410) return null;
  if (r.status !== 200) throw new Error(`Mollie antwoordt met ${r.status}`);
  const b = (await r.json()) as Betaling;
  if (b.id !== id) throw new Error('Onverwacht antwoord van Mollie');
  return b;
}

// Het bestelnummer, maar alleen als de betaling echt uit deze webshop komt.
export function nummerVan(b: Betaling): string | null {
  const m = b.metadata as { bron?: unknown; nummer?: unknown } | null | undefined;
  return m?.bron === BRON && typeof m.nummer === 'string' && /^K-[2-9A-HJ-NP-Z]{8}$/.test(m.nummer) ? m.nummer : null;
}
