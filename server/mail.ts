import type { Config } from './config.ts';
import type { Betaling } from './mollie.ts';

const euro = (value: string) => '€ ' + value.replace('.', ',');

export class MailGeweigerd extends Error {}

async function stuur(mail: NonNullable<Config['mail']>, sleutel: string, bericht: object) {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    redirect: 'manual',
    signal: AbortSignal.timeout(4500),
    headers: {
      Authorization: `Bearer ${mail.sleutel}`,
      'Content-Type': 'application/json',
      // Dezelfde sleutel binnen 24 uur verstuurt geen tweede mail.
      'Idempotency-Key': sleutel,
    },
    body: JSON.stringify({ from: mail.van, ...bericht }),
  });
  if (r.ok) return;
  if (r.status === 400 || r.status === 422) throw new MailGeweigerd(`Maildienst weigert (${r.status})`);
  throw new Error(`Maildienst antwoordt met ${r.status}`);
}

// Alleen platte tekst: wat een klant intypt, kan zo nooit als HTML of link-opmaak in de mail belanden.
export async function mailBestelling(config: Config, b: Betaling, nummer: string) {
  const mail = config.mail!;
  const klant = b.billingAddress;
  const proef = config.test ? '[TEST] ' : '';
  const lijst = [
    ...(b.lines?.map((r) => `${r.quantity} x ${r.description}: ${euro(r.totalAmount.value)}`) ?? ['Zie de bestelling in Mollie.']),
    '',
    `Totaal betaald: ${euro(b.amount.value)}`,
  ].join('\n');

  await stuur(mail, `bestelling-${b.id}`, {
    to: [mail.naar],
    ...(klant?.email && { reply_to: klant.email }),
    subject: `${proef}Betaalde bestelling ${nummer}`,
    text: [
      ...(config.test ? ['DIT IS EEN TEST. Er is geen echt geld betaald.', ''] : []),
      `Bestelling ${nummer} is betaald via Mollie (${b.id}).`,
      '',
      lijst,
      '',
      `Klant: ${klant?.givenName ?? ''} ${klant?.familyName ?? ''}`,
      `E-mail: ${klant?.email ?? 'zie Mollie'}`,
      '',
      'Afhalen in de brouwerij. Vraag bij het afhalen naar het bestelnummer en controleer de leeftijd: geen bier onder de 16 jaar.',
      'Geef elk bestelnummer maar één keer mee.',
    ].join('\n'),
  });

  if (!klant?.email) return;
  try {
    await stuur(mail, `bevestiging-${b.id}`, {
      to: [klant.email],
      reply_to: mail.naar,
      subject: `${proef}Je bestelling ${nummer} bij Brouwerij De Klem`,
      text: [
        ...(config.test ? ['DIT IS EEN TEST. Er is geen echt geld betaald.', ''] : []),
        `Bedankt voor je bestelling. We hebben je betaling goed ontvangen.`,
        '',
        `Bestelnummer: ${nummer}`,
        '',
        lijst,
        '',
        'Je haalt je bestelling af in de brouwerij: Galileilaan 90, a5, 2845 Niel.',
        'Bel vooraf even naar +32 472 446 433 om een moment af te spreken. Breng je bestelnummer en identiteitskaart mee.',
        '',
        `Verkoopvoorwaarden: ${config.site}/verkoopvoorwaarden`,
        'Groen Licht bvba, Brouwerij De Klem',
      ].join('\n'),
    });
  } catch (e) {
    // Een fout adres van de klant mag de bestelling niet blijven herhalen. De brouwerij heeft haar mail al.
    if (!(e instanceof MailGeweigerd)) throw e;
    console.error(`Bevestiging geweigerd voor ${b.id}`);
  }
}
