import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

function roomkhataLocalApiPlugin() {
  return {
    name: 'roomkhata-local-api',
    configureServer(server) {
      // Load all .env keys into process.env for local dev API handlers
      const loaded = loadEnv('development', process.cwd(), '');
      for (const [k, v] of Object.entries(loaded)) {
        if (!process.env[k] && v) process.env[k] = v;
      }

      server.middlewares.use(async (req, res, next) => {
        const cleanUrl = String(req.url || '');
        if (!cleanUrl.startsWith('/api/')) return next();

        try {
          const parsedUrl = new URL(cleanUrl, 'http://localhost');
          const routeName = parsedUrl.pathname.replace(/^\/api\//, '').replace(/[^a-z0-9_-]/gi, '');
          const handlerFile = path.resolve(process.cwd(), 'api', `${routeName}.js`);
          if (!fs.existsSync(handlerFile)) {
            res.statusCode = 404;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: false, error: `Unknown API route: /api/${routeName}` }));
            return;
          }

          const chunks = [];
          for await (const chunk of req) chunks.push(chunk);
          const rawBody = Buffer.concat(chunks).toString('utf8');

          const reqShim = {
            method: req.method,
            url: req.url,
            headers: req.headers,
            query: Object.fromEntries(parsedUrl.searchParams.entries()),
            body: rawBody,
          };

          const resShim = {
            statusCode: 200,
            status(code) {
              this.statusCode = code;
              res.statusCode = code;
              return this;
            },
            json(payload) {
              res.statusCode = this.statusCode;
              res.setHeader('Content-Type', 'application/json');
              res.setHeader('Cache-Control', 'no-store');
              res.end(JSON.stringify(payload));
              return this;
            },
          };

          // Bust ESM import cache cleanly during development reloads
          const modUrl = `file://${handlerFile.replace(/\\/g, '/')}?v=${Date.now()}`;
          const mod = await import(modUrl);
          await mod.default(reqShim, resShim);
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ok: false, error: err?.message || 'Dev API error' }));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [
    roomkhataLocalApiPlugin(),
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'icons/icon-192.png',
        'icons/icon-512.png',
        'icons/icon-maskable-512.png',
        'icons/icon-512.svg',
        'manifest.json',
      ],
      manifest: false,
      workbox: {
        navigateFallbackDenylist: [/^\/api\//, /^\/\.well-known\//],
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-cache',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
            },
          },
        ],
      },
    }),
  ],
});
