// @vitest-environment node
import { describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { criarTempos, limiteDosTempos } from '../servidor/tempos.mjs';

/* #499: o tempo de cada trecho de uma leitura no log, numa linha curta, só quando passa do limite (ou sempre, ou nunca,
   pelo PROMEIRO_TEMPOS). */

function relogioDeMentira() {
  let agora = 0;
  return { agora: () => agora, andar: (ms: number) => (agora += ms) };
}

describe('os tempos do servidor no log (#499)', () => {
  it('o limite vem do PROMEIRO_TEMPOS: vazio é 300 ms, "sempre" é 0, "nunca" desliga, um número é o limite', () => {
    expect(limiteDosTempos({})).toBe(300);
    expect(limiteDosTempos({ PROMEIRO_TEMPOS: '' })).toBe(300);
    expect(limiteDosTempos({ PROMEIRO_TEMPOS: 'sempre' })).toBe(0);
    expect(limiteDosTempos({ PROMEIRO_TEMPOS: '1' })).toBe(0);
    expect(limiteDosTempos({ PROMEIRO_TEMPOS: 'nunca' })).toBe(Infinity);
    expect(limiteDosTempos({ PROMEIRO_TEMPOS: '0' })).toBe(Infinity);
    expect(limiteDosTempos({ PROMEIRO_TEMPOS: '800' })).toBe(800);
    expect(limiteDosTempos({ PROMEIRO_TEMPOS: 'abc' })).toBe(300);
  });

  it('abaixo do limite, nada no log; acima, uma linha com o total e cada trecho', async () => {
    const r = relogioDeMentira();
    const linhas: string[] = [];
    const tempos = criarTempos({ limite: 300, agora: r.agora, log: (l: string) => linhas.push(l) });
    const rapida = tempos.comecar('/aberta');
    r.andar(40);
    rapida.marcar('banco');
    expect(rapida.fim()).toBe(40);
    expect(linhas).toEqual([]);

    const lenta = tempos.comecar('/aberta');
    r.andar(20);
    lenta.marcar('banco');
    const pauta = lenta.medir(
      'pauta',
      new Promise<string>((ok) => setTimeout(() => ok('lida'), 0)),
    );
    r.andar(500);
    expect(await pauta).toBe('lida');
    lenta.fim('rápida');
    expect(linhas).toEqual(['[tempo] /aberta 520 ms (rápida): banco 20, pauta 500']);
  });

  it('o trecho que falha conta o tempo dele e a falha segue para quem espera', async () => {
    const r = relogioDeMentira();
    const linhas: string[] = [];
    const t = criarTempos({ limite: 0, agora: r.agora, log: (l: string) => linhas.push(l) }).comecar('aviso');
    const falha = t.medir('trello', Promise.reject(new Error('fora')));
    r.andar(12);
    await expect(falha).rejects.toThrow('fora');
    t.fim();
    expect(linhas).toEqual(['[tempo] aviso 12 ms: trello 12 (falhou)']);
  });

  it('o mesmo trecho medido duas vezes soma', () => {
    const r = relogioDeMentira();
    const linhas: string[] = [];
    const t = criarTempos({ limite: 0, agora: r.agora, log: (l: string) => linhas.push(l) }).comecar('x');
    t.somar('trello', 30);
    t.somar('trello', 15);
    r.andar(50);
    t.fim();
    expect(linhas).toEqual(['[tempo] x 50 ms: trello 45']);
  });
});

describe('a medida que começou antes (#499)', () => {
  it('o aviso recebido conta desde a chegada: a espera na fila é o primeiro trecho', () => {
    const r = relogioDeMentira();
    const linhas: string[] = [];
    const tempos = criarTempos({ limite: 0, agora: r.agora, log: (l: string) => linhas.push(l) });
    const chegou = tempos.agora();
    r.andar(70);
    const t = tempos.comecar('aviso createCheckItem', chegou);
    t.marcar('fila');
    r.andar(5);
    t.marcar('artes');
    t.fim();
    expect(linhas).toEqual(['[tempo] aviso createCheckItem 75 ms: fila 70, artes 5']);
  });
});
