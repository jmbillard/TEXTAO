/* As ações do texto da folha de escrita (#612): uma função cada, e o catálogo delas (o nome, o ícone, a dica e o fazer),
   que o menu do clique direito (`menuDaFolha`) e a barra da seleção (`BarraDaSelecao`) leem. Cada uma devolve o foco ao
   texto antes: o copiar e o recortar valem para a seleção dele. */
import type { Editor } from '@tiptap/core';
import type { Slice } from '@tiptap/pm/model';
import { criarArteDoAudio, ladoNoCursor, moverParaAOutraColuna, selecaoNoAudio } from '../../editor/colunas';
import { SelecaoDaColuna } from '../../editor/selecaoDaColuna';
import { aplicarComando, arteNoSelecionadoOuNoTrecho, darTipoNaSelecao, programaDaEscrita } from '../../editor/escrita';
import { moverOTrecho } from '../../editor/moverOTrecho';
import { COMANDOS_DA_BARRA, SOBRE_O_TIPO, type TipoDoTrecho } from '../../modelo/trecho';
import type { NomeIcone } from '../icones';
import { ATALHO_DE_COMENTAR, atalho } from '../util';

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
export const noTexto = (editor: Editor, f: () => void) => {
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

/** O ícone de cada tipo do trecho e de cada comando do "/". */
export const ICONE_DO_TIPO: Record<TipoDoTrecho, NomeIcone> = {
  locucao: 'fala',
  arte: 'arte',
  sonora: 'aspas',
  edicao: 'edicao',
  trilha: 'sonoplastia',
  locutor: 'locutor',
  producao: 'producao',
  locacao: 'pino',
  comentario: 'recado',
  texto: 'texto',
};

/** O que a ação pede à folha, além do editor: comentar (o mesmo do Ctrl+Alt+M) e abrir a busca. */
export interface PedidosDaFolha {
  comentar: () => void;
  buscar?: () => void;
}

/** Onde a ação vai valer: com o texto selecionado (ou só o cursor) e, nas colunas, com a seleção no áudio. */
export interface AgoraNoTexto {
  sel: boolean;
  doAudio: boolean;
}

/** Uma ação do texto, no menu e na barra. */
export interface AcaoDoTexto {
  id: string;
  /** o nome no menu e na barra (o aria-label e o title do botão) */
  nome: string;
  icone: NomeIcone;
  /** a cor do tipo do trecho, no menu e na barra */
  tipo?: string;
  atalho?: string;
  dica?: (agora: AgoraNoTexto) => string | undefined;
  fazer: (editor: Editor, pedidos: PedidosDaFolha) => void;
  /** vale aqui? (o mover de coluna só nas Colunas) */
  vale?: (editor: Editor) => boolean;
}

/** O tipo do trecho como ação: o nome e a dica do tipo. */
export const acaoDoTipo = (tipo: TipoDoTrecho): AcaoDoTexto => ({
  id: `tipo-${tipo}`,
  nome: SOBRE_O_TIPO[tipo].nome,
  icone: ICONE_DO_TIPO[tipo],
  tipo,
  dica: () => SOBRE_O_TIPO[tipo].dica,
  fazer: (editor) => tipoNoTexto(editor, tipo),
});

const ACOES = [
  { id: 'recortar', nome: 'Recortar', icone: 'cortavel', atalho: atalho('Mod-x'), fazer: recortarNoTexto, vale: temSelecao },
  { id: 'copiar', nome: 'Copiar', icone: 'copiar', atalho: atalho('Mod-c'), fazer: copiarNoTexto, vale: temSelecao },
  { id: 'colar', nome: 'Colar', icone: 'colar', atalho: atalho('Mod-v'), fazer: (editor) => void colarNoTexto(editor, false) },
  { id: 'colar-sem-formatacao', nome: 'Colar sem formatação', icone: 'texto', atalho: atalho('Mod-Shift-v'), dica: () => 'Só o texto: sem a arte do sublinhado', fazer: (editor) => void colarNoTexto(editor, true) },
  // P34: "Marcar como arte" (o pedaço do texto), para não repetir o "Arte" do tipo. P35 (teste de uso, 20/12/2026, Jean:
  // "marcar a arte no texto cria uma cópia dela na coluna de vídeo, ao lado da locução"): no áudio das colunas, o
  // selecionado vira uma arte no vídeo, na mesma altura, e o áudio fica igual
  {
    id: 'arte',
    nome: 'Marcar como arte',
    icone: 'arte',
    tipo: 'arte',
    atalho: atalho('Mod-u'),
    dica: ({ sel, doAudio }) => (doAudio ? 'Uma cópia do selecionado vira arte no vídeo, ao lado; o áudio fica igual' : sel ? 'A arte no meio da frase' : 'O trecho todo vira (ou deixa de ser) arte'),
    fazer: marcarComoArte,
  },
  // P32 (teste de uso, 19/12/2026): sem seleção, comenta o trecho inteiro do cursor (como a Arte)
  { id: 'comentar', nome: 'Comentar', icone: 'comentario', tipo: 'ficha', atalho: ATALHO_DE_COMENTAR, dica: ({ sel }) => (sel ? 'A conversa no trecho; não vai no Enviar' : 'A conversa no trecho todo; não vai no Enviar'), fazer: (editor, p) => noTexto(editor, p.comentar) },
  { id: 'timecode', nome: 'Timecode', icone: 'timecode', tipo: 'edicao', dica: ({ sel }) => (sel ? 'Troca o selecionado pela ficha do timecode' : 'Põe a ficha do timecode no cursor'), fazer: (editor) => fichaNoTexto(editor, 'timecode') },
  { id: 'arquivo', nome: 'Arquivo na rede', icone: 'pasta', tipo: 'ficha', dica: ({ sel }) => (sel ? 'Troca o selecionado pelo caminho da rede' : 'Põe o caminho da rede no cursor'), fazer: (editor) => fichaNoTexto(editor, 'arquivo') },
  { id: 'mover', nome: 'Mover para a outra coluna', icone: 'moverColuna', dica: ({ sel }) => (sel ? 'O selecionado vai para a outra coluna, na mesma altura' : 'O trecho vai para a outra coluna, na mesma altura'), fazer: moverDeColuna, vale: (editor) => !!outroLado(editor) },
  // P12: mover o trecho, o mesmo Alt+Shift+↑ e ↓ da folha (nas Colunas, a linha inteira)
  { id: 'subir', nome: 'Subir o trecho', icone: 'subirTrecho', atalho: atalho('Alt-Shift-↑'), dica: () => 'O trecho vai para antes do de cima', fazer: (editor) => moverNoTexto(editor, -1) },
  { id: 'descer', nome: 'Descer o trecho', icone: 'descerTrecho', atalho: atalho('Alt-Shift-↓'), dica: () => 'O trecho vai para depois do de baixo', fazer: (editor) => moverNoTexto(editor, 1) },
  { id: 'buscar', nome: 'Buscar o selecionado', icone: 'lupa', atalho: atalho('Mod-f'), dica: () => 'Busca o selecionado e substitui', fazer: (_, p) => p.buscar?.() },
  { id: 'selecionar-tudo', nome: 'Selecionar tudo', icone: 'selecionarTudo', atalho: atalho('Mod-a'), fazer: (editor) => noTexto(editor, () => editor.commands.selectAll()) },
] as const satisfies readonly AcaoDoTexto[];

export type IdDaAcao = (typeof ACOES)[number]['id'];
/** O catálogo das ações do texto, pelo id. */
export const ACAO: Record<IdDaAcao, AcaoDoTexto> = Object.fromEntries(ACOES.map((a) => [a.id, a])) as Record<IdDaAcao, AcaoDoTexto>;
