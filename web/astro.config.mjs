import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';

// output: 'server' => las páginas se generan en cada petición,
// así un artículo recién publicado aparece sin volver a compilar el sitio.
export default defineConfig({
  output: 'server',
  adapter: vercel(),
  server: { port: 4321 },
});
