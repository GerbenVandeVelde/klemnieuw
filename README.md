# Brouwerij De Klem, nieuw ontwerp

Voorbeeldsite voor klemnieuw.valdrix.be, gebouwd met [Astro](https://astro.build).

## Online zetten

1. Maak op GitHub een nieuwe, lege repo, bijvoorbeeld `klemnieuw`.
2. Pak de zip uit en open de map. Selecteer alles wat **in** de map zit en sleep dat naar de uploadpagina van de repo.
   Sleep niet de map zelf: `package.json` moet meteen zichtbaar zijn op de eerste pagina van de repo.
3. Maak in Cloudflare een nieuw Pages-project met deze repo en vul in:
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Environment variable: `NODE_VERSION` met waarde `24`
4. Voeg in het Pages-project bij Custom domains `klemnieuw.valdrix.be` toe.

## Zelf aanpassen

- `src/pages`: de pagina's (`brouwerij.astro` wordt `/brouwerij`)
- `src/content/blog`: blogberichten, één `.md`-bestand per bericht
- `src/data/products.json`: producten en prijzen van de shop
- `src/data/bieren.json`: kleuren, teksten en alcoholpercentages van de vijf vaste bieren
- `src/data/site.ts`: menu, telefoon en e-mailadressen
- `public/images`: foto's en logo's

## Betalen met Mollie

De klant betaalt op de pagina van Mollie. Kaart- en bankgegevens komen nooit op deze website.

Zet in Cloudflare bij het Pages-project, onder Settings > Variables and Secrets, **alleen voor Production**:

| Naam | Soort | Waarde |
| --- | --- | --- |
| `MOLLIE_API_KEY` | geheim | begin met de testsleutel, die begint met `test_` |
| `SITE_URL` | tekst | `https://klemnieuw.valdrix.be` |
| `RESEND_API_KEY` | geheim | sleutel van [Resend](https://resend.com), met enkel recht om te versturen |
| `MAIL_FROM` | tekst | afzender op een domein dat in Resend bevestigd is |
| `ORDER_EMAIL` | tekst | adres dat de bestellingen krijgt |

Start daarna een nieuwe deployment. Met een testsleutel mogen de drie regels voor mail nog leeg blijven.
Met een live-sleutel weigert de shop te betalen zolang ze ontbreken.

**Zet een sleutel nooit in GitHub, in een chat of in een mail.** Gebeurt het toch, maak dan meteen een nieuwe in Mollie.

### Hoe het beveiligd is

- De server berekent het bedrag met `src/data/products.json`. Prijzen uit de browser worden niet gelezen.
- Een melding "betaald" wordt nooit geloofd: de server vraagt de status zelf op bij Mollie.
- Een terugbetaling of herhaalde melding geeft geen tweede bestelmail.
- Er is geen eigen database. Naam, e-mail en bestelling staan bij Mollie en in de bestelmail.
- Bestellen kan alleen vanaf `SITE_URL`, dus niet via het `.pages.dev`-adres.
- De browser voert alleen scripts van deze site uit (`public/_headers`).

### Ook instellen

- Cloudflare, bij het domein onder Security: een rate limiting rule voor het pad `/api/betalen`, bijvoorbeeld 5 aanvragen per 10 seconden per IP, actie Block. Dat kan met het gratis plan. Zet er `/api/mollie-webhook` niet bij.
- Tweestapsverificatie op Mollie, Cloudflare, GitHub, Resend en de mailbox voor bestellingen.
- Vergelijk regelmatig de bestelmails met de betalingen in Mollie. Ligt de maildienst uren plat, dan kan een mail ontbreken. Mollie is altijd juist.

### Bestanden

- `functions/api`: betaling starten, melding van Mollie, status voor de bedankpagina
- `server`: controle van de bestelling, Mollie en mail
- `tests`: `npm test` probeert ook misbruik uit

## Lokaal bekijken

Nodig: Node.js 24.

    npm install
    npm run dev

## Voor dit de echte website wordt

- `public/_headers`: haal de regel `X-Robots-Tag: noindex` weg. Die houdt het voorbeeld uit Google.
- `astro.config.mjs`: zet bij `site` het echte adres.
- Betalen: vervang de testsleutel van Mollie door de echte (zie hieronder).
- Verzendkosten: de shop biedt nu alleen afhalen in de brouwerij aan.
- Contactformulier: dat opent nu ook een e-mail. Rechtstreeks versturen vraagt een maildienst.
- Alcoholpercentages van Rupeliaan en Rupeliaan Rouge laten bevestigen door de brouwerij.
- Verkoopvoorwaarden nakijken: er staat nog in dat klantgegevens bij One.com bewaard worden.
