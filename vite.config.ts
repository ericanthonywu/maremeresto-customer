import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// The dev proxy target is configurable so the app can be run against a staging
// backend or a tunnelled database without editing this file.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiTarget = env.VITE_API_PROXY_TARGET || 'http://localhost:8080'

  return {
    plugins: [
      react(),
      VitePWA({
        selfDestroying: true,
        registerType: 'autoUpdate',
        injectRegister: false,
        includeAssets: ['favicon.svg'],
        manifest: {
          id: '/cafe-olga',
          name: 'Mareme Group — Online Ordering',
          short_name: 'Mareme Group',
          description: 'Pesan kopi & makanan hangat langsung dari Mareme Group',
          theme_color: '#ac571a',
          background_color: '#fbf9f6',
          display: 'standalone',
          orientation: 'portrait',
          start_url: '/',
          icons: [
            { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
            { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          ],
        },
        workbox: {
          // Never precache index.html so reloads always pull the latest entry HTML from Nginx
          globPatterns: ['**/*.{js,css,ico,png,svg,woff2}'],
          navigateFallback: null,
          cleanupOutdatedCaches: true,
          // API responses must never be served from the precache: a cached
          // menu, order status or delivery quote would show stale prices.
          runtimeCaching: [
            {
              urlPattern: /^\/api\//,
              handler: 'NetworkOnly',
            },
            {
              urlPattern: /^\/uploads\//,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'olga-uploads',
                expiration: { maxEntries: 200, maxAgeSeconds: 7 * 24 * 60 * 60 },
              },
            },
          ],
        },
      }),
    ],
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules/leaflet')) {
              return 'leaflet'
            }
          },
        },
      },
    },
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: apiTarget,
          changeOrigin: true,
          // Required for the live order WebSocket at /api/v1/ws.
          ws: true,
        },
        '/uploads': {
          target: apiTarget,
          changeOrigin: true,
        },
      },
    },
  }
})
