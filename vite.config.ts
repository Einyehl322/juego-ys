import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig(({ command, isPreview }) => ({
  // En GitHub Pages el juego vive en /juego-ys/; en desarrollo, en la raíz.
  base: command === 'build' || isPreview ? '/juego-ys/' : '/',
  server: {
    host: true, // permite abrir el juego desde el iPhone en el mismo Wi-Fi
    port: 5180,
    strictPort: true,
  },
  build: {
    chunkSizeWarningLimit: 900, // Three.js pesa más que el aviso por defecto
  },
  plugins: [
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['apple-touch-icon.png', 'icon.svg'],
      // Incluye las hojas de Nubi, para jugar sin internet con cualquier skin.
      workbox: { globPatterns: ['**/*.{js,css,html}', 'assets/*.{png,woff2}'] },
      manifest: {
        name: 'AFTERDUSK',
        short_name: 'AFTERDUSK',
        description: 'Supervivencia para dos en una ciudad costera con neblina.',
        lang: 'es',
        display: 'standalone',
        orientation: 'landscape',
        background_color: '#14121c',
        theme_color: '#14121c',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
}))
