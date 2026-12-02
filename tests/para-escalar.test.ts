import { describe, expect, it } from 'vitest';
import { PARA_ESCALAR_DIAS, paraEscalar, type ProducaoNaPauta } from '../src/modelo/pauta';

/* "Para escalar" (#424), a regra pura: as Produções sem dia na pauta, que quem monta a pauta leva para o dia e o
   editor. Entram as que chegaram nos últimos PARA_ESCALAR_DIAS dias, sem as arquivadas, uma por claquete (as praças
   juntas), e saem as que alguma linha da pauta já casa (`comDia`). Claquetes inventadas; 2/12/2026 é uma quarta. */

const HOJE = '2026-12-02';
const producao = (id: string, claquete: string, entradaEm: string | null, extra: Partial<ProducaoNaPauta> = {}): ProducaoNaPauta => ({ id, claquete, praca: '', etapa: 'entrada', artes: null, designers: [], alta: false, entradaEm, entregaEm: null, ...extra });
const semPraca = (chave: string) => chave.replace(/ (SP|RJ)$/, '');

describe('para escalar (#424)', () => {
  it('as recentes sem dia, uma por claquete, sem as arquivadas', () => {
    const lista = paraEscalar(
      [
        producao('p1', 'Novela Sol 4/12 SP', '2026-12-01T12:00:00Z', { praca: 'SP' }),
        producao('p2', 'Novela Sol 4/12 RJ', '2026-12-01T13:00:00Z', { praca: 'RJ' }),
        producao('p3', 'Show da Tarde 3/12', '2026-11-30T12:00:00Z'),
        producao('p4', 'Bola Cheia 5/12', '2026-12-01T12:00:00Z', { etapa: 'arquivada' }),
      ],
      HOJE,
      semPraca,
    );
    expect(lista.map((c) => [c.chave, c.pracas, c.producoes])).toEqual([
      ['SHOW DA TARDE 3 12', [], ['p3']],
      ['NOVELA SOL 4 12', ['RJ', 'SP'], ['p1', 'p2']],
    ]);
  });

  it('sai a que já tem dia (alguma das Produções da claquete) e a que entrou antes da janela', () => {
    const velha = new Date(Date.parse(`${HOJE}T12:00:00Z`) - (PARA_ESCALAR_DIAS + 1) * 86_400_000).toISOString();
    const lista = paraEscalar(
      [producao('p1', 'Novela Sol 4/12', '2026-12-01T12:00:00Z'), producao('p2', 'Show da Tarde 3/12', '2026-11-30T12:00:00Z'), producao('p3', 'Terra Viva 6/12', velha), producao('p4', 'Mundo Animal', null)],
      HOJE,
      semPraca,
      { comDia: new Set(['p1']) },
    );
    expect(lista.map((c) => c.claquete)).toEqual(['Show da Tarde 3/12']);
  });

  it('a que tem card no Trello diz', () => {
    expect(paraEscalar([producao('p1', 'Novela Sol 4/12', '2026-12-01T12:00:00Z')], HOJE, semPraca, { comCard: new Set(['p1']) })[0].noTrello).toBe(true);
  });
});
