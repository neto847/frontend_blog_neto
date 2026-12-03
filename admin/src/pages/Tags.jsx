import { useEffect, useState } from 'react';
import { api } from '../api.js';

export default function Tags() {
  const [tags, setTags] = useState(null);
  const [name, setName] = useState('');
  const [editing, setEditing] = useState(null); // { id, name }
  const [error, setError] = useState('');

  const load = () => api.get('/admin/tags').then(setTags).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const add = async (e) => {
    e.preventDefault();
    setError('');
    try { await api.post('/admin/tags', { name }); setName(''); load(); } catch (err) { setError(err.message); }
  };

  const rename = async () => {
    setError('');
    try { await api.put(`/admin/tags/${editing.id}`, { name: editing.name }); setEditing(null); load(); } catch (err) { setError(err.message); }
  };

  const remove = async (t) => {
    const warn = t.posts ? `\n\nSe quitará de ${t.posts} artículo(s).` : '';
    if (!confirm(`¿Eliminar la etiqueta #${t.name}?${warn}`)) return;
    setError('');
    try { await api.del(`/admin/tags/${t.id}`); } catch (err) { setError(err.message); }
    load();
  };

  return (
    <>
      <h1>Etiquetas</h1>
      <form className="card" onSubmit={add}>
        <span className="tag-label">[TAG_NEW]</span>
        <label>Nueva etiqueta (ej: backend, frontend, base de datos)</label>
        <div className="row">
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={50} placeholder="#backend" style={{ margin: 0 }} />
          <button className="primary" disabled={!name.trim()}>Añadir</button>
        </div>
      </form>
      {error && <p className="error">{error}</p>}

      {!tags ? <p>Cargando…</p> : tags.length === 0 ? <p className="muted">AÚN NO HAY ETIQUETAS.</p> : (
        <table>
          <thead><tr><th>Etiqueta</th><th>Artículos</th><th></th></tr></thead>
          <tbody>
            {tags.map((t) => (
              <tr key={t.id}>
                <td>
                  {editing?.id === t.id ? (
                    <input value={editing.name} autoFocus maxLength={50} style={{ margin: 0 }}
                      onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                      onKeyDown={(e) => { if (e.key === 'Enter') rename(); if (e.key === 'Escape') setEditing(null); }} />
                  ) : <span className="chip static">#{t.name}</span>}
                </td>
                <td>{t.posts}</td>
                <td className="actions">
                  {editing?.id === t.id ? (
                    <><button className="mini primary" onClick={rename}>Guardar</button><button className="link" onClick={() => setEditing(null)}>Cancelar</button></>
                  ) : (
                    <><button className="mini" onClick={() => setEditing({ id: t.id, name: t.name })}>Renombrar</button><button className="link danger" onClick={() => remove(t)}>Eliminar</button></>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
