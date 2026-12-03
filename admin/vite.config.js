import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// En desarrollo, /api se reenvía a las APIs: así el navegador ve un único origen
// y la cookie de sesión funciona sin configurar CORS.
//   /api/metrics → API de métricas (4001);  el resto de /api → API admin (4000)
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api/metrics': 'http://localhost:4001',
      '/api': 'http://localhost:4000',
    },
  },
});
