// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { decupagemDoTexto, tcCurto } from '../src/modelo/decupagem';
import { comecoDoColado } from '../src/importar/paraEscrever';
import { textoDaPlanilha } from '../src/importar/planilhaColada';
import type { NoJSON } from '../src/modelo/tipos';
import { analisarSonoras } from '../src/modelo/sonora';
import { palpiteDoTipo, textoDoTrecho } from '../src/modelo/trecho';

/* Colar a decupagem na folha (#592): quem decupa cola o texto que fez assistindo ao material, uma linha por TC, e a
   folha guarda cada linha como um trecho com o palpite do tipo. A Decupagem lê esses trechos como lê os digitados.
   As decupagens daqui são fictícias, no formato das que a equipe usa. */

/** As linhas coladas como a folha as guarda: um trecho por linha, com o palpite do tipo. */
const colada = (texto: string) => texto.split('\n').map((t, i) => ({ texto: t, tipo: palpiteDoTipo(t), onde: i * 10 }));
const lista = (texto: string) =>
  decupagemDoTexto(colada(texto)).map((x) => [tcCurto(x.tc), x.saida ? tcCurto(x.saida) : '', x.origem, x.quem, x.oque, x.tipo]);

describe('a decupagem colada', () => {
  it('"MM:SS Nome: fala" é a sonora de quem fala; "MM:SS descrição" é a imagem', () => {
    const texto = '00:02 Fogo acendendo na churrasqueira\n01:50 Seu Arlindo: Eu treinei o ano inteiro para esta final.\n00:12:41:08 Plano aberto da churrasqueira';
    expect(colada(texto).map((t) => t.tipo)).toEqual(['edicao', 'sonora', 'edicao']);
    expect(lista(texto)).toEqual([
      ['00:02', '', '', '', 'Fogo acendendo na churrasqueira', 'imagem'],
      ['01:50', '', '', 'Seu Arlindo', 'Eu treinei o ano inteiro para esta final.', 'fala'],
      ['00:12:41:08', '', '', '', 'Plano aberto da churrasqueira', 'imagem'],
    ]);
  });

  it('o intervalo "inicio - fim" é um TC só, com a saída, a descrição ou quem fala', () => {
    const texto = '00:08:23:18 - 00:08:29:20 Plano aberto do palco\n02:10 – 02:14 Seu Arlindo: Valeu a pena.';
    expect(colada(texto).map((t) => t.tipo)).toEqual(['edicao', 'sonora']);
    expect(lista(texto)).toEqual([
      ['02:10', '02:14', '', 'Seu Arlindo', 'Valeu a pena.', 'fala'],
      ['00:08:23:18', '00:08:29:20', '', '', 'Plano aberto do palco', 'imagem'],
    ]);
  });

  // a fala sem TC (a de Beltrana) não entra na Decupagem
  it('a origem com o ponto sozinha na linha vale para a fala de baixo', () => {
    expect(lista('(Cap.77/bl03) 03.59\nFulana: Eu volto amanhã.\nBeltrana: Não volta.')).toEqual([
      ['03:59', '', 'Cap.77/bl03', 'Fulana', 'Eu volto amanhã.', 'fala'],
    ]);
  });

  // na folha, o negrito de quem fala vem da leitura das sonoras: o "00:" do TC de saída nunca é nome
  it('o TC depois do traço é a saída, nunca quem fala', () => {
    const quem = (t: string) => analisarSonoras(t).map((s) => [t.slice(s.quemIni, s.quemFim), s.personagem, s.timecodeSaida]);
    expect(quem('BL 01 - 00:08:23:18 - 00:08:29:20 no palco')).toEqual([['', '', '00:08:29']]);
    expect(quem('02:10 – 02:14 Seu Arlindo: Valeu a pena.')).toEqual([['Seu Arlindo:', 'Seu Arlindo', '00:02:14']]);
  });

  it('as linhas em branco entre os itens não contam; o número que não é TC fica de fora', () => {
    expect(lista('00:02 Fogo acendendo\n\n\n04:39 Close na faca\n10.000 PESSOAS NO ESTÁDIO\n20.50 REAIS O QUILO')).toEqual([
      ['00:02', '', '', '', 'Fogo acendendo', 'imagem'],
      ['04:39', '', '', '', 'Close na faca', 'imagem'],
    ]);
  });
});

/** Linhas de uma planilha de decupagem fictícia: o TC, quem fala (vazio na imagem) e o texto. */
const LINHAS = [
  ['00:02', '', 'Fogo acendendo na churrasqueira'],
  ['01:50', 'Seu Arlindo', 'Eu treinei o ano inteiro para esta final.'],
  ['00:12:41:08', '00:12:44:02', 'Plano aberto da churrasqueira'],
];
const TSV = LINHAS.map((l) => l.join('\t')).join('\n');
const HTML = `<meta charset="utf-8"><google-sheets-html-origin><table><tbody>${LINHAS.map((l) => `<tr>${l.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const ESPERADAS = ['00:02 Fogo acendendo na churrasqueira', '01:50 Seu Arlindo: Eu treinei o ano inteiro para esta final.', '00:12:41:08 - 00:12:44:02 Plano aberto da churrasqueira'];
const paragrafos = (doc: NoJSON) => (doc.content ?? []).filter((p) => p.type === 'paragraph' && textoDoTrecho(p).trim());

describe('a decupagem colada de uma planilha', () => {
  it('na folha com texto, cada linha da planilha é uma linha: o TC, quem fala e a fala, ou o intervalo', () => {
    expect(textoDaPlanilha(TSV)).toBe(ESPERADAS.join('\n'));
    // o texto sem TC no começo das linhas não é planilha de decupagem: fica como veio
    expect(textoDaPlanilha('Fogo\tBrasa')).toBe('Fogo\tBrasa');
  });

  it('na folha vazia, a planilha colada (a tabela ou só o texto) começa o roteiro com um trecho por linha', () => {
    for (const [html, texto] of [[HTML, TSV], ['', TSV]]) {
      const doc = comecoDoColado(html, texto).doc;
      expect(paragrafos(doc).map(textoDoTrecho)).toEqual(ESPERADAS);
      const lidos = decupagemDoTexto(paragrafos(doc).map((p, i) => ({ texto: textoDoTrecho(p), tipo: p.attrs!.tipo as never, onde: i })));
      expect(lidos.map((x) => [tcCurto(x.tc), x.quem, x.tipo])).toEqual([
        ['00:02', '', 'imagem'],
        ['01:50', 'Seu Arlindo', 'fala'],
        ['00:12:41:08', '', 'imagem'],
      ]);
    }
  });
});
