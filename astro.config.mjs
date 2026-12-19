// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://lwb.one',
  integrations: [sitemap()],
  // Astro 7 di default tratta gli spazi come JSX e si mangia quelli tra elementi inline.
  compressHTML: true,
  devToolbar: { enabled: false },
});
