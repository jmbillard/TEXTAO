import { afterEach, describe, expect, it } from 'vitest';
import { Editor } from '@tiptap/core';
import { TextSelection } from '@tiptap/pm/state';
import { extensoesDoRoteiro } from '../src/editor/extensoes';
import { abrirBarraNoCursor, aplicarComando, arteNoSelecionadoOuNoTrecho, barraNoCursor, confirmarOsPalpites, confirmarOuTrocar, darTipoNaSelecao, darTipoNoCursor, Escrita, tipoDoNo, trechosDaSelecao, trechosEmPalpiteNoDoc } from '../src/editor/escrita';
import { artesDoTexto, COMANDOS_DA_BARRA } from '../src/modelo/trecho';
import type { NoJSON } from '../src/modelo/tipos';

/* O escrever na folha (#190), pelo que o documento guarda depois de cada tecla: o palpite refeito enquanto se digita, o
   Tab que confirma e troca, o "/" que dá o tipo, e o Ctrl+U no trecho todo. Textos inventados. */

/* Todo editor criado entra na lista e é destruído no fim de cada teste: o teste que monta mais de um não pode deixar o
   anterior vivo, senão o observador do ProseMirror dispara depois de o jsdom sair (#486). */
const criados: Editor[] = [];
afterEach(() => {
  criados.splice(0).forEach((e) => e.destroy());
});

const montar = (texto = '') => {
  const editor = new Editor({ extensions: [...extensoesDoRoteiro(), Escrita], content: { type: 'doc', content: [{ type: 'paragraph', content: texto ? [{ type: 'text', text: texto }] : [] }] } });
  criados.push(editor);
  editor.commands.setTextSelection(editor.state.doc.content.size - 1);
  return editor;
};
const tipos = (e: Editor) => (e.getJSON().content ?? []).map((p) => `${p.attrs?.tipo}${p.attrs?.confirmado ? '' : '?'}`);
const digitar = (e: Editor, texto: string) => {
  for (const c of texto) e.commands.insertContent(c);
};

describe('escrever na folha (#190)', () => {
  it('o palpite é refeito enquanto se digita', () => {
    const e = montar();
    digitar(e, 'Neste');
    expect(tipos(e)).toEqual(['texto?']);
    e.commands.selectAll();
    e.commands.insertContent('NESTE SÁBADO, A BRASA DECIDE.');
    expect(tipos(e)).toEqual(['locucao?']);
  });

  it('o Tab confirma o palpite, de novo troca; o confirmado não muda mais com o texto', () => {
    const e = montar('NESTE SÁBADO, A BRASA DECIDE.');
    digitar(e, ' ');
    confirmarOuTrocar(e, 1);
    expect(tipos(e)).toEqual(['locucao']);
    digitar(e, 'e mais');
    expect(tipos(e)).toEqual(['locucao']);
    confirmarOuTrocar(e, 1);
    expect(tipos(e)).toEqual(['arte']);
    confirmarOuTrocar(e, -1);
    expect(tipos(e)).toEqual(['locucao']);
  });

  it('o trecho do tipo arte fica coberto por uma arte só, que entra na lista, e sai dela ao trocar', () => {
    const e = montar('DESAFIO DA BRASA');
    arteNoSelecionadoOuNoTrecho(e);
    expect(tipos(e)).toEqual(['arte']);
    digitar(e, '!');
    expect(artesDoTexto(e.getJSON() as NoJSON).map((a) => a.texto)).toEqual(['DESAFIO DA BRASA!']);
    const ids = new Set((e.getJSON().content?.[0].content ?? []).map((n) => n.marks?.find((m) => m.type === 'arte')?.attrs?.id));
    expect(ids.size).toBe(1);
    expect([...ids][0]).toBeTruthy();
    // o Ctrl+U de novo, sem seleção, volta ao palpite e tira a arte
    arteNoSelecionadoOuNoTrecho(e);
    expect(tipos(e)).toEqual(['locucao?']);
    expect(artesDoTexto(e.getJSON() as NoJSON)).toEqual([]);
  });

  it('o Ctrl+U com seleção marca a arte no meio da frase, sem mudar o tipo do trecho', () => {
    const e = montar('OITO CHURRASQUEIROS. UM SÓ TÍTULO.');
    e.view.dispatch(e.state.tr.setSelection(TextSelection.create(e.state.doc, 1, 20)));
    arteNoSelecionadoOuNoTrecho(e);
    expect(artesDoTexto(e.getJSON() as NoJSON).map((a) => a.texto)).toEqual(['OITO CHURRASQUEIROS']);
    digitar(e, ' ');
    expect(tipos(e)).toEqual(['locucao?']);
  });

  it('o "/" e o comando: o "/…" sai do texto e o trecho ganha o tipo; o timecode entra selecionado', () => {
    const e = montar('Galpão ');
    digitar(e, '/loca');
    const barra = barraNoCursor(e.state);
    expect(barra?.q).toBe('loca');
    aplicarComando(e, COMANDOS_DA_BARRA.find((c) => c.id === 'locacao')!, barra!);
    expect(e.getText()).toBe('Galpão ');
    expect(tipos(e)).toEqual(['locacao']);
    digitar(e, '/time');
    aplicarComando(e, COMANDOS_DA_BARRA.find((c) => c.id === 'timecode')!, barraNoCursor(e.state)!);
    expect(e.getText()).toBe('Galpão 00:00:00:00');
    const { from, to } = e.state.selection;
    expect(e.state.doc.textBetween(from, to)).toBe('00:00:00:00');
  });

  it('o botão "/" do celular (#198): abre o menu no começo do trecho ou depois de um espaço; no meio da palavra, com um espaço antes', () => {
    const e = montar();
    abrirBarraNoCursor(e);
    expect(e.getText()).toBe('/');
    expect(barraNoCursor(e.state)?.q).toBe('');
    const f = montar('NESTE SÁBADO');
    abrirBarraNoCursor(f);
    expect(f.getText()).toBe('NESTE SÁBADO /');
    expect(barraNoCursor(f.state)?.q).toBe('');
    const g = montar('NESTE ');
    abrirBarraNoCursor(g);
    expect(g.getText()).toBe('NESTE /');
  });

  it('a barra de tipos do celular (#198): o toque dá o tipo ao trecho do cursor; no palpite do mesmo tipo, confirma', () => {
    const e = montar('NESTE SÁBADO, A BRASA DECIDE.');
    digitar(e, ' ');
    expect(tipos(e)).toEqual(['locucao?']);
    darTipoNoCursor(e, 'locucao');
    expect(tipos(e)).toEqual(['locucao']);
    darTipoNoCursor(e, 'arte');
    expect(tipos(e)).toEqual(['arte']);
    expect(artesDoTexto(e.getJSON() as NoJSON).map((a) => a.texto)).toEqual(['NESTE SÁBADO, A BRASA DECIDE.']);
    darTipoNoCursor(e, 'sonora');
    expect(tipos(e)).toEqual(['sonora']);
    expect(artesDoTexto(e.getJSON() as NoJSON)).toEqual([]);
  });
});

describe('o teclado sai da folha (#266, WCAG 2.1.2)', () => {
  const tecla = (e: Editor, key: string, shiftKey = false) => {
    const ev = new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true });
    e.view.dom.dispatchEvent(ev);
    return ev;
  };

  it('sem o Esc, o Tab é da escrita (confirma o tipo)', () => {
    const e = montar('NESTE SÁBADO, A BRASA DECIDE.');
    expect(tecla(e, 'Tab').defaultPrevented).toBe(true);
    expect(tipos(e)).toEqual(['locucao']);
  });

  it('depois do Esc, o Tab e o Shift+Tab saem do texto sem mexer nele; digitar prende de novo', () => {
    const e = montar('NESTE SÁBADO, A BRASA DECIDE.');
    const antes = tipos(e);
    tecla(e, 'Escape');
    expect(e.view.dom.classList.contains('texto-solto')).toBe(true);
    expect(tecla(e, 'Tab').defaultPrevented).toBe(false);
    expect(tipos(e)).toEqual(antes);
    tecla(e, 'Escape');
    expect(tecla(e, 'Tab', true).defaultPrevented).toBe(false);
    expect(tipos(e)).toEqual(antes);
    // outra tecla qualquer: o Tab volta a ser da escrita
    tecla(e, 'ArrowLeft');
    expect(e.view.dom.classList.contains('texto-solto')).toBe(false);
    expect(tecla(e, 'Tab').defaultPrevented).toBe(true);
  });
});

describe('o trecho de tipo desconhecido (#436)', () => {
  const comTipo = (tipo: string, confirmado = true) => {
    const editor = new Editor({ extensions: [...extensoesDoRoteiro(), Escrita], content: { type: 'doc', content: [{ type: 'paragraph', attrs: { tipo, confirmado }, content: [{ type: 'text', text: 'Abre no farol, o mar batendo nas pedras.' }] }] } });
    criados.push(editor);
    return editor;
  };

  it('aparece como texto comum, sem confirmar, e o que o roteiro guarda fica como está', () => {
    const e = comTipo('tecnica');
    expect(tipoDoNo(e.state.doc.firstChild!)).toEqual({ tipo: 'texto', confirmado: false });
    expect(e.getJSON().content?.[0].attrs).toMatchObject({ tipo: 'tecnica', confirmado: true });
  });

  it('o tipo que existe continua como está', () => {
    expect(tipoDoNo(comTipo('edicao').state.doc.firstChild!)).toEqual({ tipo: 'edicao', confirmado: true });
  });

  it('dá para dar um tipo de verdade a ele', () => {
    const e = comTipo('tecnica');
    e.commands.setTextSelection(3);
    confirmarOuTrocar(e, 1);
    expect(e.getJSON().content?.[0].attrs).toMatchObject({ tipo: 'texto', confirmado: true });
  });
});

describe('o tipo pelo menu da folha (#460)', () => {
  const tres = () => {
    const editor = new Editor({
      extensions: [...extensoesDoRoteiro(), Escrita],
      content: { type: 'doc', content: ['NESTE SÁBADO', 'Ana, cozinheira: a brasa decide', 'Plano aberto da cozinha'].map((t) => ({ type: 'paragraph', content: [{ type: 'text', text: t }] })) },
    });
    criados.push(editor);
    return editor;
  };

  it('os trechos que a seleção toca, com o tipo de cada um', () => {
    const e = tres();
    e.commands.setTextSelection({ from: 3, to: 20 });
    expect(trechosDaSelecao(e.state).map((t) => t.no.textContent)).toEqual(['NESTE SÁBADO', 'Ana, cozinheira: a brasa decide']);
    e.commands.setTextSelection(3);
    expect(trechosDaSelecao(e.state)).toHaveLength(1);
  });

  it('o tipo vai para todos os trechos da seleção, e só para eles', () => {
    const e = tres();
    e.commands.setTextSelection({ from: 3, to: 20 });
    darTipoNaSelecao(e, 'sonora');
    expect(tipos(e).slice(0, 2)).toEqual(['sonora', 'sonora']);
    expect(tipos(e)[2]).toMatch(/\?$/);
  });

  it('sair do tipo arte tira a arte do trecho', () => {
    const e = tres();
    e.commands.setTextSelection(3);
    arteNoSelecionadoOuNoTrecho(e);
    expect(artesDoTexto(e.getJSON() as NoJSON)).toHaveLength(1);
    darTipoNaSelecao(e, 'locucao');
    expect(artesDoTexto(e.getJSON() as NoJSON)).toHaveLength(0);
  });
});

describe('o "Confirmar todos" dos palpites (#460, D2a)', () => {
  const comTrechos = (...linhas: string[]) => {
    const editor = new Editor({ extensions: [...extensoesDoRoteiro(), Escrita], content: { type: 'doc', content: linhas.map((t) => ({ type: 'paragraph', content: t ? [{ type: 'text', text: t }] : [] })) } });
    criados.push(editor);
    return editor;
  };

  it('confirma cada trecho em palpite com o tipo que ele mostra, numa transação só (um passo do desfazer)', () => {
    const e = comTrechos('00:02 Cenas de aeroporto', 'QUANDO A GENTE PISA EM UM AEROPORTO.', 'Imagens soltas', '03:00 Valdecy: Nosso banco de dados.');
    // a primeira transação põe o palpite guardado nos trechos
    e.commands.insertContentAt(e.state.doc.content.size - 1, ' ');
    expect(tipos(e)).toEqual(['edicao?', 'locucao?', 'texto?', 'sonora?']);
    expect(trechosEmPalpiteNoDoc(e.state.doc)).toHaveLength(3);
    let transacoes = 0;
    e.on('transaction', ({ transaction }) => void (transaction.docChanged && transacoes++));
    expect(confirmarOsPalpites(e)).toBe(3);
    expect(transacoes).toBe(1);
    expect(tipos(e)).toEqual(['edicao', 'locucao', 'texto?', 'sonora']);
    expect(trechosEmPalpiteNoDoc(e.state.doc)).toEqual([]);
    // sem palpite, não faz nada
    expect(confirmarOsPalpites(comTrechos('Imagens soltas'))).toBe(0);
  });
});
