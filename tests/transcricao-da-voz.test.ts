import { describe, expect, it } from 'vitest';
import { arquivosEscritos, comecoDaTranscricao } from '../src/modelo/arquivosDaConversa';

/* A transcrição da mensagem de voz (#531): o aviso da menção mostra o começo dela. */

describe('comecoDaTranscricao', () => {
  it('o texto curto vai inteiro, com os espaços e as quebras de linha arrumados', () => {
    expect(comecoDaTranscricao('  Oi,   tudo bem?\nPreciso de ajuda. ')).toBe('Oi, tudo bem? Preciso de ajuda.');
  });
  it('o texto longo corta numa palavra inteira e termina em reticências, sem ponto ou vírgula pendurados', () => {
    const longo = 'Oi Edu, preciso que você confira o chroma da abertura e depois me diga se o selo ficou no lugar certo, por favor, obrigada';
    const c = comecoDaTranscricao(longo, 60);
    expect(c).toBe('Oi Edu, preciso que você confira o chroma da abertura e…');
    expect(c.length).toBeLessThanOrEqual(61);
    expect(comecoDaTranscricao('Primeira frase aqui, segunda frase aqui, terceira frase aqui, quarta frase', 36)).toBe('Primeira frase aqui, segunda frase…');
  });
  it('uma palavra só maior que o limite corta no limite', () => {
    expect(comecoDaTranscricao('a'.repeat(100), 20)).toBe(`${'a'.repeat(20)}…`);
  });
});

describe('arquivosEscritos com a transcrição', () => {
  const voz = (duracao: number, transcricao?: string) => ({ nome: 'voz.weba', mime: 'audio/webm', duracao, ...(transcricao ? { transcricao } : {}) });
  it('a voz sozinha, com o texto: o começo dele depois da duração', () => {
    expect(arquivosEscritos([voz(42_300, 'Oi Edu, ouve aí.')])).toBe('mensagem de voz, 0:42: “Oi Edu, ouve aí.”');
  });
  it('sem o texto (ainda a caminho, ou sem o fluxo), como antes', () => {
    expect(arquivosEscritos([voz(42_300)])).toBe('mensagem de voz, 0:42');
  });
  it('com outros arquivos, só as contas', () => {
    expect(arquivosEscritos([voz(42_300, 'Oi.'), { nome: 'a.png', mime: 'image/png' }])).toBe('uma imagem e uma mensagem de voz');
  });
});
