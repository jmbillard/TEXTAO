/* Duas pessoas no mesmo trecho ainda vazio, com a sala fora do ar (#649): cada uma escreve no seu editor, as duas voltam e
   seguem escrevendo antes de a mudança da outra chegar. O editor, a sala (`abrirSala`) e o desfazer são os de verdade; a
   rede é uma fila que o teste entrega quando quer. */
import { afterEach, describe, expect, it } from 'vitest';
import { Editor } from '@tiptap/core';
import Collaboration from '@tiptap/extension-collaboration';
import * as Y from 'yjs';
import { yUndoPluginKey } from 'y-prosemirror';
import { abrirSala, type Sala } from '../src/dados/colaboracao';
import { Escrita } from '../src/editor/escrita';
import { extensoesDoRoteiro } from '../src/editor/extensoes';

// o jsdom não mede o texto, e o editor pede a medida para rolar até o cursor
Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
Range.prototype.getBoundingClientRect = () => new DOMRect();

interface Aba {
  sala: Sala;
  editor: Editor;
  /** o que esta aba mudou e ainda não saiu dela */
  porMandar: Uint8Array[];
}
const abas: Aba[] = [];
afterEach(() => {
  for (const { sala, editor } of abas.splice(0)) {
    editor.destroy();
    sala.provedor.destroy();
    sala.doc.destroy();
  }
  document.body.replaceChildren();
});

const DA_REDE = 'rede';
/** @param autor o número da aba no documento: quem tem o menor fica à esquerda quando as duas escrevem no mesmo ponto */
function abrir(autor: number): Aba {
  const sala = abrirSala('mesmo-trecho');
  sala.doc.clientID = sala.provedor.awareness.clientID = autor;
  sala.provedor.awareness.setLocalState({});
  const element = document.body.appendChild(document.createElement('div'));
  const editor = new Editor({ element, extensions: [...extensoesDoRoteiro(), Escrita, Collaboration.configure({ document: sala.doc, field: 'doc' })] });
  const aba: Aba = { sala, editor, porMandar: [] };
  sala.doc.on('update', (u: Uint8Array, origem: unknown) => origem !== DA_REDE && void aba.porMandar.push(u));
  abas.push(aba);
  return aba;
}
/** Entrega tudo o que as abas têm por mandar, até ninguém ter mais nada. */
function entregarTudo() {
  while (abas.some((a) => a.porMandar.length)) {
    const saindo = abas.map((a) => a.porMandar.splice(0));
    saindo.forEach((mudancas, i) => abas.forEach((para, j) => i !== j && mudancas.forEach((m) => Y.applyUpdate(para.sala.doc, m, DA_REDE))));
  }
}
/** A conexão volta: cada uma recebe da sala o que a outra escreveu sem ela. O que mudar daqui para a frente fica na fila. */
function voltar() {
  const estados = abas.map((a) => (a.porMandar.splice(0), Y.encodeStateAsUpdate(a.sala.doc)));
  estados.forEach((e, i) => abas.forEach((para, j) => i !== j && Y.applyUpdate(para.sala.doc, e, DA_REDE)));
}
const teclar = ({ editor }: Aba, texto: string) => [...texto].forEach((l) => editor.view.dispatch(editor.state.tr.insertText(l)));
const enter = ({ editor }: Aba) => editor.commands.splitBlock();
const desfazerDe = ({ editor }: Aba) => (yUndoPluginKey.getState(editor.state) as { undoManager: Y.UndoManager }).undoManager;
const textos = ({ editor }: Aba) => {
  const t: string[] = [];
  editor.state.doc.forEach((no) => void t.push(no.textContent));
  return t;
};
const letras = (texto: string) => [...texto].sort().join('');

/** A Marina escreve "ABERTURA" e dá Enter: o trecho 1 é o vazio, com o cursor das duas nele. */
function comTrechoVazio(daMarina = 1, daBia = 2) {
  const marina = abrir(daMarina);
  marina.editor.commands.setContent('<p>ABERTURA</p><p></p>');
  // preencher não é uma edição, como na folha: o desfazer começa depois
  desfazerDe(marina).clear();
  const bia = abrir(daBia);
  entregarTudo();
  for (const a of [marina, bia]) a.editor.commands.setTextSelection(a.editor.state.doc.content.size - 1);
  return { marina, bia };
}

describe('duas pessoas no mesmo trecho vazio, com o servidor fora do ar', () => {
  it.each([[1, 2], [2, 1]])('nenhuma letra se repete nem se perde (abas %i e %i)', (a, b) => {
    const { marina, bia } = comTrechoVazio(a, b);
    teclar(marina, 'mno');
    teclar(bia, 'xyz');
    voltar();
    teclar(marina, 'pq');
    teclar(bia, 'uv');
    entregarTudo();
    expect(textos(marina)).toEqual(textos(bia));
    expect(textos(marina)[0]).toBe('ABERTURA');
    expect(letras(textos(marina)[1])).toBe(letras('mnopqxyzuv'));
  });

  it('o desfazer de cada pessoa tira só as letras dela', () => {
    const { marina, bia } = comTrechoVazio();
    teclar(marina, 'mno');
    teclar(bia, 'xyz');
    voltar();
    entregarTudo();
    marina.editor.commands.undo();
    entregarTudo();
    expect([textos(marina), textos(bia)]).toEqual([['ABERTURA', 'xyz'], ['ABERTURA', 'xyz']]);
    marina.editor.commands.redo();
    bia.editor.commands.undo();
    entregarTudo();
    expect([textos(marina), textos(bia)]).toEqual([['ABERTURA', 'mno'], ['ABERTURA', 'mno']]);
  });

  it('o Enter que abriu o trecho vazio se desfaz e se refaz num passo só', () => {
    const { marina, bia } = comTrechoVazio();
    marina.editor.commands.setTextSelection(1 + 'ABERTURA'.length);
    enter(marina);
    entregarTudo();
    expect(textos(bia)).toEqual(['ABERTURA', '', '']);
    marina.editor.commands.undo();
    entregarTudo();
    expect([textos(marina), textos(bia)]).toEqual([['ABERTURA', ''], ['ABERTURA', '']]);
    marina.editor.commands.redo();
    entregarTudo();
    expect([textos(marina), textos(bia)]).toEqual([['ABERTURA', '', ''], ['ABERTURA', '', '']]);
  });

  it.each([
    ['depois de um Enter', (a: Aba) => enter(a)],
    ['que tinha texto e foi apagado', (a: Aba) => (teclar(a, 'k'), a.editor.commands.deleteRange({ from: a.editor.state.selection.from - 1, to: a.editor.state.selection.from }))],
    ['refeito depois de desfeito', (a: Aba) => (enter(a), a.editor.commands.undo(), a.editor.commands.redo())],
  ])('também no trecho vazio %s', (_nome, abrirOTrecho) => {
    const { marina, bia } = comTrechoVazio();
    abrirOTrecho(marina);
    entregarTudo();
    for (const a of [marina, bia]) a.editor.commands.setTextSelection(a.editor.state.doc.content.size - 1);
    teclar(marina, 'mno');
    teclar(bia, 'xyz');
    voltar();
    teclar(marina, 'pq');
    teclar(bia, 'uv');
    entregarTudo();
    expect(textos(marina)).toEqual(textos(bia));
    expect(letras(textos(marina).at(-1)!)).toBe(letras('mnopqxyzuv'));
  });
});
