import path from 'path';

import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const proxyTarget = env.VITE_DEV_PROXY_API?.trim() || 'http://127.0.0.1:3003';

  return {
    plugins: [react()],
    // Pas « assets » : ces adresses ont pu être gardées un an en cache par Cloudflare
    // et les navigateurs avec une page HTML à la place du fichier (voir public/_headers).
    build: { assetsDir: 'static' },
    server: {
      host: true,
      port: process.env.PORT ? parseInt(process.env.PORT) : 5174,
      proxy: {
        '/api': {
          target: proxyTarget,
          changeOrigin: true,
        },
      },
    },
    resolve: {
      alias: {
        '@guest': path.resolve(__dirname, 'src'),
      },
    },
  };
});
