import producten from '../src/data/products.json' with { type: 'json' };

export const MAX_PER_REGEL = 99;
export const MAX_CENT = 150_000; // € 1.500: grotere bestellingen gaan via de brouwerij zelf

export interface Regel { naam: string; aantal: number; stukCent: number }
export interface Bestelling { voornaam: string; achternaam: string; email: string; regels: Regel[]; totaalCent: number }

// De enige prijzen die tellen zijn die van de server. Wat de browser als prijs meestuurt, wordt niet gelezen.
const catalogus = new Map<string, { naam: string; stukCent: number }>(
  producten.flatMap((p) => p.varianten.map((v) => [
    `${p.slug}|${v.naam}`,
    { naam: `${p.naam}, ${v.naam}`, stukCent: Math.round(v.prijs * 100) },
  ] as const)),
);

export const bedrag = (cent: number) => ({ currency: 'EUR', value: (cent / 100).toFixed(2) });

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

const naam = (x: unknown) => {
  if (typeof x !== 'string' || x.length > 200) return null;
  const s = x.normalize('NFC').trim();
  return /^[\p{L}\p{M}'’. -]{2,60}$/u.test(s) && /\p{L}/u.test(s) ? s : null;
};

const mailadres = (x: unknown) => {
  if (typeof x !== 'string') return null;
  const s = x.trim();
  return s.length <= 254 && /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$/.test(s) ? s : null;
};

// Geeft een bestelling, of een foutmelding die de klant mag zien.
export function controleer(invoer: unknown): Bestelling | string {
  if (!isObject(invoer)) return 'De bestelling is niet geldig.';
  const voornaam = naam(invoer.voornaam);
  const achternaam = naam(invoer.achternaam);
  const email = mailadres(invoer.email);
  if (!voornaam || !achternaam) return 'Vul je voornaam en achternaam in, elk minstens twee letters.';
  if (!email) return 'Dit e-mailadres klopt niet.';
  if (invoer.akkoord !== true) return 'Bevestig dat je minstens 16 jaar bent en akkoord gaat met de verkoopvoorwaarden.';

  if (!isObject(invoer.mand)) return 'De winkelmand is niet geldig.';
  const items = Object.entries(invoer.mand);
  if (!items.length) return 'Je mand is leeg.';
  if (items.length > catalogus.size) return 'De winkelmand is niet geldig.';

  const regels: Regel[] = [];
  let totaalCent = 0;
  for (const [sleutel, aantal] of items) {
    const p = catalogus.get(sleutel);
    if (!p) return 'Een product in je mand bestaat niet meer. Vernieuw de pagina.';
    if (typeof aantal !== 'number' || !Number.isInteger(aantal) || aantal < 1 || aantal > MAX_PER_REGEL)
      return `Je kunt van elk product 1 tot ${MAX_PER_REGEL} stuks bestellen.`;
    regels.push({ ...p, aantal });
    totaalCent += aantal * p.stukCent;
  }
  if (totaalCent > MAX_CENT) return 'Voor bestellingen boven € 1.500 neem je best contact op met de brouwerij.';
  return { voornaam, achternaam, email, regels, totaalCent };
}

// Willekeurig bestelnummer, dus niet te raden of af te tellen. Zonder letters en cijfers die op elkaar lijken.
export function bestelnummer() {
  const tekens = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // 32 tekens, dus % 32 is eerlijk verdeeld
  return 'K-' + [...crypto.getRandomValues(new Uint8Array(8))].map((b) => tekens[b % 32]).join('');
}
