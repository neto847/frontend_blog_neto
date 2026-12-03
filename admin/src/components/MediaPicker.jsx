import { useEffect, useRef, useState } from 'react';
import { api, isImage, fmtSize } from '../api.js';

export const ACCEPT = 'image/png,image/jpeg,image/webp,image/avif,image/gif,application/pdf';
export const MAX_MB = 4;

// Sube varios archivos y devuelve { ok: [...], errors: [...] }
export async function uploadFiles(files) {
  const ok = [];
  const errors = [];
  for (const f of files) {
    if (f.size > MAX_MB * 1024 * 1024) { errors.push(`${f.name}: supera ${MAX_MB} MB`); continue; }
    try { ok.push(await api.upload('/admin/media', f)); } catch (e) { errors.push(`${f.name}: ${e.message}`); }
  }
  return { ok, errors };
}

export function Thumb({ item }) {
  return isImage(item.mime)
    ? <img src={item.url} alt={item.name} loading="lazy" />
    : <span className="pdf">PDF</span>;
}

// Ventana para elegir un archivo de la biblioteca (o subir uno nuevo)
// imagesOnly: solo imágenes (portadas, fotos)
export default function MediaPicker({ onPick, onClose, imagesOnly = false }) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const file = useRef(null);

  const load = () => api.get('/admin/media').then(setItems).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const upload = async (files) => {
    setBusy(true);
    const { ok, errors } = await uploadFiles([...files]);
    setBusy(false);
    setError(errors.join(' · '));
    if (ok.length === 1 && !errors.length) return onPick(ok[0]);
    load();
  };

  const shown = (items || []).filter((i) => !imagesOnly || isImage(i.mime));

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal card" onClick={(e) => e.stopPropagation()}>
        <span className="tag-label">[MEDIA_LIB]</span>
        <div className="row between">
          <h3>Biblioteca de media</h3>
          <div className="row">
            <button disabled={busy} onClick={() => file.current.click()}>{busy ? 'Subiendo…' : 'Subir nuevo'}</button>
            <button className="link" onClick={onClose}>Cerrar</button>
          </div>
        </div>
        <input ref={file} type="file" hidden multiple accept={imagesOnly ? ACCEPT.replace(',application/pdf', '') : ACCEPT}
          onChange={(e) => { const f = e.target.files; if (f.length) upload(f); e.target.value = ''; }} />
        {error && <p className="error">{error}</p>}
        {!items ? <p>Cargando…</p> : shown.length === 0 ? <p className="muted">NO HAY ARCHIVOS. SUBE UNO.</p> : (
          <div className="media-grid">
            {shown.map((i) => (
              <button key={i.id} className="media-item" onClick={() => onPick(i)} title={i.name}>
                <div className="thumb"><Thumb item={i} /></div>
                <span className="name">{i.name}</span>
                <span className="muted">{fmtSize(i.size)}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
