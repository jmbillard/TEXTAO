import { describe, expect, it } from 'vitest';
import { MAXIMO_DOS_RECENTES, chaveDoAep, mapaDeNomes, nomeDoAep, nomeDoDesigner, projetosRecentes } from '../src/modelo/projetosRecentes.ts';

/* A regra dos projetos recentes do Padeiro: um item por `.aep`, dos últimos 7 dias, com o nome do designer. Pastas,
   logins e nomes inventados. */

const AGORA = Date.parse('2026-12-15T18:00:00.000Z');
const ha = (horas: number) => new Date(AGORA - horas * 3_600_000).toISOString();
const r = (aep: string, horas: number, login = 'ana.souza', sigla = 'ANA', momento = 'aberto') => ({ aep, designer_login: login, designer_sigla: sigla, momento, data: ha(horas) });

describe('chaveDoAep', () => {
  it('o mesmo .aep no Windows e no Mac (com o volume montado de novo) dá a mesma chave', () => {
    const win = chaveDoAep('\\\\servidor-falso\\ARTE\\SHOWS\\Festa\\01_PROJETOS\\FESTA.aep');
    expect(chaveDoAep('/Volumes/ARTE-2/SHOWS/FESTA/01_PROJETOS/festa.aep')).toBe(win);
    expect(chaveDoAep('/Volumes/ARTE/SHOWS/FESTA/01_PROJETOS/FESTA 2.aep')).not.toBe(win);
  });
});

describe('nomeDoAep', () => {
  it('o nome do arquivo sem a pasta e sem a extensão', () => {
    expect(nomeDoAep('/Volumes/ARTE/X/01_PROJETOS/FESTA CHAMADA.aep')).toBe('FESTA CHAMADA');
    expect(nomeDoAep('\\\\srv\\ARTE\\X\\FESTA.AEP')).toBe('FESTA');
  });
});

describe('nomeDoDesigner', () => {
  const chaves = [
    { chave: 'bruno.lima', nome: 'Bruno Lima' },
    { chave: 'CARLA', nome: 'Carla Nunes' },
  ];
  it('pelo login primeiro, depois pela sigla, sem caixa; sem cadastro, vazio', () => {
    expect(nomeDoDesigner(chaves, 'BRUNO.LIMA', 'X')).toBe('Bruno Lima');
    expect(nomeDoDesigner(chaves, 'cn-mac', 'carla')).toBe('Carla Nunes');
    expect(nomeDoDesigner(chaves, 'zeca', 'ZC')).toBe('');
    expect(nomeDoDesigner(chaves, '', '')).toBe('');
  });
});

describe('mapaDeNomes', () => {
  it('login ou sigla sem caixa → nome; a primeira chave vale; vazios e chaves herdadas ficam de fora', () => {
    const mapa = mapaDeNomes([
      { chave: 'Ana.Souza', nome: 'Ana Souza' },
      { chave: 'ANA.SOUZA', nome: 'Outra Ana' },
      { chave: 'BLIMA', nome: ' Bruno Lima ' },
      { chave: '', nome: 'Sem chave' },
      { chave: 'CARLA', nome: '' },
    ]);
    expect(mapa).toEqual({ 'ana.souza': 'Ana Souza', blima: 'Bruno Lima' });
    expect(mapaDeNomes([])).toEqual({});
    expect(mapaDeNomes([{ chave: 'constructor', nome: 'X' }])).toEqual({ constructor: 'X' });
  });
});

describe('projetosRecentes', () => {
  it('um item por .aep (o registro mais novo), dos últimos 7 dias, o mais novo primeiro', () => {
    const lista = projetosRecentes(
      [
        r('/Volumes/ARTE/A/01_PROJETOS/UM.aep', 40, 'ana.souza', 'ANA', 'criado'),
        r('\\\\srv\\ARTE\\A\\01_PROJETOS\\UM.aep', 3, 'bruno.lima', 'BL'),
        r('/Volumes/ARTE/A/01_PROJETOS/DOIS.aep', 10),
        r('/Volumes/ARTE/A/01_PROJETOS/VELHO.aep', 7 * 24 + 1),
        r('/Volumes/ARTE/A/01_PROJETOS/SEM-AEP.txt', 1),
        { ...r('/Volumes/ARTE/A/01_PROJETOS/SEM-DATA.aep', 1), data: '' },
      ],
      { agora: AGORA, chaves: [{ chave: 'bruno.lima', nome: 'Bruno Lima' }] },
    );
    expect(lista).toEqual([
      { nome: 'UM', aep: '\\\\srv\\ARTE\\A\\01_PROJETOS\\UM.aep', designer: 'Bruno Lima', sigla: 'BL', login: 'bruno.lima', quando: ha(3), momento: 'aberto' },
      { nome: 'DOIS', aep: '/Volumes/ARTE/A/01_PROJETOS/DOIS.aep', designer: 'ana.souza', sigla: 'ANA', login: 'ana.souza', quando: ha(10), momento: 'aberto' },
    ]);
  });

  it('sem login, a sigla; no máximo `maximo` itens', () => {
    const lista = projetosRecentes([r('/V/A.aep', 1, '', 'ANA'), r('/V/B.aep', 2), r('/V/C.aep', 3)], { agora: AGORA, maximo: 2 });
    expect(lista.map((x) => [x.nome, x.designer])).toEqual([
      ['A', 'ANA'],
      ['B', 'ana.souza'],
    ]);
  });

  it('por padrão a lista leva até 400 projetos', () => {
    const registros = Array.from({ length: 450 }, (_, i) => r(`/V/P${i}.aep`, 1 + i / 100));
    const lista = projetosRecentes(registros, { agora: AGORA });
    expect(MAXIMO_DOS_RECENTES).toBe(400);
    expect(lista).toHaveLength(400);
    expect(lista[0].nome).toBe('P0');
  });
});
