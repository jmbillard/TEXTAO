import { describe, expect, it } from 'vitest';
import { arranjoDoCard, calcoDaOutra, colunasDoCorpo, passoDaCabeca, poucoParaRolar, somemNaBarra } from '../src/modelo/arranjoDoCard';
import { edicaoMaisProxima, entradasDaEdicao } from '../src/modelo/entradasDaEdicao';
import { comASecao, CHAVE_DAS_SECOES, secoesAbertas } from '../src/modelo/secoesDoCard';

/* O card aberto v2 (#441, o protótipo aprovado): a cabeça que encolhe ao rolar, o arranjo pelo estado (duas colunas só
   com o roteiro à vista), o roteiro encolhido guardado como preferência e o resumo da Edição recolhida. */

describe('a cabeça que encolhe com o gesto (#459: contínua, sem animação que recomeça)', () => {
  // a cabeça aberta tem 160 px e a encolhida, 96: o que some mede 64 px (n)
  const n = 64;
  const base = { n, pouco: false, seco: false };
  it('descendo, a cabeça encolhe o tanto que rolou e o calço da área cresce o mesmo tanto (o conteúdo anda 1:1)', () => {
    expect(passoDaCabeca({ ...base, p: 0, calco: 0, ant: 0, st: 16 })).toEqual({ p: 0.25, calco: 16 });
    expect(passoDaCabeca({ ...base, p: 0.25, calco: 16, ant: 16, st: 48 })).toEqual({ p: 0.75, calco: 48 });
  });
  it('encolhida de todo, continuar descendo não mexe em nada', () => {
    expect(passoDaCabeca({ ...base, p: 1, calco: 64, ant: 200, st: 260 })).toEqual({ p: 1, calco: 64 });
  });
  it('subindo, só abre quando o calço entra à vista, e pelo tanto que entrou', () => {
    // rolada bem abaixo do calço: sobe a rolagem, a cabeça fica
    expect(passoDaCabeca({ ...base, p: 1, calco: 64, ant: 300, st: 200 })).toEqual({ p: 1, calco: 64 });
    // o calço (64) entra à vista com a rolagem em 48: abre 16 px
    expect(passoDaCabeca({ ...base, p: 1, calco: 64, ant: 70, st: 48 })).toEqual({ p: 0.75, calco: 48 });
    expect(passoDaCabeca({ ...base, p: 0.75, calco: 48, ant: 48, st: 0 })).toEqual({ p: 0, calco: 0 });
  });
  it('com pouco para rolar, a cabeça não encolhe', () => {
    expect(passoDaCabeca({ ...base, pouco: true, p: 0, calco: 0, ant: 0, st: 40 })).toEqual({ p: 0, calco: 0 });
  });
  it('sem movimento (o reduzido), a cabeça troca de uma vez passando do limiar', () => {
    expect(passoDaCabeca({ ...base, seco: true, p: 0, calco: 0, ant: 0, st: 10 })).toEqual({ p: 0, calco: 0 });
    expect(passoDaCabeca({ ...base, seco: true, p: 0, calco: 0, ant: 10, st: 30 })).toEqual({ p: 1, calco: 30 });
    expect(passoDaCabeca({ ...base, seco: true, p: 1, calco: 30, ant: 30, st: 20 })).toEqual({ p: 0, calco: 0 });
  });
  it('as outras áreas: paradas pelo calço; no começo, acompanham a cabeça (sem calço)', () => {
    // a cabeça encolheu 10 px: a área rolada guarda 10 px a mais de calço (até a rolagem dela)
    expect(calcoDaOutra({ d: 10, st: 100, calco: 20 })).toEqual({ calco: 30, noTopo: false });
    expect(calcoDaOutra({ d: 10, st: 25, calco: 20 })).toEqual({ calco: 25, noTopo: false });
    // no começo (a rolagem não passa do calço): sem calço, no alto
    expect(calcoDaOutra({ d: 10, st: 20, calco: 20 })).toEqual({ calco: 0, noTopo: true });
    // a cabeça abriu 10 px: o calço diminui o mesmo tanto
    expect(calcoDaOutra({ d: -10, st: 100, calco: 30 })).toEqual({ calco: 20, noTopo: false });
    expect(calcoDaOutra({ d: -10, st: 100, calco: 4 })).toEqual({ calco: 0, noTopo: false });
  });
  it('pouco para rolar: até 180 px, medido com a cabeça aberta', () => {
    expect(poucoParaRolar({ altura: 700, calco: 0, visivel: 600, p: 0, n })).toBe(true);
    expect(poucoParaRolar({ altura: 900, calco: 0, visivel: 600, p: 0, n })).toBe(false);
    // encolhida, a área à vista cresceu n e o calço entrou na altura: a conta é a mesma da aberta
    expect(poucoParaRolar({ altura: 964, calco: 64, visivel: 664, p: 1, n })).toBe(false);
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
