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
import { SelecaoNaSala } from '../src/editor/selecaoEmDia';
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

describe('na sala, a mudança do colega não devolve o cursor que a tecla já moveu', () => {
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
    const colegaDigita = (texto: string) => {
      const antes = Y.encodeStateVector(colega);
      ((colega.getXmlFragment('doc').get(0) as Y.XmlElement).get(0) as Y.XmlText).insert(5, texto);
      const mensagem = cod.createEncoder();
      sinc.writeUpdate(mensagem, Y.encodeStateAsUpdate(colega, antes));
      sala.provedor.messageHandlers[0](cod.createEncoder(), dec.createDecoder(cod.toUint8Array(mensagem)), sala.provedor, false, 0);
    };
    return { e, sala, colegaDigita };
  };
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
    const { e, sala } = await naSala();
    // o redesenho que a montagem pediu sai antes
    await new Promise((ok) => setTimeout(ok));
    const { anchor, head } = sala.provedor.awareness.getLocalState()!.cursor as { anchor: unknown; head: unknown };
    sala.provedor.awareness.states.set(7, { user: { name: 'Bia', color: '#5f5b53' }, cursor: { anchor, head } });
    sala.provedor.awareness.emit('change', [{ added: [7], updated: [], removed: [] }, 'teste']);
    // o y-prosemirror redesenha os cursores num tempo seguinte: a tecla anda nesse meio, e o `selectionchange` não chegou
    const segurar = (ev: Event) => ev.stopImmediatePropagation();
    window.addEventListener('selectionchange', segurar, true);
    selecionarNoNavegador(e, TEXTO.length, TEXTO.length);
    await vi.waitFor(() => expect(e.view.dom.querySelector('.collaboration-cursor__caret')).not.toBeNull());
    window.removeEventListener('selectionchange', segurar, true);
    expect([e.state.selection.head, noNavegador(e)]).toEqual([TEXTO.length + 1, TEXTO.length + 1]);
  });
});
