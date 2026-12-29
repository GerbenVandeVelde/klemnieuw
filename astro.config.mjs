import { defineConfig } from 'astro/config';

export default defineConfig({
  // Het adres van de website. Pas dit aan als de site verhuist.
  site: 'https://klemnieuw.valdrix.be',
  build: { format: 'file', inlineStylesheets: 'always' },
  prefetch: { prefetchAll: true, defaultStrategy: 'viewport' },
});
