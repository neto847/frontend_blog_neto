import { useEffect, useState } from 'react';
import { api } from '../api.js';
import MediaPicker from '../components/MediaPicker.jsx';
import SiteLink from '../components/SiteLink.jsx';

const empty = { title: '', description: '', repo_url: '', demo_url: '', image_url: '', featured: false, status: 'in_progress', tech: [], sort_order: 0 };

export const STATUS = { in_progress: 'En desarrollo', paused: 'En pausa', done: 'Terminado' };

export default function Projects() {
  const [items, setItems] = useState(null);
  const [editing, setEditing] = useState(null);
  const [techText, setTechText] = useState('');
  const [picker, setPicker] = useState(false);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');

  const load = () => api.get('/admin/projects').then(setItems).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const open = (p) => { setEditing(p); setTechText(p.tech.join(', ')); setFormError(''); };
  const set = (k) => (e) => setEditing({ ...editing, [k]: e.target.value });

  const save = async () => {
    setFormError('');
    const body = {
      ...editing,
      tech: techText.split(',').map((s) => s.trim()).filter(Boolean),
      sort_order: Number(editing.sort_order) || 0,
    };
    delete body.id;
    try {
      if (editing.id) await api.put(`/admin/projects/${editing.id}`, body);
      else await api.post('/admin/projects', body);
      setEditing(null);
      load();
    } catch (e) { setFormError(e.message); }
  };

  const remove = async (p) => {
    if (!confirm(`¿Eliminar el proyecto "${p.title}"?`)) return;
    try { await api.del(`/admin/projects/${p.id}`); } catch (e) { setError(e.message); }
    load();
  };

  return (
    <>
      <div className="row between">
        <h1>Proyectos</h1>
        <div className="row">
          <SiteLink path="/portafolio" />
          <button className="primary" onClick={() => open({ ...empty })}>+ Nuevo proyecto</button>
        </div>
      </div>
      {error && <p className="error">{error}</p>}

      {editing && (
        <div className="card">
          <span className="tag-label">[PRJ_{editing.id ? 'EDIT' : 'NEW'}]</span>
          <h3>{editing.id ? 'Editar proyecto' : 'Nuevo proyecto'}</h3>
          <div className="grid2">
            <div>
              <label>Título<input value={editing.title} maxLength={150} onChange={set('title')} /></label>
              <label>Descripción<textarea rows="5" value={editing.description} onChange={set('description')} /></label>
              <label>Tecnologías (separadas por coma)<input value={techText} onChange={(e) => setTechText(e.target.value)} placeholder="node, react, mysql" /></label>
            </div>
            <div>
              <label>Imagen del proyecto</label>
              <div className="cover">{editing.image_url ? <img src={editing.image_url} alt="" /> : <span className="muted">SIN IMAGEN</span>}</div>
              <div className="row" style={{ margin: '.5rem 0 .9rem' }}>
                <button type="button" onClick={() => setPicker(true)}>Elegir de Media</button>
                {editing.image_url && <button type="button" className="link danger" onClick={() => setEditing({ ...editing, image_url: '' })}>Quitar</button>}
              </div>
              <label>Estado
                <select value={editing.status} onChange={set('status')}>
                  {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </label>
              <label>URL del repositorio<input value={editing.repo_url} onChange={set('repo_url')} placeholder="https://github.com/…" /></label>
              <label>URL de la demo<input value={editing.demo_url} onChange={set('demo_url')} placeholder="https://…" /></label>
              <div className="row">
                <label style={{ flex: 1 }}>Orden (número)<input type="number" value={editing.sort_order} onChange={set('sort_order')} /></label>
                <label className="check"><input type="checkbox" checked={editing.featured} onChange={(e) => setEditing({ ...editing, featured: e.target.checked })} /> Destacado</label>
              </div>
            </div>
          </div>
          {formError && <p className="error">{formError}</p>}
          <div className="row">
            <button className="primary" onClick={save}>Guardar</button>
            <button onClick={() => setEditing(null)}>Cancelar</button>
          </div>
        </div>
      )}

      {!items ? <p>Cargando…</p> : items.length === 0 ? <p className="muted">AÚN NO HAY PROYECTOS.</p> : (
        <div className="grid2">
          {items.map((p) => (
            <div key={p.id} className="card project-card">
              <span className="tag-label">{p.featured ? '[★ DESTACADO]' : `[PRJ_${String(p.id).padStart(2, '0')}]`}</span>
              {p.image_url && <img className="project-img" src={p.image_url} alt="" />}
              <h3>{p.title} <span className={`badge ${p.status === 'done' ? 'published' : 'draft'}`}>{STATUS[p.status]}</span></h3>
              <p className="clamp">{p.description}</p>
              <p>{p.tech.map((t) => <span key={t} className="chip static">{t}</span>)}</p>
              <div className="row">
                <button className="mini" onClick={() => open(p)}>Editar</button>
                <button className="link danger" onClick={() => remove(p)}>Eliminar</button>
              </div>
            </div>
          ))}
        </div>
      )}
      {picker && <MediaPicker imagesOnly onClose={() => setPicker(false)} onPick={(m) => { setEditing({ ...editing, image_url: m.url }); setPicker(false); }} />}
    </>
  );
}
