import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      // Proxy /api/* and /l/* to Flask backend in dev
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
      '/l': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
})
