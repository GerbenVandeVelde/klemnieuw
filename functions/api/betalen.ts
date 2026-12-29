import { bedrag, bestelnummer, controleer } from '../../server/bestelling.ts';
import { lees, type Env } from '../../server/config.ts';
import { json, leesTekst } from '../../server/http.ts';
import { BRON, maakBetaling } from '../../server/mollie.ts';

// Stap 1: de klant klikt op "Bestellen en betalen".
export async function onRequestPost({ request, env }: { request: Request; env: Env }) {
  const config = lees(env);
  if (!config) {
    console.error('Betalen staat uit: instellingen ontbreken of kloppen niet');
    return json({ fout: 'Online betalen is nu niet beschikbaar.' }, 503);
  }
  // Alleen onze eigen shop, op het echte adres, mag een betaling starten.
  if (new URL(request.url).host !== new URL(config.site).host || request.headers.get('Origin') !== config.site)
    return json({ fout: 'Bestellen kan alleen via de webshop.' }, 403);
  if (!/^application\/json\b/i.test(request.headers.get('Content-Type') ?? ''))
    return json({ fout: 'De bestelling is niet geldig.' }, 415);

  const tekst = await leesTekst(request, 8_000);
  if (tekst === null) return json({ fout: 'De bestelling is te groot.' }, 413);
  let invoer: unknown;
  try { invoer = JSON.parse(tekst); } catch { return json({ fout: 'De bestelling is niet geldig.' }, 400); }
  const b = controleer(invoer);
  if (typeof b === 'string') return json({ fout: b }, 400);

  const nummer = bestelnummer();
  try {
    const { id, url } = await maakBetaling(config, {
      amount: bedrag(b.totaalCent),
      description: `Bestelling ${nummer}`,
      redirectUrl: `${config.site}/bedankt`,
      webhookUrl: `${config.site}/api/mollie-webhook`,
      locale: 'nl_BE',
      lines: b.regels.map((r) => ({
        description: r.naam,
        quantity: r.aantal,
        unitPrice: bedrag(r.stukCent),
        totalAmount: bedrag(r.stukCent * r.aantal),
      })),
      billingAddress: { givenName: b.voornaam, familyName: b.achternaam, email: b.email },
      metadata: { bron: BRON, nummer },
    });
    // Zo weet de bedankpagina om welke betaling het gaat, zonder id in het adres. Scripts kunnen dit cookie niet lezen.
    return json({ url }, 200, { 'Set-Cookie': `__Host-betaling=${id}; Path=/; Max-Age=7200; Secure; HttpOnly; SameSite=Lax` });
  } catch (e) {
    console.error('Betaling starten mislukt:', e instanceof Error ? e.message : 'onbekend');
    return json({ fout: 'De betaling kon niet starten. Probeer het straks opnieuw.' }, 502);
  }
}
