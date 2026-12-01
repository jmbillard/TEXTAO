// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { cardDeFilmeEntra, cardDeFilmePelaPraca, criadoEm, diaDoNome, exibicaoDoCard, type ExibicaoLida, eventosDoCardDeFilme, producaoDoCardDeFilme, type CardDeFilmeLido, type RegrasDosCardsDeFilme } from '../src/modelo/cardsDeFilme';
import { pracasDaConfiguracao } from '../src/modelo/pracas';

/* #239: o card de filme ativo no Trello vira Produção. Tudo fictício. */

const pracas = pracasDaConfiguracao({ TRELLO_PRACAS: 'SP=opcaoSP,RJ=opcaoRJ', TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP' });
const regras: RegrasDosCardsDeFilme = {
  lista: 'listaFilmes',
  saidas: ['saidaSP', 'entregues'],
  campoPraca: 'campoPraca',
  pracaDosFilmes: 'opcaoRJ',
  campoPrioridade: 'campoPrio',
  prioridadeAlta: 'opcaoAlta',
  pracas,
  designerDoMembro: (m) => (m === 'membroAna' ? 'Ana Souza' : null),
  hoje: '2026-12-20',
};
// o id do Trello começa pelos segundos de quando o card foi criado
const idDoCard = (n: number, em = '2026-12-01T12:00:00.000Z') => Math.floor(Date.parse(em) / 1000).toString(16).padStart(8, '0') + String(n).padStart(16, '0');
const exibicao = { data: '2026-12-25T23:00:00.000Z', filme: { id: 'recFilmeLy', titulo: 'Filme Espacial (2022)' } };
const cardDe = (o: Partial<CardDeFilmeLido> = {}): CardDeFilmeLido => ({
  id: idDoCard(1),
  name: 'CINEMA ESPECIAL 25/12 - FILME ESPACIAL (2022) INÉDITO',
  idList: 'listaFilmes',
  closed: false,
  due: '2026-12-25T12:00:00.000Z',
  dueComplete: false,
  labels: [{ name: 'FILME' }, { name: 'CINEMA ESPECIAL' }, { name: 'PRODUZINDO' }],
  members: [{ id: 'membroAna', fullName: 'Ana S.' }],
  checklists: [{ name: 'ARTES', checkItems: ['TÍTULO', 'CARTÃO', 'HOJE', 'AMANHÃ', 'DOMINGO'].map((name, i) => ({ name, state: i === 0 ? 'complete' : 'incomplete' })) }],
  customFieldItems: [{ idCustomField: 'campoPraca', idValue: 'opcaoSP' }],
  ...o,
});

describe('a Produção do card de filme', () => {
  it('leva a etapa, os designers (pelo cadastro), as artes do checklist, a praça, o filme e a entrada; o due não é prazo', () => {
    expect(producaoDoCardDeFilme(cardDe(), exibicao, regras)).toEqual({
      cardId: idDoCard(1),
      claquete: 'CINEMA ESPECIAL 25/12 - FILME ESPACIAL (2022) INÉDITO',
      praca: 'SP',
      etapa: 'produzindo',
      marcador: '',
      designers: ['Ana Souza'],
      artes: ['TÍTULO', 'CARTÃO', 'HOJE', 'AMANHÃ', 'DOMINGO'],
      artesMarcadas: ['TÍTULO'],
      entradaEm: '2026-12-01T12:00:00.000Z',
      exibicaoEm: '2026-12-25T23:00:00.000Z',
      filmeId: 'recFilmeLy',
      filmeTitulo: 'Filme Espacial (2022)',
      arquivada: false,
      prioridade: null,
      // #282: as etiquetas do card (a regra "tem a etiqueta" dos Filmes)
      etiquetas: ['FILME', 'CINEMA ESPECIAL', 'PRODUZINDO'],
    });
  });

  it('a etiqueta da sessão não é status: sem membro e sem PRODUZINDO, Entrada; o membro sem cadastro fica com o nome do Trello', () => {
    expect(producaoDoCardDeFilme(cardDe({ members: [], labels: [{ name: 'FILME' }, { name: 'SUPERCINE' }] }), exibicao, regras)).toMatchObject({ etapa: 'entrada', designers: [] });
    expect(producaoDoCardDeFilme(cardDe({ members: [{ id: 'outro', fullName: 'Bruno Sá' }], labels: [] }), exibicao, regras)).toMatchObject({ etapa: 'produzindo', designers: ['Bruno Sá'] });
    expect(producaoDoCardDeFilme(cardDe({ labels: [{ name: 'Em aprovação' }] }), exibicao, regras)).toMatchObject({ etapa: 'produzindo', marcador: 'Em aprovação' });
  });

  it('a praça: o campo do card; sem ele, a dos filmes da Configuração; a prioridade ALTA pelo campo', () => {
    expect(producaoDoCardDeFilme(cardDe({ customFieldItems: [] }), exibicao, regras).praca).toBe('RJ');
    expect(producaoDoCardDeFilme(cardDe({ customFieldItems: [{ idCustomField: 'campoPrio', idValue: 'opcaoAlta' }] }), exibicao, regras)).toMatchObject({ praca: 'RJ', prioridade: 'ALTA' });
  });

  it('entregue: o concluído, a saída de uma praça ou FINALIZADO; arquivada: o card arquivado', () => {
    expect(producaoDoCardDeFilme(cardDe({ dueComplete: true }), exibicao, regras).etapa).toBe('entregue');
    expect(producaoDoCardDeFilme(cardDe({ idList: 'saidaSP' }), exibicao, regras).etapa).toBe('entregue');
    expect(producaoDoCardDeFilme(cardDe({ labels: [{ name: 'FINALIZADO' }] }), exibicao, regras).etapa).toBe('entregue');
    expect(producaoDoCardDeFilme(cardDe({ closed: true }), exibicao, regras)).toMatchObject({ etapa: 'arquivada', arquivada: true });
  });

  it('o instante da criação sai do id do card', () => {
    expect(criadoEm(idDoCard(7, '2026-11-28T09:30:00.000Z'))).toBe('2026-11-28T09:30:00.000Z');
    expect(criadoEm('nao-e-id')).toBeNull();
  });
});

describe('quais cards de filme viram Produção', () => {
  it('o card ativo na lista dos filmes, com exibição, com ou sem designer', () => {
    expect(cardDeFilmeEntra(cardDe(), exibicao, regras)).toBe(true);
    expect(cardDeFilmeEntra(cardDe({ members: [], labels: [{ name: 'FILMES' }] }), exibicao, regras)).toBe(true);
  });

  it('#365: só a etiqueta decide: com ela, em qualquer lista; sem ela, nem na lista dos filmes', () => {
    expect(cardDeFilmeEntra(cardDe({ idList: 'entradaSP', labels: [{ name: 'FILMES' }] }), exibicao, regras)).toBe(true);
    expect(cardDeFilmeEntra(cardDe({ idList: 'outraLista', labels: [{ name: 'Filmes' }] }), exibicao, regras)).toBe(true);
    expect(cardDeFilmeEntra(cardDe({ idList: 'listaFilmes', labels: [{ name: 'CINEMA ESPECIAL' }] }), exibicao, regras)).toBe(false);
    expect(cardDeFilmePelaPraca({ name: 'QUALQUER 25/12', labels: [{ name: 'FILMES' }] }, pracas)).toBe(true);
    expect(cardDeFilmePelaPraca({ name: 'QUALQUER 25/12', labels: [{ name: 'PRODUZINDO' }] }, pracas)).toBe(false);
  });
  it('fora: sem a etiqueta, sem exibição, IGNORAR, separador de sessão, "DIA N", arquivado, entregue, filme que já passou', () => {
    expect(cardDeFilmeEntra(cardDe({ labels: [] }), exibicao, regras)).toBe(false);
    expect(cardDeFilmeEntra(cardDe(), null, regras)).toBe(false);
    expect(cardDeFilmeEntra(cardDe({ labels: [{ name: 'Ignorar' }] }), exibicao, regras)).toBe(false);
    expect(cardDeFilmeEntra(cardDe({ name: 'CINEMA ESPECIAL' }), exibicao, regras)).toBe(false);
    expect(cardDeFilmeEntra(cardDe({ name: 'DIA 3' }), exibicao, regras)).toBe(false);
    expect(cardDeFilmeEntra(cardDe({ closed: true }), exibicao, regras)).toBe(false);
    expect(cardDeFilmeEntra(cardDe({ dueComplete: true }), exibicao, regras)).toBe(false);
    expect(cardDeFilmeEntra(cardDe(), { ...exibicao, data: '2026-12-18T23:00:00.000Z' }, regras)).toBe(false);
    // ontem ainda entra (a sessão da madrugada)
    expect(cardDeFilmeEntra(cardDe(), { ...exibicao, data: '2026-12-19T23:00:00.000Z' }, regras)).toBe(true);
    expect(cardDeFilmeEntra(cardDe(), { ...exibicao, data: null }, regras)).toBe(true);
  });
});

describe('o que mudou no card de filme', () => {
  const guardado = { etapa: 'entrada' as const, designers: [] as string[], artesMarcadas: [] as string[] };
  const quando = '2026-12-20T10:00:00.000Z';
  it('a etapa, o designer que entrou e a arte marcada viram eventos com chave; o due mudado no Trello não vira prazo', () => {
    const p = producaoDoCardDeFilme(cardDe({ due: '2026-12-24T12:00:00.000Z' }), exibicao, regras);
    expect(eventosDoCardDeFilme(guardado, p, quando).map((e) => [e.tipo, e.antes, e.depois])).toEqual([
      ['etapa', 'entrada', 'produzindo'],
      ['designer-entrou', null, 'Ana Souza'],
      ['arte-marcada', null, 'TÍTULO'],
    ]);
    expect(eventosDoCardDeFilme(guardado, p, quando)[0].chave).toBe(`trello-filme:${idDoCard(1)}:etapa::produzindo:${quando}`);
  });

  it('nada mudou, nada; a arte que saiu do checklist não é desmarcada; o designer que saiu sai', () => {
    const p = producaoDoCardDeFilme(cardDe({ members: [], labels: [], checklists: [] }), exibicao, regras);
    expect(eventosDoCardDeFilme({ ...guardado, artesMarcadas: ['TÍTULO'] }, p, quando)).toEqual([]);
    expect(eventosDoCardDeFilme({ ...guardado, etapa: 'produzindo', designers: ['Ana Souza'] }, p, quando).map((e) => e.tipo)).toEqual(['etapa', 'designer-saiu']);
  });
});

describe('a exibição do card: o criado pelo PROMeiro (a ligação) e o legado do FilmeBOT (pelo nome)', () => {
  const lida = (o: Partial<ExibicaoLida>): ExibicaoLida => ({ card: '', exibicao: '', sessao: 'Cinema Especial', data: '2026-12-25T23:00:00.000Z', filme: { id: 'recFilmeLy', titulo: 'Filme Espacial (2022)' }, ...o });
  it('o card criado depois da migração casa pela ligação (o card_ID), mesmo com outro nome', () => {
    expect(exibicaoDoCard(cardDe({ name: 'renomeado' }), [lida({ card: idDoCard(1), filme: { id: 'recLigado', titulo: 'Outro' } })])).toEqual({ data: '2026-12-25T23:00:00.000Z', filme: { id: 'recLigado', titulo: 'Outro' } });
  });
  it('#283: o card com as exibições de vários filmes (a semana, com os títulos na lista) fica sem filme, sem pôster', () => {
    const semana = [lida({ card: idDoCard(1), filme: { id: 'recFlores', titulo: 'FLORES DE AÇO (2012)' } }), lida({ card: idDoCard(1), data: '2026-12-26T23:00:00.000Z', filme: { id: 'recComite', titulo: 'O COMITÊ DA VIDA (2021)' } })];
    expect(exibicaoDoCard(cardDe({ name: 'SESSÃO DA TARDE 30/11 A 04/12 - TÍTULOS' }), semana)).toEqual({ data: '2026-12-25T23:00:00.000Z', filme: null, variosFilmes: true });
    const p = producaoDoCardDeFilme(cardDe(), exibicaoDoCard(cardDe(), semana), regras);
    expect(p).toMatchObject({ filmeId: null, filmeTitulo: null, variosFilmes: true });
    // o mesmo filme em duas exibições do card é um filme só
    const repetido = [lida({ card: idDoCard(1) }), lida({ card: idDoCard(1), data: '2026-12-26T23:00:00.000Z' })];
    expect(exibicaoDoCard(cardDe(), repetido)?.filme?.id).toBe('recFilmeLy');
  });
  it('o legado casa pelo nome da exibição, ou pela sessão, o dia e o título do nome do card', () => {
    expect(exibicaoDoCard(cardDe(), [lida({ exibicao: 'Cinema Especial 25/12 - Filme Espacial (2022) Inédito', filme: { id: 'recPeloNome', titulo: 'x' } })])?.filme?.id).toBe('recPeloNome');
    expect(exibicaoDoCard(cardDe(), [lida({ exibicao: 'outro nome' })])?.filme?.id).toBe('recFilmeLy');
    // a exibição de outro card, de outro dia ou de outra sessão não serve
    expect(exibicaoDoCard(cardDe(), [lida({ card: idDoCard(9) })])).toBeNull();
    expect(exibicaoDoCard(cardDe(), [lida({ data: '2026-12-26T23:00:00.000Z' })])).toBeNull();
    expect(exibicaoDoCard(cardDe(), [lida({ sessao: 'Supercine' })])).toBeNull();
  });
  it('sem exibição, o legado casa pelo título na tabela de filmes (sem a data); sem nada, não é card de filme', () => {
    expect(exibicaoDoCard(cardDe(), [], [{ id: 'recDaTabela', titulo: 'Filme Espacial' }])).toEqual({ data: null, filme: { id: 'recDaTabela', titulo: 'Filme Espacial' } });
    expect(exibicaoDoCard(cardDe(), [], [{ id: 'recOutro', titulo: 'Outro Filme' }])).toBeNull();
  });
  it('sem a data da exibição, o dia do nome decide se o filme já passou', () => {
    expect(diaDoNome('CINEMA ESPECIAL 25/12 - X', '2026-12-20')).toBe('2026-12-25');
    expect(diaDoNome('CINEMA ESPECIAL 02/01 - X', '2026-12-20')).toBe('2027-01-02');
    expect(cardDeFilmeEntra(cardDe({ name: 'CINEMA ESPECIAL 10/12 - FILME ESPACIAL' }), { data: null, filme: exibicao.filme }, regras)).toBe(false);
    expect(cardDeFilmeEntra(cardDe(), { data: null, filme: exibicao.filme }, regras)).toBe(true);
  });
});
