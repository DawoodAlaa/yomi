import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// التطبيق هيترفع على dawoodalaa.github.io/yomi
export default defineConfig({
  base: '/yomi/',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'يومي',
        short_name: 'يومي',
        description: 'نظّم يومك ومذاكرتك وأهدافك، واعرف فاضلك قد إيه وقت حر.',
        lang: 'ar',
        dir: 'rtl',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/yomi/',
        scope: '/yomi/',
        theme_color: '#172033',
        background_color: '#F4F6FA',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: '/yomi/index.html',
      },
    }),
  ],
})
