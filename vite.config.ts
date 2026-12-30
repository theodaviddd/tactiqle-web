import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// La GPL et l'AGPL demandent le code source à côté de l'app : pas de version hébergée sans son adresse.
if (process.env.VITE_COMPTES && !process.env.VITE_CODE_SOURCE) throw new Error('VITE_CODE_SOURCE manque : publie le code de cette version, puis donne son adresse')

// https://vitejs.dev/config/
export default defineConfig({
  // Dossier où le site est servi, avec un « / » à la fin : « /tactiqle/app/ » sur l'adresse d'essai.
  base: process.env.VITE_BASE || '/',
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