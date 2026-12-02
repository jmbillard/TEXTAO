/* A releitura da tela não desfaz a mudança feita na hora (#411). As Produções mudam o card na hora (o Produzir, o
   Entregar, as setas, o desfazer) e releem tudo quando o servidor avisa que algo mudou. Uma releitura que começou antes
   da mudança (ou que leu o banco antes de a mudança chegar lá) trazia o card no lugar de antes: ele piscava de volta à
   coluna velha, montava de novo e perdia o foco das setas. */
import { describe, expect, it } from 'vitest';
import { criarMudancasNaHora } from '../src/modelo/mudancasNaHora';

type Card = { id: string; etapa: string };
const card = (id: string, etapa: string): Card => ({ id, etapa });

describe('as mudanças na hora sobre a releitura', () => {
  it('a mudança feita depois de a leitura começar vai por cima dela, mesmo já respondida', () => {
    const m = criarMudancasNaHora<Card>();
    const leitura = m.comecarLeitura();
    m.mudou(card('a', 'entregue'), true);
    m.mudou(card('a', 'entregue'), false);
    expect(m.porCima(leitura)).toEqual([card('a', 'entregue')]);
  });

  it('a mudança ainda a caminho do servidor vai por cima de qualquer leitura', () => {
    const m = criarMudancasNaHora<Card>();
    m.mudou(card('a', 'produzindo'), true);
    const leitura = m.comecarLeitura();
    expect(m.porCima(leitura)).toEqual([card('a', 'produzindo')]);
  });

  it('a mudança respondida antes de a leitura começar já está nela: sai da lista', () => {
    const m = criarMudancasNaHora<Card>();
    m.mudou(card('a', 'produzindo'), true);
    m.mudou(card('a', 'produzindo'), false);
    const leitura = m.comecarLeitura();
    expect(m.porCima(leitura)).toEqual([]);
    // e não volta numa leitura seguinte
    expect(m.porCima(m.comecarLeitura())).toEqual([]);
  });

  it('as setas seguidas: a leitura do primeiro passo não traz o card de volta depois do segundo', () => {
    const m = criarMudancasNaHora<Card>();
    m.mudou(card('a', 'produzindo'), true);
    m.mudou(card('a', 'produzindo'), false);
    // o servidor avisa da primeira mudança: a releitura começa
    const leitura = m.comecarLeitura();
    // a segunda seta, antes de a releitura voltar
    m.mudou(card('a', 'entregue'), true);
    expect(m.porCima(leitura)).toEqual([card('a', 'entregue')]);
  });

  it('a leitura mais velha que chega depois da mais nova é jogada fora', () => {
    const m = criarMudancasNaHora<Card>();
    const velha = m.comecarLeitura();
    const nova = m.comecarLeitura();
    expect(m.porCima(nova)).toEqual([]);
    expect(m.porCima(velha)).toBeNull();
  });

  it('a recusa volta o card como estava, e a leitura seguinte manda', () => {
    const m = criarMudancasNaHora<Card>();
    m.mudou(card('a', 'produzindo'), true);
    m.mudou(card('a', 'entrada'), false);
    expect(m.porCima(m.comecarLeitura())).toEqual([]);
  });
});
