import type { ComponentProps } from 'react';
import { describe, expect, it } from 'vitest';
import type { GrupoDoHoje } from '../src/ui/GrupoDoHoje';

/* A linha do vazio do GrupoDoHoje só existe no grupo que recolhe (#636, PADROES-11): o tipo recusa o `vazio` sem o
   `recolhe`, que antes era descartado em silêncio. Quem confere é o `tsc` (o @ts-expect-error sem erro falha). */
type Props = ComponentProps<typeof GrupoDoHoje>;
const base = { id: 'meus', titulo: 'Demandas', icone: 'colunas', corpo: 'cards', children: null } as const;
// @ts-expect-error o vazio sem o recolhe
const semRecolhe: Props = { ...base, vazio: 'nenhum card seu' };
const comRecolhe: Props = { ...base, recolhe: { recolhido: false, alternar: () => {} }, vazio: 'nenhum card seu' };

describe('o GrupoDoHoje (#636)', () => {
  it('o vazio vem junto com o recolhe', () => {
    expect([semRecolhe.vazio, comRecolhe.vazio]).toEqual(['nenhum card seu', 'nenhum card seu']);
  });
});
