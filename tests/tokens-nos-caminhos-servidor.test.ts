// @vitest-environment node
import { describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { agendaDeFilmes } from '../servidor/filmes-recentes.mjs';
// @ts-expect-error módulo JS sem tipos
import { dasAtracoes, dosFilmes } from '../servidor/indice-do-buscar.mjs';

/* Os tokens dos caminhos (#244) no servidor: as pastas dos filmes na Agenda e as do índice do buscar do Padeiro saem
   resolvidas, com o mesmo significado do Padeiro. Servidores, títulos e atrações inventados. */

const NOV = new Date(2026, 10, 29, 10);

describe('as pastas dos filmes', () => {
  it('na Agenda: o título, a letra e o ano de produção, como o tipo FILME do Padeiro', () => {
    const filmes = [{ __id: 'recF', titulo: 'Os Três Patetas', ano_de_producao: 2012, nome_da_pasta: '', projeto_win: '\\\\arte-srv\\FILMES\\_{letra}_\\{atracao} ({ano_producao})', projeto_mac: '', output_win: '', output_mac: '/Volumes/OUT/FILMES/{atracao}' }];
    const exibicoes = [{ __id: 'recE', filme: [{ id: 'recF' }], data_de_exibicao: '2026-11-30T03:00:00.000Z' }];
    const [f] = agendaDeFilmes({ exibicoes, filmes, hoje: '2026-11-29' });
    expect(f.projeto.win).toBe('\\\\arte-srv\\FILMES\\_T_\\OS TRES PATETAS (2012)');
    expect(f.output.mac).toBe('/Volumes/OUT/FILMES/OS TRES PATETAS');
  });

  it('no índice do buscar: sem ano, o token sai com os parênteses', () => {
    expect(dosFilmes([{ titulo: 'Noite Antiga', ano_de_producao: null, output_win: '//arte-srv/OUT/{atracao} ({ano_producao})' }], NOV)).toEqual([{ name: 'Noite Antiga', out: '//arte-srv/OUT/NOITE ANTIGA' }]);
  });
});

describe('as pastas das atrações no índice do buscar', () => {
  it('resolvidas pela atração e pela categoria; o {o_que_e} fica para o Padeiro', () => {
    const [a] = dasAtracoes([{ nome: 'Arena Domingo', categoria: 'Esporte', keys: [{ key: 'ARENA' }], caminhos: { projeto_win: '\\\\arte-srv\\{categoria}\\{atracao}\\{ano}', output_win: '\\\\arte-srv\\OUT\\{atracao}\\{o_que_e}' } }], NOV);
    expect(a.proj).toBe('//arte-srv/ESPORTE/ARENA DOMINGO/2026');
    expect(a.out).toBe('//arte-srv/OUT/ARENA DOMINGO/{o_que_e}');
  });
});

describe('as pastas dos projetos que o Padeiro registrou (as referências do autocompletar)', () => {
  it('a pasta de cada .aep e a de saída, cada uma uma vez; sem o Postgres, nada', async () => {
    // @ts-expect-error módulo JS sem tipos
    const { criarCaminhosDaArte } = await import('../servidor/caminhos-da-arte.mjs');
    const linhas = [
      { aep: '\\\\arte-srv\\PROMO\\PROJETOS\\FESTA\\FESTA V2.aep', output: '\\\\arte-srv\\PROMO\\OUTPUT\\FESTA' },
      { aep: '\\\\arte-srv\\PROMO\\PROJETOS\\FESTA\\FESTA V1.aep', output: '' },
    ];
    const env = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso', tabelas: { projetos: { pg: 'projetos_pg' } } };
    const c = criarCaminhosDaArte(env, { abrirPg: async () => ({ query: async () => ({ rows: linhas }), end: async () => {} }) });
    expect(await c.pastasConhecidas()).toEqual(['\\\\arte-srv\\PROMO\\PROJETOS\\FESTA', '\\\\arte-srv\\PROMO\\OUTPUT\\FESTA']);
    const fora = criarCaminhosDaArte(env, { abrirPg: async () => ({ query: async () => Promise.reject(new Error('fora')), end: async () => {} }) });
    expect(await fora.pastasConhecidas()).toEqual([]);
    expect(await criarCaminhosDaArte({}, {}).pastasConhecidas()).toEqual([]);
  });
});
