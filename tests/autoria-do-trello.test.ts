import { describe, expect, it } from 'vitest';
import { AUTOMACAO_DO_TRELLO, autoriaDosEventos, membroDoTokenDaConfiguracao, nomeDoMembro, type EventoComAutor } from '../src/modelo/autoriaDoTrello';

const autoresDosEventos = (eventos: readonly EventoComAutor[], membro: string | null) => autoriaDosEventos(eventos, membro).map((a) => a.nome);

/* A autoria das ações do Trello (#399): quase tudo o que acontece no quadro é automação e chega com o nome do dono do
   token. A ação do membro do token, ou de uma automação (Butler), não mostra esse nome: mostra quem fez de verdade,
   quando o PROMeiro sabe, ou "automação do Trello". Ids e nomes inventados. */

const DONO = 'membroDoTokenFalso';
const no = (s: number) => new Date(Date.UTC(2026, 11, 3, 13, 2, s)).toISOString();
const ev = (e: Partial<EventoComAutor> & { quando: string }): EventoComAutor => ({ tipo: 'designer-entrou', antes: null, depois: 'Rafael', quem: null, ...e });
const doDono = { id: DONO, nome: 'Dono do Token' };

describe('autoriaDosEventos: o nome a mostrar', () => {
  it('a ação do membro do token, sem ninguém do PROMeiro por trás, é a "automação do Trello"', () => {
    const r = autoresDosEventos([ev({ quando: no(5), quem: doDono })], DONO);
    expect(r).toEqual([AUTOMACAO_DO_TRELLO]);
  });

  it('a ação feita por um app (o Butler, no appCreator) também, de qualquer membro e sem o membro do token configurado', () => {
    expect(autoresDosEventos([ev({ quando: no(5), quem: { id: 'outroMembro', nome: 'Juliana Ficticia' }, app: 'appFalso' })], null)).toEqual([AUTOMACAO_DO_TRELLO]);
  });

  it('marca o evento como automação (#399: o campo que a linha do tempo lê) quando mostra "automação do Trello"', () => {
    const r = autoriaDosEventos([
      ev({ quando: no(5), quem: doDono }),
      ev({ quando: no(30), quem: { id: 'outroMembro', nome: 'Juliana Ficticia' }, app: 'appFalso', depois: 'Caio' }),
      ev({ quando: no(40), quem: { id: 'outroMembro', nome: 'Juliana Ficticia' }, depois: 'Caio' }),
      ev({ tipo: 'etapa', depois: 'entregue', quando: no(50), quem: { id: 'ana@empresa.com', nome: 'Ana Souza' }, origem: 'PROMeiro' }),
      ev({ tipo: 'etapa', depois: 'entregue', quando: no(52), quem: doDono }),
    ], DONO);
    expect(r).toEqual([
      { nome: AUTOMACAO_DO_TRELLO, automacao: true },
      { nome: AUTOMACAO_DO_TRELLO, automacao: true },
      { nome: 'Juliana Ficticia', automacao: false },
      { nome: 'Ana Souza', automacao: false },
      { nome: 'Ana Souza', automacao: false },
    ]);
  });

  it('quem fez de verdade, quando o PROMeiro ou o Padeiro gravou a mesma ação perto da hora (a janela do eco)', () => {
    const doPROMeiro = [ev({ quando: no(6), quem: { id: 'ana@empresa.com', nome: 'Ana Souza' }, origem: 'PROMeiro' }), ev({ quando: no(5), quem: doDono })];
    expect(autoresDosEventos(doPROMeiro, DONO)).toEqual(['Ana Souza', 'Ana Souza']);
    const doPadeiro = [ev({ tipo: 'arte-marcada', depois: 'HOJE', quando: no(30), quem: doDono, origem: 'Trello' }), ev({ tipo: 'arte-marcada', depois: 'HOJE', quando: no(10), quem: { id: 'rafa@empresa.com', nome: 'Rafael Lima' }, origem: 'Padeiro' })];
    expect(autoresDosEventos(doPadeiro, DONO)).toEqual(['Rafael Lima', 'Rafael Lima']);
  });

  it('o prazo do PROMeiro é o due do card (o eco do prazo)', () => {
    const prazo = '2026-12-04T18:00:00.000Z';
    const r = autoresDosEventos([ev({ tipo: 'campo', campo: 'prazo', depois: prazo, quando: no(6), quem: { id: 'ana@empresa.com', nome: 'Ana Souza' }, origem: 'PROMeiro' }), ev({ tipo: 'campo', campo: 'entrega', depois: prazo, quando: no(5), quem: doDono })], DONO);
    expect(r[1]).toBe('Ana Souza');
  });

  it('longe da hora, ou outra ação, não é quem fez: fica a automação', () => {
    const r = autoresDosEventos([ev({ quando: no(5), quem: { id: 'ana@empresa.com', nome: 'Ana Souza' }, origem: 'PROMeiro' }), ev({ quando: new Date(Date.parse(no(5)) + 5 * 60_000).toISOString(), quem: doDono }), ev({ quando: no(6), depois: 'Caio', quem: doDono })], DONO);
    expect(r).toEqual(['Ana Souza', AUTOMACAO_DO_TRELLO, AUTOMACAO_DO_TRELLO]);
  });

  it('o membro que não é o do token aparece com o nome dele; nunca o nome do dono', () => {
    const eventos = [ev({ quando: no(5), quem: { id: 'outroMembro', nome: 'Juliana Ficticia' } }), ev({ quando: no(9), quem: doDono, origem: 'Trello' }), ev({ quando: no(12), quem: null })];
    const r = autoresDosEventos(eventos, DONO);
    expect(r).toEqual(['Juliana Ficticia', AUTOMACAO_DO_TRELLO, null]);
    expect(r).not.toContain('Dono do Token');
  });

  it('sem o membro do token conhecido, o nome fica como veio', () => {
    expect(autoresDosEventos([ev({ quando: no(5), quem: doDono })], null)).toEqual(['Dono do Token']);
  });
});

describe('membroDoTokenDaConfiguracao', () => {
  it('o id da variável, limpo; sem ela, vazio', () => {
    expect(membroDoTokenDaConfiguracao({ TRELLO_MEMBRO_DO_TOKEN: `  ${DONO} ` })).toBe(DONO);
    expect(membroDoTokenDaConfiguracao({})).toBe('');
  });
});

describe('o nome do cadastro pelo id do membro (#408)', () => {
  const pessoas = [{ nome: 'Caio Ficticio', idNoTrello: 'membroCaio' }];
  const ev = (quem: { id: string; nome: string }, origem: string | null = null) => ({ tipo: 'etapa', antes: 'produzindo', depois: 'entregue', quando: '2026-12-01T12:00:00.000Z', origem, quem });
  it('a ação do Trello leva o nome do cadastro (o nome de usuário cru e o nome completo de lá ficam de fora); sem o id no cadastro, o do Trello', () => {
    expect(autoriaDosEventos([ev({ id: 'membroCaio', nome: 'caio.ficticio_empresa' }), ev({ id: 'membroCaio', nome: 'Caio Vieira Outro' }), ev({ id: 'membroOutro', nome: 'Outra Pessoa' })], null, pessoas).map((a) => a.nome)).toEqual(['Caio Ficticio', 'Caio Ficticio', 'Outra Pessoa']);
    expect(nomeDoMembro('', pessoas)).toBe('');
  });
  it('o que foi feito no PROMeiro fica com o nome gravado; o membro do token continua "automação do Trello"', () => {
    expect(autoriaDosEventos([ev({ id: 'membroCaio', nome: 'Caio do PROMeiro' }, 'PROMeiro')], null, pessoas)[0].nome).toBe('Caio do PROMeiro');
    expect(autoriaDosEventos([ev({ id: 'membroCaio', nome: 'caio' })], 'membroCaio', pessoas)[0]).toEqual({ nome: AUTOMACAO_DO_TRELLO, automacao: true });
  });
});
