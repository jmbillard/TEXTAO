import { describe, expect, it } from 'vitest';
import { gravacaoDosTrechos } from '../src/dados/trechosPelaPauta';
import { mudancaValida, mudarOsTrechos, type MudancaNosTrechos } from '../src/modelo/trechosDaDecupagem';
import type { TrechoDaDecupagem } from '../src/modelo/tipos';

/* Os trechos da Decupagem mudança por mudança (#621): a regra de cada mudança, a mudança que chega ao servidor e a
   gravação da edição pela Pauta, um pedido por vez. Nomes e caminhos inventados. */

const trecho = (id: string, ini: number, mais: Partial<TrechoDaDecupagem> = {}): TrechoDaDecupagem => ({ id, arquivo: 'cena.mp4', caminho: '\\\\srv\\cena.mp4', ini, fim: ini + 5, usar: true, nota: '', ...mais });
const ids = (ts: readonly TrechoDaDecupagem[]) => ts.map((t) => t.id);

describe('as mudanças nos trechos', () => {
  it('marca na ordem do material, uma vez só; muda e apaga pelo id, sem mexer nos outros', () => {
    let ts = mudarOsTrechos([trecho('a', 20), trecho('b', 40)], { marcar: trecho('c', 10) });
    expect(ids(ts)).toEqual(['c', 'a', 'b']);
    expect(ids(mudarOsTrechos(ts, { marcar: trecho('c', 10) }))).toEqual(['c', 'a', 'b']);
    ts = mudarOsTrechos(ts, { mudar: 'a', nota: 'o coro' });
    expect(ts.find((t) => t.id === 'a')).toEqual(trecho('a', 20, { nota: 'o coro' }));
    expect(ids(mudarOsTrechos(ts, { apagar: 'c' }))).toEqual(['a', 'b']);
    expect(mudarOsTrechos(ts, { mudar: 'sumiu', usar: false })).toEqual(ts);
  });

  it('a mudança que chega de fora leva só os campos dela; a torta não se lê', () => {
    expect(mudancaValida({ marcar: { ...trecho('a', 1), extra: 'x' } })).toEqual({ marcar: trecho('a', 1) });
    expect(mudancaValida({ mudar: 'a', usar: false, ini: 3 })).toEqual({ mudar: 'a', usar: false });
    expect(mudancaValida({ apagar: 'a' })).toEqual({ apagar: 'a' });
    for (const torta of [null, 'apagar', {}, { mudar: 'a' }, { mudar: 'a', nota: 3 }, { apagar: 7 }, { marcar: { ...trecho('a', 1), fim: 0 } }, { marcar: { ...trecho('a', 1), ini: -1 } }, { marcar: { ...trecho('', 1) } }, { marcar: { ...trecho('a', 1), nota: 'x'.repeat(2001) } }])
      expect(mudancaValida(torta), JSON.stringify(torta)).toBeNull();
  });
});

describe('a gravação dos trechos pela Pauta', () => {
  /** O servidor de mentira: guarda os trechos e responde quando o teste mandar. */
  function servidor(guardados: TrechoDaDecupagem[]) {
    const pedidos: { mudancas: readonly MudancaNosTrechos[]; responder: () => void; falhar: () => void }[] = [];
    const s = {
      guardados,
      pedidos,
      gravar: (mudancas: readonly MudancaNosTrechos[]) =>
        new Promise<TrechoDaDecupagem[]>((ok, erro) =>
          pedidos.push({
            mudancas,
            responder: () => ok((s.guardados = mudancas.reduce(mudarOsTrechos, s.guardados))),
            falhar: () => erro(new Error('Sem rede.')),
          }),
        ),
    };
    return s;
  }
  const depois = () => new Promise((ok) => setTimeout(ok, 0));

  it('mostra na hora; um pedido por vez, e o que chega enquanto ele vai segue junto no próximo, na ordem', async () => {
    const s = servidor([trecho('g', 30)]);
    const naTela: TrechoDaDecupagem[][] = [];
    const mudar = gravacaoDosTrechos({ guardados: s.guardados, gravar: s.gravar, mostrar: (ts) => naTela.push(ts), aoFalhar: () => {} });
    mudar({ marcar: trecho('a', 0) });
    mudar({ mudar: 'a', nota: 'o' });
    mudar({ mudar: 'a', nota: 'o coro' });
    expect(ids(naTela.at(-1)!)).toEqual(['a', 'g']);
    expect(naTela.at(-1)![0].nota).toBe('o coro');
    expect(s.pedidos.map((p) => p.mudancas.length)).toEqual([1]);
    // outra pessoa marcou no meio do caminho: a resposta traz o dela, com o que ainda não voltou por cima
    s.guardados = [...s.guardados, trecho('outra', 50)];
    s.pedidos[0].responder();
    await depois();
    expect(ids(naTela.at(-1)!)).toEqual(['a', 'g', 'outra']);
    expect(s.pedidos.map((p) => p.mudancas)).toEqual([[{ marcar: trecho('a', 0) }], [{ mudar: 'a', nota: 'o' }, { mudar: 'a', nota: 'o coro' }]]);
    s.pedidos[1].responder();
    await depois();
    expect(naTela.at(-1)).toEqual([trecho('a', 0, { nota: 'o coro' }), trecho('g', 30), trecho('outra', 50)]);
    expect(s.pedidos).toHaveLength(2);
  });

  it('o pedido que falha sai da conta e avisa; o que estava esperando segue', async () => {
    const s = servidor([trecho('g', 30)]);
    const naTela: TrechoDaDecupagem[][] = [];
    const falhas: string[] = [];
    const mudar = gravacaoDosTrechos({ guardados: s.guardados, gravar: s.gravar, mostrar: (ts) => naTela.push(ts), aoFalhar: (e) => falhas.push(e.message) });
    mudar({ apagar: 'g' });
    mudar({ marcar: trecho('a', 0) });
    expect(ids(naTela.at(-1)!)).toEqual(['a']);
    s.pedidos[0].falhar();
    await depois();
    expect(falhas).toEqual(['Sem rede.']);
    expect(ids(naTela.at(-1)!)).toEqual(['a', 'g']);
    s.pedidos[1].responder();
    await depois();
    expect(ids(naTela.at(-1)!)).toEqual(['a', 'g']);
    expect(ids(s.guardados)).toEqual(['a', 'g']);
  });
});
