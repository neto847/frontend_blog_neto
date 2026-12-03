import { useEffect, useRef, useState } from 'react';
import { api, fmtSize } from '../api.js';
import { ACCEPT, MAX_MB, Thumb, uploadFiles } from '../components/MediaPicker.jsx';

export default function Media() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const [filter, setFilter] = useState('all');
  const file = useRef(null);

  const load = () => api.get('/admin/media').then(setItems).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const upload = async (files) => {
    setBusy(true);
    setMsg('');
    const { ok, errors } = await uploadFiles([...files]);
    setBusy(false);
    setError(errors.join(' · '));
    if (ok.length) setMsg(`${ok.length} archivo(s) subido(s) ✓`);
    load();
  };

  const copy = async (i) => {
    const url = location.origin + i.url;
    try { await navigator.clipboard.writeText(i.url); setMsg(`URL copiada: ${i.url}`); } catch { prompt('Copia la URL:', url); }
  };

  const remove = async (i) => {
    if (!confirm(`¿Eliminar "${i.name}"? No se puede deshacer.`)) return;
    setError('');
    try {
      await api.del(`/admin/media/${i.id}`);
    } catch (e) {
      if (e.status === 409 && confirm(`Este archivo está en uso:\n- ${e.data.usedIn.join('\n- ')}\n\nSi lo eliminas se verá roto ahí. ¿Eliminar de todos modos?`)) {
        try { await api.del(`/admin/media/${i.id}?force=1`); } catch (e2) { setError(e2.message); }
      } else if (e.status !== 409) setError(e.message);
    }
    load();
  };

  const shown = (items || []).filter((i) => filter === 'all' || (filter === 'pdf' ? i.mime === 'application/pdf' : i.mime.startsWith('image/')));

  return (
    <>
      <div className="row between">
        <h1>Media</h1>
        <div className="row">
          <select value={filter} onChange={(e) => setFilter(e.target.value)} style={{ width: 'auto', margin: 0 }}>
            <option value="all">Todo</option><option value="img">Imágenes</option><option value="pdf">PDF</option>
          </select>
          <button className="primary" disabled={busy} onClick={() => file.current.click()}>{busy ? 'Subiendo…' : 'Subir archivos'}</button>
        </div>
      </div>
      <input ref={file} type="file" hidden multiple accept={ACCEPT} onChange={(e) => { if (e.target.files.length) upload(e.target.files); e.target.value = ''; }} />

      <div className={`dropzone ${drag ? 'over' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); if (e.dataTransfer.files.length) upload(e.dataTransfer.files); }}>
        ARRASTRA AQUÍ · PNG · JPG · WEBP · AVIF · GIF · PDF · MÁX. {MAX_MB} MB
      </div>
      {error && <p className="error">{error}</p>}
      {msg && <p className="ok">{msg}</p>}

      {!items ? <p>Cargando…</p> : shown.length === 0 ? <p className="muted">NO HAY ARCHIVOS.</p> : (
        <div className="media-grid big">
          {shown.map((i) => (
            <div key={i.id} className="card media-card">
              <div className="thumb"><Thumb item={i} /></div>
              <span className="name" title={i.name}>{i.name}</span>
              <span className="muted">{i.mime.split('/')[1].toUpperCase()} · {fmtSize(i.size)}</span>
              <div className="row">
                <a className="btn" href={i.url} target="_blank" rel="noreferrer">Ver</a>
                <button onClick={() => copy(i)}>URL</button>
                <button className="link danger" onClick={() => remove(i)}>Eliminar</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
