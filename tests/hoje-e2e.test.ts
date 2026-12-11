import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const requerer = createRequire(import.meta.url);
const { combinacoes } = requerer('./e2e/hoje/estilos.cjs');
const { PARTES } = requerer('./e2e/hoje/partes.cjs');

describe('o Hoje numa bateria e os estilos no temas (#554)', () => {
  it('dentro da parte, só o Clássico no claro', () => {
    expect(combinacoes(false)).toEqual([{ estilo: 'classico', tema: 'claro' }]);
  });

  it('na volta do temas, os 5 estilos nos 2 temas, estilo por estilo', () => {
    const todas = combinacoes(true);
    expect(todas).toHaveLength(10);
    expect(todas.slice(0, 2)).toEqual([{ estilo: 'classico', tema: 'claro' }, { estilo: 'classico', tema: 'escuro' }]);
    expect(new Set(todas.map((c: { estilo: string }) => c.estilo)).size).toBe(5);
  });

  it('cada parte tem o arquivo, e nenhuma tem o nome repetido', () => {
    expect(new Set(PARTES.map((p: { nome: string }) => p.nome)).size).toBe(PARTES.length);
    for (const { arquivo } of PARTES) {
      expect(existsSync(join(__dirname, 'e2e', 'hoje', arquivo)), arquivo).toBe(true);
    }
  });
});
