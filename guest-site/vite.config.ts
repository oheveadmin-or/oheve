import path from 'path';

import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, transformWithEsbuild, type Plugin } from 'vite';

const PRINT_DIR = path.resolve(__dirname, '../MonApp/lib/seating-plan');

/**
 * Fichiers partagés avec l'app (@print) : compilés SANS lire MonApp/tsconfig.json,
 * qui étend expo/tsconfig.base (absent ici, et sur Cloudflare Pages où seules
 * les dépendances du guest-site sont installées).
 */
function sharedPrintFiles(): Plugin {
  return {
    name: 'oheve-shared-print',
    enforce: 'pre',
    async transform(code, id) {
      if (!id.startsWith(PRINT_DIR) || !id.endsWith('.ts')) return null;
      return transformWithEsbuild(code, id, {
        loader: 'ts',
        target: 'es2022',
        tsconfigRaw: JSON.stringify({ compilerOptions: { useDefineForClassFields: true, verbatimModuleSyntax: false } }),
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const proxyTarget = env.VITE_DEV_PROXY_API?.trim() || 'http://127.0.0.1:3003';

  return {
    plugins: [sharedPrintFiles(), react()],
    // Déjà compilés par sharedPrintFiles()
    esbuild: { exclude: [/\/MonApp\//] },
    // Pas « assets » : ces adresses ont pu être gardées un an en cache par Cloudflare
    // et les navigateurs avec une page HTML à la place du fichier (voir public/_headers).
    build: { assetsDir: 'static' },
    server: {
      host: true,
      port: process.env.PORT ? parseInt(process.env.PORT) : 5174,
      // @print → MonApp/lib/seating-plan (fichiers purs partagés avec l'app)
      fs: { allow: [path.resolve(__dirname), PRINT_DIR] },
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
        // Décors A4 par thème + Save the Date : MÊME code que l'app (expo-print).
        '@print': path.resolve(__dirname, '../MonApp/lib/seating-plan'),
      },
    },
  };
});
