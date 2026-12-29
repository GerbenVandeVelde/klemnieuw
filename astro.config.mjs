import { defineConfig } from 'astro/config';

export default defineConfig({
  // Het adres van de website. Pas dit aan als de site verhuist.
  site: 'https://klemnieuw.valdrix.be',
  build: { format: 'file', inlineStylesheets: 'always' },
  // Scripts als losse bestanden, zodat de browser ingevoegde scripts mag weigeren (zie public/_headers).
  vite: { build: { assetsInlineLimit: 0 } },
  prefetch: { prefetchAll: true, defaultStrategy: 'viewport' },
});
