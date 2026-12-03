// Cliente mínimo para hablar con la API. Las cookies viajan solas (mismo origen).
export class ApiError extends Error {
  constructor(status, message, data = {}) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

async function send(path, init, fallback) {
  const res = await fetch('/api' + path, { ...init, credentials: 'same-origin' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // Sesión caducada: avisa a la app para volver al login (salvo en las rutas de auth)
    if (res.status === 401 && !path.startsWith('/auth/')) window.dispatchEvent(new Event('session-expired'));
    throw new ApiError(res.status, data.error || fallback, data);
  }
  return data;
}

const json = (method, path, body) =>
  send(path, { method, headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined }, 'Error de red');

export const api = {
  get: (p) => json('GET', p),
  post: (p, b) => json('POST', p, b ?? {}),
  put: (p, b) => json('PUT', p, b),
  del: (p) => json('DELETE', p),
  // Sube un archivo como cuerpo binario (imágenes, PDF); el nombre viaja en una cabecera
  upload: (p, file) =>
    send(
      p,
      { method: 'POST', headers: { 'Content-Type': file.type || 'application/octet-stream', 'X-File-Name': encodeURIComponent(file.name) }, body: file },
      'Error al subir',
    ),
};

export const isImage = (mime = '') => mime.startsWith('image/');
export const fmtSize = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
