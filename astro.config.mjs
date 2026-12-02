import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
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
        // Island props: every plain path string gets the same slash, so the browser renders exactly what the server sent.
        h = h.replace(/(\[0,&quot;)(\/[A-Za-z0-9_\-\/]*[A-Za-z0-9_\-])((?:[#?][^&]*)?&quot;\])/g, (m, a, u, e) => a + fix(u) + e);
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
  integrations: [react(), sitemap({ filter: (p) => !p.includes('/ops/') && !p.includes('/meet-courtney/') && !/\/services\/[^/]+\/[^/]+\/?$/.test(new URL(p).pathname) }), slashLinks()],
  build: { inlineStylesheets: 'always' },
  vite: { plugins: [tailwindcss()] },
});
