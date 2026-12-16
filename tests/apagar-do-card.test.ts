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
    expect(producoes.apagadasPendentes().map((x: { id: string }) => x.id)).toEqual([id]);
    const em = Date.parse(producoes.uma(id).apagada.em);
    criarApagarDoCard({ producoes, duplicadas, agendar, prazoMs: 65_000, relogio: () => new Date(em + 15_000) }).retomar();
    expect(agendados[0].ms).toBe(50_000);
    criarApagarDoCard({ producoes, duplicadas, agendar, prazoMs: 65_000, relogio: () => new Date(em + 99_000) }).retomar();
    expect(agendados[1].ms).toBe(0);
  });
});

describe('a lixeira das Duplicadas: a linha do Teable sai depois do desfazer', () => {
  function comDuas() {
    const m = montado();
    const outra = m.producoes.criarDoPedido({ claquete: 'Teste 30/11 G5', praca: 'G5', artes: ['HOJE'], cardId: 'c0ffee000000000000000298', classificacao: 'arte-nova', quem: QUEM });
    m.db.prepare('UPDATE producoes SET teable_registro = ? WHERE id = ?').run('recSai', m.id);
    m.db.prepare('UPDATE producoes SET teable_registro = ? WHERE id = ?').run('recFica', outra);
    const feito: string[] = [];
    const falhar = new Set<string>();
    const teable = (pode = true) => () => ({
      pode,
      apagarLinha: async (registro: string) => void feito.push(`apagar ${registro}`),
      religarAcervo: async ({ de, para }: { de: string; para: string }) => {
        if (falhar.has('religar')) throw new Error('acervo fora');
        feito.push(`religar ${de} → ${para}`);
        return ['recArte1', 'recArte2'];
      },
    });
    return { ...m, outra, feito, falhar, teable };
  }

  it('as artes do acervo passam para a que fica, e só então a linha sai; o Trello não é tocado', async () => {
    const { producoes, id, outra, duplicadas, apagados, agendados, agendar, feito, teable } = comDuas();
    const a = criarApagarDoCard({ producoes, duplicadas, teable: teable(), agendar, prazoMs: 65_000 });
    expect(a.apagar(id, { linhaDoTeable: true, fica: outra, por: QUEM })).toMatchObject({ status: 200, corpo: { trello: false, teable: true } });
    expect(agendados[0].ms).toBe(65_000);
    expect(feito).toEqual([]);
    await a.executar(id);
    expect(feito).toEqual(['religar recSai → recFica', 'apagar recSai']);
    expect(producoes.uma(id).apagada).toMatchObject({ teable: 'feito', religadas: 2, trello: null });
    expect(apagados).toEqual([]);
    expect(a.desfazer(id, { por: QUEM }).status).toBe(409);
  });

  it('o acervo que falha para tudo: a linha fica no Teable e o apagar guarda o erro', async () => {
    const { producoes, id, outra, duplicadas, agendar, feito, falhar, teable } = comDuas();
    falhar.add('religar');
    const a = criarApagarDoCard({ producoes, duplicadas, teable: teable(), agendar });
    a.apagar(id, { linhaDoTeable: true, fica: outra, por: QUEM });
    expect(await a.executar(id)).toMatchObject({ status: 502 });
    expect(feito).toEqual([]);
    expect(producoes.uma(id).apagada).toMatchObject({ teable: 'falhou', erro: 'acervo fora' });
  });

  it('sem o Teable configurado, a Produção sai só do PROMeiro e nada espera', () => {
    const { producoes, id, duplicadas, agendados, agendar, teable } = comDuas();
    const a = criarApagarDoCard({ producoes, duplicadas, teable: teable(false), agendar });
    expect(a.apagar(id, { linhaDoTeable: true, por: QUEM })).toMatchObject({ status: 200, corpo: { teable: false } });
    expect(producoes.uma(id).apagada).toMatchObject({ teable: 'sem-linha' });
    expect(agendados).toEqual([]);
    expect(producoes.apagadasPendentes()).toEqual([]);
  });
});
