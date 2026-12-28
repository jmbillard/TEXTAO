import { afterEach, describe, expect, it, vi } from 'vitest';
import { Editor, type AnyExtension } from '@tiptap/core';
import { NodeSelection } from '@tiptap/pm/state';
import { extensoesDoRoteiro, listarMarcas, SoMarcas, Teclado } from '../src/editor/extensoes';
import { Escrita } from '../src/editor/escrita';
import Collaboration from '@tiptap/extension-collaboration';
import CollaborationCursor from '@tiptap/extension-collaboration-cursor';
import * as cod from 'lib0/encoding';
import * as dec from 'lib0/decoding';
import * as sinc from 'y-protocols/sync';
import * as Y from 'yjs';
import { ySyncPluginKey, yUndoPluginKey } from 'y-prosemirror';
import { COMPOSICAO_MAXIMA_MS, COMPOSICAO_PARADA_MS, SelecaoNaSala } from '../src/editor/selecaoEmDia';
import { abrirSala } from '../src/dados/colaboracao';
import { extensoesDaDescricao } from '../src/editor/descricao';

/* A tecla que chega antes do `selectionchange`: o navegador já moveu a seleção, e o `state` do editor ainda não. Aqui a
   seleção muda só no DOM e a tecla sai logo depois, pelo caminho de verdade (o evento no elemento do editor). */

// o jsdom não mede o texto, e o editor pede a medida para rolar até o cursor
Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
Range.prototype.getBoundingClientRect = () => new DOMRect();

let editor: Editor | null = null;
afterEach(() => {
  editor?.destroy();
  editor = null;
  document.body.replaceChildren();
});

const trecho = (texto: string) => ({ type: 'paragraph', attrs: { tipo: 'locucao', confirmado: true }, content: [{ type: 'text', text: texto }] });
const TEXTO = 'oito churrasqueiros. um só título.';
const montar = (daTela: AnyExtension[], content: object[] = [trecho(TEXTO)], base: AnyExtension[] = extensoesDoRoteiro({ moverImagens: true })) => {
  const element = document.body.appendChild(document.createElement('div'));
  editor = new Editor({ element, extensions: [...base, ...daTela], content: { type: 'doc', content } });
  editor.view.focus();
  editor.commands.setTextSelection(1);
  return editor;
};
/** Muda a seleção só no navegador, no texto do trecho `n`. */
const selecionarNoNavegador = (e: Editor, de: number, ate: number, n = 0) => {
  const texto = e.view.dom.querySelectorAll('p')[n].firstChild!;
  getSelection()!.setBaseAndExtent(texto, de, texto, ate);
};
const apertar = (alvo: Element, key: string, mais: KeyboardEventInit = {}) =>
  alvo.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...mais }));
const CTRL_U = { ctrlKey: true, code: 'KeyU', keyCode: 85 };
const textos = (e: Editor) => (e.getJSON().content ?? []).map((t) => (t.content ?? []).map((x) => (x as { text?: string }).text ?? '').join(''));

describe('a tecla lê a seleção que o navegador já mudou', () => {
  it('escrita: o Ctrl+U marca o selecionado inteiro', () => {
    const e = montar([Escrita]);
    selecionarNoNavegador(e, 0, 19);
    expect(e.state.selection.empty).toBe(true);
    apertar(e.view.dom, 'u', CTRL_U);
    expect(listarMarcas(e.state.doc, 'arte').map((m) => m.texto)).toEqual(['oito churrasqueiros']);
  });

  it('escrita: o Enter no fim abre um trecho novo, sem o tipo do de cima', () => {
    const e = montar([Escrita]);
    selecionarNoNavegador(e, TEXTO.length, TEXTO.length);
    apertar(e.view.dom, 'Enter', { keyCode: 13 });
    expect(textos(e)).toEqual([TEXTO, '']);
    expect(e.state.doc.child(1).attrs).toMatchObject({ tipo: 'texto', confirmado: false });
  });

  it('escrita: o Shift+Tab troca o tipo do trecho do cursor, não o do cursor antigo', () => {
    const e = montar([Escrita], [trecho('primeira'), trecho('segunda')]);
    selecionarNoNavegador(e, 3, 3, 1);
    apertar(e.view.dom, 'Tab', { shiftKey: true, keyCode: 9 });
    expect(e.state.doc.child(0).attrs.tipo).toBe('locucao');
    expect(e.state.doc.child(1).attrs.tipo).not.toBe('locucao');
  });

  it('escrita: o Backspace no começo junta com o trecho de cima', () => {
    const e = montar([Escrita], [trecho('primeira'), trecho('segunda')]);
    selecionarNoNavegador(e, 0, 0, 1);
    apertar(e.view.dom, 'Backspace', { keyCode: 8 });
    expect(textos(e)).toEqual(['primeirasegunda']);
  });

  it('revisão: o Ctrl+U marca o selecionado inteiro, com o texto travado', () => {
    const e = montar([SoMarcas, Teclado]);
    selecionarNoNavegador(e, 0, 19);
    apertar(e.view.dom, 'u', CTRL_U);
    expect(listarMarcas(e.state.doc, 'arte').map((m) => m.texto)).toEqual(['oito churrasqueiros']);
  });

  it('Descrição do card: o Ctrl+B põe o negrito no selecionado inteiro', () => {
    const e = montar([], [{ type: 'paragraph', content: [{ type: 'text', text: TEXTO }] }], extensoesDaDescricao());
    selecionarNoNavegador(e, 0, 19);
    apertar(e.view.dom, 'b', { ctrlKey: true, code: 'KeyB', keyCode: 66 });
    expect(e.getJSON().content![0].content).toEqual([
      { type: 'text', text: 'oito churrasqueiros', marks: [{ type: 'bold' }] },
      { type: 'text', text: '. um só título.' },
    ]);
  });

  it('quem ouve a tecla na captura do documento, antes do editor, já acha a seleção em dia', () => {
    const e = montar([Escrita]);
    const ouvir = vi.fn(() => e.state.selection.to);
    document.addEventListener('keydown', ouvir, true);
    selecionarNoNavegador(e, 0, 19);
    apertar(e.view.dom, 'ArrowUp', { altKey: true, shiftKey: true, keyCode: 38 });
    document.removeEventListener('keydown', ouvir, true);
    expect(ouvir).toHaveReturnedWith(20);
  });
});

describe('a tecla não mexe na seleção quando não é a hora', () => {
  it('na composição (o acento, o IME, o teclado do celular)', () => {
    const e = montar([Escrita]);
    selecionarNoNavegador(e, 0, 19);
    apertar(e.view.dom, 'Process', { keyCode: 229 });
    apertar(e.view.dom, 'a', { isComposing: true });
    expect(e.state.selection.empty).toBe(true);
  });

  it('com o foco fora do editor', () => {
    const e = montar([Escrita]);
    const campo = document.body.appendChild(document.createElement('input'));
    campo.focus();
    const antes = e.state.selection;
    apertar(campo, 'a');
    expect(e.state.selection).toBe(antes);
  });

  it('com a seleção igual à lida, nenhuma transação; a seleção de nó continua', () => {
    const e = montar([Escrita], [{ type: 'paragraph', content: [{ type: 'text', text: TEXTO }, { type: 'imagem', attrs: { src: 'data:image/png;base64,' } }] }]);
    e.view.dispatch(e.state.tr.setSelection(NodeSelection.create(e.state.doc, TEXTO.length + 1)));
    const transacao = vi.fn();
    e.on('transaction', transacao);
    apertar(e.view.dom, 'Shift', { keyCode: 16 });
    expect(transacao).not.toHaveBeenCalled();
    expect(e.state.selection).toBeInstanceOf(NodeSelection);
  });

  it('com o editor destruído, a tecla passa sem erro', () => {
    const e = montar([Escrita]);
    e.destroy();
    expect(() => apertar(document.body, 'a')).not.toThrow();
  });
});

/** O editor na sala de verdade, sem conexão, com o cursor no começo, e o que o colega digita chegando como mensagem. */
const naSala = async () => {
  const sala = abrirSala('sala-do-teste');
  const e = montar([Escrita, SelecaoNaSala.configure({ sala }), Collaboration.configure({ document: sala.doc, field: 'doc' }), CollaborationCursor.configure({ provider: sala.provedor, user: { name: 'Marina', color: '#5f5b53' } })]);
  // o editor avisa que nasceu num tempo seguinte
  await new Promise((ok) => setTimeout(ok));
  e.commands.setContent({ type: 'doc', content: [trecho(TEXTO)] });
  e.commands.setTextSelection(1);
  const colega = new Y.Doc();
  Y.applyUpdate(colega, Y.encodeStateAsUpdate(sala.doc));
  /** Entrega a mensagem à sala e devolve a resposta dela. */
  const chega = (escrever: (mensagem: cod.Encoder) => void) => {
    const mensagem = cod.createEncoder();
    escrever(mensagem);
    const resposta = cod.createEncoder();
    sala.provedor.messageHandlers[0](resposta, dec.createDecoder(cod.toUint8Array(mensagem)), sala.provedor, false, 0);
    return cod.toUint8Array(resposta);
  };
  const colegaDigita = (texto: string, onde = 5) => {
    const antes = Y.encodeStateVector(colega);
    ((colega.getXmlFragment('doc').get(0) as Y.XmlElement).get(0) as Y.XmlText).insert(onde, texto);
    chega((m) => sinc.writeUpdate(m, Y.encodeStateAsUpdate(colega, antes)));
  };
  /** O cursor do colega anda para onde o da Marina está. */
  const colegaAnda = () => {
    const { anchor, head } = sala.provedor.awareness.getLocalState()!.cursor as { anchor: unknown; head: unknown };
    sala.provedor.awareness.states.set(7, { user: { name: 'Bia', color: '#5f5b53' }, cursor: { anchor, head } });
    sala.provedor.awareness.emit('change', [{ added: [7], updated: [], removed: [] }, 'teste']);
  };
  return { e, sala, colega, chega, colegaDigita, colegaAnda };
};
const cursorDoColega = (e: Editor) => e.view.dom.querySelector('.collaboration-cursor__caret');

describe('na sala, a mudança do colega não devolve o cursor que a tecla já moveu', () => {
  const noNavegador = (e: Editor) => e.view.posAtDOM(getSelection()!.focusNode!, getSelection()!.focusOffset);

  it('o texto do colega chega entre o End e o selectionchange', async () => {
    const { e, colegaDigita } = await naSala();
    selecionarNoNavegador(e, TEXTO.length, TEXTO.length);
    colegaDigita('zz');
    const fim = TEXTO.length + 2 + 1;
    expect(textos(e)).toEqual([`${TEXTO.slice(0, 5)}zz${TEXTO.slice(5)}`]);
    expect([e.state.selection.head, noNavegador(e)]).toEqual([fim, fim]);
  });

  it('o cursor do colega anda entre o End e o selectionchange', async () => {
    const { e, colegaAnda } = await naSala();
    // o redesenho que a montagem pediu sai antes
    await new Promise((ok) => setTimeout(ok));
    colegaAnda();
    // o y-prosemirror redesenha os cursores num tempo seguinte: a tecla anda nesse meio, e o `selectionchange` não chegou
    const segurar = (ev: Event) => ev.stopImmediatePropagation();
    window.addEventListener('selectionchange', segurar, true);
    selecionarNoNavegador(e, TEXTO.length, TEXTO.length);
    await vi.waitFor(() => expect(cursorDoColega(e)).not.toBeNull());
    window.removeEventListener('selectionchange', segurar, true);
    expect([e.state.selection.head, noNavegador(e)]).toEqual([TEXTO.length + 1, TEXTO.length + 1]);
  });
});

describe('na sala, a mudança do colega espera a composição', () => {
  const compor = (e: Editor, tipo: 'compositionstart' | 'compositionupdate' | 'compositionend') => e.view.dom.dispatchEvent(new CompositionEvent(tipo, { bubbles: true }));
  const vezSeguinte = () => new Promise((ok) => setTimeout(ok));
  afterEach(() => void vi.useRealTimers());

  it('o texto do colega entra depois da composição, na ordem, e o que se escreveu no meio já saiu', async () => {
    const { e, sala, colega, colegaDigita } = await naSala();
    const saiu = vi.fn((u: Uint8Array, origem: unknown) => origem !== sala.provedor && Y.applyUpdate(colega, u));
    sala.doc.on('update', saiu);
    compor(e, 'compositionstart');
    colegaDigita('zz');
    colegaDigita('w', 7);
    e.commands.insertContentAt(1, 'á');
    expect(textos(e)).toEqual([`á${TEXTO}`]);
    expect(saiu).toHaveBeenCalled();
    compor(e, 'compositionend');
    await vezSeguinte();
    expect(textos(e)).toEqual([`á${TEXTO.slice(0, 5)}zzw${TEXTO.slice(5)}`]);
    expect(sala.doc.getXmlFragment('doc').toString()).toBe(colega.getXmlFragment('doc').toString());
  });

  it('desfazer tira só o que se compôs, e o do colega fica', async () => {
    const { e, sala, colegaDigita } = await naSala();
    (yUndoPluginKey.getState(e.state) as { undoManager: Y.UndoManager }).undoManager.clear();
    compor(e, 'compositionstart');
    colegaDigita('zz');
    e.commands.insertContentAt(1, 'á');
    compor(e, 'compositionend');
    await vezSeguinte();
    e.commands.undo();
    expect(textos(e)).toEqual([`${TEXTO.slice(0, 5)}zz${TEXTO.slice(5)}`]);
    expect(sala.doc.getXmlFragment('doc').toString()).toContain('zz');
  });

  it('na composição emendada na outra, o que esperou entra entre as duas, e o que vem depois espera a nova', async () => {
    const { e, colegaDigita } = await naSala();
    compor(e, 'compositionstart');
    colegaDigita('zz');
    compor(e, 'compositionend');
    expect(textos(e)).toEqual([TEXTO]);
    compor(e, 'compositionstart');
    const comZz = `${TEXTO.slice(0, 5)}zz${TEXTO.slice(5)}`;
    expect(textos(e)).toEqual([comZz]);
    colegaDigita('w');
    await vezSeguinte();
    expect(textos(e)).toEqual([comZz]);
  });

  it('a composição que não para solta o texto do colega no teto, e volta a segurar', async () => {
    const { e, colegaDigita } = await naSala();
    vi.useFakeTimers();
    compor(e, 'compositionstart');
    colegaDigita('zz');
    for (let ms = 1000; ms < COMPOSICAO_MAXIMA_MS; ms += 1000) {
      vi.advanceTimersByTime(1000);
      compor(e, 'compositionupdate');
    }
    expect(textos(e)).toEqual([TEXTO]);
    vi.advanceTimersByTime(1000);
    const comZz = textos(e);
    expect(comZz[0]).toContain('zz');
    compor(e, 'compositionupdate');
    colegaDigita('w');
    expect(textos(e)).toEqual(comZz);
  });

  it('o que esperou entra num redesenho só, como mudança de fora', async () => {
    const { e, sala, colega, colegaDigita } = await naSala();
    const saiu = vi.fn();
    const redesenhos = vi.fn();
    compor(e, 'compositionstart');
    for (let i = 0; i < 200; i++) colegaDigita('z');
    sala.doc.on('update', (_u: Uint8Array, origem: unknown) => origem !== sala.provedor && saiu());
    e.on('transaction', ({ transaction }) => transaction.docChanged && redesenhos((transaction.getMeta(ySyncPluginKey) as { isChangeOrigin: boolean }).isChangeOrigin));
    compor(e, 'compositionend');
    await vezSeguinte();
    expect(textos(e)[0]).toContain('z'.repeat(200));
    expect(redesenhos.mock.calls).toEqual([[true]]);
    expect(saiu).not.toHaveBeenCalled();
    expect(sala.doc.getXmlFragment('doc').toString()).toBe(colega.getXmlFragment('doc').toString());
  });

  it('a composição que não termina solta o texto do colega quando para', async () => {
    const { e, colegaDigita } = await naSala();
    vi.useFakeTimers();
    compor(e, 'compositionstart');
    colegaDigita('zz');
    vi.advanceTimersByTime(COMPOSICAO_PARADA_MS - 1);
    compor(e, 'compositionupdate');
    vi.advanceTimersByTime(COMPOSICAO_PARADA_MS - 1);
    expect(textos(e)).toEqual([TEXTO]);
    vi.advanceTimersByTime(1);
    expect(textos(e)[0]).toContain('zz');
    colegaDigita('w');
    expect(textos(e)[0]).toContain('w');
  });

  it('entregar o que espera, para gravar, não solta a composição: o que vem depois ainda espera, até o prazo', async () => {
    const { e, sala, colegaDigita } = await naSala();
    vi.useFakeTimers();
    compor(e, 'compositionstart');
    sala.entregar();
    colegaDigita('zz');
    expect(textos(e)).toEqual([TEXTO]);
    sala.entregar();
    const comZz = `${TEXTO.slice(0, 5)}zz${TEXTO.slice(5)}`;
    expect(textos(e)).toEqual([comZz]);
    colegaDigita('w');
    expect(textos(e)).toEqual([comZz]);
    vi.advanceTimersByTime(COMPOSICAO_PARADA_MS);
    expect(textos(e)[0]).toContain('w');
  });

  it('a mensagem corrompida não leva junto as que esperavam com ela', async () => {
    const { e, sala, chega, colegaDigita } = await naSala();
    const erro = vi.spyOn(console, 'error').mockImplementation(() => {});
    compor(e, 'compositionstart');
    colegaDigita('zz');
    chega((m) => sinc.writeUpdate(m, new Uint8Array([1, 9, 200])));
    colegaDigita('w', 7);
    sala.segurar(false);
    expect(textos(e)).toEqual([`${TEXTO.slice(0, 5)}zzw${TEXTO.slice(5)}`]);
    expect(erro).toHaveBeenCalledOnce();
    erro.mockRestore();
  });

  it('com o editor fechado no meio da composição, o texto do colega entra no documento', async () => {
    const { e, sala, colegaDigita } = await naSala();
    compor(e, 'compositionstart');
    colegaDigita('zz');
    e.destroy();
    expect(sala.doc.getXmlFragment('doc').toString()).toContain('zz');
    colegaDigita('w');
    expect(sala.doc.getXmlFragment('doc').toString()).toContain('w');
    await vezSeguinte();
  });

  it('a conexão que volta no meio da composição sincroniza os dois lados', async () => {
    const { e, sala, colega, chega, colegaDigita } = await naSala();
    compor(e, 'compositionstart');
    colegaDigita('zz');
    e.commands.insertContentAt(1, 'á');
    const resposta = chega((m) => sinc.writeSyncStep1(m, colega));
    sinc.readSyncMessage(dec.createDecoder(resposta.slice(1)), cod.createEncoder(), colega, 'teste');
    expect(colega.getXmlFragment('doc').toString()).toContain('á');
    chega((m) => sinc.writeSyncStep2(m, colega, Y.encodeStateVector(sala.doc)));
    expect(textos(e)[0]).toContain('zz');
    compor(e, 'compositionend');
    await vezSeguinte();
    expect(textos(e)).toEqual([`á${TEXTO.slice(0, 5)}zz${TEXTO.slice(5)}`]);
  });

  it('o texto que chega no meio da composição não lê a seleção do navegador', async () => {
    const { e, sala, colega, chega } = await naSala();
    compor(e, 'compositionstart');
    selecionarNoNavegador(e, TEXTO.length, TEXTO.length);
    chega((m) => sinc.writeSyncStep2(m, colega, Y.encodeStateVector(sala.doc)));
    expect(e.state.selection.head).toBe(1);
  });

  it('o cursor do colega só anda na tela depois da composição', async () => {
    const { e, colegaAnda } = await naSala();
    await vezSeguinte();
    compor(e, 'compositionstart');
    colegaAnda();
    await vezSeguinte();
    expect(cursorDoColega(e)).toBeNull();
    compor(e, 'compositionend');
    await vezSeguinte();
    expect(cursorDoColega(e)).not.toBeNull();
  });
});
