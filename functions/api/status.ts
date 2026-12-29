import { lees, type Env } from '../../server/config.ts';
import { json } from '../../server/http.ts';
import { haalBetaling, isBetaalId, nummerVan } from '../../server/mollie.ts';

// Stap 3: de bedankpagina vraagt of de betaling gelukt is. Geeft nooit klantgegevens terug.
export async function onRequestGet({ request, env }: { request: Request; env: Env }) {
  const config = lees(env);
  const id = /(?:^|;\s*)__Host-betaling=([^;]+)/.exec(request.headers.get('Cookie') ?? '')?.[1];
  if (!config || !isBetaalId(id)) return json({ status: 'onbekend' });
  try {
    const b = await haalBetaling(config, id);
    const nummer = b && nummerVan(b);
    if (!b || !nummer) return json({ status: 'onbekend' });
    const status = b.status === 'paid' ? 'betaald' : ['open', 'pending', 'authorized'].includes(b.status) ? 'bezig' : 'mislukt';
    return json({ status, nummer, test: config.test });
  } catch {
    return json({ status: 'onbekend' });
  }
}
