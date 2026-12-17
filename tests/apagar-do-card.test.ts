// @vitest-environment node
import { describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarProducoes } from '../servidor/producoes.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarApagarDoCard } from '../servidor/apagar-do-card.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarTrello } from '../servidor/trello.mjs';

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

describe('a lixeira das Duplicadas: o card sai do Trello depois do desfazer', () => {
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

  it('as artes do acervo passam para a que fica e só então o card sai do Trello; a linha, o n8n tira', async () => {
    const { producoes, id, outra, duplicadas, apagados, agendados, agendar, feito, teable } = comDuas();
    const a = criarApagarDoCard({ producoes, duplicadas, teable: teable(), agendar, prazoMs: 65_000 });
    expect(a.apagar(id, { trello: true, linhaDoTeable: true, fica: outra, por: QUEM })).toMatchObject({ status: 200, corpo: { trello: true, teable: true } });
    expect(agendados[0].ms).toBe(65_000);
    expect(feito).toEqual([]);
    expect(apagados).toEqual([]);
    await a.executar(id);
    expect(feito).toEqual(['religar recSai → recFica']);
    expect(apagados).toEqual([CARD]);
    expect(producoes.uma(id).apagada).toMatchObject({ teable: 'feito', religadas: ['recArte1', 'recArte2'], trello: 'feito', registro: 7 });
    expect(a.desfazer(id, { por: QUEM }).status).toBe(409);
  });

  it('dois apagares seguidos no mesmo caso: a que ficou no primeiro também foi apagada, e o acervo segue até a viva', async () => {
    const { db, producoes, id, outra, duplicadas, apagados, agendar, feito, teable } = comDuas();
    const terceira = producoes.criarDoPedido({ claquete: 'Teste 30/11 G5', praca: 'G5', artes: ['HOJE'], cardId: 'c0ffee000000000000000299', classificacao: 'arte-nova', quem: QUEM });
    db.prepare('UPDATE producoes SET teable_registro = ? WHERE id = ?').run('recTerceira', terceira);
    const a = criarApagarDoCard({ producoes, duplicadas, teable: teable(), agendar });
    a.apagar(id, { trello: true, linhaDoTeable: true, fica: outra, por: QUEM });
    a.apagar(outra, { trello: true, linhaDoTeable: true, fica: terceira, por: QUEM });
    await a.executar(id);
    await a.executar(outra);
    expect(feito).toEqual(['religar recSai → recTerceira', 'religar recFica → recTerceira']);
    expect(apagados).toEqual([CARD, 'c0ffee000000000000000298']);
  });

  it('a que fica apagada sem nenhuma viva depois: o acervo não passa para uma apagada', async () => {
    const { producoes, id, outra, duplicadas, agendar, feito, teable } = comDuas();
    const a = criarApagarDoCard({ producoes, duplicadas, teable: teable(), agendar });
    a.apagar(id, { trello: true, linhaDoTeable: true, fica: outra, por: QUEM });
    a.apagar(outra, { trello: true, linhaDoTeable: true, fica: id, por: QUEM });
    await a.executar(id);
    expect(feito).toEqual([]);
    expect(producoes.uma(id).apagada).toMatchObject({ teable: 'feito', trello: 'feito' });
  });

  it('o desfazer antes do prazo não apaga nada no Trello nem no Teable', async () => {
    const { producoes, id, outra, duplicadas, apagados, agendados, agendar, feito, teable } = comDuas();
    const a = criarApagarDoCard({ producoes, duplicadas, teable: teable(), agendar });
    a.apagar(id, { trello: true, linhaDoTeable: true, fica: outra, por: QUEM });
    expect(a.desfazer(id, { por: QUEM }).status).toBe(200);
    expect(agendados[0].cancelado).toBe(true);
    expect(await a.executar(id)).toBeNull();
    expect(apagados).toEqual([]);
    expect(feito).toEqual([]);
    expect(producoes.uma(id).apagada).toBeNull();
  });

  it('o acervo que falha para tudo: o card fica no Trello, a linha no Teable, e o apagar guarda o erro', async () => {
    const { producoes, id, outra, duplicadas, apagados, agendar, feito, falhar, teable } = comDuas();
    falhar.add('religar');
    const a = criarApagarDoCard({ producoes, duplicadas, teable: teable(), agendar });
    a.apagar(id, { trello: true, linhaDoTeable: true, fica: outra, por: QUEM });
    expect(await a.executar(id)).toMatchObject({ status: 502 });
    expect(feito).toEqual([]);
    expect(apagados).toEqual([]);
    expect(producoes.uma(id).apagada).toMatchObject({ teable: 'falhou', trello: 'falhou', erro: 'acervo fora' });
    expect(producoes.apagadasPendentes()).toEqual([]);
  });

  it('o religar que parou no meio: o Tentar de novo religa o resto, e o apagar guarda as artes das duas vezes', async () => {
    const { producoes, id, outra, agendar, teable } = comDuas();
    const levadas: unknown[] = [];
    const duplicadas = () => ({ apagarDoCard: async ({ religadas }: { religadas: unknown }) => (levadas.push(religadas), { ok: true, resultado: { registro: 7 } }) });
    let vez = 0;
    const comFalha = () => ({
      ...teable()(),
      // o primeiro religar passa a primeira arte e cai no lote seguinte, como o acervo.religar faz
      religarAcervo: async () => {
        if (vez++ === 0) throw Object.assign(new Error('acervo caiu no meio'), { religadas: ['recArte1'] });
        return ['recArte2'];
      },
    });
    const a = criarApagarDoCard({ producoes, duplicadas, teable: comFalha, agendar });
    a.apagar(id, { trello: true, linhaDoTeable: true, fica: outra, por: QUEM });
    expect(await a.executar(id)).toMatchObject({ status: 502 });
    expect(producoes.uma(id).apagada).toMatchObject({ teable: 'falhou', religadas: ['recArte1'] });
    expect(a.paradas()).toEqual([expect.objectContaining({ id, falhou: { teable: true, trello: true } })]);
    expect(await a.tentarDeNovo(id)).toMatchObject({ status: 200 });
    expect(producoes.uma(id).apagada).toMatchObject({ teable: 'feito', trello: 'feito', religadas: ['recArte1', 'recArte2'] });
    expect(levadas).toEqual([['recArte1', 'recArte2']]);
    expect(a.paradas()).toEqual([]);
  });

  it('o Tentar de novo que para de novo diz o erro com um ponto só', async () => {
    const { producoes, id, outra, duplicadas, agendar, teable } = comDuas();
    const semResposta = () => ({ ...teable()(), religarAcervo: async () => Promise.reject(new Error('o Teable não está configurado.')) });
    const a = criarApagarDoCard({ producoes, duplicadas, teable: semResposta, agendar });
    a.apagar(id, { trello: true, linhaDoTeable: true, fica: outra, por: QUEM });
    await a.executar(id);
    expect((await a.tentarDeNovo(id)).corpo.erro).toBe('Parou de novo: o Teable não está configurado.');
  });

  it('o card fora do Trello: a linha sai do Teable pelo PROMeiro, e nada vai ao Trello', async () => {
    const { db, producoes, id, outra, duplicadas, apagados, agendar, feito, teable } = comDuas();
    db.prepare('UPDATE producoes SET fora_do_trello = ? WHERE id = ?').run(JSON.stringify({ como: 'apagado' }), id);
    const a = criarApagarDoCard({ producoes, duplicadas, teable: teable(), agendar });
    expect(a.apagar(id, { trello: true, linhaDoTeable: true, fica: outra, por: QUEM })).toMatchObject({ status: 200, corpo: { trello: false, teable: true } });
    await a.executar(id);
    expect(feito).toEqual(['religar recSai → recFica', 'apagar recSai']);
    expect(apagados).toEqual([]);
    expect(producoes.uma(id).apagada).toMatchObject({ teable: 'feito', trello: null });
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

describe('a linha da produção da arte que já sumiu do Teable', () => {
  const ENV = { TEABLE_URL: 'https://teable.exemplo', TEABLE_TOKEN: 'tok', TEABLE_ARTE_PRODUCAO: 'tblProducao' };
  const com = (status: number) => criarTrello(ENV, { buscar: async () => ({ ok: status < 300, status, json: async () => ({}) }) });

  it('o 404 conta como tirada (o n8n tirou quando o card saiu do Trello); o resto continua erro', async () => {
    await expect(com(404).apagarLinhaDaProducao('recSai')).resolves.toBeUndefined();
    await expect(com(500).apagarLinhaDaProducao('recSai')).rejects.toThrow('Teable respondeu 500');
  });

  it('o card que já sumiu do Trello (404) conta como apagado; o resto continua erro', async () => {
    const doTrello = (status: number) => criarTrello({ TRELLO_KEY: 'chave', TRELLO_TOKEN: 'token' }, { buscar: async () => new Response('{}', { status }) });
    await expect(doTrello(404).apagarCard(CARD)).resolves.toBeUndefined();
    await expect(doTrello(500).apagarCard(CARD)).rejects.toThrow('Trello respondeu 500');
  });
});
