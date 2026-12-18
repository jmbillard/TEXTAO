/* O "ver como" no navegador (#404): escolhido o papel, todo o app segue as permissões que o Administrador tem e o papel
   visto também tem (os caminhos, a Configuração, as áreas, a função no card), cada pedido leva o papel e a escolha fica
   lembrada no navegador ao recarregar. Só o Administrador escolhe. O servidor é de mentira. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { conectar, escolherVerComo, funcaoDeQuemUsa, minhasAreasDeTrabalho, minhasPaginasDaConfiguracao, papelDeQuemUsa, parametrosDoTempoReal, pedir, pode, souAdministrador, vendoComo } from '../src/dados/armazenamento';
import { papeisParaVer } from '../src/modelo/verComo';
import { TODAS, permissoesDoPapel, PAPEIS_INICIAIS } from '../src/modelo/papeis';

const ADMIN = { email: 'chefe@empresa.com', nome: 'Chefe', papel: { id: 'admin', nome: 'Administrador' }, permissoes: [...TODAS], minhasPracas: null, areas: ['designer', 'redator', 'editor'], area: 'designer', papeisParaVer: papeisParaVer() };
const DESIGNER = { email: 'dora@empresa.com', nome: 'Dora', papel: { id: 'designer', nome: 'Designer' }, permissoes: permissoesDoPapel('designer', PAPEIS_INICIAIS), minhasPracas: null, areas: ['designer'], area: 'designer' };

let cabecalhosPedidos: Record<string, string>[] = [];
const servidor = (eu: object) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async (caminho: string, init: RequestInit = {}) => {
      cabecalhosPedidos.push({ ...(init.headers as Record<string, string>) });
      const corpo = caminho === '/api/eu' ? eu : caminho.startsWith('/api/cores') ? [] : {};
      return new Response(JSON.stringify(corpo), { headers: { 'content-type': 'application/json' } });
    }),
  );

beforeEach(() => {
  cabecalhosPedidos = [];
  localStorage.clear();
});
afterEach(() => {
  escolherVerComo(null);
  vi.unstubAllGlobals();
});

describe('o "ver como" vale no app inteiro (#404)', () => {
  it('vendo como Designer, o Administrador fica com as permissões, as áreas, o papel e a função do Designer', async () => {
    servidor(ADMIN);
    await conectar(null);
    expect([pode('configuracao'), souAdministrador(), minhasPaginasDaConfiguracao().length > 0, minhasAreasDeTrabalho()]).toEqual([true, true, true, ['designer', 'redator', 'editor']]);
    escolherVerComo('editor');
    expect(vendoComo()?.id).toBe('editor');
    // da Configuração, as Preferências (de todo mundo), as Atrações (quem cadastra) e o Teams (os filmes), como o Editor de verdade
    expect([pode('configuracao'), pode('editar'), souAdministrador(), minhasPaginasDaConfiguracao().map((p) => p.id)]).toEqual([false, true, false, ['preferencias', 'atracoes', 'teams']]);
    expect(papelDeQuemUsa()).toEqual({ id: 'editor', nome: 'Editor' });
    expect(minhasAreasDeTrabalho()).toEqual(['designer', 'editor']);
    expect(funcaoDeQuemUsa()).toBe('editor');
    escolherVerComo('designer');
    expect(funcaoDeQuemUsa()).toBe('designer');
    expect(minhasAreasDeTrabalho()).toEqual(['designer']);
  });

  it('cada pedido e o tempo real levam o papel visto; "Administrador" volta ao de sempre', async () => {
    servidor(ADMIN);
    await conectar(null);
    escolherVerComo('redator');
    await pedir('/api/campanhas');
    expect(cabecalhosPedidos.at(-1)?.['x-ver-como']).toBe('redator');
    expect(parametrosDoTempoReal()['ver-como']).toBe('redator');
    escolherVerComo(null);
    await pedir('/api/campanhas');
    expect(cabecalhosPedidos.at(-1)?.['x-ver-como']).toBeUndefined();
    expect(parametrosDoTempoReal()['ver-como']).toBeUndefined();
    expect([pode('configuracao'), papelDeQuemUsa()?.id]).toEqual([true, 'admin']);
  });

  it('a escolha fica lembrada no navegador ao recarregar, até voltar para "Administrador"', async () => {
    servidor(ADMIN);
    await conectar(null);
    escolherVerComo('designer');
    // recarregar: a página conecta de novo e volta vendo como Designer
    await conectar(null);
    expect(vendoComo()?.id).toBe('designer');
    expect(pode('configuracao')).toBe(false);
    escolherVerComo(null);
    await conectar(null);
    expect(vendoComo()).toBeNull();
  });

  it('quem não é Administrador não escolhe: nem pela escolha nem pelo lembrado', async () => {
    localStorage.setItem('promeiro.verComo', 'redator');
    servidor(DESIGNER);
    await conectar(null);
    expect(vendoComo()).toBeNull();
    escolherVerComo('redator');
    expect(vendoComo()).toBeNull();
    await pedir('/api/campanhas');
    expect(cabecalhosPedidos.at(-1)?.['x-ver-como']).toBeUndefined();
  });
});
