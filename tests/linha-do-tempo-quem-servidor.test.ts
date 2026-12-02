// @vitest-environment node
import { describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarProducoes } from '../servidor/producoes.mjs';

/* #403: a linha do tempo mostra quem fez sempre que o PROMeiro sabe. O evento gravado só com o nome (sem o id de quem
   fez) leva o nome e a marca `quemSemId` (a bolinha neutra); sem nome nem id, nenhum autor. */

describe('quem fez, na rota da linha do tempo (#403)', () => {
  it('com o id, o nome; só com o nome, o nome e a marca; sem nada, null', () => {
    const db = abrirBanco(':memory:');
    const producoes = criarProducoes(db);
    const id = producoes.criarDoPedido({ claquete: 'Teste 30/11 G5', praca: 'G5', artes: ['HOJE'], cardId: 'c0ffee000000000000000403', classificacao: 'arte-nova', quem: { email: 'ana@empresa.com', nome: 'Ana' } });
    const ins = db.prepare('INSERT INTO eventos (id, producao_id, tipo, campo, antes, depois, quem_id, quem_nome, quando, anotado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    ins.run('ev-403-a', id, 'arte-marcada', null, null, 'HOJE', 'membro-1', 'Lia Moraes', '2026-12-01T10:00:00Z', '2026-12-01T10:00:00Z');
    ins.run('ev-403-b', id, 'campo', 'prioridade', null, 'ALTA', null, 'Caio Reis', '2026-12-01T11:00:00Z', '2026-12-01T11:00:00Z');
    ins.run('ev-403-c', id, 'etiqueta', 'SP', null, 'automatica', null, null, '2026-12-01T12:00:00Z', '2026-12-01T12:00:00Z');
    const eventos = producoes.linhaDoTempo({ producao: id }).eventos.filter((e: { quando: string }) => e.quando.startsWith('2026-12-01'));
    expect(eventos.map((e: { quem: string | null; quemSemId?: boolean }) => [e.quem, !!e.quemSemId])).toEqual([
      ['Lia Moraes', false],
      ['Caio Reis', true],
      [null, false],
    ]);
  });
});
