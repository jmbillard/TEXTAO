import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CabecalhoDoAprovador } from '../src/ui/AprovacaoDoRoteiro';
import { describe, expect, it } from 'vitest';
import { ehReaprovacao, faltaParaMandar, fraseDaIda, motivoDaFalta, motivoLimpo, paraAprovar, podeNaAprovacao, resumoDaAprovacao, textoParaAprovar, transicao, type PassoDaAprovacao } from '../src/modelo/aprovacao';
import { roteirosDoRedator, type RoteiroNoHoje } from '../src/modelo/hoje';

/* A aprovação do roteiro (#425): as transições, quem pode, o resumo dos passos, o texto que conta para voltar à
   aprovação e o Voltou para você do redator com o reprovado. Nomes inventados. */

const lia = { nome: 'Lia Moraes', email: 'lia@exemplo.com' };
const rita = { nome: 'Rita Souza', email: 'rita@exemplo.com' };
const passo = (p: PassoDaAprovacao['passo'], por = rita, em = '2026-12-02T12:00:00.000Z', motivo = ''): PassoDaAprovacao => ({ passo: p, por, em, motivo });

describe('a aprovação do roteiro (#425)', () => {
  it('as transições: manda do sendo escrito e do para corrigir; aprova e reprova só o em aprovação', () => {
    expect(transicao(null, 'mandar')).toEqual({ estado: 'em-aprovacao' });
    expect(transicao('para-corrigir', 'mandar')).toEqual({ estado: 'em-aprovacao' });
    expect(transicao('em-aprovacao', 'aprovar')).toEqual({ estado: 'aprovado' });
    expect(transicao('em-aprovacao', 'reprovar')).toEqual({ estado: 'para-corrigir' });
    for (const [a, acao] of [['em-aprovacao', 'mandar'], ['aprovado', 'mandar'], [null, 'aprovar'], ['para-corrigir', 'reprovar'], ['aprovado', 'aprovar']] as const) expect(transicao(a, acao)).toHaveProperty('erro');
  });

  it('quem pode: quem escreve manda; quem aprova aprova e reprova', () => {
    expect(podeNaAprovacao('mandar', { escreve: true, aprova: false })).toBe(true);
    expect(podeNaAprovacao('mandar', { escreve: false, aprova: true })).toBe(false);
    expect(podeNaAprovacao('aprovar', { escreve: true, aprova: false })).toBe(false);
    expect(podeNaAprovacao('reprovar', { escreve: false, aprova: true })).toBe(true);
  });

  it('o resumo: a primeira ida, a volta corrigida e a volta do texto mudado depois de aprovado', () => {
    expect(resumoDaAprovacao([])).toBeNull();
    const primeira = resumoDaAprovacao([passo('mandou')])!;
    expect(primeira).toMatchObject({ estado: 'em-aprovacao', ida: 'primeira', mandou: { email: rita.email } });
    expect(fraseDaIda(primeira)).toBe('primeira ida');
    const volta = resumoDaAprovacao([passo('mandou'), passo('reprovou', lia, '2026-12-02T13:00:00.000Z', 'Encurtar.'), passo('mandou')])!;
    expect(volta).toMatchObject({ estado: 'em-aprovacao', ida: 'volta', reprovou: { email: lia.email, motivo: 'Encurtar.' } });
    expect(fraseDaIda(volta)).toBe('voltou corrigido');
    const mudou = resumoDaAprovacao([passo('mandou'), passo('aprovou', lia), passo('mudou')])!;
    expect(mudou).toMatchObject({ estado: 'em-aprovacao', mudou: true, aprovou: { email: lia.email } });
    expect(fraseDaIda(mudou)).toBe('mudou depois de aprovado');
  });

  it('o texto que conta: os trechos com o tipo, sem as marcas, os vazios e o título', () => {
    const doc = (marks: unknown[] = []) => ({ type: 'doc', content: [{ type: 'paragraph', attrs: { tipo: 'locucao' }, content: [{ type: 'text', text: 'A  BRASA', marks }] }, { type: 'paragraph' }] });
    expect(textoParaAprovar(doc())).toBe('locucao|A BRASA');
    expect(textoParaAprovar(doc([{ type: 'arte', attrs: { id: 'x' } }]))).toBe(textoParaAprovar(doc()));
    expect(textoParaAprovar(null)).toBe('');
  });

  it('o motivo é opcional e limpo', () => {
    expect(motivoLimpo(undefined)).toBe('');
    expect(motivoLimpo('  falta   a data  ')).toBe('falta a data');
    expect(motivoLimpo('x'.repeat(2000))).toHaveLength(1000);
  });

  it('o Para aprovar: só os em aprovação, do mais antigo ao mais novo', () => {
    const r = (id: string, estado: 'em-aprovacao' | 'aprovado', desde: string) => ({ id, aprovacao: { ...resumoDaAprovacao([passo('mandou')])!, estado, desde } });
    expect(paraAprovar([r('b', 'em-aprovacao', '2026-12-02T10:00:00Z'), r('c', 'aprovado', '2026-12-01T10:00:00Z'), r('a', 'em-aprovacao', '2026-12-01T10:00:00Z')]).map((x) => x.id)).toEqual(['a', 'b']);
  });

  it('o reprovado volta para o redator ("para corrigir"), mesmo sem comentário; o em aprovação fica no ciclo', () => {
    const base = { escrito: 'e', claquete: '', titulo: 'T', atracao: '', praca: '', quando: null, producao: null };
    const roteiros: RoteiroNoHoje[] = [
      { ...base, id: 'corr', estado: 'corrigir', reprovacao: { quem: lia, texto: 'Encurtar.', quando: '2026-12-02T13:00:00Z', n: 1 } },
      { ...base, id: 'apr', estado: 'aprovacao' },
    ];
    const r = roteirosDoRedator(roteiros);
    expect(r.voltou.map((x) => x.id)).toEqual(['corr']);
    expect(r.ciclo.map((x) => x.id)).toEqual(['apr']);
    expect(r.escrevendo).toEqual([]);
  });
});

describe('#433: o que o roteiro precisa para ir para aprovação, e a reaprovação', () => {
  const PRACAS = ['G5', 'SP', 'RJ'];
  it('sem título ou sem praça, o mandar fica barrado, com o motivo', () => {
    expect(faltaParaMandar({ titulo: 'Brasa na Panela 21/11', praca: 'RJ' }, PRACAS)).toEqual([]);
    expect(faltaParaMandar({ titulo: '   ', praca: 'RJ' }, PRACAS)).toEqual(['titulo']);
    expect(faltaParaMandar({ titulo: 'Brasa na Panela 21/11' }, PRACAS)).toEqual(['praca']);
    // a praça que não está entre as registradas não vale
    expect(faltaParaMandar({ titulo: 'Brasa na Panela 21/11', praca: 'XX' }, PRACAS)).toEqual(['praca']);
    expect(faltaParaMandar({}, PRACAS)).toEqual(['titulo', 'praca']);
    expect(motivoDaFalta([])).toBe('');
    expect(motivoDaFalta(['titulo'])).toBe('Falta o título: dê um título ao roteiro antes de mandar para aprovar.');
    expect(motivoDaFalta(['praca'])).toBe('Falta a praça: escolha a praça do roteiro antes de mandar para aprovar.');
    expect(motivoDaFalta(['titulo', 'praca'])).toBe('Faltam o título e a praça: preencha os dois antes de mandar para aprovar.');
  });

  it('a reaprovação é o em aprovação de quem já foi aprovado uma vez (o texto mudou): é ela que pergunta a liberação', () => {
    expect(ehReaprovacao(null)).toBe(false);
    expect(ehReaprovacao(resumoDaAprovacao([passo('mandou')]))).toBe(false);
    expect(ehReaprovacao(resumoDaAprovacao([passo('mandou'), passo('reprovou', lia), passo('mandou')]))).toBe(false);
    expect(ehReaprovacao(resumoDaAprovacao([passo('mandou'), passo('aprovou', lia), passo('mudou')]))).toBe(true);
    // aprovado de novo, já não espera a resposta
    expect(ehReaprovacao(resumoDaAprovacao([passo('mandou'), passo('aprovou', lia), passo('mudou'), passo('aprovou', lia)]))).toBe(false);
  });
});

describe('o cabeçalho de quem aprova', () => {
  it('com o tempo do texto, a duração aparece uma vez só', () => {
    const editor = { isDestroyed: false, state: {}, getJSON: () => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'LOC: HOJE' }] }] }), on: () => {}, off: () => {} };
    const html = renderToStaticMarkup(createElement(CabecalhoDoAprovador, { editor: editor as never, pronto: false, meta: { titulo: 'CHAMADA', praca: 'RJ', duracaoAlvoSeg: 30 }, leitura: null }));
    expect(html.replace(/&#x27;/g, "'").replace(/<[^>]+>/g, ' ').match(/30''/g)).toHaveLength(1);
  });
});
