import { defineConfig } from 'vite'

export default defineConfig({
  server: {
    host: true, // permite abrir el juego desde el iPhone en el mismo Wi-Fi
    port: 5173,
    strictPort: true,
  },
  build: {
    chunkSizeWarningLimit: 1600, // Phaser pesa más que el aviso por defecto
  },
})
