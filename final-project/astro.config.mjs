import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import vercel from '@astrojs/vercel';

// On Vercel the site is still static; only the admin panel's small API (/api/admin/*) runs as a function.
// Anywhere else (npm run build on a computer, any web host) the build is plain HTML, CSS and JS with no server code.
const onVercel = !!process.env.VERCEL;

/** Adds the admin API route on the dev server and on Vercel. */
const adminApi = () => ({
  name: 'mercymed-admin-api',
  hooks: {
    'astro:config:setup': ({ command, injectRoute }) => {
      if (command === 'dev' || onVercel) injectRoute({ pattern: '/api/admin/[...path]', entrypoint: './src/admin/api.ts', prerender: false });
    },
  },
});

// https://astro.build/config
export default defineConfig({
  site: 'https://mercymed.kg',
  trailingSlash: 'always',
  build: { assets: 'assets' },
  ...(onVercel ? { adapter: vercel() } : {}),
  // Pages are fetched on hover, so moving between pages (and languages) is instant.
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  integrations: [
    react(),
    adminApi(),
    sitemap({
      filter: (page) => !page.includes('/admin/'),
      i18n: { defaultLocale: 'ru', locales: { ky: 'ky-KG', ru: 'ru-KG', en: 'en' } },
    }),
  ],
});
