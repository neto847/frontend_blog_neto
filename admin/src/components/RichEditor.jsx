import { useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Markdown } from '@tiptap/markdown';
import Image from '@tiptap/extension-image';
import { Placeholder } from '@tiptap/extensions';
import { TaskList, TaskItem } from '@tiptap/extension-list';
import { Table, TableRow, TableHeader, TableCell } from '@tiptap/extension-table';
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight';
import { common, createLowlight } from 'lowlight';
import { InlineMath, renderLatex } from './MathNode.js';

const lowlight = createLowlight(common);
const isEnter = (e) => e.key === 'Enter' || e.key === 'Return' || e.code === 'Enter' || e.code === 'NumpadEnter';
const LANGS = ['', 'javascript', 'typescript', 'python', 'java', 'c', 'cpp', 'csharp', 'go', 'rust', 'php', 'ruby', 'sql', 'bash', 'json', 'yaml', 'html', 'css', 'xml', 'markdown', 'diff'];

// Botón de la barra: muestra si el formato está activo donde está el cursor
function Btn({ label, title, active, disabled, onClick }) {
  return (
    <button type="button" title={title} className={active ? 'on' : ''} disabled={disabled}
      onMouseDown={(e) => e.preventDefault()} onClick={onClick}>{label}</button>
  );
}
const Sep = () => <span className="sep" />;

// Editor visual: lo que escribes se ve con su formato final y se guarda como Markdown.
export default function RichEditor({ value, onChange, onReady, onPickMedia, onUploadImage, onError }) {
  const lastMd = useRef(value);
  const [linkBox, setLinkBox] = useState(null); // { url }
  const [mathBox, setMathBox] = useState(null); // { latex, pos|null }
  const [tableBox, setTableBox] = useState(false);
  const mathEdit = useRef(null);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        codeBlock: false,
        underline: false, // Markdown no tiene subrayado
        link: { openOnClick: false, autolink: true, HTMLAttributes: { rel: 'noopener noreferrer nofollow' } },
      }),
      CodeBlockLowlight.configure({ lowlight, defaultLanguage: null }),
      Image,
      TaskList,
      TaskItem.configure({ nested: true }),
      Table.configure({ resizable: false }),
      TableRow, TableHeader, TableCell,
      InlineMath.configure({ onEdit: (info) => mathEdit.current?.(info) }),
      Placeholder.configure({ placeholder: 'Escribe aquí. Usa la barra de arriba, los atajos (Ctrl+B…) o Markdown (## título, - lista, ```código)…' }),
      Markdown,
    ],
    content: value || '',
    contentType: 'markdown',
    editorProps: {
      attributes: { class: 'prose-editor' },
      handlePaste: (view, event) => {
        const f = [...(event.clipboardData?.files || [])].find((x) => x.type.startsWith('image/'));
        if (!f) return false;
        event.preventDefault();
        insertUploaded(f);
        return true;
      },
      handleDrop: (view, event) => {
        const f = [...(event.dataTransfer?.files || [])].find((x) => x.type.startsWith('image/'));
        if (!f) return false;
        event.preventDefault();
        insertUploaded(f);
        return true;
      },
    },
    onUpdate: ({ editor: ed }) => {
      const md = ed.getMarkdown();
      lastMd.current = md;
      onChange(md);
    },
  });

  async function insertUploaded(file) {
    const m = await onUploadImage(file);
    if (m) editor.chain().focus().setImage({ src: m.url, alt: m.name.replace(/\.[^.]+$/, '') }).run();
  }

  useEffect(() => { onReady?.(editor); return () => onReady?.(null); }, [editor]);

  // Cambios externos (cargar el artículo, restaurar una copia local): se vuelcan al editor
  useEffect(() => {
    if (!editor || value === lastMd.current) return;
    lastMd.current = value;
    editor.commands.setContent(value || '', { contentType: 'markdown', emitUpdate: false });
  }, [value, editor]);

  mathEdit.current = ({ pos, latex }) => setMathBox({ latex, pos });

  const st = useEditorState({
    editor,
    selector: ({ editor: e }) => e && {
      bold: e.isActive('bold'), italic: e.isActive('italic'), strike: e.isActive('strike'), code: e.isActive('code'),
      link: e.isActive('link'), h1: e.isActive('heading', { level: 1 }), h2: e.isActive('heading', { level: 2 }), h3: e.isActive('heading', { level: 3 }),
      ul: e.isActive('bulletList'), ol: e.isActive('orderedList'), task: e.isActive('taskList'), quote: e.isActive('blockquote'),
      codeBlock: e.isActive('codeBlock'), table: e.isActive('table'),
      lang: e.getAttributes('codeBlock').language || '',
      canUndo: e.can().undo(), canRedo: e.can().redo(),
    },
  });

  if (!editor || !st) return <div className="rich-loading muted">CARGANDO EDITOR…</div>;
  const c = () => editor.chain().focus();

  const openLink = () => {
    const prev = editor.getAttributes('link').href || '';
    setLinkBox({ url: prev });
  };
  const applyLink = () => {
    const url = linkBox.url.trim();
    if (!url) c().extendMarkRange('link').unsetLink().run();
    else if (!/^(https?:\/\/|mailto:|\/)/i.test(url)) { onError('El enlace debe empezar por http://, https://, mailto: o /'); return; }
    else c().extendMarkRange('link').setLink({ href: url }).run();
    setLinkBox(null);
  };

  const applyMath = () => {
    const latex = mathBox.latex.trim();
    if (latex) {
      if (mathBox.pos != null) {
        editor.chain().focus().setNodeSelection(mathBox.pos).insertContent({ type: 'inlineMath', attrs: { latex } }).run();
      } else {
        c().insertContent({ type: 'inlineMath', attrs: { latex } }).insertContent(' ').run();
      }
    } else if (mathBox.pos != null) {
      editor.chain().focus().setNodeSelection(mathBox.pos).deleteSelection().run();
    }
    setMathBox(null);
  };

  return (
    <div className="rich">
      <div className="toolbar rich-toolbar">
        <Btn label={<b>B</b>} title="Negrita (Ctrl+B)" active={st.bold} onClick={() => c().toggleBold().run()} />
        <Btn label={<i>I</i>} title="Cursiva (Ctrl+I)" active={st.italic} onClick={() => c().toggleItalic().run()} />
        <Btn label={<s>S</s>} title="Tachado" active={st.strike} onClick={() => c().toggleStrike().run()} />
        <Btn label="</>" title="Código en línea" active={st.code} onClick={() => c().toggleCode().run()} />
        <Btn label="🔗" title="Enlace (Ctrl+K)" active={st.link} onClick={openLink} />
        <Btn label="ƒx" title="Fórmula en línea (LaTeX)" onClick={() => setMathBox({ latex: '', pos: null })} />
        <Sep />
        <Btn label="H1" title="Título 1" active={st.h1} onClick={() => c().toggleHeading({ level: 1 }).run()} />
        <Btn label="H2" title="Título 2" active={st.h2} onClick={() => c().toggleHeading({ level: 2 }).run()} />
        <Btn label="H3" title="Título 3" active={st.h3} onClick={() => c().toggleHeading({ level: 3 }).run()} />
        <Sep />
        <Btn label="• Viñetas" title="Lista con viñetas" active={st.ul} onClick={() => c().toggleBulletList().run()} />
        <Btn label="1. Numerada" title="Lista numerada" active={st.ol} onClick={() => c().toggleOrderedList().run()} />
        <Btn label="☑ Tareas" title="Lista de tareas" active={st.task} onClick={() => c().toggleTaskList().run()} />
        <Sep />
        <Btn label="❝ Cita" title="Cita" active={st.quote} onClick={() => c().toggleBlockquote().run()} />
        <Btn label="{ } Código" title="Bloque de código" active={st.codeBlock} onClick={() => c().toggleCodeBlock().run()} />
        <Btn label="▦ Tabla" title="Insertar tabla" active={st.table} onClick={() => setTableBox((v) => !v)} />
        <Btn label="— Línea" title="Línea separadora" onClick={() => c().setHorizontalRule().run()} />
        <Sep />
        <Btn label="🖼 Media" title="Insertar imagen o PDF desde Media" onClick={onPickMedia} />
        <span className="spacer" />
        <Btn label="↶" title="Deshacer (Ctrl+Z)" disabled={!st.canUndo} onClick={() => c().undo().run()} />
        <Btn label="↷" title="Rehacer (Ctrl+Shift+Z)" disabled={!st.canRedo} onClick={() => c().redo().run()} />
      </div>

      {st.codeBlock && (
        <div className="subbar">
          <span className="muted">LENGUAJE DEL BLOQUE</span>
          <select value={st.lang} onChange={(e) => editor.chain().focus().updateAttributes('codeBlock', { language: e.target.value || null }).run()}>
            {LANGS.map((l) => <option key={l} value={l}>{l || 'texto plano'}</option>)}
          </select>
        </div>
      )}

      {st.table && (
        <div className="subbar">
          <span className="muted">TABLA</span>
          <button type="button" className="mini" onClick={() => c().addRowAfter().run()}>+ Fila</button>
          <button type="button" className="mini" onClick={() => c().addColumnAfter().run()}>+ Columna</button>
          <button type="button" className="mini" onClick={() => c().deleteRow().run()}>− Fila</button>
          <button type="button" className="mini" onClick={() => c().deleteColumn().run()}>− Columna</button>
          <button type="button" className="mini" onClick={() => c().toggleHeaderRow().run()}>Encabezado</button>
          <button type="button" className="link danger" onClick={() => c().deleteTable().run()}>Eliminar tabla</button>
        </div>
      )}

      {tableBox && (
        <TablePicker onClose={() => setTableBox(false)} onPick={(rows, cols) => { c().insertTable({ rows, cols, withHeaderRow: true }).run(); setTableBox(false); }} />
      )}

      {linkBox && (
        <div className="subbar">
          <span className="muted">ENLACE</span>
          <input autoFocus value={linkBox.url} placeholder="https://…" onChange={(e) => setLinkBox({ url: e.target.value })}
            onKeyDown={(e) => { if (isEnter(e)) { e.preventDefault(); applyLink(); } if (e.key === 'Escape') setLinkBox(null); }} />
          <button type="button" className="mini primary" onClick={applyLink}>{linkBox.url.trim() ? 'Aplicar' : 'Quitar enlace'}</button>
          <button type="button" className="link" onClick={() => setLinkBox(null)}>Cancelar</button>
        </div>
      )}

      {mathBox && (
        <div className="subbar math-bar">
          <span className="muted">FÓRMULA (LaTeX)</span>
          <input autoFocus value={mathBox.latex} placeholder="E = mc^2   ·   \frac{a}{b}   ·   \sqrt{x}"
            onChange={(e) => setMathBox({ ...mathBox, latex: e.target.value })}
            onKeyDown={(e) => { if (isEnter(e)) { e.preventDefault(); applyMath(); } if (e.key === 'Escape') setMathBox(null); }} />
          <span className="math-preview" dangerouslySetInnerHTML={{ __html: renderLatex(mathBox.latex) }} />
          <button type="button" className="mini primary" onClick={applyMath}>{mathBox.pos != null ? 'Guardar' : 'Insertar'}</button>
          <button type="button" className="link" onClick={() => setMathBox(null)}>Cancelar</button>
        </div>
      )}

      <EditorContent editor={editor} className="rich-content" />
    </div>
  );
}

// Selector de tamaño de tabla (cuadrícula)
function TablePicker({ onPick, onClose }) {
  const [hover, setHover] = useState({ r: 3, c: 3 });
  return (
    <div className="subbar table-picker">
      <span className="muted">TABLA {hover.r}×{hover.c}</span>
      <div className="tp-grid" onMouseLeave={() => setHover({ r: 3, c: 3 })}>
        {Array.from({ length: 6 }, (_, r) => (
          <div key={r} className="tp-row">
            {Array.from({ length: 6 }, (_, c) => (
              <span key={c} className={r < hover.r && c < hover.c ? 'on' : ''}
                onMouseEnter={() => setHover({ r: r + 1, c: c + 1 })} onClick={() => onPick(r + 1, c + 1)} />
            ))}
          </div>
        ))}
      </div>
      <button type="button" className="link" onClick={onClose}>Cancelar</button>
    </div>
  );
}
