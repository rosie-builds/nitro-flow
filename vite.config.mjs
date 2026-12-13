import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'fonts/*.woff2', 'fonts/fonts.css', 'icons/*.png'],
      manifest: {
        name: 'Nitro Flow — n8n Console',
        short_name: 'Nitro Flow',
        description: 'A professional console for your n8n server: workflows, executions, AI builder.',
        theme_color: '#0A0E17',
        background_color: '#070A12',
        display: 'standalone',
        orientation: 'any',
        dir: 'auto',
        lang: 'ar',
        start_url: './',
        scope: './',
        icons: [
          { src: './icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: './icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: './icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: 'index.html',
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.includes('/api/v1/'),
            handler: 'NetworkOnly'
          }
        ]
      },
      devOptions: { enabled: false }
    })
  ],
  build: { outDir: 'dist', assetsDir: 'assets', chunkSizeWarningLimit: 1500 }
})
