import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// Serve /api/tryon from the same handler Vercel runs, in dev and in preview.
const api = () => {
  const use = (server) => {
    Object.assign(process.env, loadEnv('development', process.cwd(), ''));
    server.middlewares.use('/api/tryon', async (req, res) => { const { nodeHandler } = await import('./server/route.mjs'); req.url = '/api/tryon' + (req.url === '/' ? '' : req.url); nodeHandler(req, res); });
  };
  return { name: 'api', configureServer: use, configurePreviewServer: use };
};
export default defineConfig({ plugins: [react(), api()], build: { assetsInlineLimit: 0 } });
