import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Serves the Vercel functions in /api from the Vite dev server, so `npm run dev`
 * gives you the whole app (UI + API) with no extra tooling.
 */
function apiRoutes() {
  return {
    name: 'pulse-api-routes',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const match = new URL(req.url, 'http://localhost').pathname.match(/^\/api\/([a-z0-9-]+)\/?$/i);
        if (!match) return next();
        try {
          const mod = await server.ssrLoadModule(`/api/${match[1]}.js`);
          if (req.method !== 'GET' && req.method !== 'HEAD') {
            let raw = '';
            for await (const chunk of req) raw += chunk;
            try {
              req.body = raw ? JSON.parse(raw) : {};
            } catch {
              req.body = raw;
            }
          }
          await mod.default(req, res);
        } catch (error) {
          const missing = /Failed to load url|does not exist/i.test(String(error?.message));
          if (!missing) {
            server.ssrFixStacktrace(error);
            console.error(error);
          }
          if (!res.headersSent) {
            res.statusCode = missing ? 404 : 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: missing ? 'Not found' : 'API error (see the dev server log)' }));
          } else {
            res.end();
          }
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  // Load .env for the API handlers only. Nothing here is exposed to the browser bundle
  // (Vite only exposes variables prefixed with VITE_).
  const env = loadEnv(mode, process.cwd(), '');
  for (const [key, value] of Object.entries(env)) {
    if (process.env[key] === undefined) process.env[key] = value;
  }

  return {
    plugins: [react(), apiRoutes()],
  };
});
