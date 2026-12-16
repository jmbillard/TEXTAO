import { Extension } from '@tiptap/core';
import { Plugin, PluginKey, type EditorState } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import type { Node as PMNode } from '@tiptap/pm/model';
import { textoDoTrechoParaAprovar } from '../modelo/aprovacao';
import { mudancasNoTexto } from '../modelo/mudancasNoTexto';

/* As mudanças desde a leitura do aprovador (#460, decisão 4), marcadas no próprio texto: a palavra que entrou no fundo
   tingido, a que saiu riscada no lugar dela, o trecho novo inteiro tingido e o trecho que saiu riscado entre os
   vizinhos. Cada marca leva o número da mudança (`data-mudanca`), que as setas da faixa usam. Só decoração: nada entra
   no texto nem na sala. A regra das diferenças é a de `modelo/mudancasNoTexto.ts`; os trechos de agora saem do
   documento pela regra com que o servidor guarda o lido (`textoDoTrechoParaAprovar`: espaços juntados, vazios fora). */

type Estado = { lidos: readonly string[] | null; decos: DecorationSet; total: number };

const CHAVE_DAS_MUDANCAS = new PluginKey<Estado>('mudancasDesdeALeitura');

/** Um trecho do documento: o texto como o servidor o guarda e, para cada letra dele, a posição no documento. */
type TrechoDoDoc = { pos: number; fim: number; texto: string; lugar: number[] };

function trechosDoDoc(doc: PMNode): TrechoDoDoc[] {
  const lista: TrechoDoDoc[] = [];
  doc.forEach((no, pos) => {
    const letras: { c: string; pos: number }[] = [];
    no.descendants((filho, p) => {
      if (filho.isText) for (let i = 0; i < filho.text!.length; i++) letras.push({ c: filho.text![i], pos: pos + 1 + p + i });
    });
    const texto = textoDoTrechoParaAprovar(letras.map((l) => l.c).join(''));
    if (!texto) return;
    // cada letra do texto guardado volta à posição dela; o espaço juntado fica no lugar do primeiro da sequência
    const lugar: number[] = [];
    let i = 0;
    for (let k = 0; k < texto.length; k++) {
      const espaco = texto[k] === ' ';
      while (espaco ? !/\s/.test(letras[i].c) : letras[i].c !== texto[k]) i++;
      lugar.push(letras[i].pos);
      i++;
      if (espaco) while (i < letras.length && /\s/.test(letras[i].c)) i++;
    }
    lista.push({ pos, fim: pos + no.nodeSize, texto, lugar });
  });
  return lista;
}

/* a dica vai direto no `data-dica` (a peça `Dica` lê dele): o `title` que ela troca por `data-dica` mexeria no DOM do
   editor, e o ProseMirror desenharia de novo, sem parar */
const comNumero = (n: number, dica: string) => ({ 'data-mudanca': String(n), 'data-dica': dica });

function riscado(texto: string, n: number, trecho: boolean) {
  const el = document.createElement(trecho ? 'p' : 'del');
  el.className = trecho ? 'mudou-saiu-trecho' : 'mudou-saiu';
  el.dataset.mudanca = String(n);
  el.contentEditable = 'false';
  el.dataset.dica = 'Saiu desde a sua leitura';
  if (trecho) el.append(Object.assign(document.createElement('del'), { textContent: texto }));
  else el.textContent = texto;
  return el;
}

function decorar(doc: PMNode, lidos: readonly string[] | null): Omit<Estado, 'lidos'> {
  if (!lidos) return { decos: DecorationSet.empty, total: 0 };
  const agora = trechosDoDoc(doc);
  const mudancas = mudancasNoTexto(
    lidos,
    agora.map((t) => t.texto),
  );
  const decos: Decoration[] = [];
  for (const m of mudancas) {
    if (m.tipo === 'novo') {
      const t = agora[m.trecho];
      decos.push(Decoration.node(t.pos, t.fim, { class: 'mudou-trecho-novo', ...comNumero(m.n, 'Trecho novo desde a sua leitura') }));
    } else if (m.tipo === 'saiu') {
      const lugar = m.antesDo === null ? doc.content.size : agora[m.antesDo].pos;
      const texto = m.textos.join(' / ');
      decos.push(Decoration.widget(lugar, () => riscado(texto, m.n, true), { side: -1, key: `saiu:${m.n}:${texto}`, ignoreSelection: true }));
    } else {
      const t = agora[m.trecho];
      const pos = (i: number) => (i < t.lugar.length ? t.lugar[i] : t.lugar[t.lugar.length - 1] + 1);
      for (const [ini, fim] of m.entrou) decos.push(Decoration.inline(t.lugar[ini], t.lugar[fim - 1] + 1, { class: 'mudou-entrou', ...comNumero(m.n, 'Entrou desde a sua leitura') }));
      for (const s of m.saiu) decos.push(Decoration.widget(pos(s.em), () => riscado(s.texto, m.n, false), { side: -1, key: `saiu:${m.n}:${s.em}:${s.texto}`, marks: [], ignoreSelection: true }));
    }
  }
  return { decos: DecorationSet.create(doc, decos), total: mudancas.length };
}

/** O plugin; os trechos lidos chegam depois, por `marcarMudancas`. */
export function pluginDasMudancas() {
  return new Plugin<Estado>({
    key: CHAVE_DAS_MUDANCAS,
    state: {
      init: () => ({ lidos: null, decos: DecorationSet.empty, total: 0 }),
      apply: (tr, antes) => {
        const lidos: readonly string[] | null | undefined = tr.getMeta(CHAVE_DAS_MUDANCAS);
        if (lidos !== undefined) return { lidos, ...decorar(tr.doc, lidos) };
        return tr.docChanged && antes.lidos ? { lidos: antes.lidos, ...decorar(tr.doc, antes.lidos) } : antes;
      },
    },
    props: { decorations: (state) => CHAVE_DAS_MUDANCAS.getState(state)?.decos },
  });
}

/** A extensão da folha de escrita: sem os trechos lidos, não marca nada. */
export const MudancasDesdeALeitura = Extension.create({
  name: 'mudancasDesdeALeitura',
  addProseMirrorPlugins: () => [pluginDasMudancas()],
});

/** Os trechos como o aprovador leu (null tira as marcas). */
export const marcarMudancas = (view: { state: EditorState; dispatch: (tr: EditorState['tr']) => void }, lidos: readonly string[] | null) => view.dispatch(view.state.tr.setMeta(CHAVE_DAS_MUDANCAS, lidos));

/** Quantas mudanças estão marcadas agora. */
export const quantasMudancas = (state: EditorState) => CHAVE_DAS_MUDANCAS.getState(state)?.total ?? 0;
