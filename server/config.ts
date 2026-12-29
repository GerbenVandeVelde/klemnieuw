// Alle instellingen staan in Cloudflare (Settings > Variables and Secrets), nooit in deze code.
export interface Env {
  MOLLIE_API_KEY?: string; // geheim: test_... of live_...
  SITE_URL?: string; // bv. https://klemnieuw.valdrix.be
  RESEND_API_KEY?: string; // geheim
  MAIL_FROM?: string; // bv. Brouwerij De Klem <webshop@brouwerijdeklem.be>
  ORDER_EMAIL?: string; // wie de bestellingen krijgt
}

export interface Config {
  sleutel: string;
  test: boolean;
  site: string;
  mail?: { sleutel: string; van: string; naar: string };
}

// Geeft null als er iets ontbreekt of niet klopt. De shop weigert dan te betalen in plaats van te gokken.
export function lees(env: Env): Config | null {
  const sleutel = env.MOLLIE_API_KEY?.trim() ?? '';
  if (!/^(test|live)_[A-Za-z0-9]{20,}$/.test(sleutel)) return null;
  let site: URL;
  try { site = new URL(env.SITE_URL ?? ''); } catch { return null; }
  if (site.protocol !== 'https:') return null;
  const test = sleutel.startsWith('test_');
  const mail = env.RESEND_API_KEY && env.MAIL_FROM && env.ORDER_EMAIL
    ? { sleutel: env.RESEND_API_KEY.trim(), van: env.MAIL_FROM.trim(), naar: env.ORDER_EMAIL.trim() }
    : undefined;
  // Met echt geld is mail verplicht: anders is er betaald zonder dat de brouwerij het weet.
  if (!test && !mail) return null;
  return { sleutel, test, site: site.origin, mail };
}
