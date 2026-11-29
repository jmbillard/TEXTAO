/* O caminho sem atração (#266): o copiar não trava; copia o pedaço que já se conhece (até a primeira parte que falta, com
   a barra do sistema no fim, para a pessoa colar no Explorer e completar), e a atração é sugerida pela claquete ali
   mesmo, no card, para ligar com um clique. Nomes inventados. */
import { describe, expect, it } from 'vitest';
import { pedacoConhecido } from '../src/modelo/caminhosDoCard';
import { atracaoSugerida } from '../src/ui/pecasDosCadastros';

describe('o pedaço conhecido do caminho (#266)', () => {
  it('vai até a primeira parte que falta, com a barra no fim', () => {
    expect(pedacoConhecido([{ texto: '\\\\arte-ficticia' }, { texto: 'PROMO' }, { texto: 'atração', falta: true }, { texto: 'X.aep', fim: true }], '\\')).toBe('\\\\arte-ficticia\\PROMO\\');
    expect(pedacoConhecido([{ texto: '/Volumes' }, { texto: 'ARTE' }, { texto: 'categoria', falta: true }], '/')).toBe('/Volumes/ARTE/');
  });

  it('sem nada conhecido (a primeira parte falta), não há o que copiar', () => {
    expect(pedacoConhecido([{ texto: 'atração', falta: true }], '\\')).toBe('');
  });

  it('sem nada faltando, é o caminho inteiro', () => {
    expect(pedacoConhecido([{ texto: '\\\\arte' }, { texto: 'X.aep', fim: true }], '\\')).toBe('\\\\arte\\X.aep');
  });
});

describe('a atração sugerida pela claquete (#266)', () => {
  const atracoes = ['Show da Noite', 'Festa na Praça', 'Cozinha de Vó', 'Novela'];

  it('a que tem o nome da claquete (antes da data), sem caixa nem acento', () => {
    expect(atracaoSugerida('Cozinha de Vó 29/11 SP', atracoes)).toBe('Cozinha de Vó');
    expect(atracaoSugerida('FESTA NA PRACA 02/12', atracoes)).toBe('Festa na Praça');
  });

  it('a claquete que começa pelo nome da atração (a mais longa)', () => {
    expect(atracaoSugerida('Novela Sinfonia 30/11 (AH)', atracoes)).toBe('Novela');
    expect(atracaoSugerida('Show da Noite Especial 01/12', [...atracoes, 'Show'])).toBe('Show da Noite');
  });

  it('nenhuma parecida: nada', () => {
    expect(atracaoSugerida('Rio Verão 03/12', atracoes)).toBe('');
    expect(atracaoSugerida('', atracoes)).toBe('');
  });
});
