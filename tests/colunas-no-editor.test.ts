import { afterEach, describe, expect, it } from 'vitest';
import { Editor } from '@tiptap/core';
import { extensoesDoRoteiro } from '../src/editor/extensoes';
import { Escrita, definirTipo } from '../src/editor/escrita';
import { Colunas, criarArteDoAudio, escreverNoOutroLado, moverParaAOutraColuna, mudarVisao, NO_OUTRO_LADO, novaDivisao, visaoDe } from '../src/editor/colunas';

/* As colunas da folha (#193): uma visão do mesmo documento. Na tela, cada trecho ganha a coluna e a linha da grade
   (a regra `gradeDasColunas`); o documento continua o mesmo, e o que se escreve nas colunas é o texto. Inventado. */

let editor: Editor | null = null;
afterEach(() => {
  editor?.destroy();
  editor = null;
});

const p = (texto: string, tipo: string) => ({ type: 'paragraph', attrs: { tipo, confirmado: true }, content: [{ type: 'text', text: texto }] });
const DOC = [p('Galpão da final', 'locacao'), p('Abre no fogo.', 'edicao'), p('NESTE SÁBADO.', 'locucao'), p('OITO CHURRASQUEIROS.', 'locucao')];
const montar = (inicial?: 'texto' | 'colunas', content = DOC) => {
  editor = new Editor({
    extensions: [...extensoesDoRoteiro(), Escrita, inicial ? Colunas.configure({ inicial }) : Colunas],
    content: { type: 'doc', content },
  });
  return editor;
};
/** Cada filho da raiz do editor: o trecho com a coluna e a linha, ou a célula vazia. */
const grade = (e: Editor) =>
  [...e.view.dom.children].map((el) => {
    const h = el as HTMLElement;
    return h.tagName === 'P' ? `${h.dataset.coluna} ${h.style.gridRow} · ${h.textContent}` : `vazia ${h.dataset.coluna} ${h.style.gridRow}`;
  });

describe('as colunas na folha (#193)', () => {
  it('no texto não há grade; nas colunas, cada trecho no lugar dele, sem mexer no documento', () => {
    const e = montar();
    const antes = JSON.stringify(e.getJSON());
    expect(e.view.dom.getAttribute('data-visao')).toBe('texto');
    expect(e.view.dom.querySelector('[data-coluna]')).toBeNull();
    mudarVisao(e, 'colunas');
    expect(visaoDe(e)).toBe('colunas');
    expect(e.view.dom.getAttribute('data-visao')).toBe('colunas');
    expect(grade(e)).toEqual(['linha 1 / span 1 · Galpão da final', 'video 2 / span 2 · Abre no fogo.', 'audio 2 / span 1 · NESTE SÁBADO.', 'audio 3 / span 1 · OITO CHURRASQUEIROS.']);
    expect(JSON.stringify(e.getJSON())).toBe(antes);
    mudarVisao(e, 'texto');
    expect(e.view.dom.querySelector('[data-coluna]')).toBeNull();
  });

  it('a folha pode abrir já nas colunas (o envio lido pela Pauta, #197), e volta ao texto como sempre', () => {
    const e = montar('colunas');
    expect(visaoDe(e)).toBe('colunas');
    expect(e.view.dom.getAttribute('data-visao')).toBe('colunas');
    expect(grade(e)[1]).toBe('video 2 / span 2 · Abre no fogo.');
    mudarVisao(e, 'texto');
    expect(e.view.dom.querySelector('[data-coluna]')).toBeNull();
  });

  it('escrever nas colunas é escrever no texto; o trecho que troca de tipo troca de coluna', () => {
    const e = montar();
    mudarVisao(e, 'colunas');
    e.chain().setTextSelection(e.state.doc.content.size - 1).insertContent(' NA BRASA.').run();
    expect(e.getJSON().content?.at(-1)?.content?.[0].text).toBe('OITO CHURRASQUEIROS. NA BRASA.');
    // o último trecho vira arte: abre um grupo novo, no vídeo, e o áudio do grupo fica vazio
    let pos = 0;
    e.state.doc.forEach((_, at) => (pos = at));
    definirTipo(e, pos, 'arte');
    expect(grade(e)).toEqual([
      'linha 1 / span 1 · Galpão da final',
      'video 2 / span 1 · Abre no fogo.',
      'audio 2 / span 1 · NESTE SÁBADO.',
      'video 3 / span 1 · OITO CHURRASQUEIROS. NA BRASA.',
      'vazia audio 3 / span 1',
    ]);
  });
});

/* #460: as divisões, a célula vazia, o menu cruzado e o TC da sonora no vídeo. */

/** A posição do começo do texto do trecho que tem `texto`. */
const ondeEstaOTexto = (e: Editor, texto: string) => {
  let achado = -1;
  e.state.doc.forEach((no, pos) => {
    if (achado < 0 && no.textContent.includes(texto)) achado = pos + 1 + no.textContent.indexOf(texto);
  });
  return achado;
};
const resumo = (e: Editor) => (e.getJSON().content ?? []).map((n) => `${n.attrs?.divisao ? '| ' : ''}${n.attrs?.tipo}${n.attrs?.confirmado ? '' : '?'} ${n.content?.[0]?.text ?? ''}`.trim());

describe('as divisões e o menu cruzado das colunas (#460)', () => {
  it('a "Nova divisão aqui" faz o vídeo e o áudio começarem juntos no trecho do cursor, e fica no documento', () => {
    const e = montar('colunas');
    e.commands.setTextSelection(ondeEstaOTexto(e, 'OITO'));
    expect(novaDivisao(e)).toBe(true);
    expect(resumo(e)).toEqual(['locacao Galpão da final', 'edicao Abre no fogo.', 'locucao NESTE SÁBADO.', '| locucao OITO CHURRASQUEIROS.']);
    expect(grade(e)).toEqual([
      'linha 1 / span 1 · Galpão da final',
      'video 2 / span 1 · Abre no fogo.',
      'audio 2 / span 1 · NESTE SÁBADO.',
      'audio 3 / span 1 · OITO CHURRASQUEIROS.',
      'vazia video 3 / span 1',
    ]);
    // no meio do trecho, ele se parte antes; o Ctrl+Shift+Enter é o mesmo comando
    e.commands.setTextSelection(ondeEstaOTexto(e, 'SÁBADO'));
    e.view.someProp('handleKeyDown', (f) => f(e.view, new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, shiftKey: true })));
    expect(resumo(e)).toEqual(['locacao Galpão da final', 'edicao Abre no fogo.', 'locucao NESTE', '| locucao SÁBADO.', '| locucao OITO CHURRASQUEIROS.']);
  });

  it('o Enter nas colunas desce a linha dentro da célula, no mesmo tipo', () => {
    const e = montar('colunas');
    e.commands.setTextSelection(ondeEstaOTexto(e, 'fogo.') + 'fogo.'.length);
    e.view.someProp('handleKeyDown', (f) => f(e.view, new KeyboardEvent('keydown', { key: 'Enter' })));
    e.commands.insertContent('plano fechado');
    expect(resumo(e)[2]).toBe('edicao plano fechado');
    expect(grade(e)[2]).toBe('video 3 / span 1 · plano fechado');
  });

  it('"No vídeo desta linha" cria do outro lado, na mesma altura; o Timecode já vem com a ficha', () => {
    const e = montar('colunas');
    e.commands.setTextSelection(ondeEstaOTexto(e, 'OITO'));
    escreverNoOutroLado(e, NO_OUTRO_LADO.video.find((o) => o.id === 'timecode')!);
    expect(resumo(e)).toEqual(['locacao Galpão da final', 'edicao Abre no fogo.', 'locucao NESTE SÁBADO.', '| edicao 00:00:00:00', 'locucao OITO CHURRASQUEIROS.']);
    expect(grade(e).slice(3)).toEqual(['video 3 / span 1 · 00:00:00:00', 'audio 3 / span 1 · OITO CHURRASQUEIROS.']);
  });

  it('"Criar arte com este texto": a arte no vídeo, na altura do áudio, e o áudio fica igual', () => {
    const e = montar('colunas');
    const de = ondeEstaOTexto(e, 'OITO');
    e.commands.setTextSelection({ from: de, to: de + 'OITO CHURRASQUEIROS'.length });
    expect(criarArteDoAudio(e)).toBe(true);
    expect(resumo(e).slice(3)).toEqual(['| arte OITO CHURRASQUEIROS', 'locucao OITO CHURRASQUEIROS.']);
  });

  it('"Mover para o vídeo" leva o trecho inteiro para a outra coluna, na mesma altura', () => {
    const e = montar('colunas');
    e.commands.setTextSelection(ondeEstaOTexto(e, 'OITO'));
    expect(moverParaAOutraColuna(e)).toBe(true);
    expect(resumo(e)).toEqual(['locacao Galpão da final', 'edicao Abre no fogo.', 'locucao NESTE SÁBADO.', '| edicao? OITO CHURRASQUEIROS.']);
    // o cursor sai: o tipo fica confirmado, na coluna
    e.commands.setTextSelection(2);
    expect(resumo(e)[3]).toBe('| edicao OITO CHURRASQUEIROS.');
  });

  it('a célula vazia aceita o clique: o trecho nasce nela, fica na coluna dela, e some se nada for escrito', () => {
    const e = montar('colunas', [p('Abre no fogo.', 'edicao')]);
    const celula = () => e.view.dom.querySelector<HTMLElement>('.celula-vazia[data-coluna="audio"]')!;
    celula().dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }));
    expect(resumo(e)).toEqual(['edicao Abre no fogo.', 'locucao?']);
    e.commands.setTextSelection(2);
    expect(resumo(e)).toEqual(['edicao Abre no fogo.']);
    // de novo, agora escrevendo: "plano fechado" pareceria vídeo, mas fica no áudio
    celula().dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }));
    e.commands.insertContent('o locutor fala');
    expect(resumo(e)[1]).toBe('locucao? o locutor fala');
    e.commands.setTextSelection(2);
    expect(resumo(e)[1]).toBe('locucao o locutor fala');
  });

  it('o TC da sonora aparece no vídeo da mesma linha, inteiro', () => {
    const e = montar('colunas', [p('Valdecy na mesa', 'edicao'), p('(Cap.77/bl03) 03.59 Valdecy: nosso banco de dados.', 'sonora')]);
    const tc = e.view.dom.querySelector<HTMLElement>('.tc-no-video')!;
    expect(tc.dataset.coluna).toBe('video');
    expect(tc.style.gridRow).toBe('1 / span 1');
    expect(tc.querySelector('.ficha-do-texto')?.textContent).toBe('00:03:59:00');
    expect(tc.querySelector('small')?.textContent).toBe('Cap.77/bl03');
  });
});
