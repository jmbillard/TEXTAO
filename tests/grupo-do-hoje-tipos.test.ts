import type { ComponentProps } from 'react';
import { describe, expectTypeOf, it } from 'vitest';
import type { GrupoDoHoje } from '../src/ui/GrupoDoHoje';

/* A linha do vazio do GrupoDoHoje só existe no grupo que recolhe (#636, PADROES-11): o tipo recusa o `vazio` sem o
   `recolhe`, que antes era descartado em silêncio. Quem confere é o `tsc`: no vitest, o `expectTypeOf` não faz nada. */
type Props = ComponentProps<typeof GrupoDoHoje>;
type Base = { id: 'meus'; titulo: string; icone: 'colunas'; corpo: 'cards'; children: null };

describe('o GrupoDoHoje (#636)', () => {
  it('o vazio vem junto com o recolhe', () => {
    expectTypeOf<Base & { vazio: string }>().not.toExtend<Props>();
    expectTypeOf<Base & { recolhe: { recolhido: boolean; alternar: () => void }; vazio: string }>().toExtend<Props>();
  });
});
