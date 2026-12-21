import { describe, expect, it } from 'vitest';
import { caminhoComONome, pastaSemONome, sufixoDoNome } from '../src/modelo/arquivoAdicionado';

const NOME = 'COMP_LAYOUT PERGUNTA 1.mp4';

describe('o caminho do diálogo do arquivo, com o nome sempre no fim', () => {
  it('a pasta sozinha ganha a barra e o nome', () => {
    expect(caminhoComONome('\\\\srv-exemplo\\brutos\\EP08', NOME)).toBe(`\\\\srv-exemplo\\brutos\\EP08\\${NOME}`);
    expect(caminhoComONome('/Volumes/brutos/EP08/', NOME)).toBe(`/Volumes/brutos/EP08/${NOME}`);
    expect(sufixoDoNome('/Volumes/brutos/EP08', NOME)).toBe(`/${NOME}`);
    expect(sufixoDoNome('/Volumes/brutos/EP08/', NOME)).toBe(NOME);
  });
  it('o caminho colado com o nome não dobra', () => {
    const inteiro = `\\\\srv-exemplo\\brutos\\EP08\\${NOME}`;
    expect(caminhoComONome(inteiro, NOME)).toBe(inteiro);
    expect(sufixoDoNome(inteiro, NOME)).toBe('');
    expect(pastaSemONome(inteiro, NOME)).toBe('\\\\srv-exemplo\\brutos\\EP08\\');
    expect(pastaSemONome(`/x/${NOME.toLowerCase()}`, NOME)).toBe('/x/');
  });
  it('um nome que só termina igual não é o nome do arquivo', () => {
    expect(pastaSemONome(`/x/OUTRO_${NOME}`, NOME)).toBe(`/x/OUTRO_${NOME}`);
    expect(caminhoComONome(`/x/OUTRO_${NOME}`, NOME)).toBe(`/x/OUTRO_${NOME}/${NOME}`);
  });
  it('sem pasta, sem caminho', () => {
    expect(caminhoComONome('  ', NOME)).toBe('');
    expect(sufixoDoNome('', NOME)).toBe('');
  });
});
