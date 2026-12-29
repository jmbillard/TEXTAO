// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { acharPrograma, registrarVocabulario } from '../src/modelo/vocabularios';
// @ts-expect-error módulo JS sem tipos
import { atracaoPelaClaquete } from '../servidor/atracao-da-producao.mjs';

describe('atração pela claquete', () => {
  registrarVocabulario({
    programas: [
      { nome: 'Chef de Alto Nível', chaves: ['CHEF'], categoria: 'PROGRAMAS' },
      { nome: 'Quem Ama Cuida', chaves: ['QUEM AMA'], categoria: 'NOVELAS' },
      { nome: 'Coração Acelerado', chaves: ['CORACAO'], categoria: 'NOVELAS' },
      { nome: 'Futebol', chaves: ['FUT'], categoria: 'ESPORTES' },
      { nome: 'Mira', chaves: ['MIRA'], categoria: 'NOVELAS' },
    ],
  } as never);
  it('a key do começo decide; o que vem nos parênteses é detalhe', () => {
    expect(acharPrograma('CHEF(QUEM AMA)17-11')?.nome).toBe('Chef de Alto Nível');
    expect(acharPrograma('CHEF(MANUT) C')?.nome).toBe('Chef de Alto Nível');
    expect(acharPrograma('Coracao(Elenco)12/1')?.nome).toBe('Coração Acelerado');
    expect(acharPrograma('QUEM AMA 12/3 REDE')?.nome).toBe('Quem Ama Cuida');
  });
  it('a key vale depois da praça do Rio', () => {
    expect(acharPrograma('Rio Fut(Brasileirao)21/11')?.nome).toBe('Futebol');
    expect(acharPrograma('Rio Coracao (Pilula) 10')?.nome).toBe('Coração Acelerado');
    expect(acharPrograma('Rio(Chef)manut_')?.nome).toBe('Chef de Alto Nível');
  });
  it('a key vale depois de "Rio(" colado, no navegador e no servidor', () => {
    const programas = [{ nome: 'Mira', chaves: ['MIRA'] }];
    expect(acharPrograma('Rio(Mira)21/11-2')?.nome).toBe('Mira');
    expect(atracaoPelaClaquete('Rio(Mira)21/11-2', programas)).toBe('Mira');
    expect(atracaoPelaClaquete('Rio_Mira 21/11', programas)).toBe('Mira');
  });
  it('o SP no fim não atrapalha', () => {
    expect(acharPrograma('Fut(Brasileirao)21/11 SP')?.nome).toBe('Futebol');
    expect(acharPrograma('Coracao SP')?.nome).toBe('Coração Acelerado');
    expect(acharPrograma('CHEF(MANUT) C SP')?.nome).toBe('Chef de Alto Nível');
  });
  it('sem key no começo, ainda acha o nome no meio do texto', () => {
    expect(acharPrograma('Chamada especial Quem Ama Cuida hoje')?.nome).toBe('Quem Ama Cuida');
  });
});

// @ts-expect-error módulo JS sem tipos
import { criarVocabulario } from '../servidor/vocabulario.mjs';
// @ts-expect-error módulo JS sem tipos
import { comTabelas } from '../servidor/tabelas-do-teable.mjs';

describe('vocabulário pelo Postgres', () => {
  it('monta as atrações com as keys (pattern) e a categoria, sem passar pela API', async () => {
    const env = { TEABLE_URL: 'http://teable', TEABLE_TOKEN: 't', TEABLE_ATRACOES: 'tblKey', TEABLE_PG_URL: 'pg', TEABLE_PG_ESQUEMA: 'bse', ...comTabelas({ atracoes: 'atracoes', redatores: 'redatores' }) };
    const api: string[] = [];
    const buscar = async (u: string) => (api.push(u), { ok: false, status: 403, json: async () => ({}) });
    const consultar = async (sql: string) =>
      sql.includes('"atracoes"')
        ? [{ atracao: 'Em Família com Eliana', categoria: 'PROGRAMAS', pattern: [{ id: 'k1', title: 'ELIANA' }] }, { atracao: 'Chef de Alto Nível', categoria: null, pattern: '[{"id":"k2","title":"CHEF"}]' }]
        : [{ redator: 'Guilherme Heizer', key: null, ativo: null }, { redator: 'Fulana Prado', key: [{ id: 'kr1', title: 'FPRADO' }], ativo: 'ativo' }, { redator: 'Cicrano Dias', key: '[{"id":"kr2","title":"CDIAS"}]', ativo: 'inativo' }];
    const v = criarVocabulario(env, buscar, null, null, consultar);
    const r = await v.ler();
    expect(r.programas).toEqual([
      { nome: 'Chef de Alto Nível', chaves: ['CHEF'] },
      { nome: 'Em Família com Eliana', chaves: ['ELIANA'], categoria: 'PROGRAMAS' },
    ]);
    // com as keys e o "ativo"; sem o campo (ou vazio), conta como ativo
    expect(r.redatores).toEqual([
      { nome: 'Cicrano Dias', keys: ['CDIAS'], ativo: false },
      { nome: 'Fulana Prado', keys: ['FPRADO'], ativo: true },
      { nome: 'Guilherme Heizer', keys: [], ativo: true },
    ]);
    expect(api.filter((u) => u.includes('tblKey'))).toHaveLength(0); // as keys não foram pela API
  });
});

/* A key única (#220): enquanto a mesma key aponta para duas atrações, o PROMeiro não escolhe sozinho: pergunta qual é. */
describe('a key em duas atrações', () => {
  it('não decide pela key em conflito; diz quais são as atrações e a categoria de cada uma', async () => {
    const { atracoesDaKeyEmConflito, categoriaDaAtracao } = await import('../src/modelo/vocabularios');
    registrarVocabulario({
      programas: [
        { nome: 'Dona da Casa', chaves: ['DONACASA', 'DONA'], categoria: 'Novela' },
        { nome: 'A Dona do Sítio', chaves: ['DONASITIO', 'DONA'], categoria: 'Novela' },
        { nome: 'Arena Domingo', chaves: ['ARENA'] },
      ],
      redatores: [],
    });
    expect(acharPrograma('DONA CH1 14/12')).toBeNull();
    expect(atracoesDaKeyEmConflito('DONA CH1 14/12')).toEqual(['Dona da Casa', 'A Dona do Sítio']);
    // a key mais longa, que não está em conflito, decide
    expect(acharPrograma('DONASITIO CH1 14/12')?.nome).toBe('A Dona do Sítio');
    expect(atracoesDaKeyEmConflito('DONASITIO CH1 14/12')).toEqual([]);
    expect(atracoesDaKeyEmConflito('ARENA 6/12')).toEqual([]);
    expect(categoriaDaAtracao('A Dona do Sítio')).toBe('Novela');
    expect(categoriaDaAtracao('Arena Domingo')).toBe('');
    expect(categoriaDaAtracao('Nenhuma')).toBe('');
  });
});
