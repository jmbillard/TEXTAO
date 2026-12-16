import { describe, expect, it } from 'vitest';
import type { Meta } from '../src/modelo/tipos';
import { nomeDoArquivo } from '../src/ui/util';

// #460: o arquivo leva o nome da claquete, com os parênteses (que valem no Windows e no Mac) e a barra da data em hífen
describe('o nome do arquivo exportado', () => {
  it('é a claquete, com a barra da data em hífen', () => {
    expect(nomeDoArquivo({ claquete: 'FANT(INTERPOL)6/12' } as Meta)).toBe('FANT(INTERPOL)6-12');
    expect(nomeDoArquivo({ claquete: 'TERRA 26/11-2' } as Meta)).toBe('TERRA_26-11-2');
  });
  it('sem a claquete, o título também troca a barra da data pelo hífen', () => {
    expect(nomeDoArquivo({ titulo: 'FANT(INTERPOL)6/12', programa: '', dataExibicao: '' } as unknown as Meta)).toBe('FANT(INTERPOL)6-12');
  });
  it('sem os caracteres que o Windows recusa', () => {
    expect(nomeDoArquivo({ claquete: 'A:B*C?"<>|' } as Meta)).not.toMatch(/[\\/:*?"<>|]/);
  });
});
