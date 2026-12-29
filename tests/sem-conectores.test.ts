/* Sem conector, nada fala dele (#436, ADR 0013): o PROMeiro sem o Trello ou sem o Teable configurados não cita o que
   falta, nem avisa por isso. Com os conectores, os textos e os avisos são os de sempre. Valores inventados. */
import { createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { conectoresDe } from '../servidor/conectores.mjs';
import { conectoresLidos, haTelaDeFilmes, SEM_CONECTORES, TODOS_OS_CONECTORES } from '../src/modelo/conectores';
import { cicloDoRoteiro, frasesDoCiclo } from '../src/modelo/cicloDoRoteiro';
import { decidirOBotao, type EstadoDaRevisao } from '../src/modelo/botaoDaRevisao';
import { quandoDoRoteiro } from '../src/modelo/hoje';
import { paginasQueVe } from '../src/modelo/paginasDaConfiguracao';
import { PAPEIS_INICIAIS, permissoesDoPapel } from '../src/modelo/papeis';
import { SecaoDasConexoes, errosDoSistema, secoesDoSistema } from '../src/ui/SistemaDaConfiguracao';
import type { ConexoesDaConfiguracao, SecoesDaConfiguracao } from '../src/dados/armazenamento';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const CITA = /trello|teable/i;

describe('os conectores configurados (o servidor)', () => {
  it('o Trello conta com a chave e o token; o Teable, com o endereço e o token, ou com o Postgres', () => {
    expect(conectoresDe({})).toMatchObject({ trello: false, teable: false });
    expect(conectoresDe({ TRELLO_KEY: 'chave-inventada', TRELLO_TOKEN: 'token-inventado' })).toMatchObject({ trello: true, teable: false });
    expect(conectoresDe({ TEABLE_URL: 'http://teable.invalido', TEABLE_TOKEN: 'token-inventado' })).toMatchObject({ trello: false, teable: true });
    expect(conectoresDe({ TEABLE_PG_URL: 'postgres://ninguem@invalido/nada' })).toMatchObject({ trello: false, teable: true });
  });

  it('pela metade ou em branco, não conta', () => {
    expect(conectoresDe({ TRELLO_KEY: 'chave-inventada', TRELLO_TOKEN: '  ' })).toMatchObject({ trello: false, teable: false });
    expect(conectoresDe({ TEABLE_URL: 'http://teable.invalido' })).toMatchObject({ trello: false, teable: false });
  });
});

describe('os conectores como o navegador lê', () => {
  it('o que o servidor disse', () => {
    expect(conectoresLidos({ trello: false, teable: true })).toEqual({ ...TODOS_OS_CONECTORES, trello: false });
    expect(conectoresLidos({ trello: false, teable: false, n8n: false, github: false, teams: false })).toEqual(SEM_CONECTORES);
  });

  it('o servidor que não diz nada (o de antes) vale como com todos: nada muda', () => {
    expect(conectoresLidos(undefined)).toEqual(TODOS_OS_CONECTORES);
    expect(conectoresLidos({})).toEqual(TODOS_OS_CONECTORES);
  });
});

describe('o ciclo do roteiro sem o Trello', () => {
  // em São Paulo (UTC-3), a hora das frases, seja qual for o fuso da máquina
  const em = (dia: number, h: number, m: number) => new Date(Date.UTC(2026, 10, dia, h + 3, m)).toISOString();
  const c = cicloDoRoteiro({ chegouEm: em(26, 9, 40), enviadoEm: em(26, 11, 2), producao: { etapa: 'entregue', entradaEm: em(26, 11, 3), entregaEm: em(27, 16, 20) }, dataExibicao: '2026-12-20' }, '2026-11-28');

  it('com o Trello, o passo Produzindo diz "no Trello", como sempre', () => {
    expect(frasesDoCiclo(c.passos)).toEqual(['chegou 26/11, 9h40', 'no Trello 26/11, 11h02', 'entregue 27/11, 16h20']);
    expect(frasesDoCiclo(c.passos, { trello: true })).toEqual(frasesDoCiclo(c.passos));
  });

  it('sem o Trello, diz "na produção", e nenhuma frase cita o conector', () => {
    const frases = frasesDoCiclo(c.passos, { trello: false });
    expect(frases).toEqual(['chegou 26/11, 9h40', 'na produção 26/11, 11h02', 'entregue 27/11, 16h20']);
    expect(frases.filter((f) => CITA.test(f))).toEqual([]);
  });

  it('no Hoje do Redator, o mesmo', () => {
    expect(quandoDoRoteiro('produzindo', '2026-11-29T20:00:00.000Z', '2026-12-03')).toBe('no Trello dom 29/11, 17h');
    expect(quandoDoRoteiro('produzindo', '2026-11-29T20:00:00.000Z', '2026-12-03', { trello: false })).toBe('na produção dom 29/11, 17h');
    expect(quandoDoRoteiro('entregue', '2026-11-29T20:00:00.000Z', '2026-12-03', { trello: false })).toBe('entregue dom 29/11, 17h');
  });
});

const conexoes = (o: Partial<ConexoesDaConfiguracao> = {}): ConexoesDaConfiguracao => ({ quadro: null, base: null, tabelas: [], avisos: [], ...o });
const secoes = (o: Partial<SecoesDaConfiguracao> = {}): SecoesDaConfiguracao => ({ conexoes: conexoes(), ...o }) as SecoesDaConfiguracao;
/** A instância sem nada configurado, como o servidor a descreve hoje: sem quadro, o aviso do Trello sem o webhook. */
const SEM_NADA = { erroDoQuadro: 'O Trello não está configurado (TRELLO_KEY e TRELLO_TOKEN no Portainer).', semTeable: 'O Teable não está configurado (TEABLE_URL, TEABLE_TOKEN e a base).' };
const AVISO_SEM_WEBHOOK = { ligado: true, faltam: ['TRELLO_KEY', 'TRELLO_TOKEN', 'TRELLO_SEGREDO'] };

describe('a bolinha do Sistema', () => {
  it('com o Trello, sem o quadro e sem o webhook: acende, como sempre', () => {
    const s = secoes({ conexoes: conexoes({ ...SEM_NADA, conectores: TODOS_OS_CONECTORES }), avisoDoTrello: AVISO_SEM_WEBHOOK });
    expect(errosDoSistema(s)).toEqual(['sem o quadro do Trello', 'o aviso do Trello está sem o webhook']);
    // o servidor de antes, que não diz os conectores: nada muda
    expect(errosDoSistema(secoes({ conexoes: conexoes(SEM_NADA), avisoDoTrello: AVISO_SEM_WEBHOOK }))).toEqual(['sem o quadro do Trello', 'o aviso do Trello está sem o webhook']);
  });

  it('sem conectores, não acende por falta deles', () => {
    expect(errosDoSistema(secoes({ conexoes: conexoes({ ...SEM_NADA, conectores: SEM_CONECTORES }), avisoDoTrello: AVISO_SEM_WEBHOOK }))).toEqual([]);
  });

  it('sem conectores, o que é do PROMeiro continua acendendo', () => {
    const s = secoes({ conexoes: conexoes({ ...SEM_NADA, conectores: SEM_CONECTORES }), avisoDoTrello: AVISO_SEM_WEBHOOK, plantao: { aviso: 'o card do plantão de hoje não saiu' } });
    expect(errosDoSistema(s)).toEqual(['o card do plantão de hoje não saiu']);
  });

  it('só com o Teable: o Trello não é cobrado, e o Teable que não responde é', () => {
    const s = secoes({ conexoes: conexoes({ conectores: { ...TODOS_OS_CONECTORES, trello: false }, foraDoAr: 'o Teable não respondeu' }), avisoDoTrello: AVISO_SEM_WEBHOOK });
    expect(errosDoSistema(s)).toEqual(['o Teable não responde']);
  });
});

describe('as seções do Sistema', () => {
  const virada = { ligada: false, tabela: false };
  it('com os conectores, todas, como sempre', () => {
    expect(secoesDoSistema(secoes({ conexoes: conexoes({ conectores: TODOS_OS_CONECTORES }), virada, avisoDoTrello: AVISO_SEM_WEBHOOK }))).toEqual({ conexoes: true, virada: true, aviso: true, carga: true, andamento: true });
    expect(secoesDoSistema(secoes({ virada, avisoDoTrello: AVISO_SEM_WEBHOOK }))).toEqual({ conexoes: true, virada: true, aviso: true, carga: true, andamento: true });
  });

  it('sem conectores, saem as Conexões, a Pauta no Teable, o Aviso do Trello e a carga do Teable; o Andamento fica com o aviso (#448)', () => {
    expect(secoesDoSistema(secoes({ conexoes: conexoes({ conectores: SEM_CONECTORES }), virada, avisoDoTrello: AVISO_SEM_WEBHOOK }))).toEqual({ conexoes: false, virada: false, aviso: false, carga: false, andamento: true });
  });

  it('só com o Trello: as Conexões e o Aviso dele; o que é do Teable sai', () => {
    expect(secoesDoSistema(secoes({ conexoes: conexoes({ conectores: { ...TODOS_OS_CONECTORES, teable: false } }), virada, avisoDoTrello: AVISO_SEM_WEBHOOK }))).toEqual({ conexoes: true, virada: false, aviso: true, carga: false, andamento: true });
  });
});

describe('a seção das Conexões', () => {
  let caixa: HTMLDivElement;
  let raiz: Root;
  beforeEach(() => {
    caixa = document.createElement('div');
    document.body.append(caixa);
    raiz = createRoot(caixa);
  });
  afterEach(() => {
    act(() => raiz.unmount());
    caixa.remove();
  });
  const montar = (c: ConexoesDaConfiguracao) => act(() => raiz.render(createElement(SecaoDasConexoes, { conexoes: c, podeMudar: true, trocar: () => {} })));

  it('com os dois conectores, as duas linhas, como sempre', () => {
    montar(conexoes({ quadro: { id: 'quadroInventado', nome: 'Quadro de exemplo', de: 'variavel' }, base: { id: 'baseInventada', nome: 'Base de exemplo' }, conectores: TODOS_OS_CONECTORES }));
    expect([...caixa.querySelectorAll('.cfg-con-texto b')].map((e) => e.textContent)).toEqual(['Quadro do Trello', 'Base do Teable']);
    expect(caixa.querySelector('.cfg-estado')?.textContent).toBe('Trello: Quadro de exemplo · Teable: Base de exemplo');
  });

  it('só com o Trello, nada fala do Teable', () => {
    montar(conexoes({ quadro: { id: 'quadroInventado', nome: 'Quadro de exemplo', de: 'variavel' }, ...SEM_NADA, erroDoQuadro: undefined, conectores: { ...TODOS_OS_CONECTORES, teable: false } }));
    expect([...caixa.querySelectorAll('.cfg-con-texto b')].map((e) => e.textContent)).toEqual(['Quadro do Trello']);
    expect(caixa.querySelector('.cfg-estado')?.textContent).toBe('Trello: Quadro de exemplo');
    expect(caixa.textContent).not.toMatch(/teable/i);
  });

  it('só com o Teable, nada fala do Trello', () => {
    montar(conexoes({ base: { id: 'baseInventada', nome: 'Base de exemplo' }, ...SEM_NADA, semTeable: undefined, conectores: { ...TODOS_OS_CONECTORES, trello: false } }));
    expect([...caixa.querySelectorAll('.cfg-con-texto b')].map((e) => e.textContent)).toEqual(['Base do Teable']);
    expect(caixa.textContent).not.toMatch(/trello/i);
  });
});

describe('as páginas da Configuração sem conectores', () => {
  const admin = permissoesDoPapel('admin', PAPEIS_INICIAIS);
  const nomes = (i?: Parameters<typeof paginasQueVe>[1]) => paginasQueVe(admin, i).map((p) => p.nome);

  it('com tudo, as de sempre', () => {
    expect(nomes()).toEqual(['Preferências', 'Pessoas e papéis', 'Atrações', 'Padeiros', 'Edição', 'Design', 'Filmes', 'Trello e praças', 'Teams', 'Sistema']);
    expect(nomes({ trello: true, filmes: true, teams: true, demonstracao: false })).toEqual(nomes());
  });

  it('sem o Trello, a página das praças se chama só "Praças"', () => {
    expect(nomes({ trello: false, filmes: true, teams: true, demonstracao: false })).toEqual(['Preferências', 'Pessoas e papéis', 'Atrações', 'Padeiros', 'Edição', 'Design', 'Filmes', 'Praças', 'Teams', 'Sistema']);
  });

  it('sem o Trello e sem a tela dos Filmes, a página dos Filmes não aparece', () => {
    expect(nomes({ trello: false, filmes: false, teams: true, demonstracao: false })).toEqual(['Preferências', 'Pessoas e papéis', 'Atrações', 'Padeiros', 'Edição', 'Design', 'Praças', 'Teams', 'Sistema']);
    // com o Trello, a página continua (para onde vai o card do filme), como sempre
    expect(nomes({ trello: true, filmes: false, teams: true, demonstracao: false })).toEqual(nomes());
  });
});

describe('o ícone da página das praças (#582)', () => {
  const admin = permissoesDoPapel('admin', PAPEIS_INICIAIS);
  const pagina = (trello: boolean) => paginasQueVe(admin, { trello, filmes: true, teams: true, demonstracao: false }).find((p) => p.id === 'trello')!;

  it('com o Trello, o logo dele; sem ele, o ícone do lugar', () => {
    expect(pagina(true).icone).toBe('trello');
    expect(pagina(false).icone).not.toBe('trello');
  });
});

describe('o botão da revisão (#582)', () => {
  const revisao = (trelloConectado: boolean, mais: Partial<EstadoDaRevisao> = {}): EstadoDaRevisao => ({
    envio: undefined, envioAoTrello: true, trelloConectado, servidor: true, tour: false, leitura: false, liberado: true, v2: true, naProducao: false, abreOProximo: true, ordem: [],
    eu: { email: 'bia@exemplo.com', roteiro: 'atual' }, presenca: {}, complexidade: 'Média', atalho: 'Ctrl+Enter', ...mais,
  });

  it('com o Trello, o logo dele; sem ele, nenhum', () => {
    expect(decidirOBotao(revisao(true))).toMatchObject({ rotulo: 'Atualizar', icone: 'trello' });
    expect(decidirOBotao(revisao(false))).toMatchObject({ rotulo: 'Atualizar', icone: null });
  });

  it('a pergunta da produção não cita o Trello sem ele', () => {
    expect(decidirOBotao(revisao(true, { naProducao: true })).dica).toMatch(/Trello/);
    expect(decidirOBotao(revisao(false, { naProducao: true })).dica).not.toMatch(CITA);
  });
});

describe('a tela dos Filmes (#436)', () => {
  it('existe com a prévia ligada ou com o Teable, de onde a agenda e o banco de filmes são lidos', () => {
    expect(haTelaDeFilmes({ previa: true, teable: false })).toBe(true);
    expect(haTelaDeFilmes({ previa: false, teable: true })).toBe(true);
    expect(haTelaDeFilmes({ previa: true, teable: true })).toBe(true);
  });

  it('sem os dois (a demonstração), não aparece', () => {
    expect(haTelaDeFilmes({ previa: false, teable: false })).toBe(false);
  });
});
