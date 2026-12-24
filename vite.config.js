import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// In dev, serve /api/tryon from the same handler Vercel runs.
const devApi = () => ({
  name: 'dev-api',
  configureServer(server) {
    Object.assign(process.env, loadEnv('development', process.cwd(), ''));
    server.middlewares.use('/api/tryon', async (req, res) => {
      const { nodeHandler } = await server.ssrLoadModule('/server/route.mjs');
      req.url = '/api/tryon' + (req.url === '/' ? '' : req.url);
      nodeHandler(req, res);
    });
  },
});

export default defineConfig({ plugins: [react(), devApi()] });
