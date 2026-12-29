// @vitest-environment node
import { describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarProducoes, criarTabelaDasProducoes } from '../servidor/producoes.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarAtracaoDaProducao } from '../servidor/atracao-da-producao.mjs';
import { PRACAS_DE_FABRICA } from '../src/modelo/pracas.ts';
import { blocoDoCard } from '../src/modelo/producoesPorPraca.ts';

/* #282: as Produções no SQLite com o que a regra das praças sem opção no Trello lê (as etiquetas do card e o card da
   prévia), a atração da sessão no lugar do filme e o designer que o card ganhou do card do filme no envio. Nada vai ao
   Trello: o Teable é de mentira (as linhas da releitura). */

const CARD_DA_SESSAO = 'c0ffee000000000000000282';
const QUEM = { email: 'ana@empresa.com', nome: 'Ana' };
const linha = (o: Record<string, unknown> = {}) => ({
  registro: 'recSessao',
  card: CARD_DA_SESSAO,
  claquete: 'SESSAO DE SABADO 12/12 - ESPOSA DE MENTIRINHA',
  praca: '',
  status: [] as string[],
  designers: [] as string[],
  artes: ['TÍTULO'],
  artesQuantidade: 1,
  entrada: '2026-11-30T12:00:00.000Z',
  entrega: null,
  arquivado: false,
  entregue: false,
  filme: { id: 'recFilmeEsposa', titulo: 'ESPOSA DE MENTIRINHA (2011)' },
  prioridade: '',
  complexidade: '',
  modificadoEm: '2026-11-30T12:00:00.000Z',
  ...o,
});
/** A atração pela claquete: a sessão, pelo começo (a key do cadastro). */
const NA_KEY = [{ nome: 'Sessão de Sábado', chaves: ['SESSAO DE SABADO'] }];
const comOCadastro = (programas: typeof NA_KEY, db = abrirBanco(':memory:')) => criarProducoes(db, { atracao: criarAtracaoDaProducao({ programas: () => programas, pracas: () => PRACAS_DE_FABRICA }) });

describe('o card de atração da sessão (o do IBMS, ligado a um filme)', () => {
  it('mostra a atração da sessão, não o filme; fica na praça da exibição, com o filme só como vínculo', () => {
    const db = abrirBanco(':memory:');
    const producoes = comOCadastro(NA_KEY, db);
    producoes.reler([linha()], PRACAS_DE_FABRICA, '2026-11-30T12:05:00.000Z');
    const [c] = producoes.naTela('2026-11-01T00:00:00.000Z');
    expect(c).toMatchObject({ claquete: 'SESSAO DE SABADO 12/12 - ESPOSA DE MENTIRINHA', atracao: 'Sessão de Sábado', praca: 'G5', filme: true });
    expect(c.daPrevia).toBeUndefined();
    expect(blocoDoCard(c, PRACAS_DE_FABRICA)).toBe('G5');
    // #312: a sessão fora do cadastro não vira o filme (a claquete nomeia a sessão antes do filme): fica sem atração
    expect(comOCadastro([], db).naTela('2026-11-01T00:00:00.000Z')[0].atracao).toBe('');
  });

  it('o já gravado com o filme como atração volta à atração da sessão (uma vez só); o card da prévia não muda', () => {
    const db = abrirBanco(':memory:');
    criarTabelaDasProducoes(db);
    const inserir = db.prepare("INSERT INTO producoes (id, claquete, praca, etapa, artes, card_id, atracao, filme_id, filme_titulo, card_de_filme, criada_em, atualizada_em) VALUES (?, ?, 'G5', 'entrada', '[]', ?, ?, 'recF', 'ESPOSA DE MENTIRINHA (2011)', ?, ?, ?)");
    const em = new Date().toISOString();
    inserir.run('p-sessao', 'SESSAO DE SABADO 12/12 - ESPOSA DE MENTIRINHA', 'c1', 'Esposa de Mentirinha', 0, em, em);
    inserir.run('p-outra', 'SUPERCINE 5/12 - OUTRO', 'c2', 'Supercine', 0, em, em);
    inserir.run('p-previa', 'SESSAO DE SABADO 12/12 - ESPOSA DE MENTIRINHA (2011)', 'c3', 'ESPOSA DE MENTIRINHA (2011)', 1, em, em);
    db.exec("DELETE FROM producoes_migracoes WHERE nome = 'atracao-da-sessao-282'");
    criarTabelaDasProducoes(db);
    const atracao = (id: string) => db.prepare('SELECT atracao, filme_id FROM producoes WHERE id = ?').get(id);
    expect(atracao('p-sessao')).toEqual({ atracao: null, filme_id: 'recF' });
    expect(atracao('p-outra')).toEqual({ atracao: 'Supercine', filme_id: 'recF' });
    expect(atracao('p-previa')).toEqual({ atracao: 'ESPOSA DE MENTIRINHA (2011)', filme_id: 'recF' });
    // a escolhida depois não é desfeita
    db.prepare("UPDATE producoes SET atracao = 'Esposa de Mentirinha' WHERE id = 'p-sessao'").run();
    criarTabelaDasProducoes(db);
    expect(atracao('p-sessao')).toEqual({ atracao: 'Esposa de Mentirinha', filme_id: 'recF' });
  });

  it('o membro designer que o card ganhou do card do filme no envio é o designer da Produção (o caso do #282)', () => {
    const producoes = comOCadastro(NA_KEY);
    // o envio: o card ainda não é Produção (a linha do Teable chega na releitura)
    expect(producoes.designersDoEnvio(CARD_DA_SESSAO, ['Dora Lima'])).toBe(0);
    producoes.reler([linha()], PRACAS_DE_FABRICA, new Date().toISOString());
    const [c] = producoes.naTela('2026-11-01T00:00:00.000Z');
    expect(c.designers).toEqual(['Dora Lima']);
    expect(producoes.linhaDoTempo({ card: CARD_DA_SESSAO }).eventos.map((e: { tipo: string; depois: string | null }) => [e.tipo, e.depois])).toContainEqual(['designer-entrou', 'Dora Lima']);
    // a mesma linha relida (o Teable ainda sem o membro) não tira a designer
    producoes.reler([linha()], PRACAS_DE_FABRICA, new Date().toISOString());
    expect(producoes.naTela('2026-11-01T00:00:00.000Z')[0].designers).toEqual(['Dora Lima']);
    // com a Produção já existindo, entra na hora; a que já é designer não repete
    expect(producoes.designersDoEnvio(CARD_DA_SESSAO, ['Dora Lima', 'Caio Prado'])).toBe(1);
    expect(producoes.naTela('2026-11-01T00:00:00.000Z')[0].designers).toEqual(['Dora Lima', 'Caio Prado']);
  });
});

describe('o que a regra "tem a etiqueta" lê', () => {
  it('as etiquetas do card que a linha do Teable traz (o status); sem nenhuma, ficam as que o PROMeiro já sabia', () => {
    const producoes = comOCadastro([]);
    producoes.reler([linha({ registro: 'recFilme', card: 'c0ffee000000000000000001', claquete: 'SUPERCINE 5/12 - FILME', status: ['FILME', 'PRODUZINDO'] })], PRACAS_DE_FABRICA, '2026-11-30T12:05:00.000Z');
    const [c] = producoes.naTela('2026-11-01T00:00:00.000Z');
    expect(c.etiquetasDoTrello).toEqual(['FILME', 'PRODUZINDO']);
    expect(blocoDoCard(c, PRACAS_DE_FABRICA)).toBe('FILMES');
  });

  it('o pedido dos Filmes guarda a etiqueta: a Produção cai no bloco dos Filmes, e a releitura sem status não a tira', () => {
    const producoes = comOCadastro([]);
    const id = producoes.criarDoPedido({ claquete: 'SUPERCINE 5/12', praca: 'G5', artes: ['TÍTULO'], cardId: 'c0ffee000000000000000002', registro: 'recPedido', classificacao: 'arte-nova', quem: QUEM, etiquetas: ['FILMES'] });
    const naTela = () => producoes.umaNaTela(id, () => '');
    expect(naTela().etiquetasDoTrello).toEqual(['FILMES']);
    expect(blocoDoCard(naTela(), PRACAS_DE_FABRICA)).toBe('FILMES');
    producoes.reler([linha({ registro: 'recPedido', card: 'c0ffee000000000000000002', claquete: 'SUPERCINE 5/12', filme: null })], PRACAS_DE_FABRICA, new Date().toISOString());
    expect(naTela().etiquetasDoTrello).toEqual(['FILMES']);
  });
});
