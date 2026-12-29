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

## Lokaal bekijken

Nodig: Node.js 24.

    npm install
    npm run dev

## Voor dit de echte website wordt

- `public/_headers`: haal de regel `X-Robots-Tag: noindex` weg. Die houdt het voorbeeld uit Google.
- `astro.config.mjs`: zet bij `site` het echte adres.
- Betalen: bestellen opent nu een ingevulde e-mail naar de webshop.
- Contactformulier: dat opent nu ook een e-mail. Rechtstreeks versturen vraagt een maildienst.
- Alcoholpercentages van Rupeliaan en Rupeliaan Rouge laten bevestigen door de brouwerij.
- Verkoopvoorwaarden nakijken: er staat nog in dat klantgegevens bij One.com bewaard worden.
