/* As ações do texto da folha de escrita, uma função cada: o menu do clique direito (`MenuDaFolha`) e a barra da seleção
   (`BarraDaSelecao`) chamam as mesmas (#612). Cada uma devolve o foco ao texto antes: o copiar e o recortar valem para a
   seleção dele. */
import type { Editor } from '@tiptap/core';
import type { Slice } from '@tiptap/pm/model';
import { criarArteDoAudio, ladoNoCursor, moverParaAOutraColuna, selecaoNoAudio } from '../editor/colunas';
import { SelecaoDaColuna } from '../editor/selecaoDaColuna';
import { aplicarComando, arteNoSelecionadoOuNoTrecho, darTipoNaSelecao, programaDaEscrita } from '../editor/escrita';
import { moverOTrecho } from '../editor/moverOTrecho';
import { COMANDOS_DA_BARRA, type TipoDoTrecho } from '../modelo/trecho';

/** O pedido de abrir o menu da folha num ponto (o "···" da barra da seleção e da barra do polegar), no elemento do texto. */
export const ABRIR_O_MENU_DA_FOLHA = 'abrir-menu-da-folha';

/** O último copiado ou recortado na folha, guardado no app: o colar do menu usa ele quando o navegador não deixa ler a
    área de transferência (ou quando ela ainda tem o mesmo texto). */
let prancheta: { texto: string; pedaco: Slice | null } = { texto: '', pedaco: null };
export const guardarNaPrancheta = (editor: Editor) => {
  const sel = editor.state.selection;
  if (sel.empty) return;
  // a seleção presa a uma coluna guarda só os pedaços dela (o vídeo ou o áudio), não o que fica entre eles
  if (sel instanceof SelecaoDaColuna) prancheta = { texto: sel.texto(), pedaco: sel.content() };
  else prancheta = { texto: editor.state.doc.textBetween(sel.from, sel.to, '\n', '\n'), pedaco: editor.state.doc.slice(sel.from, sel.to) };
};

/** Há texto selecionado (não só o cursor, nem só espaços)? */
export function temSelecao(editor: Editor): boolean {
  const { selection, doc } = editor.state;
  return !selection.empty && doc.textBetween(selection.from, selection.to, ' ').trim().length > 0;
}

/** O outro lado das colunas, a partir do cursor (null fora das colunas). */
export function outroLado(editor: Editor): 'video' | 'audio' | null {
  const lado = ladoNoCursor(editor);
  return lado === 'video' ? 'audio' : lado === 'audio' ? 'video' : null;
}

/** O texto volta a ter o foco, e a ação roda. */
const noTexto = (editor: Editor, f: () => void) => {
  editor.view.focus();
  f();
};

export function copiarNoTexto(editor: Editor) {
  noTexto(editor, () => {
    guardarNaPrancheta(editor);
    document.execCommand('copy');
  });
}

export function recortarNoTexto(editor: Editor) {
  noTexto(editor, () => {
    guardarNaPrancheta(editor);
    if (!document.execCommand('cut')) editor.view.dispatch(editor.state.tr.deleteSelection());
  });
}

/** Cola como se fosse o Ctrl+V: com a formatação (o HTML) ou só o texto. Sem a área de transferência, a prancheta. */
export async function colarNoTexto(editor: Editor, soOTexto: boolean) {
  editor.view.focus();
  try {
    if (!soOTexto && navigator.clipboard.read) {
      for (const item of await navigator.clipboard.read()) {
        if (!item.types.includes('text/html')) continue;
        const html = await (await item.getType('text/html')).text();
        const texto = item.types.includes('text/plain') ? await (await item.getType('text/plain')).text() : '';
        if (!prancheta.pedaco || texto !== prancheta.texto) return void editor.view.pasteHTML(html);
      }
    }
    const texto = await navigator.clipboard.readText();
    if (texto && texto !== prancheta.texto) return void editor.view.pasteText(texto);
  } catch {
    // sem permissão de ler a área de transferência: vale o que foi copiado aqui
  }
  if (!prancheta.texto) return;
  if (soOTexto || !prancheta.pedaco) editor.view.pasteText(prancheta.texto);
  else editor.view.dispatch(editor.state.tr.replaceSelection(prancheta.pedaco).scrollIntoView());
}

/** A arte no selecionado (no meio da frase) ou, sem seleção, no trecho todo. P35 (teste de uso, 20/12/2026): no áudio
    das colunas, uma cópia do selecionado vira arte no vídeo, ao lado, e o áudio fica igual. */
export function marcarComoArte(editor: Editor) {
  noTexto(editor, () => (temSelecao(editor) && selecaoNoAudio(editor) ? criarArteDoAudio(editor) : arteNoSelecionadoOuNoTrecho(editor, programaDaEscrita(editor))));
}

/** O selecionado vira a ficha (o timecode ou o caminho na rede); sem seleção, a ficha entra no cursor. */
export function fichaNoTexto(editor: Editor, id: 'timecode' | 'arquivo') {
  noTexto(editor, () => {
    const comando = COMANDOS_DA_BARRA.find((c) => c.id === id);
    const { from, to } = editor.state.selection;
    if (comando) aplicarComando(editor, comando, { from, to, q: '' });
  });
}

export function tipoNoTexto(editor: Editor, tipo: TipoDoTrecho) {
  noTexto(editor, () => darTipoNaSelecao(editor, tipo));
}

/** Nas colunas, o selecionado (ou o trecho) vai para a outra coluna, na mesma altura. */
export function moverDeColuna(editor: Editor) {
  noTexto(editor, () => moverParaAOutraColuna(editor));
}

/** O trecho sobe para antes do de cima (-1) ou desce para depois do de baixo (1). */
export function moverNoTexto(editor: Editor, sentido: -1 | 1) {
  noTexto(editor, () => moverOTrecho(editor, sentido));
}
