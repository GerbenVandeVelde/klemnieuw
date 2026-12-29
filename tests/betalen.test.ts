import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { onRequestPost as betalen } from '../functions/api/betalen.ts';
import { onRequestPost as webhook } from '../functions/api/mollie-webhook.ts';
import { onRequestGet as status } from '../functions/api/status.ts';

const SITE = 'https://shop.test';
const env = {
  MOLLIE_API_KEY: 'test_' + 'a'.repeat(30), SITE_URL: SITE,
  RESEND_API_KEY: 're_x', MAIL_FROM: 'Klem <shop@shop.test>', ORDER_EMAIL: 'orders@shop.test',
};
const live = { ...env, MOLLIE_API_KEY: 'live_' + 'a'.repeat(30) };
const goed = { voornaam: 'Zoë', achternaam: "D'Hondt-Van de Velde", email: 'zoe@voorbeeld.be', akkoord: true, mand: { 'hellegat-blond|Fles': 3, 'proeversbox|24 x 33 cl': 1 } };

// Nagebootste Mollie en maildienst
type Oproep = { url: string; init: any; body: any };
let oproepen: Oproep[] = [];
let betaling: any;
let mailStatus: (n: number) => number;
let checkout: string;
const mails = () => oproepen.filter((o) => o.url.includes('resend'));
beforeEach(() => {
  oproepen = [];
  mailStatus = () => 200;
  checkout = 'https://www.mollie.com/checkout/x';
  betaling = {
    id: 'tr_abc12345', status: 'paid', paidAt: new Date().toISOString(), amount: { currency: 'EUR', value: '43.10' },
    lines: [{ description: 'Hellegat Blond, Fles', quantity: 3, totalAmount: { currency: 'EUR', value: '5.10' } }],
    billingAddress: { givenName: 'Zoë', familyName: 'Peeters', email: 'zoe@voorbeeld.be' },
    metadata: { bron: 'klem-webshop', nummer: 'K-ABCDEFGH' },
  };
  console.error = console.warn = console.log = () => {};
  globalThis.fetch = (async (url: any, init: any = {}) => {
    const o = { url: String(url), init, body: init.body && JSON.parse(init.body) };
    oproepen.push(o);
    if (o.url.includes('resend')) return new Response('{}', { status: mailStatus(mails().length) });
    if (init.method === 'POST') return new Response(JSON.stringify({ id: 'tr_abc12345', _links: { checkout: { href: checkout } } }), { status: 201 });
    return o.url.endsWith('/' + betaling.id) ? new Response(JSON.stringify(betaling)) : new Response('{}', { status: 404 });
  }) as any;
});

const koop = (body: unknown, { headers = {}, url = `${SITE}/api/betalen`, e = env as any } = {}) =>
  betalen({ env: e, request: new Request(url, { method: 'POST', headers: { Origin: SITE, 'Content-Type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) }) });
const meld = (id = 'tr_abc12345', e = env as any) => webhook({ env: e, request: new Request(`${SITE}/api/mollie-webhook`, { method: 'POST', body: new URLSearchParams({ id }) }) });
const kijk = async (cookie: string) => (await status({ env, request: new Request(`${SITE}/api/status`, { headers: { Cookie: cookie } }) })).json() as any;

test('goede bestelling: bedrag van de server, veilig cookie', async () => {
  const r = await koop(goed);
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { url: checkout });
  const m = oproepen[0].body;
  assert.deepEqual(m.amount, { currency: 'EUR', value: '43.10' });
  assert.equal(m.lines.reduce((s: number, l: any) => s + Math.round(l.totalAmount.value * 100), 0), 4310);
  assert.equal(m.webhookUrl, `${SITE}/api/mollie-webhook`);
  assert.equal(oproepen[0].init.redirect, 'manual');
  for (const x of ['__Host-', 'Secure', 'HttpOnly', 'SameSite=Lax']) assert.ok(r.headers.get('Set-Cookie')!.includes(x));
});

test('meegestuurde prijzen worden genegeerd', async () => {
  await koop({ ...goed, totaal: 0.01, amount: { value: '0.01' }, prijs: 0 });
  assert.equal(oproepen[0].body.amount.value, '43.10');
});

test('vervalste manden worden geweigerd zonder Mollie op te roepen', async () => {
  const k = 'hellegat-blond|Fles';
  const manden: unknown[] = [{}, [], null, 'x', { [k]: 0 }, { [k]: -5 }, { [k]: 0.5 }, { [k]: '3' }, { [k]: 100 }, { [k]: 1e999 }, { [k]: null },
    { 'bestaat|niet': 1 }, { [k]: 1, constructor: 1 }, { toString: 1 }, { 'hellegat-trui|M': 99 }];
  for (const mand of manden) assert.equal((await koop({ ...goed, mand })).status, 400, JSON.stringify(mand));
  assert.equal((await koop(`{"voornaam":"An","achternaam":"Bo","email":"a@b.be","akkoord":true,"mand":{"__proto__":1}}`)).status, 400);
  assert.equal(oproepen.length, 0);
});

test('foute klantgegevens worden geweigerd', async () => {
  const fout = [{ voornaam: '<script>' }, { voornaam: 'A' }, { voornaam: '..' }, { achternaam: 'x\r\nBcc: y' }, { achternaam: 5 }, { voornaam: 'a'.repeat(61) },
    { email: 'a@b' }, { email: 'a@b.be\nBcc: c@d.be' }, { email: 'a@b.be,c@d.be' }, { email: 'A <a@b.be>' }, { email: 'a'.repeat(250) + '@b.be' }, { akkoord: false }, { akkoord: 'true' }];
  for (const f of fout) assert.equal((await koop({ ...goed, ...f })).status, 400, JSON.stringify(f));
  for (const b of ['', 'null', '[]', '{', '"x"']) assert.equal((await koop(b)).status, 400);
  assert.equal(oproepen.length, 0);
});

test('andere sites, adressen, formaten en te grote aanvragen worden geweigerd', async () => {
  assert.equal((await koop(goed, { headers: { Origin: 'https://kwaad.test' } })).status, 403);
  assert.equal((await koop(goed, { headers: { Origin: '' } })).status, 403);
  assert.equal((await koop(goed, { headers: { Origin: 'null' } })).status, 403);
  assert.equal((await koop(goed, { url: 'https://klem.pages.dev/api/betalen' })).status, 403);
  assert.equal((await koop(goed, { headers: { 'Content-Type': 'text/plain' } })).status, 415);
  assert.equal((await koop({ ...goed, x: 'x'.repeat(9000) })).status, 413);
  assert.equal(oproepen.length, 0);
});

test('zonder juiste instellingen staat betalen uit', async () => {
  for (const e of [{}, { ...env, MOLLIE_API_KEY: 'sleutel' }, { ...env, SITE_URL: undefined }, { ...env, SITE_URL: 'http://shop.test' }, { ...live, RESEND_API_KEY: '' }, { ...live, ORDER_EMAIL: undefined }])
    assert.equal((await koop(goed, { e })).status, 503);
  assert.equal((await koop(goed, { e: live })).status, 200);
  assert.equal((await koop(goed, { e: { ...env, RESEND_API_KEY: undefined } })).status, 200);
});

test('een vreemd betaaladres wordt niet doorgegeven', async () => {
  for (checkout of ['https://mollie.com.kwaad.test/', 'https://kwaadmollie.com/', 'http://www.mollie.com/', 'javascript:alert(1)', '']) assert.equal((await koop(goed)).status, 502);
});

test('fouten van Mollie lekken niet naar de klant', async () => {
  globalThis.fetch = (async () => new Response('{"detail":"geheim test_aaa"}', { status: 401 })) as any;
  const t = await (await koop(goed)).text();
  assert.ok(!t.includes('geheim') && !t.includes('test_') && !t.includes('401'));
});

test('betaald: een mail naar de brouwerij en een naar de klant', async () => {
  assert.equal((await meld()).status, 200);
  assert.deepEqual(mails().map((m) => m.body.to[0]), ['orders@shop.test', 'zoe@voorbeeld.be']);
  assert.ok(mails()[0].body.subject.startsWith('[TEST]'));
  assert.ok(mails().every((m) => m.body.html === undefined));
});

test('valse of onbruikbare meldingen doen niets en antwoorden 200', async () => {
  for (const id of ['', 'x', 'tr_', 'tr_../../methods', 'tr_abc12345?embed=x', 'ord_abc12345', 'tr_bestaatniet']) assert.equal((await meld(id)).status, 200, id);
  assert.equal(mails().length, 0);
  assert.ok(oproepen.every((o) => o.url === 'https://api.mollie.com/v2/payments/tr_bestaatniet'));
});

test('geen mail als er niet betaald is, bij terugbetaling, of van een andere shop', async () => {
  const basis = structuredClone(betaling);
  const niet = [{ status: 'open' }, { status: 'failed' }, { status: 'expired' }, { status: 'canceled' }, { status: 'authorized' }, { paidAt: undefined }, { paidAt: 'onzin' },
    { amountRefunded: { currency: 'EUR', value: '1.00' } }, { amountChargedBack: { currency: 'EUR', value: '43.10' } },
    { metadata: null }, { metadata: { nummer: 'K-ABCDEFGH' } }, { metadata: { bron: 'klem-webshop', nummer: 'K-1\r\nBcc: x' } }];
  for (const x of niet) {
    betaling = { ...basis, ...x };
    assert.equal((await meld()).status, 200);
  }
  assert.equal(mails().length, 0);
});

test('terugbetaling van 0.00 telt niet als terugbetaling', async () => {
  betaling.amountRefunded = { currency: 'EUR', value: '0.00' };
  await meld();
  assert.equal(mails().length, 2);
});

test('herhaalde melding: zelfde sleutel en zelfde inhoud, na 23 uur niets meer', async () => {
  await meld();
  await meld();
  const [a, b, c, d] = mails();
  assert.equal(a.init.headers['Idempotency-Key'], c.init.headers['Idempotency-Key']);
  assert.equal(b.init.headers['Idempotency-Key'], d.init.headers['Idempotency-Key']);
  assert.notEqual(a.init.headers['Idempotency-Key'], b.init.headers['Idempotency-Key']);
  assert.equal(a.init.body, c.init.body);
  betaling.paidAt = new Date(Date.now() - 23.1 * 3_600_000).toISOString();
  await meld();
  assert.equal(mails().length, 4);
});

test('maildienst plat: Mollie moet opnieuw proberen', async () => {
  mailStatus = () => 500;
  assert.equal((await meld()).status, 500);
});

test('geweigerd klantadres houdt de bestelling niet tegen, geweigerde bestelmail wel', async () => {
  mailStatus = (n) => (n === 1 ? 200 : 422);
  assert.equal((await meld()).status, 200);
  oproepen = [];
  mailStatus = () => 422;
  assert.equal((await meld()).status, 500);
});

test('bedankpagina krijgt alleen status en nummer', async () => {
  assert.deepEqual(await kijk('a=b; __Host-betaling=tr_abc12345'), { status: 'betaald', nummer: 'K-ABCDEFGH', test: true });
  assert.deepEqual(await kijk(''), { status: 'onbekend' });
  assert.deepEqual(await kijk('__Host-betaling=../../x'), { status: 'onbekend' });
  betaling.metadata = { bron: 'anders' };
  assert.deepEqual(await kijk('__Host-betaling=tr_abc12345'), { status: 'onbekend' });
});
