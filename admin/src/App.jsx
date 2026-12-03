import { useEffect, useState } from 'react';
import { NavLink, Route, Routes, Navigate, useParams } from 'react-router-dom';
import { api } from './api.js';
import Login from './pages/Login.jsx';
import Posts from './pages/Posts.jsx';
import PostEditor from './pages/PostEditor.jsx';
import Stats from './pages/Stats.jsx';
import Projects from './pages/Projects.jsx';
import Career from './pages/Career.jsx';
import Tags from './pages/Tags.jsx';
import Media from './pages/Media.jsx';
import Settings from './pages/Settings.jsx';

// key por id: al cambiar de artículo el editor se reinicia (si no, conservaba el estado del anterior)
function PostEditorById() {
  const { id } = useParams();
  return <PostEditor key={id} />;
}

export default function App() {
  // null = comprobando, false = sin sesión, true = autenticado
  const [authed, setAuthed] = useState(null);

  useEffect(() => {
    api.get('/auth/me').then(() => setAuthed(true)).catch(() => setAuthed(false));
  }, []);

  useEffect(() => {
    const expired = () => setAuthed(false);
    window.addEventListener('session-expired', expired);
    return () => window.removeEventListener('session-expired', expired);
  }, []);

  if (authed === null) return <p className="center">Cargando…</p>;
  if (!authed) return <Login onLogin={() => setAuthed(true)} />;

  const logout = async () => {
    await api.post('/auth/logout');
    setAuthed(false);
  };

  return (
    <div className="layout">
      <nav>
        <strong>Panel</strong>
        <NavLink to="/posts">Artículos</NavLink>
        <NavLink to="/projects">Proyectos</NavLink>
        <NavLink to="/career">Carrera</NavLink>
        <NavLink to="/tags">Etiquetas</NavLink>
        <NavLink to="/media">Media</NavLink>
        <NavLink to="/stats">Métricas</NavLink>
        <NavLink to="/settings">Ajustes</NavLink>
        <button className="link" onClick={logout}>Salir</button>
      </nav>
      <main>
        <Routes>
          <Route path="/posts" element={<Posts />} />
          <Route path="/posts/new" element={<PostEditor key="new" />} />
          <Route path="/posts/:id" element={<PostEditorById />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/career" element={<Career />} />
          <Route path="/tags" element={<Tags />} />
          <Route path="/media" element={<Media />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/portfolio" element={<Navigate to="/projects" replace />} />
          <Route path="/stats" element={<Stats />} />
          <Route path="*" element={<Navigate to="/posts" replace />} />
        </Routes>
      </main>
    </div>
  );
}
