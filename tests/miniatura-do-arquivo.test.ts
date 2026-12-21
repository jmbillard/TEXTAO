import { describe, expect, it } from 'vitest';
import { bytesDaMiniaturaAntiga, ehMiniaturaAntiga, ehReferenciaDaMiniatura, miniaturaGuardadaValida, tipoDaMiniatura } from '../src/modelo/miniaturaDoArquivo';

/* A miniatura dos Arquivos da escrita (21/12/2026): a referência do banco do PROMeiro, a antiga em data URL e o tipo
   pelos primeiros bytes. */

const REF = '/api/anexos/0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d/miniatura.jpg';

describe('a miniatura do arquivo', () => {
  it('abre a referência e a antiga; o endereço de fora e a imagem enorme não', () => {
    expect(miniaturaGuardadaValida(REF)).toBe(true);
    expect(miniaturaGuardadaValida('data:image/jpeg;base64,AAAA')).toBe(true);
    expect(miniaturaGuardadaValida('https://rastreio.exemplo/pixel.gif')).toBe(false);
    expect(miniaturaGuardadaValida('/api/anexos/0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d/roteiro.pdf')).toBe(false);
    expect(miniaturaGuardadaValida(`data:image/jpeg;base64,${'A'.repeat(120_001)}`)).toBe(false);
    expect(miniaturaGuardadaValida('data:image/svg+xml;base64,AAAA')).toBe(false);
    expect(miniaturaGuardadaValida(undefined)).toBe(false);
  });

  it('separa a referência da antiga', () => {
    expect(ehReferenciaDaMiniatura(REF)).toBe(true);
    expect(ehMiniaturaAntiga(REF)).toBe(false);
    expect(ehMiniaturaAntiga('data:image/png;base64,AAAA')).toBe(true);
    expect(ehReferenciaDaMiniatura('data:image/png;base64,AAAA')).toBe(false);
  });

  it('o tipo pelos primeiros bytes: JPEG, PNG ou nenhum', () => {
    expect(tipoDaMiniatura(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0]))).toBe('image/jpeg');
    expect(tipoDaMiniatura(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toBe('image/png');
    expect(tipoDaMiniatura(new TextEncoder().encode('<svg/>'))).toBeNull();
    expect(tipoDaMiniatura(new Uint8Array())).toBeNull();
  });

  it('os bytes da antiga, para subir', () => {
    const { tipo, dados } = bytesDaMiniaturaAntiga(`data:image/jpeg;base64,${btoa(String.fromCharCode(0xff, 0xd8, 0xff, 1, 2))}`);
    expect(tipo).toBe('image/jpeg');
    expect([...dados]).toEqual([0xff, 0xd8, 0xff, 1, 2]);
  });
});
