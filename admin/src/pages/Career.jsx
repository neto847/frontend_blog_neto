import { useEffect, useState } from 'react';
import { api } from '../api.js';
import SiteLink from '../components/SiteLink.jsx';

export const KINDS = { experience: 'Experiencia', education: 'Formación', course: 'Curso', certification: 'Certificación' };
const empty = { kind: 'course', title: '', institution: '', start_date: '', end_date: '', description: '', credential_url: '', sort_order: 0 };

export default function Career() {
  const [items, setItems] = useState(null);
  const [editing, setEditing] = useState(null);
  const [filter, setFilter] = useState('all');
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');

  const load = () => api.get('/admin/career').then(setItems).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);
  const set = (k) => (e) => setEditing({ ...editing, [k]: e.target.value });

  const save = async () => {
    setFormError('');
    const body = { ...editing, sort_order: Number(editing.sort_order) || 0 };
    delete body.id;
    try {
      if (editing.id) await api.put(`/admin/career/${editing.id}`, body);
      else await api.post('/admin/career', body);
      setEditing(null);
      load();
    } catch (e) { setFormError(e.message); }
  };

  const remove = async (c) => {
    if (!confirm(`¿Eliminar "${c.title}"?`)) return;
    try { await api.del(`/admin/career/${c.id}`); } catch (e) { setError(e.message); }
    load();
  };

  const shown = (items || []).filter((c) => filter === 'all' || c.kind === filter);

  return (
    <>
      <div className="row between">
        <h1>Carrera</h1>
        <div className="row">
          <select value={filter} onChange={(e) => setFilter(e.target.value)} style={{ width: 'auto', margin: 0 }}>
            <option value="all">Todo</option>
            {Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <SiteLink path="/portafolio" />
          <button className="primary" onClick={() => { setEditing({ ...empty }); setFormError(''); }}>+ Añadir</button>
        </div>
      </div>
      {error && <p className="error">{error}</p>}

      {editing && (
        <div className="card">
          <span className="tag-label">[CAREER_{editing.id ? 'EDIT' : 'NEW'}]</span>
          <h3>{editing.id ? 'Editar entrada' : 'Nueva entrada'}</h3>
          <div className="grid2">
            <div>
              <label>Tipo
                <select value={editing.kind} onChange={set('kind')}>
                  {Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </label>
              <label>Título / cargo / curso<input value={editing.title} maxLength={200} onChange={set('title')} /></label>
              <label>Institución o empresa<input value={editing.institution} maxLength={200} onChange={set('institution')} /></label>
              <label>URL de la credencial o certificado<input value={editing.credential_url} onChange={set('credential_url')} placeholder="https://…" /></label>
            </div>
            <div>
              <div className="row">
                <label style={{ flex: 1 }}>Inicio (ej. 2024-03)<input value={editing.start_date} maxLength={20} onChange={set('start_date')} /></label>
                <label style={{ flex: 1 }}>Fin (vacío = actual)<input value={editing.end_date} maxLength={20} onChange={set('end_date')} /></label>
              </div>
              <label>Descripción<textarea rows="5" value={editing.description} onChange={set('description')} /></label>
              <label>Orden (número, menor primero)<input type="number" value={editing.sort_order} onChange={set('sort_order')} /></label>
            </div>
          </div>
          {formError && <p className="error">{formError}</p>}
          <div className="row">
            <button className="primary" onClick={save}>Guardar</button>
            <button onClick={() => setEditing(null)}>Cancelar</button>
          </div>
        </div>
      )}

      {!items ? <p>Cargando…</p> : shown.length === 0 ? <p className="muted">SIN ENTRADAS.</p> : (
        <table>
          <thead><tr><th>Tipo</th><th>Título</th><th>Periodo</th><th></th></tr></thead>
          <tbody>
            {shown.map((c) => (
              <tr key={c.id}>
                <td><span className="badge draft">{KINDS[c.kind]}</span></td>
                <td>{c.title}<div className="muted">{c.institution}</div></td>
                <td>{c.start_date || '—'}{c.start_date && ` → ${c.end_date || 'actual'}`}</td>
                <td className="actions">
                  <button className="mini" onClick={() => { setEditing({ ...c }); setFormError(''); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Editar</button>
                  <button className="link danger" onClick={() => remove(c)}>Eliminar</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
