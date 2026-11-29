import { InputRule, Mark, Node, getSchema, markInputRule, markPasteRule, mergeAttributes, wrappingInputRule } from '@tiptap/core';
import History from '@tiptap/extension-history';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { MarkdownParser, MarkdownSerializer, defaultMarkdownParser, defaultMarkdownSerializer } from '@tiptap/pm/markdown';
import type { Node as PMNode, Schema } from '@tiptap/pm/model';
import { extensoesDoTexto } from './extensoes';
import type { NoJSON } from '../modelo/tipos';

/* A Descrição do card (#253): o editor da escrita (o TipTap, o mesmo texto de base: parágrafo, negrito, itálico e a
   quebra de linha) numa versão enxuta, com listas, link e `código`, e guardada em markdown. Os atalhos do markdown
   valem enquanto se digita (`**`, `_`, `- `, `1. `, `[texto](url)` e o `código`), e colar um link vira link (por cima
   do selecionado, o selecionado ganha o link). Fora disso o markdown não tem lugar: o título, a citação e o bloco de
   código, se vierem, viram parágrafo. */

const LINK = /^https?:\/\/[^\s<>"']+$/i;
/** O endereço que o link aceita: http(s) e e-mail; o resto (javascript:, data:…) não vira link. */
export const enderecoDoLink = (href: string) => (/^(https?:\/\/|mailto:)/i.test(href.trim()) ? href.trim() : '');

/** A lista com marcadores ("- "). `tight`: os itens sem a linha em branco entre eles (o markdown de sempre). */
const ListaComMarcadores = Node.create({
  name: 'bulletList',
  group: 'block',
  content: 'listItem+',
  addAttributes: () => ({ tight: { default: true, rendered: false } }),
  parseHTML: () => [{ tag: 'ul' }],
  renderHTML: ({ HTMLAttributes }) => ['ul', mergeAttributes(HTMLAttributes), 0],
  addInputRules() {
    return [wrappingInputRule({ find: /^\s*([-+*])\s$/, type: this.type })];
  },
});

/** A lista numerada ("1. "), do número em que começou. */
const ListaNumerada = Node.create({
  name: 'orderedList',
  group: 'block',
  content: 'listItem+',
  addAttributes: () => ({
    start: { default: 1, parseHTML: (el) => Number(el.getAttribute('start') ?? 1) || 1, renderHTML: (a) => (a.start === 1 ? {} : { start: a.start }) },
    tight: { default: true, rendered: false },
  }),
  parseHTML: () => [{ tag: 'ol' }],
  renderHTML: ({ HTMLAttributes }) => ['ol', mergeAttributes(HTMLAttributes), 0],
  addInputRules() {
    return [wrappingInputRule({ find: /^(\d+)\.\s$/, type: this.type, getAttributes: (m) => ({ start: Number(m[1]) || 1 }), joinPredicate: (m, no) => no.childCount + no.attrs.start === Number(m[1]) })];
  },
});

/** O item da lista: Enter abre outro (no item vazio, sai da lista), Tab entra um nível, Shift+Tab volta. */
const ItemDaLista = Node.create({
  name: 'listItem',
  content: 'paragraph block*',
  defining: true,
  parseHTML: () => [{ tag: 'li' }],
  renderHTML: ({ HTMLAttributes }) => ['li', mergeAttributes(HTMLAttributes), 0],
  addKeyboardShortcuts() {
    return {
      Enter: () => this.editor.commands.splitListItem(this.name),
      Tab: () => this.editor.commands.sinkListItem(this.name),
      'Shift-Tab': () => this.editor.commands.liftListItem(this.name),
    };
  },
});

/** O `código` no meio da frase: só ele, sem outra marca junto. */
const Codigo = Mark.create({
  name: 'code',
  excludes: '_',
  code: true,
  parseHTML: () => [{ tag: 'code' }],
  renderHTML: ({ HTMLAttributes }) => ['code', mergeAttributes(HTMLAttributes), 0],
  addInputRules() {
    return [markInputRule({ find: /(?:^|\s)(`(?!\s+`)([^`]+)`(?!\s+`))$/, type: this.type })];
  },
  addPasteRules() {
    return [markPasteRule({ find: /(?:^|\s)(`(?!\s+`)([^`]+)`(?!\s+`))/g, type: this.type })];
  },
});

/** O link: abre em outra aba. "[texto](url)" vira o link enquanto se digita; colar um endereço vira link. */
const Link = Mark.create({
  name: 'link',
  inclusive: false,
  addAttributes: () => ({ href: { default: '' }, title: { default: null, rendered: false } }),
  parseHTML: () => [{ tag: 'a[href]', getAttrs: (el) => (enderecoDoLink((el as HTMLElement).getAttribute('href') ?? '') ? { href: enderecoDoLink((el as HTMLElement).getAttribute('href') ?? '') } : false) }],
  renderHTML: ({ HTMLAttributes }) => ['a', mergeAttributes(HTMLAttributes, { target: '_blank', rel: 'noopener noreferrer' }), 0],
  addInputRules() {
    return [
      new InputRule({
        find: /\[([^\]]+)\]\(([^)\s]+)\)$/,
        handler: ({ state, range, match }) => {
          const href = enderecoDoLink(match[2]);
          if (!href) return null;
          const { tr } = state;
          tr.replaceWith(range.from, range.to, state.schema.text(match[1], [this.type.create({ href })]));
          tr.removeStoredMark(this.type);
        },
      }),
    ];
  },
  addProseMirrorPlugins() {
    const tipo = this.type;
    return [
      new Plugin({
        key: new PluginKey('colarLink'),
        props: {
          handlePaste(view, evento) {
            const texto = evento.clipboardData?.getData('text/plain')?.trim() ?? '';
            if (!LINK.test(texto)) return false;
            const { state } = view;
            const { from, to, empty } = state.selection;
            const marca = tipo.create({ href: texto });
            view.dispatch(empty ? state.tr.insert(from, state.schema.text(texto, [marca])).removeStoredMark(tipo) : state.tr.addMark(from, to, marca));
            return true;
          },
        },
      }),
    ];
  },
});

/** As extensões da Descrição: o texto da escrita (sem o que é do roteiro) com as listas, o código, o link e o desfazer. */
export const extensoesDaDescricao = () => [...extensoesDoTexto(), ListaComMarcadores, ListaNumerada, ItemDaLista, Codigo, Link, History.configure({ depth: 200 })];

let esquema: Schema | null = null;
const oEsquema = () => (esquema ??= getSchema(extensoesDaDescricao()));

/** Os itens sem a linha em branco entre eles (a regra do prosemirror-markdown). */
const apertada = (tokens: { type: string; hidden: boolean }[], i: number) => {
  while (++i < tokens.length) if (tokens[i].type !== 'list_item_open') return tokens[i].hidden;
  return false;
};

let leitor: MarkdownParser | null = null;
const oLeitor = () =>
  (leitor ??= new MarkdownParser(oEsquema(), defaultMarkdownParser.tokenizer, {
    paragraph: { block: 'paragraph' },
    // o que a Descrição não tem vira parágrafo (o título, o bloco de código) ou some em volta do texto (a citação)
    heading: { block: 'paragraph' },
    blockquote: { ignore: true },
    code_block: { block: 'paragraph', noCloseToken: true },
    fence: { block: 'paragraph', noCloseToken: true },
    hr: { ignore: true, noCloseToken: true },
    image: { ignore: true, noCloseToken: true },
    list_item: { block: 'listItem' },
    bullet_list: { block: 'bulletList', getAttrs: (_t, tokens, i) => ({ tight: apertada(tokens, i) }) },
    ordered_list: { block: 'orderedList', getAttrs: (t, tokens, i) => ({ start: Number(t.attrGet('start')) || 1, tight: apertada(tokens, i) }) },
    hardbreak: { node: 'hardBreak' },
    em: { mark: 'italic' },
    strong: { mark: 'bold' },
    code_inline: { mark: 'code', noCloseToken: true },
    link: { mark: 'link', getAttrs: (t) => ({ href: enderecoDoLink(t.attrGet('href') ?? '') }) },
  }));

const d = defaultMarkdownSerializer;
const escritor = new MarkdownSerializer(
  {
    doc: (state, node) => state.renderContent(node),
    paragraph: d.nodes.paragraph,
    text: d.nodes.text,
    hardBreak: d.nodes.hard_break,
    bulletList: (state, node) => state.renderList(node, '  ', () => '- '),
    orderedList: (state, node) => {
      const inicio = Number(node.attrs.start) || 1;
      const largura = String(inicio + node.childCount - 1).length;
      state.renderList(node, state.repeat(' ', largura + 2), (i) => {
        const n = String(inicio + i);
        return `${state.repeat(' ', largura - n.length)}${n}. `;
      });
    },
    listItem: d.nodes.list_item,
  },
  { bold: d.marks.strong, italic: { ...d.marks.em, open: '_', close: '_' }, code: d.marks.code, link: d.marks.link },
);

/** O documento da Descrição (o JSON do editor) a partir do markdown guardado; '' dá o documento vazio. */
export function markdownParaDoc(md: string): NoJSON {
  return (oLeitor().parse(String(md ?? '')) ?? oEsquema().topNodeType.createAndFill()!).toJSON() as NoJSON;
}

/** O markdown do documento da Descrição, como se guarda (sem os espaços nas pontas nem no fim das linhas). */
export function docParaMarkdown(doc: NoJSON | PMNode | object): string {
  const no = 'nodeSize' in doc ? (doc as PMNode) : oEsquema().nodeFromJSON(doc);
  // o espaço no fim da linha não diz nada no texto (e dois seriam a quebra do markdown): sai
  return escritor
    .serialize(no, { tightLists: true })
    .replace(/[ \t]+$/gm, '')
    .trim();
}

/** A primeira linha da Descrição, em texto (o resumo da seção fechada): sem o markdown. */
export function primeiraLinha(md: string): string {
  const doc = oEsquema().nodeFromJSON(markdownParaDoc(md));
  let linha = '';
  doc.descendants((no) => {
    if (linha) return false;
    if (no.isTextblock) {
      linha = no.textContent.trim();
      return false;
    }
    return true;
  });
  return linha;
}
