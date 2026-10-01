import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // En desarrollo, las peticiones a /api se reenvían a la API (puerto 3000).
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
});