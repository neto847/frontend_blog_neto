import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { api, isImage } from '../api.js';
import markedKatex from 'marked-katex-extension';
import MediaPicker from '../components/MediaPicker.jsx';
import RichEditor from '../components/RichEditor.jsx';
import SiteLink from '../components/SiteLink.jsx';

marked.use(markedKatex({ throwOnError: false }));

const empty = { title: '', slug: '', excerpt: '', cover_url: '', content_md: '', status: 'draft', tags: [] };

const pad = (n) => String(n).padStart(2, '0');
// ISO (UTC) -> valor para <input type="datetime-local"> en hora local
const toLocalInput = (iso) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

// Acciones de la barra: envuelven la selección o insertan al inicio de línea
const TOOLS = [
  { key: 'bold', label: 'B', title: 'Negrita (Ctrl+B)', wrap: ['**', '**', 'texto'] },
  { key: 'italic', label: 'I', title: 'Cursiva (Ctrl+I)', wrap: ['_', '_', 'texto'] },
  { key: 'strike', label: 'S', title: 'Tachado', wrap: ['~~', '~~', 'texto'] },
  { key: 'h2', label: 'H2', title: 'Título', line: '## ' },
  { key: 'h3', label: 'H3', title: 'Subtítulo', line: '### ' },
  { key: 'ul', label: '• Lista', title: 'Lista', line: '- ' },
  { key: 'ol', label: '1. Lista', title: 'Lista numerada', line: '1. ' },
  { key: 'task', label: '☑', title: 'Lista de tareas', line: '- [ ] ' },
  { key: 'quote', label: '❝', title: 'Cita', line: '> ' },
  { key: 'code', label: '</>', title: 'Código en línea', wrap: ['`', '`', 'codigo'] },
  { key: 'codeblock', label: '{ }', title: 'Bloque de código', wrap: ['\n```js\n', '\n```\n', 'tu código'] },
  { key: 'link', label: 'Link', title: 'Enlace (Ctrl+K)', link: true },
  { key: 'table', label: 'Tabla', title: 'Tabla', insert: '\n| Columna 1 | Columna 2 |\n| --- | --- |\n| dato | dato |\n' },
  { key: 'hr', label: '—', title: 'Línea divisoria', insert: '\n---\n' },
];

export default function PostEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [post, setPost] = useState(empty);
  const [tags, setTags] = useState([]);
  const [tagInput, setTagInput] = useState('');
  const [knownTags, setKnownTags] = useState([]);
  const [schedule, setSchedule] = useState(''); // '' = publicar ahora
  const [slugTouched, setSlugTouched] = useState(false);
  const [mode, setMode] = useState('visual'); // visual | markdown
  const [view, setView] = useState('split'); // (modo markdown) split | edit | preview
  const richRef = useRef(null);
  const [error, setError] = useState('');
  // Al crear un artículo se cambia de ruta: el mensaje de confirmación viaja en el estado de navegación
  const [saved, setSaved] = useState(useLocation().state?.saved || '');
  const [live, setLive] = useState(null); // { slug } cuando el artículo está visible en el sitio
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [restore, setRestore] = useState(null);
  const [picker, setPicker] = useState(null); // null | 'cover' | 'insert'
  const ta = useRef(null);
  const fileRef = useRef(null);
  const coverRef = useRef(null);
  const draftKey = `post-draft-${id || 'new'}`;

  // ---- Carga ----
  useEffect(() => {
    api.get('/admin/tags').then((t) => setKnownTags(t.map((x) => x.name))).catch(() => {});
    if (!id) return;
    api.get(`/admin/posts/${id}`).then((p) => {
      setPost({ ...empty, ...p });
      if (p.status === 'published' && new Date(p.published_at) <= new Date()) setLive({ slug: p.slug });
      setTags(p.tags);
      setSlugTouched(true);
      if (p.status === 'published' && new Date(p.published_at) > new Date()) setSchedule(toLocalInput(p.published_at));
    }).catch((e) => setError(e.message));
  }, [id]);

  // ---- Copia local automática (por si se cierra la pestaña) ----
  useEffect(() => {
    const raw = localStorage.getItem(draftKey);
    if (raw) { try { setRestore(JSON.parse(raw)); } catch { localStorage.removeItem(draftKey); } }
  }, [draftKey]);

  useEffect(() => {
    if (!dirty) return;
    const t = setTimeout(() => {
      localStorage.setItem(draftKey, JSON.stringify({ post, tags, at: Date.now() }));
    }, 800);
    return () => clearTimeout(t);
  }, [post, tags, dirty, draftKey]);

  // Aviso al salir con cambios sin guardar
  useEffect(() => {
    const warn = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const update = useCallback((patch) => {
    setPost((p) => ({ ...p, ...patch }));
    setDirty(true);
    setSaved('');
  }, []);

  const onTitle = (e) => {
    const title = e.target.value;
    update(slugTouched ? { title } : { title, slug: slugPreview(title) });
  };

  // ---- Edición de texto ----
  const edit = (fn) => {
    const el = ta.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e, value } = el;
    const { text, start, end } = fn(value, s, e);
    update({ content_md: text });
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(start, end); });
  };

  const applyTool = (t) => {
    if (t.wrap) {
      const [a, b, ph] = t.wrap;
      edit((v, s, e) => {
        const sel = v.slice(s, e) || ph;
        return { text: v.slice(0, s) + a + sel + b + v.slice(e), start: s + a.length, end: s + a.length + sel.length };
      });
    } else if (t.line) {
      edit((v, s, e) => {
        const ls = v.lastIndexOf('\n', s - 1) + 1;
        const block = v.slice(ls, e).split('\n').map((l, i) => (t.key === 'ol' ? `${i + 1}. ` : t.line) + l).join('\n');
        return { text: v.slice(0, ls) + block + v.slice(e), start: ls, end: ls + block.length };
      });
    } else if (t.insert) {
      edit((v, s, e) => ({ text: v.slice(0, s) + t.insert + v.slice(e), start: s + t.insert.length, end: s + t.insert.length }));
    } else if (t.link) {
      const url = prompt('URL del enlace (https://…)');
      if (!url) return;
      edit((v, s, e) => {
        const sel = v.slice(s, e) || 'texto';
        const md = `[${sel}](${url})`;
        return { text: v.slice(0, s) + md + v.slice(e), start: s + 1, end: s + 1 + sel.length };
      });
    }
  };

  const insertAtCursor = (md) =>
    edit((v, s, e) => ({ text: v.slice(0, s) + md + v.slice(e), start: s + md.length, end: s + md.length }));

  // ---- Imágenes ----
  const upload = async (file) => {
    setError('');
    if (!file.type.startsWith('image/')) return setError('Solo se pueden subir imágenes');
    if (file.size > 4 * 1024 * 1024) return setError('La imagen supera 4 MB');
    setUploading(true);
    try {
      const r = await api.upload('/admin/media', file);
      return r.url;
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const addImage = async (file) => {
    const url = await upload(file);
    if (url) insertAtCursor(`\n![${file.name.replace(/\.[^.]+$/, '')}](${url})\n`);
  };

  // Subida desde el editor visual (pegar o arrastrar): devuelve {url, name}
  const uploadForRich = async (file) => {
    setError('');
    if (!file.type.startsWith('image/')) { setError('Solo se pueden subir imágenes'); return null; }
    if (file.size > 4 * 1024 * 1024) { setError('La imagen supera 4 MB'); return null; }
    setUploading(true);
    try { return await api.upload('/admin/media', file); } catch (err) { setError(err.message); return null; } finally { setUploading(false); }
  };

  // Elegido desde la biblioteca: portada, imagen o enlace a PDF
  const onPick = (m) => {
    const ed = richRef.current;
    if (picker === 'cover') update({ cover_url: m.url });
    else if (mode === 'visual' && ed) {
      if (isImage(m.mime)) ed.chain().focus().setImage({ src: m.url, alt: m.name.replace(/\.[^.]+$/, '') }).run();
      else ed.chain().focus().insertContent({ type: 'text', text: m.name, marks: [{ type: 'link', attrs: { href: m.url } }] }).run();
    } else {
      const alt = m.name.replace(/\.[^.]+$/, '');
      insertAtCursor(isImage(m.mime) ? `\n![${alt}](${m.url})\n` : `[${m.name}](${m.url})`);
    }
    setPicker(null);
  };

  const onPaste = (e) => {
    const f = [...e.clipboardData.files].find((x) => x.type.startsWith('image/'));
    if (f) { e.preventDefault(); addImage(f); }
  };
  const onDrop = (e) => {
    const f = [...e.dataTransfer.files].find((x) => x.type.startsWith('image/'));
    if (f) { e.preventDefault(); addImage(f); }
  };

  const onKeyDown = (e) => {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'b') { e.preventDefault(); applyTool(TOOLS[0]); }
    else if (mod && e.key.toLowerCase() === 'i') { e.preventDefault(); applyTool(TOOLS[1]); }
    else if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); applyTool(TOOLS.find((t) => t.link)); }
    else if (e.key === 'Tab') { e.preventDefault(); insertAtCursor('  '); }
  };

  // Ctrl+S guarda en cualquier parte de la página
  const saveRef = useRef();
  useEffect(() => {
    const h = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveRef.current?.(post.status === 'published' ? 'published' : 'draft'); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [post.status]);

  // ---- Etiquetas ----
  const addTag = (raw) => {
    const t = raw.trim().toLowerCase();
    if (!t || tags.includes(t) || tags.length >= 10) return;
    setTags([...tags, t]);
    setDirty(true);
    setTagInput('');
  };
  const suggestions = knownTags.filter((t) => !tags.includes(t) && t.includes(tagInput.trim().toLowerCase())).slice(0, 6);

  // ---- Métricas del texto ----
  const stats = useMemo(() => {
    const words = (post.content_md.match(/\S+/g) || []).length;
    return { words, chars: post.content_md.length, minutes: Math.max(1, Math.round(words / 200)) };
  }, [post.content_md]);

  // Vista previa: Markdown -> HTML, saneado para que no pueda ejecutar scripts
  const preview = useMemo(() => DOMPurify.sanitize(marked.parse(post.content_md || '')), [post.content_md]);

  // ---- Guardar ----
  const save = async (status) => {
    setError('');
    setSaved('');
    if (!post.title.trim()) return setError('Falta el título');
    if (!post.content_md.trim()) return setError('El contenido está vacío');
    const when = status === 'published' && schedule ? new Date(schedule).toISOString() : undefined;
    const body = {
      title: post.title,
      slug: post.slug || undefined,
      excerpt: post.excerpt,
      cover_url: post.cover_url,
      content_md: post.content_md,
      status,
      published_at: when,
      tags,
    };
    setBusy(true);
    try {
      if (id) {
        const r = await api.put(`/admin/posts/${id}`, body);
        setPost((p) => ({ ...p, status, slug: r.slug }));
        setLive(status === 'published' && !(when && new Date(when) > new Date()) ? { slug: r.slug } : null);
      } else {
        const r = await api.post('/admin/posts', body);
        localStorage.removeItem(draftKey);
        setDirty(false);
        const msg = status === 'draft' ? 'Borrador guardado ✓' : when && new Date(when) > new Date() ? 'Publicación programada ✓' : 'Publicado ✓';
        navigate(`/posts/${r.id}`, { replace: true, state: { saved: msg } });
        return;
      }
      localStorage.removeItem(draftKey);
      setDirty(false);
      const future = when && new Date(when) > new Date();
      setSaved(status === 'draft' ? 'Borrador guardado ✓' : future ? 'Publicación programada ✓' : 'Publicado ✓');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  saveRef.current = save;

  const scheduled = post.status === 'published' && schedule && new Date(schedule) > new Date();

  return (
    <>
      <div className="row between">
        <h1>{id ? 'Editar artículo' : 'Nuevo artículo'}</h1>
        <div className="row">
          <span className={`badge ${scheduled ? 'draft' : post.status}`}>
            {scheduled ? 'Programado' : post.status === 'published' ? 'Publicado' : 'Borrador'}
          </span>
          {dirty && <span className="muted">● SIN GUARDAR</span>}
        </div>
      </div>

      {restore && (
        <div className="card notice">
          <span className="muted">[RECOVERY]</span> Hay una copia local sin guardar de {new Date(restore.at).toLocaleString('es')}.
          <div className="row" style={{ marginTop: '.5rem' }}>
            <button onClick={() => { setPost(restore.post); setTags(restore.tags); setDirty(true); setSlugTouched(true); setRestore(null); }}>Restaurar</button>
            <button className="link danger" onClick={() => { localStorage.removeItem(draftKey); setRestore(null); }}>Descartar</button>
          </div>
        </div>
      )}

      <div className="grid2">
        <div>
          <label>Título<input value={post.title} onChange={onTitle} maxLength={200} /></label>
          <label>Slug (URL del artículo)
            <input value={post.slug} onChange={(e) => { setSlugTouched(true); update({ slug: e.target.value }); }} placeholder="se genera del título" />
          </label>
          <label>Resumen <span className="count">{post.excerpt.length}/500</span>
            <textarea rows="2" maxLength={500} value={post.excerpt} onChange={(e) => update({ excerpt: e.target.value })} />
          </label>
        </div>
        <div>
          <label>Imagen de portada</label>
          <div className="cover">
            {post.cover_url ? <img src={post.cover_url} alt="Portada" /> : <span className="muted">SIN PORTADA</span>}
          </div>
          <div className="row" style={{ marginTop: '.5rem' }}>
            <button type="button" onClick={() => setPicker('cover')}>Elegir de Media</button>
            <button type="button" onClick={() => coverRef.current.click()} disabled={uploading}>Subir portada</button>
            {post.cover_url && <button type="button" className="link danger" onClick={() => update({ cover_url: '' })}>Quitar</button>}
            <input ref={coverRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden
              onChange={async (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) { const u = await upload(f); if (u) update({ cover_url: u }); } }} />
          </div>
        </div>
      </div>

      <label>Etiquetas (Enter o coma para añadir)</label>
      <div className="chips">
        {tags.map((t) => (
          <span key={t} className="chip">{t}<button type="button" aria-label={`Quitar ${t}`} onClick={() => { setTags(tags.filter((x) => x !== t)); setDirty(true); }}>×</button></span>
        ))}
        <input value={tagInput} placeholder={tags.length >= 10 ? 'Máximo 10' : 'añadir etiqueta…'}
          onChange={(e) => setTagInput(e.target.value.replace(',', ''))}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag(tagInput); }
            else if (e.key === 'Backspace' && !tagInput && tags.length) setTags(tags.slice(0, -1));
          }} />
      </div>
      {tagInput && suggestions.length > 0 && (
        <div className="row sugg">{suggestions.map((t) => <button key={t} type="button" className="link" onClick={() => addTag(t)}>+ {t}</button>)}</div>
      )}

      <div className="mode-switch">
        <button type="button" className={mode === 'visual' ? 'on' : ''} onClick={() => setMode('visual')}>✎ Editor visual</button>
        <button type="button" className={mode === 'markdown' ? 'on' : ''} onClick={() => setMode('markdown')}>&lt;/&gt; Modo Markdown</button>
      </div>

      {mode === 'visual' ? (
        <RichEditor value={post.content_md} onChange={(md) => update({ content_md: md })} onReady={(ed) => { richRef.current = ed; }}
          onPickMedia={() => setPicker('insert')} onUploadImage={uploadForRich} onError={setError} />
      ) : (
        <>
      <div className="toolbar">
          {TOOLS.map((t) => <button key={t.key} type="button" title={t.title} onMouseDown={(e) => e.preventDefault()} onClick={() => applyTool(t)}>{t.label}</button>)}
          <button type="button" title="Insertar imagen o PDF desde Media" onMouseDown={(e) => e.preventDefault()} onClick={() => setPicker('insert')}>🖼 Media</button>
          <button type="button" title="Subir imagen nueva" disabled={uploading} onClick={() => fileRef.current.click()}>{uploading ? 'Subiendo…' : '⬆ Subir'}</button>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/avif,image/gif" hidden
            onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; if (f) addImage(f); }} />
          <span className="spacer" />
          {['edit', 'split', 'preview'].map((v) => (
            <button key={v} type="button" className={view === v ? 'on' : ''} onClick={() => setView(v)}>{{ edit: 'Editor', split: 'Dividido', preview: 'Vista' }[v]}</button>
          ))}
        </div>
  
        <div className={`editor-panes ${view}`}>
          {view !== 'preview' && (
            <textarea ref={ta} className="mono md" value={post.content_md} spellCheck
              placeholder="Escribe en Markdown. Pega o arrastra imágenes aquí."
              onChange={(e) => update({ content_md: e.target.value })}
              onKeyDown={onKeyDown} onPaste={onPaste} onDrop={onDrop} onDragOver={(e) => e.preventDefault()} />
          )}
          {view !== 'edit' && (
            <div>
              <p className="muted">[PREVIEW_RENDER · LIVE]</p>
              {post.cover_url && <img className="preview-cover" src={post.cover_url} alt="" />}
              <article className="preview" dangerouslySetInnerHTML={{ __html: preview }} />
            </div>
          )}
        </div>
        </>
      )}
      <p className="muted">{stats.words} PALABRAS · {stats.chars} CARACTERES · ~{stats.minutes} MIN DE LECTURA</p>

      {picker && <MediaPicker imagesOnly={picker === 'cover'} onClose={() => setPicker(null)} onPick={onPick} />}

      <label>Programar publicación (déjalo vacío para publicar ahora)
        <input type="datetime-local" value={schedule} onChange={(e) => { setSchedule(e.target.value); setDirty(true); }} />
      </label>

      {error && <p className="error">{error}</p>}
      {saved && <p className="ok">{saved}</p>}
      <div className="row">
        <button disabled={busy} onClick={() => save('draft')}>Guardar borrador</button>
        <button className="primary" disabled={busy} onClick={() => save('published')}>
          {schedule && new Date(schedule) > new Date() ? 'Programar' : post.status === 'published' ? 'Actualizar publicado' : 'Publicar'}
        </button>
        {live && <SiteLink path={`/blog/${live.slug}`} className="btn view-live">Ver publicado ↗</SiteLink>}
        <span className="muted">Ctrl+S guarda</span>
      </div>
    </>
  );
}

function slugPreview(text) {
  return text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 200);
}
