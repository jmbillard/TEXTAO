/* A Descrição do card (#253): o editor enxuto da escrita, em markdown. O markdown vai e volta igual; o que a Descrição
   não tem (o título, a citação) vira parágrafo; os atalhos do markdown valem enquanto se digita; colar um link vira
   link; o resumo é a primeira linha, sem o markdown. Textos e endereços inventados. */
import { Editor } from '@tiptap/core';
import { afterEach, describe, expect, it } from 'vitest';
import { docParaMarkdown, extensoesDaDescricao, markdownParaDoc, primeiraLinha } from '../src/editor/descricao';
import { descricaoEmBranco, descricaoOuNada } from '../src/modelo/descricaoEmBranco';
import { linhaDoTempoDoCard } from '../src/modelo/linhaDoTempo';

const vaiEVolta = (md: string) => docParaMarkdown(markdownParaDoc(md));

describe('o markdown da Descrição', () => {
  it('negrito, itálico, código, link e as duas listas vão e voltam iguais', () => {
    const md = ['Atenção ao **logo novo** e ao _fundo_, código `A12`.', '', '- usar a versão clara', '- ver o [guia](https://exemplo.com/guia)', '', '1. primeiro', '2. segundo'].join('\n');
    expect(vaiEVolta(md)).toBe(md);
  });

  it('o que a Descrição não tem vira parágrafo; o link que não é http não vira link (fica o texto)', () => {
    expect(vaiEVolta('# Título\n\n> citado')).toBe('Título\n\ncitado');
    expect(JSON.stringify(markdownParaDoc('[clique](javascript:alert(1))'))).not.toContain('"link"');
    expect(vaiEVolta('')).toBe('');
    // o espaço no fim da linha sai
    expect(vaiEVolta('o **logo** \n\n- um ')).toBe('o **logo**\n\n- um');
  });

  it('a primeira linha, sem o markdown, é o resumo', () => {
    expect(primeiraLinha('**Logo** novo no _fim_\n\n- um')).toBe('Logo novo no fim');
    expect(primeiraLinha('- item da lista')).toBe('item da lista');
    expect(primeiraLinha('')).toBe('');
  });
});

describe('a Descrição em branco', () => {
  it('vazia, só espaços, só a quebra ou só o marcador de lista vazio contam como sem descrição', () => {
    for (const md of ['', '   ', '\n\n', '\u00a0', '&nbsp;', '-', '- ', '1.', '-\n-', '****', '\\']) expect(descricaoEmBranco(md), JSON.stringify(md)).toBe(true);
    expect(descricaoEmBranco(null)).toBe(true);
  });
  it('o que o editor guarda de um campo em branco conta como em branco', () => {
    for (const md of ['', '   ', '- ', '1. ', '\n\n\n', '**  **']) expect(descricaoEmBranco(docParaMarkdown(markdownParaDoc(md))), JSON.stringify(md)).toBe(true);
  });
  it('descricaoOuNada: a em branco vira vazia; a escrita fica como está', () => {
    expect(descricaoOuNada('- ')).toBe('');
    expect(descricaoOuNada(undefined)).toBe('');
    expect(descricaoOuNada('- usar a versão clara')).toBe('- usar a versão clara');
  });
  it('qualquer letra conta como descrição', () => {
    for (const md of ['a', '1', '**logo**', '- usar a versão clara', '1. primeiro', '[guia](https://exemplo.com/guia)', '`A12`']) expect(descricaoEmBranco(md), md).toBe(false);
  });
});

describe('o editor da Descrição', () => {
  let editor: Editor | null = null;
  afterEach(() => {
    editor?.destroy();
    editor = null;
  });
  const novo = (md = '') => (editor = new Editor({ extensions: extensoesDaDescricao(), content: markdownParaDoc(md) }));
  /** Digita como o teclado: letra a letra, pelo handleTextInput (onde moram os atalhos do markdown). */
  const digitar = (e: Editor, texto: string) => {
    for (const letra of texto) {
      const { from, to } = e.state.selection;
      const tratou = e.view.someProp('handleTextInput', (f) => f(e.view, from, to, letra, () => e.state.tr.insertText(letra, from, to)));
      if (!tratou) e.view.dispatch(e.state.tr.insertText(letra, from, to));
    }
  };

  it('os atalhos do markdown enquanto se digita: "- ", "1. ", **negrito**, `código` e [texto](url)', () => {
    const e = novo();
    digitar(e, '- um');
    expect(docParaMarkdown(e.getJSON())).toBe('- um');
    e.commands.setContent(markdownParaDoc(''));
    digitar(e, '1. primeiro');
    expect(docParaMarkdown(e.getJSON())).toBe('1. primeiro');
    e.commands.setContent(markdownParaDoc(''));
    digitar(e, 'o **logo** com `A12` e o [guia](https://exemplo.com/guia) ');
    expect(docParaMarkdown(e.getJSON())).toBe('o **logo** com `A12` e o [guia](https://exemplo.com/guia)');
  });

  it('colar um endereço vira link; por cima do selecionado, o selecionado ganha o link', () => {
    const e = novo('ver o guia');
    const colar = (texto: string) => {
      const dados = { getData: (t: string) => (t === 'text/plain' ? texto : '') };
      return e.view.someProp('handlePaste', (f) => f(e.view, { clipboardData: dados } as unknown as ClipboardEvent, e.state.doc.slice(0, 0)));
    };
    e.commands.setTextSelection({ from: 7, to: 11 });
    expect(colar('https://exemplo.com/guia')).toBe(true);
    expect(docParaMarkdown(e.getJSON())).toBe('ver o [guia](https://exemplo.com/guia)');
    e.commands.setTextSelection(e.state.doc.content.size - 1);
    e.commands.insertContent(' ');
    expect(colar('https://exemplo.com/outro')).toBe(true);
    expect(docParaMarkdown(e.getJSON())).toBe('ver o [guia](https://exemplo.com/guia) <https://exemplo.com/outro>');
  });
});

describe('a Descrição na linha do tempo do card', () => {
  it('"editou a descrição", sem o texto', () => {
    const itens = linhaDoTempoDoCard([{ tipo: 'campo', campo: 'descricao', antes: '', depois: '**Logo** novo', quem: 'Edu Lopes', quando: '2026-11-29T15:00:00.000Z', origem: 'PROMeiro' }]);
    expect(itens.map((i) => i.texto)).toEqual(['Edu Lopes editou a descrição']);
  });
});
