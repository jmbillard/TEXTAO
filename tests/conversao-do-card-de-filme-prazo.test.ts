// @vitest-environment node
/* #366: a Produção comum que vira card de filme (#365, a etiqueta FILMES posta depois) perde o prazo que veio do due do
   Trello (o due não é prazo no card de filme); o prazo posto à mão no PROMeiro (no card aberto ou no Pedido avulso)
   fica. Ids, nomes e cards inventados. */
import { describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { ORIGEM_PROMEIRO, criarProducoes } from '../servidor/producoes.mjs';

const card = (n: number) => `c0ffee${String(n).padStart(18, '0')}`;
const DUE = '2026-12-10T21:00:00.000Z';
const A_MAO = '2026-12-09T18:00:00.000Z';

function preparado() {
  const db = abrirBanco(':memory:');
  const producoes = criarProducoes(db);
  const agora = new Date().toISOString();
  const comum = (id: string, n: number, prazo: string | null) =>
    db.prepare("INSERT INTO producoes (id, claquete, praca, etapa, designers, artes, card_id, prazo_em, card_de_filme, criada_em, atualizada_em) VALUES (?, ?, 'SP', 'entrada', '[]', '[]', ?, ?, 0, ?, ?)").run(id, `SESSÃO DE SÁBADO 12/12 - FILME ${n}`, card(n), prazo, agora, agora);
  const evento = (id: string, producao: string, tipo: string, campo: string | null, depois: string | null, origem: string | null) =>
    db.prepare('INSERT INTO eventos (id, producao_id, tipo, campo, antes, depois, quem_id, quem_nome, quando, origem, anotado_em) VALUES (?, ?, ?, ?, NULL, ?, NULL, ?, ?, ?, ?)').run(id, producao, tipo, campo, depois, origem ? 'Lia Moraes' : null, agora, origem, agora);
  /** a leitura dos cards de filme com o card já com a etiqueta FILMES */
  const virar = (n: number) =>
    producoes.dosCardsDeFilme(
      [{ producao: { cardId: card(n), claquete: `SESSÃO DE SÁBADO 12/12 - FILME ${n}`, praca: 'SP', etapa: 'entrada', marcador: '', designers: [], artes: [], artesMarcadas: [], entradaEm: null, exibicaoEm: null, filmeId: null, filmeTitulo: null, arquivada: false, prioridade: null, etiquetas: ['FILMES'] }, criar: false, deFilme: true }],
      agora,
    );
  return { db, producoes, comum, evento, virar };
}

describe('#366: o prazo na conversão para card de filme', () => {
  it('o prazo que veio do due do Trello sai', () => {
    const { producoes, comum, evento, virar } = preparado();
    comum('p-due', 1, DUE);
    evento('e-criada', 'p-due', 'criada', null, 'entrada', null);
    // o due do card, pelo aviso do Trello (o "campo mudado: entrega"), sem prazo nenhum posto no PROMeiro
    evento('e-due', 'p-due', 'campo', 'entrega', DUE, null);
    expect(producoes.uma('p-due').prazoEm).toBe(DUE);
    expect(virar(1).mudadas).toBe(1);
    expect(producoes.uma('p-due')).toMatchObject({ daPrevia: true, prazoEm: null });
  });

  it('o prazo posto à mão no card aberto fica', () => {
    const { producoes, comum, evento, virar } = preparado();
    comum('p-mao', 2, A_MAO);
    evento('e-criada2', 'p-mao', 'criada', null, 'entrada', null);
    evento('e-prazo2', 'p-mao', 'campo', 'prazo', A_MAO, ORIGEM_PROMEIRO);
    // o eco do prazo no due do card não muda nada
    evento('e-due2', 'p-mao', 'campo', 'entrega', A_MAO, null);
    virar(2);
    expect(producoes.uma('p-mao')).toMatchObject({ daPrevia: true, prazoEm: A_MAO });
  });

  it('o prazo do Pedido avulso (posto à mão no PROMeiro) fica', () => {
    const { producoes, comum, evento, virar } = preparado();
    comum('p-pedido', 3, A_MAO);
    evento('e-criada3', 'p-pedido', 'criada', null, 'entrada', ORIGEM_PROMEIRO);
    evento('e-pedido3', 'p-pedido', 'pedido', 'criado', 'pedido', ORIGEM_PROMEIRO);
    virar(3);
    expect(producoes.uma('p-pedido')).toMatchObject({ daPrevia: true, prazoEm: A_MAO });
  });

  it('o prazo à mão mudado depois pelo due do Trello: o que vale é o do due, e ele sai', () => {
    const { producoes, comum, evento, virar } = preparado();
    // o PROMeiro pôs um prazo, e o prazo de agora não é mais o dele (não há prazo à mão que dê o de agora)
    comum('p-trocado', 4, DUE);
    evento('e-prazo4', 'p-trocado', 'campo', 'prazo', A_MAO, ORIGEM_PROMEIRO);
    evento('e-due4', 'p-trocado', 'campo', 'entrega', DUE, null);
    virar(4);
    expect(producoes.uma('p-trocado').prazoEm).toBeNull();
  });

  it('a Produção que já era card de filme não perde o prazo posto depois', () => {
    const { db, producoes, comum, evento, virar } = preparado();
    comum('p-ja', 5, A_MAO);
    db.prepare('UPDATE producoes SET card_de_filme = 1 WHERE id = ?').run('p-ja');
    evento('e-prazo5', 'p-ja', 'campo', 'prazo', A_MAO, ORIGEM_PROMEIRO);
    virar(5);
    expect(producoes.uma('p-ja').prazoEm).toBe(A_MAO);
  });
});
