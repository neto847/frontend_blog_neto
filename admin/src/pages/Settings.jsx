import { useEffect, useState } from 'react';
import { api } from '../api.js';
import MediaPicker from '../components/MediaPicker.jsx';
import SiteLink from '../components/SiteLink.jsx';

const SOCIALS = [
  ['github_url', 'GitHub', 'https://github.com/usuario'],
  ['linkedin_url', 'LinkedIn', 'https://linkedin.com/in/usuario'],
  ['x_url', 'X (Twitter)', 'https://x.com/usuario'],
  ['instagram_url', 'Instagram', 'https://instagram.com/usuario'],
  ['youtube_url', 'YouTube', 'https://youtube.com/@usuario'],
  ['website_url', 'Sitio web', 'https://…'],
];

// Puntuación sencilla: longitud + variedad de caracteres
function strength(p) {
  let n = 0;
  if (p.length >= 10) n++;
  if (p.length >= 14) n++;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) n++;
  if (/\d/.test(p)) n++;
  if (/[^A-Za-z0-9]/.test(p)) n++;
  return Math.min(n, 4);
}
const LEVELS = ['Muy débil', 'Débil', 'Aceptable', 'Buena', 'Fuerte'];

function PasswordCard() {
  const [f, setF] = useState({ current: '', next: '', confirm: '' });
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setMsg(''); setError(''); };
  const level = f.next ? strength(f.next) : -1;

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setMsg('');
    if (f.next.length < 10) return setError('La nueva contraseña debe tener al menos 10 caracteres');
    if (f.next !== f.confirm) return setError('La confirmación no coincide con la nueva contraseña');
    setBusy(true);
    try {
      await api.post('/auth/password', { current_password: f.current, new_password: f.next });
      setF({ current: '', next: '', confirm: '' });
      setMsg('Contraseña actualizada ✓ Se cerraron las demás sesiones abiertas.');
    } catch (err) { setError(err.message); }
    setBusy(false);
  };

  return (
    <form className="card" onSubmit={submit} autoComplete="off">
      <span className="tag-label">[SECURITY]</span>
      <h3>Seguridad · Cambiar contraseña</h3>
      <div className="grid2">
        <div>
          <label>Contraseña actual<input type={show ? 'text' : 'password'} value={f.current} onChange={set('current')} autoComplete="current-password" /></label>
          <label>Nueva contraseña (mín. 10 caracteres)<input type={show ? 'text' : 'password'} value={f.next} onChange={set('next')} autoComplete="new-password" maxLength={72} /></label>
          <label>Confirmar nueva contraseña<input type={show ? 'text' : 'password'} value={f.confirm} onChange={set('confirm')} autoComplete="new-password" maxLength={72} /></label>
        </div>
        <div>
          <p className="muted">SEGURIDAD DE LA NUEVA CONTRASEÑA</p>
          <div className={`meter l${Math.max(level, 0)}`}><span style={{ width: `${(level + 1) * 20}%` }} /></div>
          <p className="muted">{level < 0 ? '—' : LEVELS[level]}</p>
          <p className="muted">Usa mayúsculas, minúsculas, números y símbolos. Al cambiarla se cierran las sesiones abiertas en otros dispositivos.</p>
          <label className="check"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Mostrar contraseñas</label>
        </div>
      </div>
      {error && <p className="error">{error}</p>}
      {msg && <p className="ok">{msg}</p>}
      <button className="primary" disabled={busy || !f.current || !f.next || !f.confirm}>{busy ? 'Guardando…' : 'Cambiar contraseña'}</button>
    </form>
  );
}

export default function Settings() {
  const [s, setS] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [picker, setPicker] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => { api.get('/admin/settings').then(setS).catch((e) => setError(e.message)); }, []);
  const set = (k) => (e) => { setS({ ...s, [k]: e.target.value }); setMsg(''); };

  const save = async () => {
    setError(''); setMsg(''); setBusy(true);
    try { setS(await api.put('/admin/settings', s)); setMsg('Ajustes guardados ✓'); } catch (e) { setError(e.message); }
    setBusy(false);
  };

  if (!s) return error ? <p className="error">{error}</p> : <p>Cargando…</p>;

  return (
    <>
      <div className="row between">
        <h1>Ajustes</h1>
        <div className="row">
          <SiteLink path="/" />
          <SiteLink path="/sobre-mi">Ver «Sobre mí» ↗</SiteLink>
          <button className="primary" disabled={busy} onClick={save}>Guardar ajustes</button>
        </div>
      </div>
      {error && <p className="error">{error}</p>}
      {msg && <p className="ok">{msg}</p>}

      <div className="card">
        <span className="tag-label">[SITE_CFG]</span>
        <h3>Sitio</h3>
        <div className="grid2">
          <label>Nombre del sitio<input value={s.site_name} maxLength={100} onChange={set('site_name')} /></label>
          <label>URL pública del sitio (para compartir)<input value={s.site_url} onChange={set('site_url')} placeholder="https://mi-blog.duckdns.org" /></label>
        </div>
      </div>

      <div className="card">
        <span className="tag-label">[AUTHOR]</span>
        <h3>Autor</h3>
        <div className="grid2">
          <div>
            <label>Nombre del autor<input value={s.author_name} maxLength={100} onChange={set('author_name')} /></label>
            <label>Titular (ej. Desarrollador de software)<input value={s.headline} maxLength={200} onChange={set('headline')} /></label>
            <label>Biografía corta <span className="count">{s.bio.length}/500</span>
              <textarea rows="4" maxLength={500} value={s.bio} onChange={set('bio')} />
            </label>
          </div>
          <div>
            <label>Foto del autor</label>
            <div className="avatar-box">
              {s.author_photo ? <img src={s.author_photo} alt="Foto del autor" /> : <span className="muted">SIN FOTO</span>}
            </div>
            <div className="row" style={{ marginTop: '.5rem' }}>
              <button type="button" onClick={() => setPicker(true)}>Elegir / subir foto</button>
              {s.author_photo && <button type="button" className="link danger" onClick={() => setS({ ...s, author_photo: '' })}>Quitar</button>}
            </div>
          </div>
        </div>
        <label>Sobre mí (descripción completa, se muestra en la página «Sobre mí»)
          <textarea rows="8" maxLength={5000} value={s.about} onChange={set('about')} />
        </label>
      </div>

      <div className="card">
        <span className="tag-label">[SOCIAL]</span>
        <h3>Redes y contacto</h3>
        <div className="grid2">
          {SOCIALS.map(([k, label, ph]) => (
            <label key={k}>{label}<input value={s[k]} onChange={set(k)} placeholder={ph} /></label>
          ))}
          <label>Correo público<input type="email" value={s.email_public} onChange={set('email_public')} placeholder="tu@correo.com" /></label>
        </div>
      </div>

      <PasswordCard />

      {picker && <MediaPicker imagesOnly onClose={() => setPicker(false)} onPick={(m) => { setS({ ...s, author_photo: m.url }); setPicker(false); setMsg(''); }} />}
    </>
  );
}
