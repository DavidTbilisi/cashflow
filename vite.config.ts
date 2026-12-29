import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// Relative `base`, so the build works under any GitHub Pages project path (the
// repo name); kept at '/' for local dev so the dev server works at the root.
export default defineConfig(({ command }) => ({
  base: command === 'build' ? './' : '/',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      injectRegister: false, // src/pwa.ts registers it, and never reloads a game in progress
      registerType: 'prompt',
      manifest: {
        name: 'Freedom Street',
        short_name: 'Freedom St',
        description: 'A board game about money: buy assets, cover your expenses with passive income and leave the Rat Race.',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#F5F2E9',
        theme_color: '#F5F2E9',
        categories: ['games', 'education', 'finance'],
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,webp,svg,woff2}'],
        // Alphabets the game itself doesn't use; a player's name fetches them when needed.
        globIgnores: ['**/*-{cyrillic,cyrillic-ext,greek,greek-ext,latin-ext,vietnamese}-*.woff2'],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    globals: true,
  },
}))
