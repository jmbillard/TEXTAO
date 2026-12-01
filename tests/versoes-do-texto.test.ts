import { describe, expect, it } from 'vitest';
import { fraseDaVersao, juntarNoTempo } from '../src/modelo/versoesDoTexto';

/* #345: as versões guardadas do texto viram eventos da linha do tempo da lateral da revisão. */

const v = (motivo: string, nome: string | null = 'Lia') => ({ n: 1, criadoEm: '2026-12-01T10:00:00.000Z', por: nome ? { nome } : null, motivo });

describe('a frase da versão na linha do tempo', () => {
  it('quem e o quê, como o resto da linha do tempo', () => {
    expect(fraseDaVersao(v('edição', 'Jean'))).toBe('Jean editou o texto');
    expect(fraseDaVersao(v('criação'))).toBe('Lia criou o texto');
    expect(fraseDaVersao(v('exportou'))).toBe('Lia exportou o texto');
    expect(fraseDaVersao(v('restaurou a versão 3'))).toBe('Lia restaurou a versão 3');
    expect(fraseDaVersao(v('mudou a arte no Trello: A → B', 'Trello'))).toBe('Trello mudou a arte no Trello: A → B');
    expect(fraseDaVersao(v('enviado'))).toBe('Lia enviou o texto');
  });
  it('sem o nome, a frase começa em maiúscula', () => {
    expect(fraseDaVersao(v('edição', null))).toBe('Editou o texto');
  });
});

describe('juntar as versões aos eventos do card', () => {
  it('o mais recente primeiro, das duas listas', () => {
    const card = [{ quando: '2026-12-01T12:00:00Z', texto: 'em produção' }, { quando: '2026-12-01T09:00:00Z', texto: 'chegou' }];
    const versoes = [{ quando: '2026-12-01T11:00:00Z', texto: 'Lia editou o texto' }, { quando: '2026-12-01T08:00:00Z', texto: 'Lia criou o texto' }];
    expect(juntarNoTempo(card, versoes).map((x) => x.texto)).toEqual(['em produção', 'Lia editou o texto', 'chegou', 'Lia criou o texto']);
  });
});
