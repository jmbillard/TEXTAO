// @vitest-environment node
import { describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { criarPauta } from '../servidor/pauta.mjs';
// @ts-expect-error módulo JS sem tipos
import { comTabelas } from '../servidor/tabelas-do-teable.mjs';
import { quemNoRoteiro } from '../src/modelo/areas';

/* #626: o nome de quem edita na lista de "Roteiros" é sempre texto, e a linha sem nome não aparece. Nomes inventados. */

const VINCULO = { id: 'recFalso', title: 'Bruno Teixeira' };

describe('quem, na lista de "Roteiros"', () => {
  it('mostra o nome do editor gravado como vínculo do Teable, nunca o objeto', () => {
    expect(quemNoRoteiro({ redator: 'Rita Sousa', editor: VINCULO }, 'redator')).toBe('edição: Bruno Teixeira');
    expect(quemNoRoteiro({ redator: 'Rita Sousa', editor: VINCULO }, 'redator', { deTodos: true })).toBe('redator: Rita Sousa · edição: Bruno Teixeira');
  });

  it('sem o editor gravado, o da Pauta; sem nenhum, nada', () => {
    expect(quemNoRoteiro({ editor: '' }, 'redator', { editoresNaPauta: ['Rui Bastos'] })).toBe('edição: Rui Bastos');
    expect(quemNoRoteiro({ redator: '', editor: '' }, 'redator', { deTodos: true })).toBe('');
    expect(quemNoRoteiro({ redator: '' }, 'editor')).toBe('');
    expect(quemNoRoteiro({ redator: 'Rita Sousa', editor: '' }, 'redator', { deTodos: true })).toBe('redator: Rita Sousa');
  });

  it('a consulta da Pauta devolve o nome, mesmo quando a linha traz o vínculo inteiro', async () => {
    const env = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso', ...comTabelas({ EDICAO_producao: 'pauta_e2e' }) };
    const abrir = async () => ({ query: async () => ({ rows: [{ editor: VINCULO, claquete: 'Cozinha de Vó 22/12' }] }) });
    const pauta = criarPauta(env, { ler: async () => ({ pauta: [] }) }, abrir);
    expect(await pauta.achar('COZINHA DE VÓ 22/12')).toEqual({ editor: 'Bruno Teixeira', claquete: 'Cozinha de Vó 22/12' });
  });
});
