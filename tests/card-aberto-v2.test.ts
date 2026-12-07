import { describe, expect, it } from 'vitest';
import { abreNoTopo, arranjoDoCard, colunasDoCorpo, encolheDepoisDaRolagem, recuoAoEncolher, somemNaBarra } from '../src/modelo/arranjoDoCard';
import { edicaoMaisProxima, entradasDaEdicao } from '../src/modelo/entradasDaEdicao';
import { comASecao, CHAVE_DAS_SECOES, secoesAbertas } from '../src/modelo/secoesDoCard';

/* O card aberto v2 (#441, o protótipo aprovado): a cabeça que encolhe ao rolar, o arranjo pelo estado (duas colunas só
   com o roteiro à vista), o roteiro encolhido guardado como preferência e o resumo da Edição recolhida. */

describe('a cabeça que encolhe', () => {
  // a cabeça aberta tem 160 px e a encolhida, 96: o que some mede 64 px
  const delta = 64;
  it('a área que a pessoa rola decide: rolou o tanto que a cabeça encolhe, encolhe', () => {
    expect(encolheDepoisDaRolagem({ rolagem: 64, delta })).toBe(true);
    expect(encolheDepoisDaRolagem({ rolagem: 300, delta })).toBe(true);
  });
  it('de volta para cima disso, abre (mesmo que a outra coluna continue rolada: só conta a que rolou)', () => {
    expect(encolheDepoisDaRolagem({ rolagem: 63, delta })).toBe(false);
    expect(encolheDepoisDaRolagem({ rolagem: 0, delta })).toBe(false);
  });
  it('sem o que sumir (a cabeça do mesmo tamanho), nunca encolhe', () => {
    expect(encolheDepoisDaRolagem({ rolagem: 500, delta: 0 })).toBe(false);
  });
  it('ao encolher, cada área ganha em cima o recuo do tanto que já rolou, até o tanto que a cabeça encolhe: nada pula', () => {
    expect(recuoAoEncolher(20, delta)).toBe(20);
    expect(recuoAoEncolher(400, delta)).toBe(64);
    expect(recuoAoEncolher(-5, delta)).toBe(0);
  });
  it('o gesto para cima com todas as áreas no alto (abaixo do tanto que encolhe) abre a cabeça', () => {
    expect(abreNoTopo([0, 10], delta)).toBe(true);
    expect(abreNoTopo([0, 64], delta)).toBe(false);
    expect(abreNoTopo([], delta)).toBe(true);
  });
});

describe('o arranjo do card', () => {
  it('duas colunas só com o texto do roteiro à vista', () => {
    expect(arranjoDoCard({ texto: true, celular: false, textoAoLado: true })).toBe('duas');
  });
  it('uma coluna sem o roteiro, ou com ele encolhido', () => {
    expect(arranjoDoCard({ texto: false, celular: false, textoAoLado: true })).toBe('uma');
    expect(arranjoDoCard({ texto: true, celular: false, textoAoLado: false })).toBe('uma');
  });
  it('no celular, uma rolagem só, com ou sem o texto', () => {
    expect(arranjoDoCard({ texto: true, celular: true, textoAoLado: true })).toBe('celular');
    expect(arranjoDoCard({ texto: false, celular: true, textoAoLado: false })).toBe('celular');
  });
});

describe('o roteiro de cada card (#459, #501)', () => {
  it('o editor nunca tem o roteiro ao lado: uma coluna, e o roteiro abre ali mesmo', () => {
    expect(arranjoDoCard({ texto: true, celular: false, textoAoLado: true, funcao: 'editor' })).toBe('uma');
    expect(arranjoDoCard({ texto: true, celular: true, textoAoLado: true, funcao: 'editor' })).toBe('celular');
  });
  it('o editor: a Descrição, o Roteiro e as seções, numa coluna só', () => {
    expect(colunasDoCorpo({ arranjo: 'uma', descricao: true, texto: true, funcao: 'editor' })).toEqual([['descricao', 'texto', 'secoes']]);
    expect(colunasDoCorpo({ arranjo: 'celular', descricao: true, texto: true, funcao: 'editor' })).toEqual([['descricao', 'texto', 'secoes']]);
  });
  it('o designer: o Roteiro à esquerda e a Descrição no topo da coluna das seções; numa coluna, o Roteiro antes da Descrição', () => {
    expect(colunasDoCorpo({ arranjo: 'duas', descricao: true, texto: true, funcao: 'designer' })).toEqual([['texto'], ['descricao', 'secoes']]);
    expect(colunasDoCorpo({ arranjo: 'uma', descricao: true, texto: true, funcao: 'designer' })).toEqual([['texto', 'descricao', 'secoes']]);
    expect(colunasDoCorpo({ arranjo: 'celular', descricao: true, texto: true, funcao: 'designer' })).toEqual([['texto', 'descricao', 'secoes']]);
    expect(colunasDoCorpo({ arranjo: 'celular', descricao: true, texto: false, funcao: 'designer' })).toEqual([['descricao', 'secoes']]);
  });
});

describe('a Descrição acima do texto do roteiro (#471)', () => {
  it('com descrição: logo acima do texto, aberto ao lado, recolhido e no celular', () => {
    expect(colunasDoCorpo({ arranjo: 'duas', descricao: true, texto: true })).toEqual([['descricao', 'texto'], ['secoes']]);
    expect(colunasDoCorpo({ arranjo: 'uma', descricao: true, texto: true })).toEqual([['descricao', 'texto', 'secoes']]);
    expect(colunasDoCorpo({ arranjo: 'celular', descricao: true, texto: true })).toEqual([['descricao', 'texto', 'secoes']]);
  });
  it('com descrição e sem o texto do roteiro: a Descrição abre as seções', () => {
    expect(colunasDoCorpo({ arranjo: 'uma', descricao: true, texto: false })).toEqual([['descricao', 'secoes']]);
    expect(colunasDoCorpo({ arranjo: 'celular', descricao: true, texto: false })).toEqual([['descricao', 'secoes']]);
  });
  it('sem descrição: nada vai acima do texto', () => {
    expect(colunasDoCorpo({ arranjo: 'duas', descricao: false, texto: true })).toEqual([['texto'], ['secoes']]);
    expect(colunasDoCorpo({ arranjo: 'uma', descricao: false, texto: true })).toEqual([['texto', 'secoes']]);
    expect(colunasDoCorpo({ arranjo: 'celular', descricao: false, texto: true })).toEqual([['texto', 'secoes']]);
    expect(colunasDoCorpo({ arranjo: 'uma', descricao: false, texto: false })).toEqual([['secoes']]);
  });
});

describe('a barra do texto do roteiro recolhido (#471)', () => {
  it('quando não cabe, o selo some primeiro e o locutor depois; o resto só depois deles', () => {
    expect(somemNaBarra(0)).toEqual([]);
    expect(somemNaBarra(1)).toEqual(['selo']);
    expect(somemNaBarra(2)).toEqual(['selo', 'locutor']);
    expect(somemNaBarra(99)).toEqual(['selo', 'locutor', 'quem', 'dia', 'nome']);
  });
});

describe('o roteiro encolhido é uma preferência da pessoa', () => {
  it('de início, o roteiro fica ao lado (nas duas funções)', () => {
    expect(secoesAbertas(undefined, 'designer').has('texto-ao-lado')).toBe(true);
    expect(secoesAbertas(undefined, 'editor').has('texto-ao-lado')).toBe(true);
  });
  it('encolhido, fica encolhido da próxima vez, como as seções lembradas (por função)', () => {
    const valor = comASecao(undefined, 'designer', 'texto-ao-lado', false);
    expect(secoesAbertas({ [CHAVE_DAS_SECOES]: valor }, 'designer').has('texto-ao-lado')).toBe(false);
    expect(secoesAbertas({ [CHAVE_DAS_SECOES]: valor }, 'editor').has('texto-ao-lado')).toBe(true);
  });
  it('o texto do celular (a seção que recolhe) continua à parte: começa recolhido', () => {
    expect(secoesAbertas(undefined, 'designer').has('texto')).toBe(false);
  });
});

describe('a Edição recolhida mostra só a edição mais próxima', () => {
  const linha = (dia: string, editor: string, inicio = '06:00') => ({ dia, editor, claquete: `ARENA TOTAL ${dia.slice(8)}/12`, turno: { inicio, fim: '15:00' } });
  const hoje = '2026-12-03';
  it('a que está em curso ou a próxima', () => {
    const e = entradasDaEdicao([linha('2026-12-01', 'Igor'), linha('2026-12-04', 'Rui'), linha('2026-12-08', 'Igor')]);
    const r = edicaoMaisProxima(e, hoje);
    expect(r?.entrada.editor).toBe('Rui');
    expect(r?.outras).toBe(2);
  });
  it('a de hoje vale (o trecho que passa por hoje também)', () => {
    const e = entradasDaEdicao([linha('2026-12-02', 'Igor'), linha('2026-12-03', 'Igor'), linha('2026-12-05', 'Rui')]);
    expect(edicaoMaisProxima(e, hoje)?.entrada.dias).toEqual(['2026-12-02', '2026-12-03']);
  });
  it('se todas passaram, a última', () => {
    const e = entradasDaEdicao([linha('2026-11-20', 'Igor'), linha('2026-11-25', 'Rui')]);
    expect(edicaoMaisProxima(e, hoje)?.entrada.editor).toBe('Rui');
    expect(edicaoMaisProxima(e, hoje)?.outras).toBe(1);
  });
  it('uma só: sem o "+N"; nenhuma: nada', () => {
    expect(edicaoMaisProxima(entradasDaEdicao([linha('2026-12-04', 'Igor')]), hoje)?.outras).toBe(0);
    expect(edicaoMaisProxima([], hoje)).toBeNull();
  });
});
