import { useEffect, useState } from 'react';
import { api } from '../api.js';

// Si no hay «URL pública» en Ajustes: la definida al compilar o la de desarrollo
export const LOCAL = import.meta.env.VITE_SITE_URL || 'http://localhost:4321';

// URL pública del sitio: la de Ajustes; en local, el servidor de desarrollo de Astro.
export function useSiteUrl() {
  const [url, setUrl] = useState('');
  useEffect(() => {
    api.get('/admin/settings').then((s) => setUrl(s.site_url || LOCAL)).catch(() => setUrl(LOCAL));
  }, []);
  return url;
}

// Enlace que abre una página del sitio público en otra pestaña
export default function SiteLink({ path = '/', children = 'Ver en el sitio ↗', className = 'btn' }) {
  const base = useSiteUrl();
  if (!base) return null;
  return <a className={className} href={base + path} target="_blank" rel="noopener noreferrer">{children}</a>;
}
