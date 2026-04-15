import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      devOptions: {
        enabled: false,
      },
      includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'mask-icon.svg'],
      manifest: {
        name: 'PrimeWater Smart CSM',
        short_name: 'PrimeWater',
        description: 'Smart Customer Service Management for PrimeWater Malaybalay City Utilities',
        theme_color: '#2563eb',
        background_color: '#ffffff',
        display: 'standalone',
        orientation: 'portrait',
        scope: '/',
        categories: ['utilities', 'business', 'productivity'],
        icons: [
          {
            src: 'icon-192.svg',
            sizes: '192x192',
            type: 'image/svg+xml',
            purpose: 'any maskable'
          },
          {
            src: 'icon-512.svg',
            sizes: '512x512',
            type: 'image/svg+xml',
            purpose: 'any maskable'
          }
        ],
        shortcuts: [
          {
            name: 'Report Incident',
            short_name: 'Report',
            description: 'Quickly report water issues',
            url: '/report-incident',
            icons: [{ src: 'icon-192.svg', sizes: '192x192' }]
          },
          {
            name: 'Pay Bills',
            short_name: 'Bills',
            description: 'View and pay water bills',
            url: '/bills',
            icons: [{ src: 'icon-192.svg', sizes: '192x192' }]
          },
          {
            name: 'AI Assistant',
            short_name: 'Aqua',
            description: 'Chat with AI assistant',
            url: '/dashboard',
            icons: [{ src: 'icon-192.svg', sizes: '192x192' }]
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/api\.supabase\.io\//,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'supabase-api',
              expiration: {
                maxEntries: 100,
                maxAgeSeconds: 60 * 60 * 24 // 24 hours
              }
            }
          },
          {
            urlPattern: /^http:\/\/localhost:8000\//,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'ai-api',
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 60 * 30 // 30 minutes
              }
            }
          }
        ]
      }
    })
  ],
  server: {
    host: true,
    port: 5173,
  }
})
