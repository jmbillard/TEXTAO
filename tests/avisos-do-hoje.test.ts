/* Os Avisos do Hoje (#270): as menções na conversa do card e as alterações pedidas nos cards da pessoa, numa coluna
   própria, e a versão nova do roteiro (#572). O aviso fica mesmo quando o card está na tela e só sai no ×; a escolha é lembrada por pessoa. As regras sem
   tela: quem ganha o aviso da alteração, a junção das alterações pedidas de uma vez, a menção do pedido avulso que já é
   a alteração, a ordem e o "quando". Claquetes e nomes inventados. */
import { describe, expect, it } from 'vitest';
import { alteracoesParaAvisar, avisosDoHoje, oQueFez, quandoDoAviso, versoesParaAvisar, type AlteracaoLida, type MencaoLida, type VersaoLida } from '../src/modelo/avisosDoHoje';

const IARA = { nome: 'Iara Lopes', email: 'iara@exemplo.com' };
const TEO = { nome: 'Téo Barreto', email: 'teo@exemplo.com' };
const NOVELA = { claquete: 'Novela Lua Cheia 01/12 (AH)', designers: ['Nina Prado'], artes: ['HOJE', 'AMANHÃ', 'ALTERAÇÃO: TROCAR 21H POR 22H'] };
const producoes: Record<string, typeof NOVELA> = { p1: NOVELA, p2: { claquete: 'Clube do Riso 30/11 SP', designers: ['Dora Lima'], artes: ['ALTERAÇÃO: SELO'] } };
const achar = (id: string) => producoes[id] ?? null;

const evento = (id: string, producao: string, nome: string, quem = IARA, quando = '2026-11-30T12:31:00.000Z') => ({ id, producao, nome, quem, quando });

describe('as alterações que viram aviso', () => {
  it('a alteração pedida num card da pessoa vira aviso, com quem pediu, quando e o card', () => {
    const r = alteracoesParaAvisar([evento('e1', 'p1', 'ALTERAÇÃO: TROCAR 21H POR 22H')], { email: 'nina@exemplo.com', designer: 'Nina Prado', producao: achar });
    expect(r).toEqual([{ evento: 'e1', producao: 'p1', claquete: NOVELA.claquete, quem: IARA, nome: 'ALTERAÇÃO: TROCAR 21H POR 22H', quando: '2026-11-30T12:31:00.000Z' }]);
  });

  it('só nos cards em que a pessoa é designer, sem as dela, sem as artes do pedido e sem a alteração que já saiu do card', () => {
    const eventos = [
      evento('e1', 'p2', 'ALTERAÇÃO: SELO'),
      evento('e2', 'p1', 'ALTERAÇÃO: TROCAR 21H POR 22H', { nome: 'Nina Prado', email: 'nina@exemplo.com' }),
      evento('e3', 'p1', 'DOMINGO'),
      evento('e4', 'p1', 'ALTERAÇÃO: TIRAR O SELO'),
      evento('e5', 'p9', 'ALTERAÇÃO: QUALQUER'),
    ];
    expect(alteracoesParaAvisar(eventos, { email: 'Nina@Exemplo.com', designer: 'nina prado', producao: achar })).toEqual([]);
  });

  it('sem o designer ligado, nenhuma alteração', () => {
    expect(alteracoesParaAvisar([evento('e1', 'p1', 'ALTERAÇÃO: TROCAR 21H POR 22H')], { email: 'nina@exemplo.com', designer: null, producao: achar })).toEqual([]);
  });
});

describe('a versão nova do roteiro que vira aviso (#572)', () => {
  const versao = (id: string, producao: string, depois: string, campo = 'nova', quem = IARA) => ({ id, producao, campo, depois, quem, quando: '2026-11-30T15:00:00.000Z' });

  it('a V2 e a letra B que ficaram com o card da pessoa viram aviso, escritas como a tela escreve', () => {
    const r = versoesParaAvisar([versao('v1', 'p1', 'V2'), versao('v2', 'p1', 'B'), versao('v3', 'p1', 'B V2')], { email: 'nina@exemplo.com', designer: 'Nina Prado', producao: achar });
    expect(r.map((v) => [v.evento, v.marca, v.claquete])).toEqual([
      ['v1', 'V2', NOVELA.claquete],
      ['v2', 'B', NOVELA.claquete],
      ['v3', 'B V2', NOVELA.claquete],
    ]);
  });

  it('nunca a primeira ("V1", "A V1"), nem a resposta da liberação corrigida, nem o card dos outros, nem a dela', () => {
    const eventos = [
      versao('v1', 'p1', 'V1'),
      versao('v2', 'p1', 'A V1'),
      versao('v3', 'p1', 'V2', 'corrigida'),
      versao('v4', 'p2', 'V2'),
      versao('v5', 'p1', 'V2', 'nova', { nome: 'Nina Prado', email: 'nina@exemplo.com' }),
      versao('v6', 'p9', 'V2'),
    ];
    expect(versoesParaAvisar(eventos, { email: 'nina@exemplo.com', designer: 'Nina Prado', producao: achar })).toEqual([]);
    expect(versoesParaAvisar([versao('v1', 'p1', 'V2')], { email: 'nina@exemplo.com', designer: null, producao: achar })).toEqual([]);
  });

  it('entra nos avisos com as menções e as alterações, na ordem, e diz "passou o roteiro para a V2"; sai no ×', () => {
    const v: VersaoLida = { evento: 'v1', producao: 'p1', claquete: NOVELA.claquete, quem: IARA, marca: 'V2', quando: '2026-11-30T15:00:00.000Z' };
    const r = avisosDoHoje({ mencoes: [], alteracoes: [alteracao('e1', 'ALTERAÇÃO: SELO')], versoes: [v], dispensados: [] });
    expect(r.map((a) => [a.id, a.tipo, a.texto])).toEqual([
      ['versao:v1', 'versao', 'V2'],
      ['alteracao:e1', 'alteracao', 'SELO'],
    ]);
    expect(oQueFez(r[0])).toBe('passou o roteiro para a V2');
    expect(oQueFez({ tipo: 'versao', n: 1, texto: 'B' })).toBe('passou o roteiro para a B');
    expect(avisosDoHoje({ mencoes: [], alteracoes: [], versoes: [v], dispensados: ['versao:v1'] })).toEqual([]);
  });
});

const alteracao = (evento: string, nome: string, quando = '2026-11-30T12:31:00.000Z', quem = IARA, producao = 'p1'): AlteracaoLida => ({ evento, producao, claquete: 'Novela Lua Cheia 01/12 (AH)', quem, nome, quando });
const mencao = (comentario: string, quando: string, texto = '@Nina o bloco 2 entra antes do intervalo?', autor = TEO, producao = 'p2', doPedido = false): MencaoLida => ({ comentario, producao, claquete: 'Clube do Riso 30/11 SP', autor, texto, quando, doPedido });

describe('os avisos do Hoje', () => {
  it('as menções e as alterações, o mais novo primeiro', () => {
    const r = avisosDoHoje({ mencoes: [mencao('c1', '2026-11-30T12:58:00.000Z')], alteracoes: [alteracao('e1', 'ALTERAÇÃO: TROCAR 21H POR 22H NA ARTE HOJE')], dispensados: [] });
    expect(r).toEqual([
      { id: 'mencao:c1', tipo: 'mencao', quem: TEO, quando: '2026-11-30T12:58:00.000Z', texto: '@Nina o bloco 2 entra antes do intervalo?', n: 1, producao: 'p2', claquete: 'Clube do Riso 30/11 SP' },
      { id: 'alteracao:e1', tipo: 'alteracao', quem: IARA, quando: '2026-11-30T12:31:00.000Z', texto: 'TROCAR 21H POR 22H NA ARTE HOJE', n: 1, producao: 'p1', claquete: 'Novela Lua Cheia 01/12 (AH)' },
    ]);
  });

  it('as alterações pedidas de uma vez (o mesmo card, a mesma pessoa, o mesmo instante) são um aviso só', () => {
    const r = avisosDoHoje({ mencoes: [], alteracoes: [alteracao('e1', 'ALTERAÇÃO: CHROMA'), alteracao('e2', 'ALTERAÇÃO: SELO'), alteracao('e3', 'ALTERAÇÃO: GC', '2026-11-30T14:00:00.000Z')], dispensados: [] });
    expect(r.map((a) => [a.id, a.texto, a.n])).toEqual([
      ['alteracao:e3', 'GC', 1],
      ['alteracao:e1', 'CHROMA, SELO', 2],
    ]);
  });

  it('o aviso do pedido avulso (o comentário ao designer junto com a alteração) não repete a alteração; a menção de verdade fica', () => {
    const r = avisosDoHoje({
      mencoes: [mencao('c1', '2026-11-30T12:31:01.000Z', 'Pedido avulso: 1 alteração (SELO).', IARA, 'p1', true), mencao('c2', '2026-11-30T12:31:30.000Z', '@Nina e o selo?', IARA, 'p1')],
      alteracoes: [alteracao('e1', 'ALTERAÇÃO: SELO')],
      dispensados: [],
    });
    expect(r.map((a) => a.id)).toEqual(['mencao:c2', 'alteracao:e1']);
  });

  it('o aviso tirado no × não volta', () => {
    const r = avisosDoHoje({ mencoes: [mencao('c1', '2026-11-30T12:58:00.000Z')], alteracoes: [alteracao('e1', 'ALTERAÇÃO: SELO')], dispensados: ['mencao:c1'] });
    expect(r.map((a) => a.id)).toEqual(['alteracao:e1']);
  });
});

describe('quando o aviso chegou', () => {
  it('hoje, só a hora; antes, o dia e a hora', () => {
    expect(quandoDoAviso('2026-11-30T12:58:00.000Z', '2026-11-30')).toBe('9h58');
    expect(quandoDoAviso('2026-11-29T19:00:00.000Z', '2026-11-30')).toBe('ontem, 16h');
    expect(quandoDoAviso('2026-11-27T14:00:00.000Z', '2026-11-30')).toBe('sex 27/11, 11h');
    expect(quandoDoAviso('', '2026-11-30')).toBe('');
  });
});
