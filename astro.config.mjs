import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://zionpt.com',
  // Static redirects (also set as real 301s in nginx on the server).
  redirects: {
    '/home-2': '/',
    // Dry needling is not offered in New York.
    '/services/dry-needling/upper-east-side': '/services/dry-needling',
    '/services/dry-needling/upper-west-side': '/services/dry-needling',
  },
  integrations: [react(), sitemap()],
  vite: { plugins: [tailwindcss()] },
});
