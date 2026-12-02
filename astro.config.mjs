import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { legacyArticles } from './src/data/legacyArticles.ts';
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Adds the closing slash to internal links in the built pages (and in island props), so no link needs a redirect.
const slashLinks = () => ({
  name: 'slash-links',
  hooks: {
    'astro:build:done': ({ dir }) => {
      const root = fileURLToPath(dir);
      const fix = (u) => (/\.[a-z0-9]+$/i.test(u.split('/').pop()) || u.endsWith('/') ? u : u + '/');
      const walk = (d) => readdirSync(d).forEach((f) => {
        const p = join(d, f);
        if (statSync(p).isDirectory()) return walk(p);
        if (!p.endsWith('.html')) return;
        let h = readFileSync(p, 'utf8');
        const o = h;
        h = h.replace(/(href=")(\/[^"#?\/][^"#?]*)(["#?])/g, (m, a, u, e) => a + fix(u) + e);
        h = h.replace(/(&quot;href&quot;:\[0,&quot;)(\/[^&#?]+)(&quot;|#|\?)/g, (m, a, u, e) => a + fix(u) + e);
        h = h.replace(/(&quot;cityPage&quot;:\[0,&quot;)(\/[^&#?]+)(&quot;)/g, (m, a, u, e) => a + fix(u) + e);
        if (h !== o) writeFileSync(p, h);
      });
      walk(root);
    },
  },
});

export default defineConfig({
  site: 'https://zionpt.com',
  trailingSlash: 'always',
  // Static redirects (also set as real 301s in nginx on the server).
  redirects: {
    '/home-2/': '/',
    // Dry needling is not offered in New York.
    '/services/dry-needling/upper-east-side/': '/services/dry-needling/',
    '/services/dry-needling/upper-west-side/': '/services/dry-needling/',
  },
  integrations: [react(), sitemap({ filter: (p) => !p.includes('/ops/') && !/\/services\/[^/]+\/[^/]+\/?$/.test(new URL(p).pathname), customPages: ['https://zionpt.com/insurance/', 'https://zionpt.com/orthopedic-products/', 'https://zionpt.com/pelvic-floor-products/', 'https://zionpt.com/ehlers-danlos-syndrome-products/', 'https://zionpt.com/videos/', ...legacyArticles.map((a) => `https://zionpt.com/${a.slug}/`)] }), slashLinks()],
  build: { inlineStylesheets: 'always' },
  vite: { plugins: [tailwindcss()] },
});
