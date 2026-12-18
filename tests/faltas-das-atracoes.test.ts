import { describe, expect, it } from 'vitest';
import { atracoesComFalta, faltasDaAtracao, palpiteDaCategoria, palpiteDasKeys, producoesQueAKeyLiga, type AtracaoDoCadastro } from '../src/modelo/faltasDasAtracoes';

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
    expect(palpiteDasKeys('Copa das Ruas', sem.slice(0, 1))).toEqual({ valor: ['COPA DAS RUAS'] });
    expect(palpiteDasKeys('Copa das Ruas', sem)).toEqual({ valor: ['COPA DAS RUAS', 'COPA RUAS'], aviso: 'COPA RUAS se parece com o nome, mas não é o começo dele.' });
    expect(palpiteDasKeys('Torneio da Arena', sem)?.aviso).toBeTruthy();
  });

  it('sem key parecida, sem palpite', () => {
    expect(palpiteDasKeys('Show da Laje', sem)).toBeUndefined();
  });

  it('as claquetes que chegaram sem achar a atração vão junto', () => {
    const [copa] = atracoesComFalta({ atracoes: [atracao('r1', 'Copa das Ruas', { categoria: 'ESPORTES' })], semCadastro: sem });
    expect(copa.claquetes).toEqual(['COPA DAS RUAS 12/12 RJ', 'COPA RUAS 14/12 SP']);
    expect(copa.faltas).toEqual([{ campo: 'keys', palpite: expect.objectContaining({ valor: ['COPA DAS RUAS', 'COPA RUAS'] }) }]);
  });

  it('incerto quando outra atração tem nome que começa pela key: COPA para a Copa América, com a Copa do Mundo também', () => {
    const copa = [{ key: 'COPA', claquetes: ['COPA 12/12 SP'], sugestao: 'Copa América' }];
    expect(palpiteDasKeys('Copa América', copa, ['Copa América'])).toEqual({ valor: ['COPA'] });
    expect(palpiteDasKeys('Copa América', copa, ['Copa América', 'Copa do Mundo'])).toEqual({ valor: ['COPA'], aviso: 'Copa do Mundo também começa por COPA.' });
  });

  it('incerto quando a semelhança da key empatou com outra atração', () => {
    const empatada = [{ key: 'ARENA', claquetes: ['ARENA 12/12 SP'], sugestao: 'Arena Fictícia', empate: true }];
    expect(palpiteDasKeys('Arena Fictícia', empatada, ['Arena Fictícia'])?.aviso).toBe('A key se parece também com outra atração.');
  });

  it('o aviso do palpite incerto não manda conferir (o glossário evita a palavra)', () => {
    const palpites = [palpiteDasKeys('Copa das Ruas', sem), palpiteDasKeys('Torneio da Arena', sem)];
    for (const p of palpites) expect(p?.aviso).not.toMatch(/confira/i);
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

  it('o ano, o número e a palavra genérica não fazem duas atrações parecidas', () => {
    const doAno = [atracao('r6', 'Show da Virada 2026', { categoria: 'VARIEDADES' }), atracao('r7', 'Festa 2026', { categoria: 'VARIEDADES' }), atracao('r8', 'Especial Globo de Natal', { categoria: 'SHOWS' })];
    expect(palpiteDaCategoria('Retrospectiva 2026', doAno)).toBeUndefined();
    expect(palpiteDaCategoria('Especial Globo Fictício', doAno)).toBeUndefined();
  });
});

describe('o palpite do caminho (#601)', () => {
  const rede = (pasta: string) => ({ projeto: `\\\\srv-ficticio\\VFX\\PROJETOS\\ESPORTES\\${pasta}`, output: '' });
  const daCategoria = (id: string, pasta: string, digitada: string) => atracao(id, pasta, { categoria: 'ESPORTES', keys: keys(pasta), pastasDigitadas: { projeto: digitada, output: 'X' }, pastasDeRede: rede(pasta) });

  it('a parte certa sai dos caminhos de rede calculados, não do digitado (a letra do disco), e é sempre incerta', () => {
    const atracoes = [daCategoria('r1', 'COPA_DO_BAIRRO', 'Z:\\VFX\\PROJETOS\\ESPORTES\\COPA_DO_BAIRRO'), daCategoria('r2', 'REMO', 'Z:\\VFX\\PROJETOS\\ESPORTES\\REMO'), atracao('r3', 'Copa do Vale', { categoria: 'ESPORTES', keys: keys('COPA VALE'), pastasDigitadas: { projeto: '', output: 'X' } })];
    const [vale] = atracoesComFalta({ atracoes });
    expect(vale.faltas).toEqual([{ campo: 'projeto', palpite: { valor: '\\\\srv-ficticio\\VFX\\PROJETOS\\ESPORTES\\', aviso: 'Complete o caminho' } }]);
  });

  it('sem categoria, o caminho falta sem palpite; a área sem campo digitado não falta', () => {
    const [sem] = atracoesComFalta({ atracoes: [daCategoria('r1', 'REMO', 'Z:\\X'), atracao('r2', 'Copa do Vale', { keys: keys('COPA VALE'), pastasDigitadas: { projeto: '' } })] });
    expect(sem.faltas).toEqual([{ campo: 'projeto' }, { campo: 'categoria' }]);
  });
});

describe('a contagem', () => {
  it('sem palpites: só as faltas, sem claquetes nem Produções', () => {
    const lista = atracoesComFalta({ atracoes: [atracao('r1', 'Copa das Ruas'), atracao('r2', 'Copa do Bairro', { categoria: 'ESPORTES', keys: keys('COPA BAIRRO') })], semCadastro: [{ key: 'COPA RUAS', claquetes: ['COPA RUAS 1/12 SP'], sugestao: 'Copa das Ruas' }], palpites: false });
    expect(lista).toEqual([{ id: 'r1', nome: 'Copa das Ruas', categoria: '', keys: [], faltas: [{ campo: 'keys' }, { campo: 'categoria' }], claquetes: [], ligaveis: [] }]);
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

  it('o nome escrito na cabeça liga quando nenhuma key abre a claquete', () => {
    const producoesComNome = [{ id: 'p5', claquete: 'FESTIVAL INVENTADO 19/12 SP', praca: 'SP' }];
    expect(producoesQueAKeyLiga('Festival Inventado', ['FEST INV'], [{ nome: 'Festival Inventado', chaves: [] }], producoesComNome).map((p) => p.id)).toEqual(['p5']);
  });

  it('no empate de tamanho, a key de outra atração fica na frente', () => {
    const todas = [{ nome: 'Ruas Outra', chaves: ['COPA RUAS'] }];
    expect(producoesQueAKeyLiga('Copa das Ruas', ['COPA RUAS'], todas, producoes)).toEqual([]);
  });

  it('a lista leva as Produções que a key do palpite liga', () => {
    const [copa] = atracoesComFalta({ atracoes: [atracao('r1', 'Copa das Ruas')], semCadastro: [{ key: 'COPA RUAS', claquetes: ['COPA RUAS 19/12 SP'], sugestao: 'Copa das Ruas' }], producoesSemAtracao: producoes });
    expect(copa.ligaveis.map((p) => p.id)).toEqual(['p1', 'p2']);
  });
});
