import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

function localSarvamApiPlugin(): Plugin {
  return {
    name: 'larch-local-sarvam-api',
    configureServer(server) {
      const env = loadEnv('development', process.cwd(), '');
      for (const [k, v] of Object.entries(env)) {
        if (process.env[k] === undefined) {
          process.env[k] = v;
        }
      }

      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !req.url.startsWith('/api/sarvam/')) {
          return next();
        }
        const routeName = req.url.split('?')[0].replace('/api/sarvam/', '').replace(/[^a-z0-9-]/gi, '');
        const modulePath = path.resolve(process.cwd(), `api/sarvam/${routeName}.ts`);
        try {
          const mod = await server.ssrLoadModule(modulePath);
          const method = (req.method || 'GET').toUpperCase();
          const handler = mod[method];
          if (typeof handler !== 'function') {
            res.statusCode = 405;
            res.end(JSON.stringify({ error: 'Method Not Allowed' }));
            return;
          }

          const chunks: Buffer[] = [];
          for await (const chunk of req) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
          }
          const bodyBuffer = Buffer.concat(chunks);
          const headers = new Headers();
          for (const [key, val] of Object.entries(req.headers)) {
            if (Array.isArray(val)) headers.set(key, val.join(', '));
            else if (typeof val === 'string') headers.set(key, val);
          }

          const fullUrl = `http://${req.headers.host || 'localhost:5173'}${req.url}`;
          const webReq = new Request(fullUrl, {
            method,
            headers,
            body: method === 'GET' || method === 'HEAD' || method === 'OPTIONS' ? undefined : bodyBuffer,
          });
          const webRes: Response = await handler(webReq);
          res.statusCode = webRes.status;
          webRes.headers.forEach((value, key) => {
            res.setHeader(key, value);
          });
          const arrBuf = await webRes.arrayBuffer();
          res.end(Buffer.from(arrBuf));
        } catch {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              error: 'Local API execution error',
            }),
          );
        }
      });
    },
  };
}

export default defineConfig({
  base: process.env.CAPACITOR_BUILD === '1' ? './' : '/',
  plugins: [react(), tailwindcss(), localSarvamApiPlugin()],
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom')) {
            return 'vendor_react';
          }
          if (id.includes('node_modules/dexie')) {
            return 'vendor_dexie';
          }
          if (id.includes('src/data/bodyMapPaths')) {
            return 'data_bodymap';
          }
          return undefined;
        },
      },
    },
  },
});
