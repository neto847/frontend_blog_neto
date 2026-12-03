import { useEffect, useState } from 'react';
import { api } from '../api.js';

const fmtDay = (d) => { const [, m, dd] = d.split('-'); return `${dd}/${m}`; };

// Escala "bonita": redondea el máximo hacia arriba a 1, 2, 5 × 10^n
function niceMax(v) {
  if (v <= 4) return 4;
  const pow = 10 ** Math.floor(Math.log10(v));
  const n = v / pow;
  return (n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow;
}

function LineChart({ data }) {
  const [hover, setHover] = useState(null);
  const W = 800, H = 260, L = 44, R = 14, T = 14, B = 30;
  const iw = W - L - R, ih = H - T - B;
  const top = niceMax(Math.max(0, ...data.map((d) => d.visits)));
  const x = (i) => L + (data.length === 1 ? iw / 2 : (i / (data.length - 1)) * iw);
  const y = (v) => T + ih - (v / top) * ih;
  const line = (key) => data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d[key]).toFixed(1)}`).join(' ');
  const area = `${line('visits')} L${x(data.length - 1).toFixed(1)},${T + ih} L${x(0).toFixed(1)},${T + ih} Z`;
  const ticks = [0, 1, 2, 3, 4].map((k) => (top / 4) * k);
  const labelEvery = Math.ceil(data.length / 8);

  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const i = Math.round(((px - L) / iw) * (data.length - 1));
    setHover(Math.min(data.length - 1, Math.max(0, data.length === 1 ? 0 : i)));
  };
  const h = hover != null ? data[hover] : null;

  return (
    <div className="linechart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Visitas por día" onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
        <defs>
          <linearGradient id="gv" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#34f5a0" stopOpacity=".35" />
            <stop offset="1" stopColor="#34f5a0" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} className="grid" />
            <text x={L - 8} y={y(t) + 4} textAnchor="end" className="tick">{Math.round(t)}</text>
          </g>
        ))}
        {data.map((d, i) => (data.length - 1 - i) % labelEvery === 0 && (
          <text key={d.day} x={x(i)} y={H - 8} textAnchor="middle" className="tick">{fmtDay(d.day)}</text>
        ))}
        <path d={area} fill="url(#gv)" />
        <path d={line('visits')} className="ln-visits" />
        <path d={line('visitors')} className="ln-visitors" />
        {data.length <= 45 && data.map((d, i) => <circle key={d.day} cx={x(i)} cy={y(d.visits)} r="2.5" className="dot-visits" />)}
        {h && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={T} y2={T + ih} className="cursor" />
            <circle cx={x(hover)} cy={y(h.visits)} r="5" className="dot-active" />
            <circle cx={x(hover)} cy={y(h.visitors)} r="4" className="dot-active2" />
          </g>
        )}
      </svg>
      {h && (
        <div className="tip" style={{ left: `${(x(hover) / W) * 100}%` }}>
          <b>{h.day}</b>
          <span className="k1">■ Visitas {h.visits}</span>
          <span className="k2">■ Visitantes {h.visitors}</span>
        </div>
      )}
      <div className="legend muted"><span className="k1">■ Visitas</span><span className="k2">■ Visitantes (aprox.)</span></div>
    </div>
  );
}

function Bars({ title, rows, valueKey = 'visits' }) {
  const max = Math.max(1, ...rows.map((r) => r[valueKey]));
  return (
    <div className="card">
      <span className="tag-label">[CH_{title.slice(0, 3).toUpperCase()}]</span>
      <h3>{title}</h3>
      {rows.length === 0 && <p className="muted">Sin datos</p>}
      {rows.map((r) => (
        <div key={r.name} className="bar-row">
          <span className="bar-label" title={r.name}>{r.name}</span>
          <span className="bar" style={{ width: `${(r[valueKey] / max) * 100}%` }} />
          <span>{r[valueKey]}</span>
        </div>
      ))}
    </div>
  );
}

export default function Stats() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setError('');
    let live = true; // ignora respuestas viejas si cambias de rango rápido
    api.get(`/metrics/stats?days=${days}`).then((d) => live && setData(d)).catch((e) => live && setError(e.message));
    return () => { live = false; };
  }, [days]);

  if (error) return <p className="error">{error}</p>;
  if (!data) return <p>Cargando…</p>;

  return (
    <>
      <div className="row between">
        <h1>Estadísticas</h1>
        <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
          <option value="7">Últimos 7 días</option>
          <option value="30">Últimos 30 días</option>
          <option value="90">Últimos 90 días</option>
        </select>
      </div>

      <div className="kpis">
        <div className="card"><span className="tag-label">[SYS_MOD_01 · ACTIVE]</span><span className="kpi">{data.summary.visits}</span>Visitas</div>
        <div className="card"><span className="tag-label">[SYS_MOD_02 · ACTIVE]</span><span className="kpi">{data.summary.visitors}</span>Visitantes (aprox.)</div>
        <div className="card"><span className="tag-label">[SYS_MOD_03 · ACTIVE]</span><span className="kpi">{data.summary.avg_seconds}<small>s</small></span>Tiempo medio</div>
      </div>

      <div className="card">
        <span className="tag-label">[SCOPE_CH1 · {days}D]</span>
        <h3>Visitas por día</h3>
        <LineChart data={data.byDay} />
      </div>

      <div className="grid2">
        <Bars title="Páginas más vistas" rows={data.topPaths} />
        <Bars title="Origen (referrer)" rows={data.referrers} />
        <Bars title="Dispositivos" rows={data.devices} />
        <Bars title="Navegadores" rows={data.browsers} />
        <Bars title="Interacciones" rows={data.events} valueKey="total" />
      </div>
      <p className="muted">«Visitantes» es aproximado: el identificador anónimo cambia cada día.</p>
    </>
  );
}
