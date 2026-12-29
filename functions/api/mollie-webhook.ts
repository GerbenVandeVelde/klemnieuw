import { lees, type Env } from '../../server/config.ts';
import { leesTekst } from '../../server/http.ts';
import { mailBestelling } from '../../server/mail.ts';
import { haalBetaling, isBetaalId, nummerVan } from '../../server/mollie.ts';

const klaar = () => new Response('ok', { status: 200, headers: { 'Cache-Control': 'no-store' } });
const UUR = 3_600_000;

// Stap 2: Mollie meldt dat er iets veranderd is. Iedereen kan dit adres oproepen, dus we geloven
// de melding zelf nooit: we vragen de echte status op bij Mollie met onze eigen sleutel.
export async function onRequestPost({ request, env }: { request: Request; env: Env }) {
  const config = lees(env);
  if (!config) return new Response('niet ingesteld', { status: 503 }); // Mollie probeert later opnieuw
  const id = new URLSearchParams((await leesTekst(request, 2_000)) ?? '').get('id');
  if (!isBetaalId(id)) return klaar();

  try {
    const b = await haalBetaling(config, id);
    const nummer = b && nummerVan(b);
    // Onbekend, niet van deze shop of niet betaald: niets doen, en ook niets verklappen.
    if (!b || !nummer || b.status !== 'paid' || !b.paidAt) return klaar();
    // Mollie meldt ook terugbetalingen: dat is geen nieuwe bestelling.
    if (Number(b.amountRefunded?.value ?? 0) > 0 || Number(b.amountChargedBack?.value ?? 0) > 0) return klaar();
    // De maildienst houdt dubbele mails 24 uur tegen. Daarna mailen we niet meer, zodat niemand
    // een oude betaling opnieuw als bestelling kan laten binnenkomen.
    if (!(Date.now() - Date.parse(b.paidAt) < 23 * UUR)) {
      console.warn(`Late melding voor ${id}, geen mail verstuurd`);
      return klaar();
    }
    if (config.mail) await mailBestelling(config, b, nummer);
    else console.log(`Testbestelling ${nummer} betaald, mail is niet ingesteld`);
    return klaar();
  } catch (e) {
    console.error(`Melding voor ${id} mislukt:`, e instanceof Error ? e.message : 'onbekend');
    return new Response('later opnieuw', { status: 500 }); // Mollie probeert later opnieuw
  }
}
