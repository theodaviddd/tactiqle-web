import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  // Le moteur de Maia charge ses fichiers lui-même.
  optimizeDeps: { exclude: ['onnxruntime-web'] },
  worker: { format: 'es' },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: process.env.TACTIQLE_API ?? 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
}) 