import { describe, expect, it, vi } from 'vitest';
import { paginasQueVe } from '../src/modelo/paginasDaConfiguracao';
import { PAPEIS_INICIAIS, permissoesDoPapel } from '../src/modelo/papeis';
import { caminhosDoMenu } from '../src/ui/caminhosDoMenu';

/* Os caminhos do menu do perfil: quem vê cada linha e aonde a Configuração leva. */

const paginasDe = (papel: string) => paginasQueVe(permissoesDoPapel(papel, PAPEIS_INICIAIS));
const nomes = (papel: string, extra: Partial<Parameters<typeof caminhosDoMenu>[0]> = {}) =>
  caminhosDoMenu({ configuracao: () => {}, paginas: paginasDe(papel), novidade: 0, vitrine: false, ...extra }).map((c) => c.nome);

describe('os caminhos do menu do perfil', () => {
  it('o Administrador: a Configuração (que abre nas Preferências) e a Vitrine', () => {
    expect(nomes('admin', { vitrine: true })).toEqual(['Configuração', 'Vitrine']);
  });

  it('quem vê página que pede permissão tem só a Configuração, nunca as duas linhas', () => {
    expect(nomes('designer')).toEqual(['Configuração']);
  });

  it('o Convidado só vê as Preferências', () => {
    expect(nomes('convidado')).toEqual(['Preferências']);
    // sem servidor, nenhuma permissão: o mesmo
    expect(caminhosDoMenu({ configuracao: () => {}, paginas: paginasQueVe([]), novidade: 0, vitrine: false }).map((c) => c.nome)).toEqual(['Preferências']);
  });

  it('o Tour desta tela vem primeiro e os Filmes antes da Configuração, quando a tela os tem', () => {
    expect(nomes('redator', { tour: () => {}, filmes: () => {} })).toEqual(['Tour desta tela', 'Filmes', 'Configuração']);
    expect(caminhosDoMenu({ tour: () => {}, configuracao: () => {}, paginas: paginasDe('admin'), novidade: 0, vitrine: false })[0].tour).toBe('desta-tela');
  });

  it('#645: os Atalhos vêm depois do tour, com a tecla na ponta; a tela sem atalhos não tem a linha', () => {
    const atalhos = vi.fn();
    expect(nomes('redator', { tour: () => {}, atalhos, filmes: () => {} })).toEqual(['Tour desta tela', 'Atalhos', 'Filmes', 'Configuração']);
    const linha = caminhosDoMenu({ atalhos, configuracao: () => {}, paginas: paginasDe('admin'), novidade: 0, vitrine: false })[0];
    expect(linha.tecla).toBe('?');
    linha.ir?.();
    expect(atalhos).toHaveBeenCalledOnce();
  });

  it('as Preferências abrem a página delas', () => {
    const configuracao = vi.fn();
    caminhosDoMenu({ configuracao, paginas: paginasDe('convidado'), novidade: 0, vitrine: false })[0].ir?.();
    expect(configuracao).toHaveBeenCalledWith('preferencias');
  });

  it('com novidade nas Pessoas, a Configuração leva a bolinha e abre as Pessoas; sem ela, a primeira página', () => {
    const configuracao = vi.fn();
    const com = caminhosDoMenu({ configuracao, paginas: paginasDe('admin'), novidade: 2, vitrine: false }).find((c) => c.nome === 'Configuração')!;
    expect(com.ponto).toBe('há novidade nas Pessoas');
    com.ir?.();
    expect(configuracao).toHaveBeenLastCalledWith('pessoas');
    const sem = caminhosDoMenu({ configuracao, paginas: paginasDe('admin'), novidade: 0, vitrine: false }).find((c) => c.nome === 'Configuração')!;
    expect(sem.ponto).toBeUndefined();
    sem.ir?.();
    expect(configuracao).toHaveBeenLastCalledWith();
  });

  it('a Vitrine é um link para ela', () => {
    expect(caminhosDoMenu({ configuracao: () => {}, paginas: paginasDe('admin'), novidade: 0, vitrine: true }).at(-1)).toMatchObject({ nome: 'Vitrine', href: '#/vitrine' });
  });
});
