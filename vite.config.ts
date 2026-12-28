/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// `--mode app` makes the files that go inside the Android app: they are on the phone already, so no service worker.
export default defineConfig(({ mode }) => ({
  base: './',
  build: { outDir: mode === 'app' ? 'dist-app' : 'dist' },
  plugins: [
    react(),
    mode !== 'app' && VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon-180.png', 'icon-192.png'],
      manifest: {
        name: 'خدت دواك؟',
        short_name: 'خدت دواك',
        description: 'أدويتك بمواعيدها: شو تاخد هلق، وشو أخدت، وشو قرّب يخلص',
        lang: 'ar',
        dir: 'rtl',
        theme_color: '#dfece6',
        background_color: '#dfece6',
        display: 'standalone',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,svg,woff2}'], navigateFallbackDenylist: [/^\/__\//] },
    }),
  ],
  test: { environment: 'node' },
}));
