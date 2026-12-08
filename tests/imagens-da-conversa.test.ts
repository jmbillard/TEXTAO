/* As imagens que a tela cheia da conversa passa com as setas (#528): na ordem da tela, sem os arquivos que não são imagem. */
import { describe, expect, it } from 'vitest';
import { arquivosEscritos, imagensDaConversa, type ArquivoDaConversa } from '../src/modelo/arquivosDaConversa';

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
