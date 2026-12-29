export const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...extra,
    },
  });

// Leest hoogstens `max` bytes, zodat niemand de server kan volstoppen. Null als het te groot is.
export async function leesTekst(request: Request, max: number): Promise<string | null> {
  if (!request.body) return '';
  const lezer = request.body.getReader();
  const delen: Uint8Array[] = [];
  let totaal = 0;
  for (;;) {
    const { done, value } = await lezer.read();
    if (done) break;
    totaal += value.byteLength;
    if (totaal > max) {
      await lezer.cancel().catch(() => {});
      return null;
    }
    delen.push(value);
  }
  const alles = new Uint8Array(totaal);
  let plek = 0;
  for (const d of delen) { alles.set(d, plek); plek += d.byteLength; }
  return new TextDecoder().decode(alles);
}
