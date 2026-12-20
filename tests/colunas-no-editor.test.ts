import { afterEach, describe, expect, it } from 'vitest';
import { Editor } from '@tiptap/core';
import History from '@tiptap/extension-history';
import { redoDepth, undoDepth } from '@tiptap/pm/history';
import { extensoesDoRoteiro, listarMarcas, marcarArte } from '../src/editor/extensoes';
import { Escrita, definirTipo } from '../src/editor/escrita';
import { Colunas, criarArteDoAudio, escreverNoOutroLado, moverParaAOutraColuna, mudarVisao, NO_OUTRO_LADO, novaDivisao, pareceLetreiro, selecaoNoAudio, visaoDe } from '../src/editor/colunas';
import { SelecaoDaColuna } from '../src/editor/selecaoDaColuna';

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
const resumo = (e: Editor) =>
  (e.getJSON().content ?? []).map((n) => `${n.attrs?.divisao ? '| ' : ''}${n.attrs?.tipo}${n.attrs?.confirmado ? '' : '?'}${n.attrs?.degrau ? ` +${n.attrs.degrau}` : ''} ${n.content?.[0]?.text ?? ''}`.trim());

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

  // P11 (teste de uso): a linha nova leva o tipo da de cima como palpite, na mesma coluna
  it('o Enter nas colunas desce a linha dentro da célula, no mesmo tipo (em palpite)', () => {
    const e = montar('colunas');
    e.commands.setTextSelection(ondeEstaOTexto(e, 'fogo.') + 'fogo.'.length);
    e.view.someProp('handleKeyDown', (f) => f(e.view, new KeyboardEvent('keydown', { key: 'Enter' })));
    e.commands.insertContent('plano fechado');
    expect(resumo(e)[2]).toBe('edicao? plano fechado');
    expect(grade(e)[2]).toBe('video 3 / span 1 · plano fechado');
  });

  it('"No vídeo desta linha" cria do outro lado, na mesma altura e sem partir a divisão, ligado à origem', () => {
    const e = montar('colunas');
    e.commands.setTextSelection(ondeEstaOTexto(e, 'OITO'));
    escreverNoOutroLado(e, NO_OUTRO_LADO.video.find((o) => o.id === 'timecode')!);
    expect(resumo(e)).toEqual(['locacao Galpão da final', 'edicao Abre no fogo.', 'edicao 00:00:00:00', 'locucao NESTE SÁBADO.', 'locucao OITO CHURRASQUEIROS.']);
    expect(grade(e).slice(1)).toEqual(['video 2 / span 1 · Abre no fogo.', 'video 3 / span 1 · 00:00:00:00', 'audio 2 / span 1 · NESTE SÁBADO.', 'audio 3 / span 1 · OITO CHURRASQUEIROS.']);
    // o vínculo: o elo no fim da origem, e o trecho criado com o mesmo par
    const elo = e.view.dom.querySelector<HTMLElement>('.marca-do-elo')!;
    expect(elo.closest('p')?.textContent).toBe('OITO CHURRASQUEIROS.');
    expect(elo.getAttribute('aria-label')).toBe('Ligado à edição na coluna do vídeo');
    expect(e.view.dom.querySelector(`p[data-par="${elo.dataset.par}"]`)?.textContent).toBe('00:00:00:00');
    // o clique no elo leva ao trecho criado
    e.commands.setTextSelection(2);
    elo.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }));
    expect(e.state.selection.$from.parent.textContent).toBe('00:00:00:00');
  });

  it('o trecho criado na altura de um vídeo que já existe entra embaixo dele, e o de baixo guarda a altura', () => {
    const e = montar('colunas', [p('Abre no fogo.', 'edicao'), p('NESTE SÁBADO.', 'locucao'), p('OITO CHURRASQUEIROS.', 'locucao'), p('NA BRASA.', 'locucao')]);
    e.commands.setTextSelection(ondeEstaOTexto(e, 'NA BRASA'));
    escreverNoOutroLado(e, NO_OUTRO_LADO.video.find((o) => o.id === 'arte')!);
    e.commands.insertContent('LETREIRO');
    // a arte pula uma altura (o degrau) para começar ao lado de "NA BRASA."
    expect(resumo(e)).toEqual(['edicao Abre no fogo.', 'arte +1 LETREIRO', 'locucao NESTE SÁBADO.', 'locucao OITO CHURRASQUEIROS.', 'locucao NA BRASA.']);
    expect(grade(e).slice(0, 2)).toEqual(['video 1 / span 2 · Abre no fogo.', 'video 3 / span 1 · LETREIRO']);
    // agora na altura de "OITO": entra entre os dois, e a arte de baixo continua ao lado de "NA BRASA."
    e.commands.setTextSelection(ondeEstaOTexto(e, 'OITO'));
    escreverNoOutroLado(e, NO_OUTRO_LADO.video.find((o) => o.id === 'producao')!);
    e.commands.insertContent('Fumaça');
    expect(resumo(e).slice(0, 3)).toEqual(['edicao Abre no fogo.', 'producao Fumaça', 'arte LETREIRO']);
    expect(grade(e).slice(0, 3)).toEqual(['video 1 / span 1 · Abre no fogo.', 'video 2 / span 1 · Fumaça', 'video 3 / span 1 · LETREIRO']);
  });

  it('"Criar arte com este texto": a arte no vídeo, na altura do áudio, e o áudio fica igual', () => {
    const e = montar('colunas');
    const de = ondeEstaOTexto(e, 'OITO');
    e.commands.setTextSelection({ from: de, to: de + 'OITO CHURRASQUEIROS'.length });
    expect(criarArteDoAudio(e)).toBe(true);
    expect(resumo(e).slice(1)).toEqual(['edicao Abre no fogo.', 'arte OITO CHURRASQUEIROS', 'locucao NESTE SÁBADO.', 'locucao OITO CHURRASQUEIROS.']);
    expect(grade(e)[2]).toBe('video 3 / span 1 · OITO CHURRASQUEIROS');
    // a arte criada assim não leva o elo (o texto já é o par)
    expect(e.view.dom.querySelector('.marca-do-elo')).toBeNull();
  });

  it('P35 (teste de uso, 20/12/2026): o Ctrl+U no áudio das colunas faz a cópia em arte no vídeo; nas linhas de texto, marca', () => {
    const e = montar('colunas');
    const de = ondeEstaOTexto(e, 'OITO');
    e.commands.setTextSelection({ from: de, to: de + 'OITO CHURRASQUEIROS'.length });
    const ctrlU = () => e.view.someProp('handleKeyDown', (f) => f(e.view, new KeyboardEvent('keydown', { key: 'u', ctrlKey: true })));
    expect(ctrlU()).toBe(true);
    expect(resumo(e).slice(1)).toEqual(['edicao Abre no fogo.', 'arte OITO CHURRASQUEIROS', 'locucao NESTE SÁBADO.', 'locucao OITO CHURRASQUEIROS.']);
    // a marca é só a da arte nova (o trecho de arte é a arte inteira); a locução fica sem marca
    expect(listarMarcas(e.state.doc, 'arte').map((m) => [m.texto, e.state.doc.resolve(m.from).parent.attrs.tipo])).toEqual([['OITO CHURRASQUEIROS', 'arte']]);
    const t = montar('texto');
    const em = ondeEstaOTexto(t, 'OITO');
    t.commands.setTextSelection({ from: em, to: em + 4 });
    expect(t.view.someProp('handleKeyDown', (f) => f(t.view, new KeyboardEvent('keydown', { key: 'u', ctrlKey: true })))).toBeFalsy();
  });

  it('"Mover para o vídeo" leva o trecho para a outra coluna, na mesma altura, e o "?" fica quando o cursor sai', () => {
    const e = montar('colunas');
    e.commands.setTextSelection(ondeEstaOTexto(e, 'OITO'));
    expect(moverParaAOutraColuna(e)).toBe(true);
    expect(resumo(e)).toEqual(['locacao Galpão da final', 'edicao Abre no fogo.', 'edicao? OITO CHURRASQUEIROS.', 'locucao NESTE SÁBADO.']);
    expect(grade(e)[2]).toBe('video 3 / span 1 · OITO CHURRASQUEIROS.');
    e.commands.setTextSelection(2);
    expect(resumo(e)[2]).toBe('edicao? OITO CHURRASQUEIROS.');
    // o palpite fica preso à coluna: o texto que pareceria áudio continua no vídeo
    e.commands.setTextSelection(ondeEstaOTexto(e, 'OITO'));
    e.commands.insertContent('LOCUTOR: ');
    expect(grade(e)[2]).toContain('video 3');
  });

  it('a célula vazia aceita o clique: o trecho nasce nela, fica na coluna dela, e some se nada for escrito', () => {
    const e = montar('colunas', [p('Abre no fogo.', 'edicao')]);
    const celula = () => e.view.dom.querySelector<HTMLElement>('.celula-vazia[data-coluna="audio"]')!;
    celula().dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }));
    expect(resumo(e)).toEqual(['edicao Abre no fogo.', 'locucao?']);
    e.commands.setTextSelection(2);
    expect(resumo(e)).toEqual(['edicao Abre no fogo.']);
    // de novo, agora escrevendo: "plano fechado" pareceria vídeo, mas fica no áudio, com o "?" depois que o cursor sai
    celula().dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }));
    e.commands.insertContent('o locutor fala');
    expect(resumo(e)[1]).toBe('locucao? o locutor fala');
    e.commands.setTextSelection(2);
    expect(resumo(e)[1]).toBe('locucao? o locutor fala');
  });

  it('a célula nova entra no desfazer: o Ctrl+Z tira o escrito e a célula, e o documento volta ao de antes', () => {
    const vizinho = { ...p('Fumaça no galpão', 'producao'), attrs: { tipo: 'producao', confirmado: true, degrau: 1 } };
    editor = new Editor({ extensions: [...extensoesDoRoteiro(), History, Escrita, Colunas.configure({ inicial: 'colunas' })], content: { type: 'doc', content: [p('Abre no fogo.', 'edicao'), p('NESTE SÁBADO.', 'locucao'), p('OITO CHURRASQUEIROS.', 'locucao'), vizinho] } });
    const e = editor;
    const antes = e.getJSON();
    const celula = e.view.dom.querySelector<HTMLElement>('.celula-vazia[data-coluna="video"]')!;
    celula.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }));
    e.commands.insertContent('Plano fechado');
    expect(resumo(e)).toContain('edicao? Plano fechado');
    while (undoDepth(e.state)) e.commands.undo();
    expect(e.getJSON()).toEqual(antes);
    // e o refazer traz a célula com o escrito, no mesmo lugar
    while (redoDepth(e.state)) e.commands.redo();
    expect(resumo(e)).toContain('edicao? Plano fechado');
  });

  it('o trecho que sai da coluna não tira os outros do lugar: o de baixo herda a altura dele', () => {
    const e = montar('colunas', [p('Abre no fogo.', 'edicao'), p('Fumaça', 'producao'), p('LETREIRO', 'arte'), p('NESTE SÁBADO.', 'locucao'), p('OITO CHURRASQUEIROS.', 'locucao'), p('NA BRASA.', 'locucao')]);
    e.commands.setTextSelection(ondeEstaOTexto(e, 'Fumaça'));
    moverParaAOutraColuna(e);
    expect(resumo(e)[1]).toBe('arte +1 LETREIRO');
    expect(grade(e)[1]).toMatch(/^video 3 \/ /);
  });

  it('a seleção presa à coluna: o Ctrl+A pega só a coluna, e o Ctrl+U marca cada pedaço', () => {
    const e = montar('colunas');
    e.commands.setTextSelection(ondeEstaOTexto(e, 'NESTE'));
    e.view.someProp('handleKeyDown', (f) => f(e.view, new KeyboardEvent('keydown', { key: 'a', ctrlKey: true })));
    const s = e.state.selection as SelecaoDaColuna;
    expect(s).toBeInstanceOf(SelecaoDaColuna);
    expect(s.texto()).toBe('NESTE SÁBADO.\nOITO CHURRASQUEIROS.');
    expect(e.view.dom.querySelectorAll('.selecao-da-coluna')).toHaveLength(2);
    expect(selecaoNoAudio(e)?.texto).toBe('NESTE SÁBADO. OITO CHURRASQUEIROS.');
    marcarArte(e);
    expect(listarMarcas(e.state.doc, 'arte').map((m) => m.texto)).toEqual(['NESTE SÁBADO.', 'OITO CHURRASQUEIROS.']);
    // o segundo Ctrl+A é do editor (o roteiro todo)
    e.view.someProp('handleKeyDown', (f) => f(e.view, new KeyboardEvent('keydown', { key: 'a', ctrlKey: true })));
    e.view.someProp('handleKeyDown', (f) => f(e.view, new KeyboardEvent('keydown', { key: 'a', ctrlKey: true })));
    expect(e.state.selection).not.toBeInstanceOf(SelecaoDaColuna);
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

describe('a sugestão "Criar arte no vídeo?" (#460)', () => {
  it('o texto que parece letreiro: curto, em caixa alta ou com reticências no fim', () => {
    expect(pareceLetreiro('OITO CHURRASQUEIROS')).toBe(true);
    expect(pareceLetreiro('e no sábado tem a final, com os oito churrasqueiros que ficaram e o júri inteiro na mesa')).toBe(false);
    expect(pareceLetreiro('e no sábado tem a final, com os oito churrasqueiros que ficaram e o júri inteiro…')).toBe(true);
  });
});
