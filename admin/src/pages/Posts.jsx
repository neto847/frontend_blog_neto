import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { LOCAL } from '../components/SiteLink.jsx';

const stateOf = (p) =>
  p.status === 'draft' ? 'draft' : new Date(p.published_at) > new Date() ? 'scheduled' : 'published';
const LABEL = { draft: 'Borrador', scheduled: 'Programado', published: 'Publicado' };

export default function Posts() {
  const navigate = useNavigate();
  const [posts, setPosts] = useState(null);
  const [siteUrl, setSiteUrl] = useState('');
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [tag, setTag] = useState('all');

  const load = () => api.get('/admin/posts').then(setPosts).catch((e) => setError(e.message));
  useEffect(() => {
    load();
    api.get('/admin/settings').then((s) => setSiteUrl(s.site_url)).catch(() => {});
  }, []);

  const flash = (m) => { setMsg(m); setTimeout(() => setMsg(''), 3500); };

  const remove = async (p) => {
    if (!confirm(`¿Eliminar "${p.title}"? No se puede deshacer.`)) return;
    setError('');
    try { await api.del(`/admin/posts/${p.id}`); flash('Artículo eliminado'); } catch (e) { setError(e.message); }
    load();
  };

  const copy = async (p) => {
    setError('');
    try {
      const r = await api.post(`/admin/posts/${p.id}/duplicate`);
      navigate(`/posts/${r.id}`);
    } catch (e) { setError(e.message); }
  };

  const share = async (p) => {
    const base = siteUrl || LOCAL;
    const url = `${base}/blog/${p.slug}`;
    if (navigator.share) {
      try { await navigator.share({ title: p.title, url }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(url); flash(`Enlace copiado: ${url}`); } catch { prompt('Copia el enlace:', url); }
  };

  const allTags = useMemo(() => [...new Set((posts || []).flatMap((p) => p.tags))].sort(), [posts]);
  const shown = (posts || []).filter((p) =>
    (status === 'all' || stateOf(p) === status) &&
    (tag === 'all' || p.tags.includes(tag)) &&
    (!q || p.title.toLowerCase().includes(q.toLowerCase())));

  return (
    <>
      <div className="row between">
        <h1>Artículos</h1>
        <Link className="btn primary-link" to="/posts/new">+ Nuevo artículo</Link>
      </div>

      <div className="filters">
        <input placeholder="Buscar por título…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="all">Todos los estados</option>
          <option value="published">Publicados</option>
          <option value="draft">Borradores</option>
          <option value="scheduled">Programados</option>
        </select>
        <select value={tag} onChange={(e) => setTag(e.target.value)}>
          <option value="all">Todas las etiquetas</option>
          {allTags.map((t) => <option key={t} value={t}>#{t}</option>)}
        </select>
      </div>

      {error && <p className="error">{error}</p>}
      {msg && <p className="ok">{msg}</p>}
      {!posts ? <p>Cargando…</p> : posts.length === 0 ? <p>Aún no hay artículos.</p> : shown.length === 0 ? <p className="muted">SIN RESULTADOS.</p> : (
        <table>
          <thead><tr><th>Título</th><th>Estado</th><th>Etiquetas</th><th>Fecha</th><th></th></tr></thead>
          <tbody>
            {shown.map((p) => {
              const st = stateOf(p);
              return (
                <tr key={p.id}>
                  <td><Link to={`/posts/${p.id}`}>{p.title}</Link><div className="muted">/{p.slug}</div></td>
                  <td><span className={`badge ${st === 'published' ? 'published' : 'draft'}`}>{LABEL[st]}</span></td>
                  <td>{p.tags.map((t) => <span key={t} className="chip static">#{t}</span>)}</td>
                  <td>{p.status === 'published' && p.published_at ? new Date(p.published_at).toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' }) : '—'}</td>
                  <td className="actions">
                    {st === 'published' && <a className="btn mini view-live" href={`${siteUrl || LOCAL}/blog/${p.slug}`} target="_blank" rel="noopener noreferrer">Ver ↗</a>}
                    <Link className="btn mini" to={`/posts/${p.id}`}>Editar</Link>
                    <button className="mini" onClick={() => copy(p)}>Copiar</button>
                    <button className="mini" disabled={st !== 'published'} title={st === 'published' ? 'Compartir enlace' : 'Solo artículos publicados'} onClick={() => share(p)}>Compartir</button>
                    <button className="link danger" onClick={() => remove(p)}>Eliminar</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </>
  );
}
