import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'icon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: '/',
          name: 'Gira la ruota',
          short_name: 'GiraRuota',
          description: 'Gira la ruota — Gioco a quiz e tabelloni multigiocatore giocabile anche offline.',
          lang: 'it',
          dir: 'ltr',
          theme_color: '#09061a',
          background_color: '#09061a',
          display: 'standalone',
          display_override: ['standalone'],
          orientation: 'any',
          categories: ['games', 'entertainment'],
          prefer_related_applications: false,
          launch_handler: {
            client_mode: 'focus-existing',
          },
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
          screenshots: [
            {
              src: '/assets/aistudio/playstore/phone_01_intro.png',
              sizes: '1080x1920',
              type: 'image/png',
              form_factor: 'narrow',
              label: 'Schermata iniziale con ruota animata',
            },
            {
              src: '/assets/aistudio/playstore/phone_04_board_active.png',
              sizes: '1080x1920',
              type: 'image/png',
              form_factor: 'narrow',
              label: 'Tabellone di gioco classico e ruota',
            },
            {
              src: '/assets/aistudio/playstore/tablet_02_game.png',
              sizes: '1920x1080',
              type: 'image/png',
              form_factor: 'wide',
              label: 'Partita multigiocatore su schermo grande',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2,wav}', 'assets/aistudio/voices/*.{mp3,m4a,ogg,webm}'],
          globIgnores: ['assets/aistudio/*.html', 'assets/aistudio/playstore/**'],
          dontCacheBustURLsMatching: /^assets\/[^/]+-[a-zA-Z0-9_-]{8}\.(js|css)$/,
          maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
          cleanupOutdatedCaches: true,
          skipWaiting: true,
          clientsClaim: true,
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/assets\//, /^\/\.well-known\//, /^\/privacy\.html$/, /^\/api\//, /^\/ws\//],
          runtimeCaching: [
            {
              urlPattern: /\/assets\/aistudio\/Gira_la_ruota\.html$/i,
              handler: 'NetworkFirst',
              options: {
                cacheName: 'game-public-html-cache',
                networkTimeoutSeconds: 4,
                expiration: {
                  maxEntries: 2,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
