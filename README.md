# Frontend del blog personal

Interfaz web del blog y portafolio. Consume dos APIs (CMS y métricas) que viven en un repositorio aparte.

| Carpeta | Qué es | Tecnología | Puerto local |
|---|---|---|---|
| `web/` | Sitio público: portada, blog, portafolio y "Sobre mí" | Astro (SSR) | 4321 |
| `admin/` | Panel privado: artículos, proyectos, carrera, etiquetas, media, métricas y ajustes | React + Vite | 5173 |

## Puesta en marcha

Requiere Node 22.12 o superior y las APIs encendidas (CMS en el puerto 4000, métricas en el 4001).

```
npm install
npm run dev:web
npm run dev:admin
```

## Variables del sitio público

Copia `web/.env.example` a `web/.env` y ajusta las direcciones de las APIs.

El panel usa `/api` en su mismo origen: en local lo reenvía Vite (`admin/vite.config.js`).

## Compilar

```
npm run build
```

## Producción

El sitio se ejecuta con Node (`node web/dist/server/entry.mjs`) y el panel son archivos estáticos (`admin/dist`).
Antes de compilar define `API_URL`, `PUBLIC_API_URL`, `PUBLIC_METRICS_URL` y `VITE_SITE_URL`.

Está desplegado en AWS EC2: [sitio](https://blogneto.duckdns.org) y [panel](https://admin.blogneto.duckdns.org).
Los scripts de despliegue están en el [repositorio de las APIs](https://github.com/neto847/APIs_blog_neto/tree/main/deploy).
