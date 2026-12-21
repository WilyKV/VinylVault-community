import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'path';

export default defineConfig(({ mode }) => {
  return {
    plugins: [
      react(),
      {
        name: 'check-initial-modules',
        apply: 'build',
        generateBundle(_, bundle) {
          const seen = new Set<string>();
          const visit = (file: string) => {
            if (seen.has(file)) return;
            seen.add(file);
            const chunk = bundle[file];
            if (chunk?.type !== 'chunk') return;
            for (const id of Object.keys(chunk.modules)) {
              if (/\/node_modules\/(jspdf|jspdf-autotable|recharts|leaflet|tesseract.js)\//.test(id)) {
                throw new Error('Optional module in initial bundle: ' + id);
              }
            }
            chunk.imports.forEach(visit);
          };
          for (const chunk of Object.values(bundle)) {
            if (chunk.type === 'chunk' && chunk.isEntry) visit(chunk.fileName);
          }
        },
      },
      VitePWA({
        strategies: 'injectManifest',
        srcDir: 'src',
        filename: 'sw.ts',
        registerType: 'autoUpdate',
        includeAssets: ['pwa-192x192.png', 'pwa-512x512.png', 'icon.svg'],
        manifest: {
          name: 'VinylVault - Collection Vinyle',
          short_name: 'VinylVault',
          description: 'Gérez votre collection de vinyles avec reconnaissance OCR, statistiques et partage social',
          theme_color: '#0f172a',
          background_color: '#0f172a',
          display: 'standalone',
          orientation: 'portrait',
          scope: '/',
          start_url: '/app?source=pwa',
          id: '/',
          categories: ['music', 'entertainment', 'lifestyle'],
          icons: [
            {
              src: 'pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
            },
            {
              src: 'pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
            },
            {
              src: 'pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
          // TODO: remplacer par des icônes dédiées pour chaque shortcut
          shortcuts: [
            {
              name: 'Scanner un vinyle',
              short_name: 'Scanner',
              description: 'Ajouter un vinyle via le scanner',
              url: '/app?action=scan&source=shortcut',
              icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' }],
            },
            {
              name: 'Ma Collection',
              short_name: 'Collection',
              description: 'Voir ma collection de vinyles',
              url: '/collection?source=shortcut',
              icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' }],
            },
            {
              name: 'Blind Test',
              short_name: 'Blind Test',
              description: 'Jouer au Blind Test',
              url: '/blind-test-app?source=shortcut',
              icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' }],
            },
            {
              name: 'Mes Statistiques',
              short_name: 'Stats',
              description: 'Voir mes statistiques',
              url: '/stats?source=shortcut',
              icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' }],
            },
          ],
        },
        injectManifest: {
          globPatterns: ['offline.html'],
        },
        devOptions: {
          enabled: false,
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: {
      port: 3000,
      host: '0.0.0.0',
      proxy: {
        '/api': {
          target: 'http://vinylvault_nginx:80',
          changeOrigin: true,
        },
        '/share': {
          target: 'http://vinylvault_nginx:80',
          changeOrigin: true,
        },
        '/uploads': {
          target: 'http://vinylvault_nginx:80',
          changeOrigin: true,
        },
      },
    },
    build: {
      modulePreload: { polyfill: true },
      outDir: 'dist',
      sourcemap: mode === 'development',

    },
  };
});
