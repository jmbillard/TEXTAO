import { describe, expect, it } from 'vitest';
import type { Meta } from '../src/modelo/tipos';
import { nomeDoArquivo, nomeDoArquivoDoEscrito } from '../src/ui/util';

// #460: o arquivo leva o nome da claquete, com os parênteses (que valem no Windows e no Mac) e a barra da data em hífen
describe('o nome do arquivo exportado', () => {
  it('é a claquete, com a barra da data em hífen', () => {
    expect(nomeDoArquivo({ claquete: 'VENTO(CENAS)6/12' } as Meta)).toBe('VENTO(CENAS)6-12');
    expect(nomeDoArquivo({ claquete: 'TERRA 26/11-2' } as Meta)).toBe('TERRA_26-11-2');
  });
  it('sem a claquete, o título também troca a barra da data pelo hífen', () => {
    expect(nomeDoArquivo({ titulo: 'VENTO(CENAS)6/12', programa: '', dataExibicao: '' } as unknown as Meta)).toBe('VENTO(CENAS)6-12');
  });
  it('no roteiro escrito, sai só da claquete do título, sem a atração na frente (#460, item 95)', () => {
    expect(nomeDoArquivoDoEscrito({ titulo: 'VENTO(CENAS)6/12', claquete: '', programa: 'Novela do Vento', dataExibicao: '' } as unknown as Meta)).toBe('VENTO(CENAS)6-12');
  });
  it('sem os caracteres que o Windows recusa', () => {
    expect(nomeDoArquivo({ claquete: 'A:B*C?"<>|' } as Meta)).not.toMatch(/[\\/:*?"<>|]/);
  });
});
