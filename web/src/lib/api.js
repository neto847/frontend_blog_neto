import { Marked } from 'marked';
import markedKatex from 'marked-katex-extension';
import { markedHighlight } from 'marked-highlight';
import hljs from 'highlight.js/lib/common';
import sanitizeHtml from 'sanitize-html';

// Markdown con fórmulas ($...$ con KaTeX) y bloques de código con colores
const md = new Marked(
  markedHighlight({
    emptyLangClass: 'hljs',
    langPrefix: 'hljs language-',
    highlight: (code, lang) => (lang && hljs.getLanguage(lang) ? hljs.highlight(code, { language: lang }).value : code),
  }),
  markedKatex({ throwOnError: false, output: 'html' }),
);

const API = import.meta.env.API_URL || 'http://localhost:4000';
// URL de la API vista desde el navegador (para las imágenes subidas desde el panel)
const PUBLIC_API = import.meta.env.PUBLIC_API_URL || 'http://localhost:4000';

// /api/media/N (ruta relativa guardada en la BD) -> URL absoluta de la API
export const mediaUrl = (u) => (u && u.startsWith('/api/media/') ? PUBLIC_API + u : u);

export const readingMinutes = (chars) => Math.max(1, Math.round(chars / 5 / 200));

async function get(path) {
  const res = await fetch(API + path);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`API ${res.status} en ${path}`);
  return res.json();
}

export const getPosts = (tag) => get('/api/posts' + (tag ? `?tag=${encodeURIComponent(tag)}` : ''));
export const getPost = (slug) => get(`/api/posts/${encodeURIComponent(slug)}`);
export const getTags = () => get('/api/tags');
export const getPortfolio = () => get('/api/portfolio');

const SETTINGS_DEFAULT = {
  site_name: 'Mi blog', author_name: '', headline: '', bio: '', about: '', author_photo: '',
  github_url: '', linkedin_url: '', x_url: '', instagram_url: '', youtube_url: '', website_url: '', email_public: '',
};

// Si la API no responde, el sitio sigue mostrándose con valores por defecto
export const getSettings = async () => {
  try {
    return { ...SETTINGS_DEFAULT, ...(await get('/api/settings')) };
  } catch {
    return SETTINGS_DEFAULT;
  }
};

export const socialLinks = (s) =>
  [
    ['GitHub', s.github_url],
    ['LinkedIn', s.linkedin_url],
    ['X', s.x_url],
    ['Instagram', s.instagram_url],
    ['YouTube', s.youtube_url],
    ['Web', s.website_url],
    [s.email_public, s.email_public && `mailto:${s.email_public}`],
  ].filter(([, url]) => url);

export const KIND_LABEL = { experience: 'Experiencia', education: 'Formación', course: 'Cursos', certification: 'Certificaciones' };

// Markdown -> HTML seguro (se limpia aunque el contenido venga de mí)
export function renderMarkdown(source) {
  const fixed = source.replace(/\]\((\/api\/media\/\d+)\)/g, (_, u) => `](${mediaUrl(u)})`);
  return sanitizeHtml(md.parse(fixed), {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat(['img', 'h1', 'h2', 'del', 'input']),
    allowedAttributes: {
      ...sanitizeHtml.defaults.allowedAttributes,
      img: ['src', 'alt'],
      a: ['href', 'rel'],
      input: ['type', 'checked', 'disabled'],
      // clases de KaTeX y del resaltado de código; estilos solo numéricos (medidas de las fórmulas)
      span: ['class', 'style', 'aria-hidden'],
      code: ['class'],
      pre: ['class'],
    },
    allowedStyles: {
      span: Object.fromEntries(
        ['height', 'width', 'top', 'left', 'margin-left', 'margin-right', 'vertical-align', 'min-width', 'border-bottom-width', 'padding-left', 'font-size']
          .map((k) => [k, [/^-?[\d.]+(em|px|%)?$/]]),
      ),
    },
  });
}

export const formatDate = (d) =>
  new Date(d).toLocaleDateString('es', { year: 'numeric', month: 'long', day: 'numeric' });
