/* As imagens que a tela cheia da conversa passa com as setas (#528): na ordem da tela, sem os arquivos que não são imagem. */
import { describe, expect, it } from 'vitest';
import { arquivosEscritos, duracaoEscrita, formatoDaVoz, imagensDaConversa, nomeDaVoz, recusaDaDuracao, tipoNaConversa, type ArquivoDaConversa } from '../src/modelo/arquivosDaConversa';

const arquivo = (id: string, mime = 'image/png'): ArquivoDaConversa => ({ id, nome: `${id}.png`, mime, tamanho: 1000, caminho: `/api/anexos/${id}/${id}.png` });

describe('imagensDaConversa (#528)', () => {
  it('junta as imagens dos comentários na ordem dada e deixa de fora o que não é imagem', () => {
    const comentarios = [{ arquivos: [arquivo('a'), arquivo('b')] }, {}, { arquivos: [arquivo('pdf', 'application/pdf')] }, { arquivos: [arquivo('c', 'image/webp')] }];
    expect(imagensDaConversa(comentarios).map((a) => a.id)).toEqual(['a', 'b', 'c']);
  });

  it('sem imagem, a lista vazia', () => {
    expect(imagensDaConversa([{}, { arquivos: [] }])).toEqual([]);
  });
});

describe('arquivosEscritos, o que o aviso da menção diz (#527)', () => {
  const de = (...nomes: string[]) => nomes.map((nome) => ({ nome, mime: /\.png$/.test(nome) ? 'image/png' : 'application/pdf' }));
  it('um só: "uma imagem" ou o nome do arquivo', () => {
    expect(arquivosEscritos(de('a.png'))).toBe('uma imagem');
    expect(arquivosEscritos(de('roteiro.pdf'))).toBe('roteiro.pdf');
  });
  it('vários: as contas, imagens e arquivos', () => {
    expect(arquivosEscritos(de('a.png', 'b.png'))).toBe('duas imagens');
    expect(arquivosEscritos(de('a.pdf', 'b.pdf', 'c.pdf'))).toBe('três arquivos');
    expect(arquivosEscritos(de('a.png', 'b.pdf'))).toBe('uma imagem e um arquivo');
    expect(arquivosEscritos([])).toBe('');
  });
});

describe('a mensagem de voz (#529)', () => {
  const voz = (duracao: number) => ({ nome: 'voz.weba', mime: 'audio/webm', duracao });
  it('o aviso: "mensagem de voz, 0:42"; com outros, as contas na mistura legível', () => {
    expect(arquivosEscritos([voz(42_300)])).toBe('mensagem de voz, 0:42');
    expect(arquivosEscritos([voz(3_000), voz(65_000)])).toBe('duas mensagens de voz');
    expect(arquivosEscritos([{ nome: 'a.png', mime: 'image/png' }, voz(3_000), { nome: 'b.pdf', mime: 'application/pdf' }, { nome: 'c.pdf', mime: 'application/pdf' }])).toBe(
      'uma imagem, uma mensagem de voz e dois arquivos',
    );
  });
  it('o áudio sem duração (o do clipe) conta como arquivo, com o nome quando vem sozinho', () => {
    expect(tipoNaConversa('audio/mpeg')).toBe('audio');
    expect(arquivosEscritos([{ nome: 'trilha.mp3', mime: 'audio/mpeg' }])).toBe('trilha.mp3');
  });
  it('a duração escrita', () => {
    expect(duracaoEscrita(0)).toBe('0:00');
    expect(duracaoEscrita(42_300)).toBe('0:42');
    expect(duracaoEscrita(5 * 60_000)).toBe('5:00');
  });
  it('a recusa da duração: só o áudio, maior que zero, até 5 minutos com folga', () => {
    expect(recusaDaDuracao('voz.weba', 42_000)).toBeNull();
    expect(recusaDaDuracao('voz.m4a', 5 * 60_000 + 4_000)).toBeNull();
    expect(recusaDaDuracao('voz.m4a', 5 * 60_000 + 6_000)).toMatch(/até 5:00/);
    expect(recusaDaDuracao('voz.weba', Number.NaN)).toMatch(/malformada/);
    expect(recusaDaDuracao('a.png', 1_000)).toBe('Só o áudio leva a duração.');
  });
  it('o formato: o mp4 com AAC quando o navegador grava nele (o Safari do iPhone); senão, o webm com Opus', () => {
    const oferece = (lista: string[]) => (m: string) => lista.includes(m);
    expect(formatoDaVoz(oferece(['audio/mp4;codecs=mp4a.40.2', 'audio/mp4']))).toMatchObject({ mime: 'audio/mp4;codecs=mp4a.40.2', extensao: 'm4a' });
    expect(formatoDaVoz(oferece(['audio/webm;codecs=opus', 'audio/webm']))).toMatchObject({ mime: 'audio/webm;codecs=opus', extensao: 'weba' });
    expect(formatoDaVoz(oferece(['audio/mp4']))).toMatchObject({ extensao: 'm4a' });
    expect(formatoDaVoz(oferece([]))).toBeNull();
  });
  it('o nome da gravação', () => {
    const webm = formatoDaVoz((m) => m === 'audio/webm;codecs=opus');
    expect(nomeDaVoz(new Date('2026-11-29T17:05:00Z'), webm!)).toBe('voz-29-11-14h05.weba');
  });
});
