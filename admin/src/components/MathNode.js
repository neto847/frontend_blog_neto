import { Node, mergeAttributes } from '@tiptap/core';
import katex from 'katex';
import 'katex/dist/katex.min.css';

export function renderLatex(latex) {
  return katex.renderToString(latex || '', { throwOnError: false, output: 'html' });
}

// Fórmula en línea: se guarda como $latex$ en el Markdown y se dibuja con KaTeX en el editor.
export const InlineMath = Node.create({
  name: 'inlineMath',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,

  addOptions() {
    return { onEdit: null };
  },

  addAttributes() {
    return { latex: { default: '' } };
  },

  parseHTML() {
    return [{ tag: 'span[data-math]', getAttrs: (el) => ({ latex: el.getAttribute('data-math') }) }];
  },

  renderHTML({ node, HTMLAttributes }) {
    return ['span', mergeAttributes(HTMLAttributes, { 'data-math': node.attrs.latex })];
  },

  addNodeView() {
    return ({ node, getPos }) => {
      const dom = document.createElement('span');
      dom.className = 'math-inline';
      dom.title = 'Clic para editar la fórmula';
      dom.innerHTML = renderLatex(node.attrs.latex);
      dom.addEventListener('click', () => this.options.onEdit?.({ pos: getPos(), latex: node.attrs.latex }));
      return {
        dom,
        update: (n) => {
          if (n.type.name !== 'inlineMath') return false;
          dom.innerHTML = renderLatex(n.attrs.latex);
          return true;
        },
      };
    };
  },

  // ---- Markdown: $...$ ----
  markdownTokenName: 'inlineMath',
  markdownTokenizer: {
    name: 'inlineMath',
    level: 'inline',
    start: (src) => src.indexOf('$'),
    tokenize(src) {
      // $formula$ sin saltos de línea; no confunde importes como "$5 y $10" (sin espacio tras el $ inicial)
      const m = /^\$(?!\s)([^$\n]+?)(?<!\s)\$(?!\d)/.exec(src);
      if (!m) return undefined;
      return { type: 'inlineMath', raw: m[0], text: m[1] };
    },
  },
  parseMarkdown: (token, helpers) => helpers.createNode('inlineMath', { latex: token.text }),
  renderMarkdown: (node) => `$${node.attrs?.latex ?? ''}$`,
});
