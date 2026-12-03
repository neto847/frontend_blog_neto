import { defineConfig, passthroughImageService } from 'astro/config';
import node from '@astrojs/node';

// output: 'server' => las páginas se generan en cada petición,
// así un artículo recién publicado aparece sin volver a compilar el sitio.
export default defineConfig({
  output: 'server',
  // Servidor Node propio: `node web/dist/server/entry.mjs` (detrás de Nginx)
  adapter: node({ mode: 'standalone' }),
  // El sitio no optimiza imagenes: asi no se usa sharp en el servidor
  image: { service: passthroughImageService() },
  server: { port: 4321 },
});
