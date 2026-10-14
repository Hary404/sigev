import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate', // cuando hay una versión nueva, se actualiza sola
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'SIGEV · Visitas técnicas ZNI',
        short_name: 'SIGEV',
        description: 'Gestión y seguimiento de visitas técnicas a proyectos en Zonas No Interconectadas.',
        lang: 'es-CO',
        start_url: '/',
        display: 'standalone', // se abre como app, sin la barra del navegador
        theme_color: '#0e3a40',
        background_color: '#f4f5f1',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Guarda en el dispositivo todo lo que construye Vite: código, estilos, fuentes e íconos
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // Sin conexión, cualquier dirección de la app abre index.html… excepto las llamadas a la API
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  // Para probar desde el celular con un túnel https de Cloudflare (npm run preview + cloudflared)
  preview: {
    allowedHosts: ['.trycloudflare.com'],
  },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
});