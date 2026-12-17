import { describe, expect, it } from 'vitest';
import { atracoesComFalta, faltasDaAtracao, keyDeOutra, keysDoTexto, palpiteDaCategoria, palpiteDasKeys, producoesQueAKeyLiga, type AtracaoDoCadastro } from '../src/modelo/faltasDasAtracoes';

/* As faltas e os palpites da aba Atrações das Pendências (#600), com atrações, keys e claquetes inventadas. */

const atracao = (id: string, nome: string, o: Partial<AtracaoDoCadastro> = {}): AtracaoDoCadastro => ({ id, nome, categoria: '', acervo: '', keys: [], ...o });
const keys = (...k: string[]) => k.map((key) => ({ key }));

describe('as faltas da atração', () => {
  it('sem key e sem categoria; o acervo vazio vale "próprio" e não é falta', () => {
    expect(faltasDaAtracao(atracao('r1', 'Copa das Ruas'))).toEqual(['keys', 'categoria']);
    expect(faltasDaAtracao(atracao('r1', 'Copa das Ruas', { keys: keys('COPA RUAS'), categoria: 'ESPORTES', acervo: '' }))).toEqual([]);
    expect(faltasDaAtracao(atracao('r1', 'Copa das Ruas', { keys: keys('  '), categoria: 'ESPORTES' }))).toEqual(['keys']);
  });

  it('a atração completa não entra na lista, nem a de acervo vazio', () => {
    const lista = atracoesComFalta({ atracoes: [atracao('r1', 'Completa Fictícia', { keys: keys('COMPLETA'), categoria: 'SHOWS', acervo: '' }), atracao('r2', 'Sem Key Fictícia', { categoria: 'SHOWS' })], semCadastro: [] });
    expect(lista.map((a) => a.nome)).toEqual(['Sem Key Fictícia']);
    expect(lista[0].faltas).toEqual([{ campo: 'keys' }]);
  });
});

describe('o palpite das keys', () => {
  const sem = [
    { key: 'COPA DAS RUAS', claquetes: ['COPA DAS RUAS 12/12 RJ'], sugestao: 'Copa das Ruas' },
    { key: 'COPA RUAS', claquetes: ['COPA RUAS 14/12 SP'], sugestao: 'Copa das Ruas' },
    { key: 'ARENA', claquetes: ['ARENA 10/12 SP'], sugestao: 'Torneio da Arena' },
  ];

  it('as keys do Sem cadastro parecidas com a atração; firme quando toda key começa o nome', () => {
    expect(palpiteDasKeys('Copa das Ruas', sem.slice(0, 1))).toEqual({ valor: 'COPA DAS RUAS' });
    expect(palpiteDasKeys('Copa das Ruas', sem)).toEqual({ valor: 'COPA DAS RUAS, COPA RUAS', aviso: expect.stringMatching(/confira/) });
    expect(palpiteDasKeys('Torneio da Arena', sem)?.aviso).toBeTruthy();
  });

  it('sem key parecida, sem palpite', () => {
    expect(palpiteDasKeys('Show da Laje', sem)).toBeUndefined();
  });

  it('as claquetes que chegaram sem achar a atração vão junto', () => {
    const [copa] = atracoesComFalta({ atracoes: [atracao('r1', 'Copa das Ruas', { categoria: 'ESPORTES' })], semCadastro: sem });
    expect(copa.claquetes).toEqual(['COPA DAS RUAS 12/12 RJ', 'COPA RUAS 14/12 SP']);
    expect(copa.faltas).toEqual([{ campo: 'keys', palpite: expect.objectContaining({ valor: 'COPA DAS RUAS, COPA RUAS' }) }]);
  });
});

describe('o palpite da categoria', () => {
  const outras = [
    atracao('r2', 'Copa do Bairro', { categoria: 'ESPORTES' }),
    atracao('r3', 'Copa da Praia', { categoria: 'ESPORTES' }),
    atracao('r4', 'Ruas em Festa', { categoria: 'SHOWS' }),
    atracao('r5', 'Laje Cultural', { categoria: 'SHOWS' }),
  ];

  it('firme quando duas ou mais parecidas concordam e nenhuma discorda', () => {
    expect(palpiteDaCategoria('Copa Fictícia', outras)).toEqual({ valor: 'ESPORTES' });
  });

  it('incerto com uma parecida só, ou com parecidas que discordam', () => {
    expect(palpiteDaCategoria('Show da Laje', outras)).toEqual({ valor: 'SHOWS', aviso: expect.any(String) });
    expect(palpiteDaCategoria('Copa das Ruas', outras)).toEqual({ valor: 'ESPORTES', aviso: '2 das 3 atrações parecidas são desta categoria.' });
  });

  it('sem parecida, sem palpite', () => {
    expect(palpiteDaCategoria('Novela Inventada', outras)).toBeUndefined();
  });
});

describe('a conferência da key', () => {
  const todas = [atracao('r1', 'Torneio da Arena', { keys: keys('ARENA') }), atracao('r2', 'Copa das Ruas')];

  it('a key que já é de outra atração avisa, sem caixa nem acento', () => {
    expect(keyDeOutra(['arêna'], 'r2', todas)).toEqual({ key: 'ARENA', dona: 'Torneio da Arena', aviso: 'ARENA já é key de Torneio da Arena.' });
    expect(keyDeOutra(['COPA RUAS'], 'r2', todas)).toBeNull();
    expect(keyDeOutra(['ARENA'], 'r1', todas)).toBeNull();
  });

  it('as keys de um campo: a vírgula separa, sem repetir', () => {
    expect(keysDoTexto('copa ruas, Copa Ruas,  arena ')).toEqual(['COPA RUAS', 'ARENA']);
  });
});

describe('as Produções que a key liga', () => {
  const producoes = [
    { id: 'p1', claquete: 'COPA RUAS 19/12 SP', praca: 'SP' },
    { id: 'p2', claquete: 'COPA RUAS (Feminino) 20/12 RJ', praca: 'RJ' },
    { id: 'p3', claquete: 'OUTRA COISA 20/12 RJ', praca: 'RJ' },
  ];

  it('as Produções sem atração cuja claquete acha a atração com a key nova', () => {
    expect(producoesQueAKeyLiga('Copa das Ruas', ['COPA RUAS'], [], producoes).map((p) => p.id)).toEqual(['p1', 'p2']);
    expect(producoesQueAKeyLiga('Copa das Ruas', [], [], producoes)).toEqual([]);
  });

  it('a key mais longa de outra atração ganha, como na leitura de sempre', () => {
    const todas = [{ nome: 'Copa Ruas Feminino', chaves: ['COPA RUAS FEMININO'] }];
    const comFeminino = [...producoes, { id: 'p4', claquete: 'COPA RUAS FEMININO 21/12 SP', praca: 'SP' }];
    expect(producoesQueAKeyLiga('Copa das Ruas', ['COPA RUAS'], todas, comFeminino).map((p) => p.id)).toEqual(['p1', 'p2']);
  });

  it('a lista leva as Produções que a key do palpite liga', () => {
    const [copa] = atracoesComFalta({ atracoes: [atracao('r1', 'Copa das Ruas')], semCadastro: [{ key: 'COPA RUAS', claquetes: ['COPA RUAS 19/12 SP'], sugestao: 'Copa das Ruas' }], producoesSemAtracao: producoes });
    expect(copa.ligaveis.map((p) => p.id)).toEqual(['p1', 'p2']);
  });
});
