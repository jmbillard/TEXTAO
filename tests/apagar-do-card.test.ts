// @vitest-environment node
import { describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarProducoes } from '../servidor/producoes.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarApagarDoCard } from '../servidor/apagar-do-card.mjs';

/* #297: o apagar com o Trello espera o prazo do desfazer, e o que esperava numa queda do servidor volta a esperar na
   subida (o que já passou do prazo vai já). O Trello é de mentira (as Duplicadas, só o `apagarDoCard`). */

const CARD = 'c0ffee000000000000000297';
const QUEM = { email: 'ana@empresa.com', nome: 'Ana' };

function montado() {
  const db = abrirBanco(':memory:');
  const producoes = criarProducoes(db);
  const id = producoes.criarDoPedido({ claquete: 'Teste 30/11 G5', praca: 'G5', artes: ['HOJE'], cardId: CARD, classificacao: 'arte-nova', quem: QUEM });
  const apagados: string[] = [];
  const duplicadas = () => ({ apagarDoCard: async ({ card }: { card: string }) => (apagados.push(card), { ok: true, resultado: { registro: 7 } }) });
  const agendados: { f: () => void; ms: number; cancelado: boolean }[] = [];
  const agendar = (f: () => void, ms: number) => {
    const a = { f, ms, cancelado: false };
    agendados.push(a);
    return () => (a.cancelado = true);
  };
  return { db, producoes, id, apagados, duplicadas, agendados, agendar };
}

describe('apagar no card aberto (#297)', () => {
  it('o Trello espera o prazo; o desfazer cancela; passado o prazo, o card sai e o apagar guarda o Registro', async () => {
    const { producoes, id, apagados, duplicadas, agendados, agendar } = montado();
    const a = criarApagarDoCard({ producoes, duplicadas, agendar, prazoMs: 65_000 });
    expect(a.apagar(id, { trello: true, por: QUEM })).toMatchObject({ status: 200, corpo: { trello: true } });
    expect(agendados[0].ms).toBe(65_000);
    expect(a.desfazer(id, { por: QUEM }).status).toBe(200);
    expect(agendados[0].cancelado).toBe(true);
    expect(producoes.uma(id).apagada).toBeNull();
    a.apagar(id, { trello: true, por: QUEM });
    await a.executar(id);
    expect(apagados).toEqual([CARD]);
    expect(producoes.uma(id).apagada).toMatchObject({ trello: 'feito', registro: 7, por: QUEM });
    expect(a.desfazer(id, { por: QUEM }).status).toBe(409);
  });

  it('na subida, o pendente volta a esperar o resto do prazo (o vencido vai já)', () => {
    const { producoes, id, duplicadas, agendados, agendar } = montado();
    criarApagarDoCard({ producoes, duplicadas, agendar: () => () => {} }).apagar(id, { trello: true, por: QUEM });
    expect(producoes.apagadasComTrelloPendente().map((x: { id: string }) => x.id)).toEqual([id]);
    const em = Date.parse(producoes.uma(id).apagada.em);
    criarApagarDoCard({ producoes, duplicadas, agendar, prazoMs: 65_000, relogio: () => new Date(em + 15_000) }).retomar();
    expect(agendados[0].ms).toBe(50_000);
    criarApagarDoCard({ producoes, duplicadas, agendar, prazoMs: 65_000, relogio: () => new Date(em + 99_000) }).retomar();
    expect(agendados[1].ms).toBe(0);
  });
});
