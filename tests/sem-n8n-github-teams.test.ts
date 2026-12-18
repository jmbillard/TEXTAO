/* Sem conector, nada fala dele (#437, no rastro do #436 e do ADR 0013): vale também para o n8n, o GitHub (o Andamento)
   e o Teams. Sem eles, somem a frase do n8n no Montar a pauta, o Andamento do Sistema (só na demonstração, #448: no
   PROMeiro de verdade ele fica, com o aviso do que falta) e a
   página Teams da Configuração, com o Cartão do Teams da Edição. Com eles, e com o servidor que não diz nada, as telas
   ficam como sempre. Valores inventados. */
import { createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { conectoresDe } from '../servidor/conectores.mjs';
import { conectoresLidos, SEM_CONECTORES, TODOS_OS_CONECTORES } from '../src/modelo/conectores';
import { paginaQueAbre, paginasQueVe } from '../src/modelo/paginasDaConfiguracao';
import { PAPEIS_INICIAIS, permissoesDoPapel } from '../src/modelo/papeis';
import { secoesDoSistema } from '../src/ui/SistemaDaConfiguracao';
import { LadoALado } from '../src/ui/LadoALado';
import { AvisoDoN8n } from '../src/ui/pecasDaConfiguracao';
import type { ConexoesDaConfiguracao, SecoesDaConfiguracao } from '../src/dados/armazenamento';
import type { DiaDaEscala } from '../src/modelo/escala';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const instancia = vi.hoisted(() => ({ n8n: true }));
vi.mock('../src/dados/armazenamento', async (original) => ({
  ...(await original<typeof import('../src/dados/armazenamento')>()),
  temConector: (qual: string) => (qual === 'n8n' ? instancia.n8n : true),
  lerAFotoDoDia: async (dia: string) => ({ dia, foto: null, daFoto: null, diferencas: null }),
}));

describe('os conectores configurados (o servidor): o n8n, o GitHub e o Teams', () => {
  it('o n8n conta com o endereço da leitura dos filmes ou com o token da foto da planilha', () => {
    expect(conectoresDe({}).n8n).toBe(false);
    expect(conectoresDe({ N8N_FILMES_LER: 'http://n8n.invalido/webhook/ler' }).n8n).toBe(true);
    expect(conectoresDe({ EDICAO_FOTO_TOKEN: 'token-inventado' }).n8n).toBe(true);
    expect(conectoresDe({ N8N_FILMES_LER: '  ' }).n8n).toBe(false);
  });

  it('o GitHub conta com o token e o repositório (dono/nome), como o Andamento lê', () => {
    expect(conectoresDe({}).github).toBe(false);
    expect(conectoresDe({ GITHUB_TOKEN: 'token-inventado' }).github).toBe(false);
    expect(conectoresDe({ GITHUB_TOKEN: 'token-inventado', GITHUB_REPO: 'sem-barra' }).github).toBe(false);
    expect(conectoresDe({ GITHUB_TOKEN: 'token-inventado', GITHUB_REPO: 'alguem/projeto' }).github).toBe(true);
  });

  it('o Teams não tem variável (os endereços ficam na Configuração › Teams): só a demonstração, que ignora os conectores, fica sem', () => {
    expect(conectoresDe({}).teams).toBe(true);
    expect(conectoresDe({ DEMO: '1' }).teams).toBe(false);
    expect(conectoresDe({ DEMO: '1' })).toEqual(SEM_CONECTORES);
  });
});

describe('os conectores como o navegador lê', () => {
  it('o servidor que não diz (o de antes) vale como com todos', () => {
    expect(conectoresLidos(undefined)).toEqual({ trello: true, teable: true, n8n: true, github: true, teams: true });
    // o servidor do #436, que só dizia o Trello e o Teable: os outros três, como sempre
    expect(conectoresLidos({ trello: false, teable: false })).toEqual({ trello: false, teable: false, n8n: true, github: true, teams: true });
  });

  it('o que o servidor disse', () => {
    expect(conectoresLidos({ trello: true, teable: true, n8n: false, github: false, teams: false })).toEqual({ ...TODOS_OS_CONECTORES, n8n: false, github: false, teams: false });
  });
});

describe('a página Teams da Configuração', () => {
  const admin = permissoesDoPapel('admin', PAPEIS_INICIAIS);
  const ids = (teams: boolean) => paginasQueVe(admin, { trello: true, filmes: true, teams, demonstracao: false }).map((p) => p.id);

  it('com o Teams, está na coluna, como sempre', () => {
    expect(ids(true)).toContain('teams');
    expect(paginasQueVe(admin).map((p) => p.id)).toEqual(ids(true));
  });

  it('sem o Teams, sai da coluna, e o endereço dela leva à primeira página', () => {
    expect(ids(false)).toEqual(ids(true).filter((id) => id !== 'teams'));
    expect(paginaQueAbre('teams', admin, { trello: true, filmes: true, teams: false, demonstracao: false })).toBe('preferencias');
  });
});

describe('o Andamento no Sistema', () => {
  const secoes = (conectores?: ConexoesDaConfiguracao['conectores']) => ({ conexoes: { quadro: null, base: null, tabelas: [], avisos: [], conectores } }) as unknown as SecoesDaConfiguracao;

  it('com o GitHub (e com o servidor que não diz), a seção existe', () => {
    expect(secoesDoSistema(secoes(TODOS_OS_CONECTORES)).andamento).toBe(true);
    expect(secoesDoSistema(secoes()).andamento).toBe(true);
  });

  it('sem o GitHub, no PROMeiro de verdade, a seção fica, com o aviso do que falta (#448)', () => {
    expect(secoesDoSistema(secoes({ ...TODOS_OS_CONECTORES, github: false })).andamento).toBe(true);
    expect(secoesDoSistema(secoes({ ...TODOS_OS_CONECTORES, github: false }), { demonstracao: false }).andamento).toBe(true);
  });

  it('sem o GitHub, na demonstração, a seção sai (#448); com ele, fica', () => {
    expect(secoesDoSistema(secoes({ ...TODOS_OS_CONECTORES, github: false }), { demonstracao: true }).andamento).toBe(false);
    expect(secoesDoSistema(secoes(TODOS_OS_CONECTORES), { demonstracao: true }).andamento).toBe(true);
  });
});

describe('o Montar a pauta e as praças sem o n8n', () => {
  let caixa: HTMLDivElement;
  let raiz: Root;
  beforeEach(() => {
    caixa = document.createElement('div');
    document.body.append(caixa);
    raiz = createRoot(caixa);
    instancia.n8n = true;
  });
  afterEach(() => {
    act(() => raiz.unmount());
    caixa.remove();
  });
  const dia = { dia: '2026-12-03', turnos: [], ilhas: [] } as unknown as DiaDaEscala;
  const montar = async () => {
    await act(async () => raiz.render(createElement(LadoALado, { dados: dia, posicoes: [], foraNoDia: [] })));
    await act(async () => {});
  };

  it('com o n8n, sem foto do dia: a frase de sempre', async () => {
    await montar();
    expect(caixa.textContent).toBe('Lado a lado com a planilha · ainda não chegou foto da planilha para este dia (o n8n manda de hora em hora).');
  });

  it('sem o n8n, sem foto do dia: nada', async () => {
    instancia.n8n = false;
    await montar();
    expect(caixa.textContent).toBe('');
  });

  it('o aviso da praça nova que o n8n não conhece só existe com o n8n', () => {
    act(() => raiz.render(createElement(AvisoDoN8n, { siglas: ['XY'] })));
    expect(caixa.textContent).toMatch(/O n8n ainda não conhece XY/);
    instancia.n8n = false;
    act(() => raiz.render(createElement('div', null, createElement(AvisoDoN8n, { siglas: ['XY'] }))));
    expect(caixa.textContent).toBe('');
  });
});
