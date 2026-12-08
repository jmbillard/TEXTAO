import { describe, expect, it } from 'vitest';
import { TOKENS, letraDoNome, nomeDePasta, partesDoPadrao, preencherTokens, tokensQueFaltam, valoresDosTokens } from '../src/modelo/tokensDoCaminho';

/* Os tokens dos caminhos (#244): o mesmo vocabulário e o mesmo significado dos tipos de projeto do Padeiro (aba
   PROJETO; o fillPattern de extension/client/js/attractions.js e o fillWhat de project.js), para os dois darem sempre
   o mesmo caminho. Os casos do Padeiro vêm da documentação dele (docs/producoes.md, docs/projeto.md,
   docs/webhook-filmes.md) e do código; os servidores e as pastas são inventados. */

const NOV = new Date(2026, 10, 29, 10); // 29/11/2026
const DEZ = new Date(2026, 11, 3, 10); // 03/12/2026
const MAR = new Date(2026, 2, 10, 10); // 10/03/2026

describe('o nome de pasta (o aepName do Padeiro)', () => {
  it('sem acentos e símbolos, em maiúsculas, com espaço simples', () => {
    expect(nomeDePasta('Domingão')).toBe('DOMINGAO');
    expect(nomeDePasta('NÃO! NÃO OLHE!')).toBe('NAO NAO OLHE');
    expect(nomeDePasta('  Lá na Minha   Terra ')).toBe('LA NA MINHA TERRA');
    expect(nomeDePasta('Chef(Fut) 3/11')).toBe('CHEF FUT 3 11');
  });
});

describe('a letra (a pasta da letra dos filmes)', () => {
  it('a primeira letra do nome sem o artigo; números dão #', () => {
    expect(letraDoNome('Os Três Patetas')).toBe('T');
    expect(letraDoNome('O Mentiroso')).toBe('M');
    expect(letraDoNome('The Batman')).toBe('B');
    expect(letraDoNome('Uma Noite')).toBe('N');
    expect(letraDoNome('300')).toBe('#');
    // o artigo sozinho é o nome
    expect(letraDoNome('O')).toBe('O');
  });

  // #518: a letra é a do letterOf do Padeiro (extension/client/js/attractions.js), não a da fórmula do cadastro
  // (títulos inventados)
  it('a mesma letra do Padeiro: acentos, pontuação no começo e os artigos dele (com o AN)', () => {
    expect(letraDoNome('Á Beira do Teste')).toBe('B');
    expect(letraDoNome('Ébano Falso')).toBe('E');
    expect(letraDoNome('Ônibus de Mentira')).toBe('O');
    // o apóstrofo e os pontos viram espaço antes de tirar o artigo
    expect(letraDoNome("O'Teste")).toBe('T');
    expect(letraDoNome('A.B.C. do Faz de Conta')).toBe('B');
    expect(letraDoNome('...E o Teste Seguiu')).toBe('E');
    // a pontuação do começo sai: os parênteses, as aspas, o "¿" e o travessão não mandam para a pasta #
    expect(letraDoNome('!Grito Falso')).toBe('G');
    expect(letraDoNome('(Quinhentos) Dias Falsos')).toBe('Q');
    expect(letraDoNome('"Aspas" de Teste')).toBe('A');
    expect(letraDoNome('¿Quem Testou?')).toBe('Q');
    expect(letraDoNome('— Travessão de Teste')).toBe('T');
    expect(letraDoNome('12 Testes')).toBe('#');
    // o AN é artigo, como no Padeiro
    expect(letraDoNome('An Imaginary Test')).toBe('I');
    expect(letraDoNome('Umas Férias Falsas')).toBe('F');
    expect(letraDoNome('Ñandu Falso')).toBe('N');
  });

  it('a letra do Padeiro e a do PROMeiro são a mesma em todos os casos (o letterOf copiado daqui, só leitura)', () => {
    // o letterOf do Padeiro, como está em extension/client/js/attractions.js (o aepName e a lista de artigos dele)
    const aepName = (t: string) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
    const letterOf = (title: string) => {
      const words = aepName(title).split(' ');
      if (words.length > 1 && ['O', 'A', 'OS', 'AS', 'UM', 'UMA', 'UNS', 'UMAS', 'THE', 'AN'].indexOf(words[0]) >= 0) words.shift();
      const c = (words[0] || '').charAt(0);
      return /[A-Z]/.test(c) ? c : '#';
    };
    const titulos = ["O'Teste", 'An Imaginary Test', 'A.B.C. do Faz de Conta', '(Quinhentos) Dias Falsos', '¿Quem Testou?', 'Os Três Patetas', 'O', 'An', '300', 'D’Artagnan de Mentira', 'The Teste', 'Ãnimo Falso'];
    for (const t of titulos) expect(letraDoNome(t), t).toBe(letterOf(t));
  });
});

describe('os tokens do Padeiro', () => {
  it('{atracao} e {ano}: …/SHOWS/{atracao}/{ano} → …/SHOWS/DOMINGAO/2026', () => {
    expect(preencherTokens('//arte-srv/VFX/SHOWS/{atracao}/{ano}', { atracao: 'Domingão', agora: NOV })).toBe('//arte-srv/VFX/SHOWS/DOMINGAO/2026');
  });

  it('{letra}: …/FILMES/TITULOS/_{letra}_/{atracao} → …/_T_/OS TRES PATETAS', () => {
    expect(preencherTokens('/Volumes/VFX/FILMES/TITULOS/_{letra}_/{atracao}', { atracao: 'Os Três Patetas', agora: NOV })).toBe('/Volumes/VFX/FILMES/TITULOS/_T_/OS TRES PATETAS');
  });

  it('{ano_producao}: o ano do filme; sem ano, o token sai junto dos parênteses e do espaço antes', () => {
    const padrao = '…/_{letra}_/{atracao} ({ano_producao})';
    expect(preencherTokens(padrao, { atracao: 'Não! Não Olhe!', anoProducao: 2022, agora: NOV })).toBe('…/_N_/NAO NAO OLHE (2022)');
    expect(preencherTokens(padrao, { atracao: 'Não! Não Olhe!', anoProducao: '2022', agora: NOV })).toBe('…/_N_/NAO NAO OLHE (2022)');
    expect(preencherTokens(padrao, { atracao: 'Não! Não Olhe!', agora: NOV })).toBe('…/_N_/NAO NAO OLHE');
    expect(preencherTokens('{atracao} [{ano_producao}]', { atracao: 'Nope', anoProducao: '22', agora: NOV })).toBe('NOPE');
    expect(preencherTokens('{atracao} {ano_producao}', { atracao: 'Nope', agora: NOV })).toBe('NOPE');
  });

  it('os meses: {mes} com dois algarismos e os por extenso como os nomes de pasta (sem acento: MARCO)', () => {
    expect(preencherTokens('{mes} {mes_extenso}', { agora: MAR })).toBe('03 MARCO');
    expect(preencherTokens('{proximo_mes} {proximo_mes_num} {ano_proximo_mes}', { agora: MAR })).toBe('ABRIL 04 2026');
  });

  it('o MOOD MENSAL: {proximo_mes} NA GLOBO, em novembro, é DEZEMBRO; em dezembro, JANEIRO do ano que vem', () => {
    expect(preencherTokens('{proximo_mes} NA GLOBO', { agora: NOV })).toBe('DEZEMBRO NA GLOBO');
    expect(preencherTokens('MOOD MENSAL/{ano_proximo_mes}/{proximo_mes_num} {proximo_mes}', { agora: NOV })).toBe('MOOD MENSAL/2026/12 DEZEMBRO');
    expect(preencherTokens('MOOD MENSAL/{ano_proximo_mes}/{proximo_mes_num} {proximo_mes}', { agora: DEZ })).toBe('MOOD MENSAL/2027/01 JANEIRO');
    // o {ano} continua o de agora
    expect(preencherTokens('{ano}', { agora: DEZ })).toBe('2026');
  });

  it('o mês do card (JANEIRO NA GLOBO) vale mais que hoje: os tokens de mês e de ano são os dele', () => {
    const mes = { indice: 0, ano: 2027 };
    expect(preencherTokens('{ano}/{mes} {mes_extenso}', { agora: NOV, mes })).toBe('2027/01 JANEIRO');
    expect(preencherTokens('{ano_proximo_mes}/{proximo_mes_num} {proximo_mes}', { agora: NOV, mes })).toBe('2027/01 JANEIRO');
  });

  it('o ano escolhido na claquete (o BBB do ano que vem começa antes): {ano} e {ano_proximo_mes}', () => {
    expect(preencherTokens('BBB {ano}', { agora: NOV, ano: 2027 })).toBe('BBB 2027');
    expect(preencherTokens('{ano_proximo_mes}', { agora: NOV, ano: 2027 })).toBe('2027');
  });

  it('{tipo} e {categoria} (o nome antigo, ainda aceito) são o mesmo', () => {
    expect(preencherTokens('~/Desktop/{tipo}/{atracao}', { atracao: 'Vem pro Show', tipo: 'Show', agora: NOV })).toBe('~/Desktop/SHOW/VEM PRO SHOW');
    expect(preencherTokens('{categoria}', { tipo: 'Música', agora: NOV })).toBe('MUSICA');
  });

  it('{o_que_e}: o que se digita depois da atração; sem ele, o pedaço some', () => {
    const padrao = '//arte-srv/OUT/VTs/{atracao}/{o_que_e}';
    expect(preencherTokens(padrao, { atracao: 'VT Reunião', oQueE: 'chamada', agora: NOV })).toBe('//arte-srv/OUT/VTs/VT REUNIAO/CHAMADA');
    expect(preencherTokens(padrao, { atracao: 'VT Reunião', oQueE: '', agora: NOV })).toBe('//arte-srv/OUT/VTs/VT REUNIAO');
    // no nome do arquivo, o o que é entra no lugar do token
    expect(preencherTokens('{o_que_e} DO {atracao}', { atracao: 'VT Reunião', oQueE: 'Chamada', agora: NOV })).toBe('CHAMADA DO VT REUNIAO');
    // o caminho do Windows continua com a barra dele
    expect(preencherTokens('\\\\arte-srv\\OUT\\{atracao}\\{o_que_e}', { atracao: 'Festa', oQueE: '', agora: NOV })).toBe('\\\\arte-srv\\OUT\\FESTA');
  });

  it('o que não é token (ou não tem valor) fica como está', () => {
    expect(preencherTokens('…/{nada}/{atracao}', { atracao: 'Festa', agora: NOV })).toBe('…/{nada}/FESTA');
    expect(preencherTokens('…/{atracao}/{o_que_e}', { agora: NOV })).toBe('…/{atracao}/{o_que_e}');
  });
});

describe('os tokens que só o PROMeiro tem', () => {
  it('{claquete}: o nome da pasta, sem o código das versões; {praca}; {edit}: EDIT SP só para a SP', () => {
    const ctx = { claquete: 'DONASITIO CH1 14/12', praca: 'sp', agora: NOV };
    expect(preencherTokens('{edit}/{praca}/{claquete}', ctx)).toBe('EDIT SP/SP/DONASITIO CH1 14-12');
    expect(preencherTokens('{edit}', { praca: 'RJ', agora: NOV })).toBe('EDIT RJ');
    expect(preencherTokens('{edit}', { praca: '', agora: NOV })).toBe('EDIT RJ');
    // sem a praça, o {edit} não se sabe
    expect(preencherTokens('{edit}', { agora: NOV })).toBe('{edit}');
  });
});

describe('a lista e os valores de exemplo', () => {
  it('os tokens do Padeiro, na ordem dele, e os do PROMeiro marcados', () => {
    expect(TOKENS.filter((t) => !t.soNoPromeiro).map((t) => t.nome)).toEqual(['atracao', 'ano', 'mes', 'mes_extenso', 'proximo_mes', 'proximo_mes_num', 'ano_proximo_mes', 'ano_producao', 'letra', 'o_que_e', 'tipo', 'categoria']);
    expect(TOKENS.filter((t) => t.soNoPromeiro).map((t) => t.nome)).toEqual(['claquete', 'praca', 'edit']);
  });
  it('o valor de cada token para a atração aberta', () => {
    const v = valoresDosTokens({ atracao: 'Os Três Patetas', tipo: 'Filme', claquete: 'PATETAS 2/12', praca: 'RJ', agora: NOV });
    expect(v).toMatchObject({ atracao: 'OS TRES PATETAS', ano: '2026', mes: '11', mes_extenso: 'NOVEMBRO', letra: 'T', tipo: 'FILME', categoria: 'FILME', claquete: 'PATETAS 2-12', praca: 'RJ', edit: 'EDIT RJ' });
    expect(v.ano_producao).toBeNull();
  });
});

describe('o padrão em partes (as pílulas) e o que falta', () => {
  it('o texto e os tokens, na ordem', () => {
    expect(partesDoPadrao('\\\\srv\\{atracao}\\{ano} x')).toEqual([{ texto: '\\\\srv\\' }, { texto: '{atracao}', token: 'atracao' }, { texto: '\\' }, { texto: '{ano}', token: 'ano' }, { texto: ' x' }]);
    expect(partesDoPadrao('')).toEqual([]);
    // o que não é token conhecido também vira pílula (marcada), para ver o erro
    expect(partesDoPadrao('{xyz}')).toEqual([{ texto: '{xyz}', token: 'xyz', desconhecido: true }]);
  });
  it('os tokens que ficaram sem valor', () => {
    expect(tokensQueFaltam('…/{atracao}/2026/{nada}')).toEqual(['atracao', 'nada']);
    expect(tokensQueFaltam('…/FESTA')).toEqual([]);
  });
});
