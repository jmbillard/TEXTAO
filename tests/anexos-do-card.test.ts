import { describe, expect, it } from 'vitest';
import { LIMITE_DO_ANEXO, nomeDaColada, nomeDoAnexo, recusaDoAnexo, tipoAceito } from '../src/modelo/anexosDoCard';
import { linhaDoTempoDoCard, type EventoDaLinha } from '../src/modelo/linhaDoTempo';

/* Os anexos do card aberto (#235): a regra pura do que entra (o tamanho, os tipos e o começo do arquivo) e o nome. */

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const PDF = new TextEncoder().encode('%PDF-1.7\n');

describe('o que entra como anexo', () => {
  it('a imagem, o PDF e os documentos entram; o tipo do card vem da extensão', () => {
    expect(recusaDoAnexo({ nome: 'logo.png', tamanho: 10, inicio: PNG })).toBeNull();
    expect(recusaDoAnexo({ nome: 'regulamento.PDF', tamanho: 10, inicio: PDF })).toBeNull();
    expect(recusaDoAnexo({ nome: 'texto.docx', tamanho: 10 })).toBeNull();
    expect(tipoAceito('logo.png')).toEqual({ mime: 'image/png', tipo: 'imagem' });
    expect(tipoAceito('regulamento.pdf')?.tipo).toBe('pdf');
    expect(tipoAceito('planilha.xlsx')?.tipo).toBe('documento');
  });

  it('o vazio, o grande demais e o tipo de fora são recusados com a mensagem clara', () => {
    expect(recusaDoAnexo({ nome: 'nada.png', tamanho: 0 })).toBe('nada.png está vazio.');
    expect(recusaDoAnexo({ nome: 'video.pdf', tamanho: LIMITE_DO_ANEXO + 1 })).toMatch(/^video\.pdf tem 30 MB: o anexo vai até 30 MB\.$/);
    expect(recusaDoAnexo({ nome: 'video.mp4', tamanho: 10 })).toMatch(/não é um tipo aceito\. O anexo pode ser imagem/);
    // o SVG é código: fica de fora
    expect(recusaDoAnexo({ nome: 'logo.svg', tamanho: 10 })).toMatch(/não é um tipo aceito/);
    expect(recusaDoAnexo({ nome: 'sem-extensao', tamanho: 10 })).toMatch(/não é um tipo aceito/);
  });

  it('a imagem e o PDF têm o começo conferido: o nome trocado é recusado', () => {
    expect(recusaDoAnexo({ nome: 'falsa.png', tamanho: 10, inicio: PDF })).toMatch(/não parece uma imagem de verdade/);
    expect(recusaDoAnexo({ nome: 'falso.pdf', tamanho: 10, inicio: PNG })).toMatch(/não parece um PDF de verdade/);
  });

  it('o nome guardado fica sem barras e curto, com a extensão; a colada ganha o dia e a hora', () => {
    expect(nomeDoAnexo('a/b\\c.png')).toBe('a_b_c.png');
    expect(nomeDoAnexo(`${'x'.repeat(300)}.pdf`)).toMatch(/^x+\.pdf$/);
    expect(nomeDoAnexo(`${'x'.repeat(300)}.pdf`)).toHaveLength(200);
    expect(nomeDaColada('image.png', new Date('2026-11-29T17:05:00Z'))).toBe('colada-29-11-14h05.png');
    expect(nomeDaColada('referencia.png', new Date())).toBe('referencia.png');
  });
});

describe('a linha do tempo dos anexos', () => {
  it('o anexo incluído e o tirado aparecem com quem fez', () => {
    const ev = (tipo: string, antes: string | null, depois: string | null): EventoDaLinha => ({ tipo, campo: 'logo.png', antes, depois, quem: 'Ana Souza', quando: '2026-11-29T17:05:00Z', origem: 'PROMeiro' }) as EventoDaLinha;
    const frases = linhaDoTempoDoCard([ev('anexo-incluido', null, 'logo.png'), ev('anexo-tirado', 'logo.png', null)]).map((i) => i.texto);
    expect(frases.join(' | ')).toMatch(/Ana.*anexou logo\.png/);
    expect(frases.join(' | ')).toMatch(/Ana.*tirou o anexo logo\.png/);
  });
});
