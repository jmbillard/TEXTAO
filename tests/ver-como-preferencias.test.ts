/* O "ver como" não grava as preferências (#410): com um papel escolhido, mudar uma preferência (a exibição dos roteiros,
   as seções do card, o agrupar da linha do tempo, o tema...) muda a tela, mas não vai ao servidor nem fica no navegador;
   ao voltar para "Administrador" (ou recarregar), valem as de antes. Sem papel, grava como sempre. Servidor de mentira. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { agrupamentoDoTempo, assinarPreferencias, conectar, escolherVerComo, estiloVisual, exibicaoLembrada, lembrarAgrupamentoDoTempo, lembrarEstiloVisual, lembrarExibicao, lembrarSecaoDoCard, secoesDoCardAbertas } from '../src/dados/armazenamento';
import { ligarEstiloVisual } from '../src/ui/EstiloVisual';
import { papeisParaVer } from '../src/modelo/verComo';
import { TODAS } from '../src/modelo/papeis';
import { CHAVE_DO_AGRUPAMENTO_DO_TEMPO } from '../src/modelo/gruposDaLinhaDoTempo';
import { chaveDaExibicao } from '../src/modelo/areas';

const ADMIN = { email: 'chefe@empresa.com', nome: 'Chefe', papel: { id: 'admin', nome: 'Administrador' }, permissoes: [...TODAS], minhasPracas: null, areas: ['designer', 'redator', 'editor'], area: 'designer', papeisParaVer: papeisParaVer(), preferencias: { [CHAVE_DO_AGRUPAMENTO_DO_TEMPO]: 'etapa' } };

let gravacoes: unknown[] = [];
beforeEach(() => {
  gravacoes = [];
  localStorage.clear();
  vi.stubGlobal(
    'fetch',
    vi.fn(async (caminho: string, init: RequestInit = {}) => {
      if (caminho === '/api/eu/preferencias') gravacoes.push(JSON.parse(String(init.body)));
      const corpo = caminho === '/api/eu' ? ADMIN : caminho.startsWith('/api/cores') ? [] : {};
      return new Response(JSON.stringify(corpo), { headers: { 'content-type': 'application/json' } });
    }),
  );
});
afterEach(() => {
  escolherVerComo(null);
  vi.unstubAllGlobals();
});

describe('as preferências no "ver como" (#410)', () => {
  it('com um papel escolhido, a mudança vale na tela mas não vai ao servidor', async () => {
    await conectar(null);
    escolherVerComo('designer');
    expect(await lembrarAgrupamentoDoTempo('data')).toBe(true);
    expect(agrupamentoDoTempo()).toBe('data');
    await lembrarExibicao('redator', 'quadro');
    expect(exibicaoLembrada('redator')).toBe('quadro');
    const antes = secoesDoCardAbertas('designer');
    const uma = [...antes][0];
    await lembrarSecaoDoCard('designer', uma, false);
    expect(secoesDoCardAbertas('designer').has(uma)).toBe(false);
    expect(gravacoes).toEqual([]);
  });

  it('ao voltar para "Administrador", valem as de antes (e quem assinou fica sabendo)', async () => {
    await conectar(null);
    const exibicaoAntes = exibicaoLembrada('redator');
    escolherVerComo('editor');
    await lembrarAgrupamentoDoTempo('data');
    await lembrarExibicao('redator', 'estado');
    const avisos = vi.fn();
    const largar = assinarPreferencias(avisos);
    escolherVerComo(null);
    largar();
    expect(avisos).toHaveBeenCalled();
    expect(agrupamentoDoTempo()).toBe('etapa');
    expect(exibicaoLembrada('redator')).toBe(exibicaoAntes);
  });

  it('ao recarregar vendo como o papel, valem as gravadas', async () => {
    await conectar(null);
    escolherVerComo('designer');
    await lembrarAgrupamentoDoTempo('data');
    await conectar(null);
    expect(agrupamentoDoTempo()).toBe('etapa');
    expect(gravacoes).toEqual([]);
  });

  it('o tema mudado no "ver como" não fica no navegador', async () => {
    await conectar(null);
    const largar = ligarEstiloVisual();
    escolherVerComo('designer');
    await lembrarEstiloVisual('retro');
    expect(estiloVisual()).toBe('retro');
    expect(document.documentElement.getAttribute('data-estilo')).toBe('retro');
    expect(localStorage.getItem('promeiro.estilo')).toBeNull();
    escolherVerComo(null);
    expect(estiloVisual()).toBe('classico');
    expect(document.documentElement.getAttribute('data-estilo')).toBeNull();
    largar();
    expect(gravacoes).toEqual([]);
  });

  it('sem papel escolhido, grava como sempre', async () => {
    await conectar(null);
    await lembrarAgrupamentoDoTempo('data');
    await lembrarExibicao('redator', 'quadro');
    expect(gravacoes).toEqual([{ [CHAVE_DO_AGRUPAMENTO_DO_TEMPO]: 'data' }, { [chaveDaExibicao('redator')]: 'quadro' }]);
  });
});
