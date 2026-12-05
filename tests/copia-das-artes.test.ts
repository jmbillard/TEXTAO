import { describe, expect, it } from 'vitest';
import { dicaDaMarca, dicasNoCard, ehMexida, origemDaArte, textoDaDica, usarADoRoteiroNoTempo } from '../src/modelo/copiaDasArtes';

/* A cópia das artes no card (#487, ADR 0014): o nome de origem, a arte mexida e a dica de leitura ("no card: X"). */

describe('origemDaArte: o nome de origem de uma arte do card, pelo vínculo dos itens', () => {
  it('o item sozinho: o vínculo dele', () => {
    expect(origemDaArte(['HOJE 22H'], { 'HOJE 22H': 'HOJE' })).toBe('HOJE');
  });

  it('a arte de vários tipos: sem o tipo do fim', () => {
    expect(origemDaArte(['HOJE (RDP)', 'HOJE (CRT)'], { 'HOJE (RDP)': 'AGORA (RDP)', 'HOJE (CRT)': 'AGORA (CRT)' })).toBe('AGORA');
  });

  it('sem vínculo (a de fora do texto, a alteração, o card sem roteiro): nada', () => {
    expect(origemDaArte(['QR CODE'], {})).toBeUndefined();
  });
});

describe('ehMexida', () => {
  it('o nome no card diferente do de origem é mexida; o igual é intocada; sem origem, nenhuma das duas', () => {
    expect(ehMexida({ nome: 'HOJE 22H', origem: 'HOJE' })).toBe(true);
    expect(ehMexida({ nome: 'HOJE', origem: 'HOJE' })).toBe(false);
    expect(ehMexida({ nome: 'QR CODE' })).toBe(false);
  });
});

describe('dicasNoCard: a dica de leitura na revisão e na escrita (regra 2)', () => {
  it('aparece só quando o nome no card é diferente do nome no roteiro', () => {
    expect(dicasNoCard([{ nome: 'HOJE 22H', origem: 'HOJE' }, { nome: 'PAREDAO', origem: 'PAREDAO' }, { nome: 'QR CODE' }])).toEqual([{ roteiro: 'HOJE', card: 'HOJE 22H' }]);
  });

  it('some quando o roteiro passa a ter o mesmo nome (o vínculo vira o nome do card)', () => {
    expect(dicasNoCard([{ nome: 'HOJE 22H', origem: 'HOJE 22H' }])).toEqual([]);
  });

  it('o texto da dica', () => {
    expect(textoDaDica({ roteiro: 'HOJE', card: 'HOJE 22H' })).toBe('no card: HOJE 22H');
  });
});

describe('dicaDaMarca: a dica da marca de arte no texto', () => {
  const dicas = [{ roteiro: 'HOJE', card: 'HOJE 22H' }, { roteiro: 'AO VIVO', card: 'AO VIVO JÁ (GC)' }];
  it('a marca com o nome do roteiro (sem caixa, acento e pontuação) leva a dica', () => {
    expect(dicaDaMarca('Hoje.', dicas)).toEqual({ roteiro: 'HOJE', card: 'HOJE 22H' });
    expect(dicaDaMarca('ao vivo', dicas)?.card).toBe('AO VIVO JÁ (GC)');
  });
  it('a marca de outra arte, ou já com o nome do card, fica sem', () => {
    expect(dicaDaMarca('VINHETA', dicas)).toBeNull();
    expect(dicaDaMarca('HOJE 22H', dicas)).toBeNull();
    expect(dicaDaMarca('', dicas)).toBeNull();
  });
});

describe('usarADoRoteiroNoTempo: que aviso da linha do tempo leva o "usar a do roteiro" (#487, regra 3)', () => {
  const aviso = (roteiro: string, card: string) => ({ doRoteiro: { roteiro, card } });
  it('o aviso da arte ainda mexida com aquele nome de origem: o nome dela no card de agora', () => {
    const artes = [{ nome: 'HOJE ÀS 22H', origem: 'HOJE 22H' }];
    expect(usarADoRoteiroNoTempo([aviso('HOJE 22H', 'HOJE ÀS 22H')], artes)).toEqual(['HOJE ÀS 22H']);
  });
  it('só o mais novo de cada arte (a lista vem do mais novo para o mais velho); o evento que não é aviso fica sem', () => {
    const artes = [{ nome: 'HOJE ÀS 22H', origem: 'HOJE 22H' }];
    expect(usarADoRoteiroNoTempo([{}, aviso('HOJE 22H', 'HOJE ÀS 22H'), aviso('HOJE 22H', 'HOJE ÀS 22H')], artes)).toEqual([null, 'HOJE ÀS 22H', null]);
  });
  it('a arte que já voltou ao nome do roteiro, a que o roteiro mudou de novo e a que saiu do card ficam sem', () => {
    expect(usarADoRoteiroNoTempo([aviso('HOJE 22H', 'HOJE ÀS 22H')], [{ nome: 'HOJE 22H', origem: 'HOJE 22H' }])).toEqual([null]);
    expect(usarADoRoteiroNoTempo([aviso('HOJE 22H', 'HOJE ÀS 22H')], [{ nome: 'HOJE ÀS 22H', origem: 'HOJE 23H' }])).toEqual([null]);
    expect(usarADoRoteiroNoTempo([aviso('HOJE 22H', 'HOJE ÀS 22H')], [])).toEqual([null]);
  });
});
