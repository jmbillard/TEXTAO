import { describe, expect, it } from 'vitest';
import { camposQueEspelham, ligarOEspelho, nomesDoEspelho, textoDoProblemaDoEspelho } from '../src/modelo/espelhoDosFilmes';

/* #315: a conferência dos dois campos do espelho na tabela filmes do Teable (campos inventados). */
const CAMPOS = [
  { nome: 'Projeto PROMeiro', tipo: 'singleLineText' },
  { nome: 'saida_promeiro', tipo: 'longText' },
  { nome: 'projeto_win', tipo: 'formula' },
];

describe('o espelho dos filmes: a conferência dos campos (#315)', () => {
  it('sem nome, nada ligado e nada de problema', () => {
    const l = ligarOEspelho({}, CAMPOS);
    expect(camposQueEspelham(l)).toEqual({ projeto: '', saida: '' });
    expect(l.projeto.problema).toBeUndefined();
  });

  it('acha pelo nome sem caixa, acento e pontuação, e liga ao nome como está no Teable', () => {
    const l = ligarOEspelho({ projeto: 'projeto promeiro', saida: 'SAÍDA PROMEIRO' }, CAMPOS);
    expect(camposQueEspelham(l)).toEqual({ projeto: 'Projeto PROMeiro', saida: 'saida_promeiro' });
  });

  it('o campo que não existe, o que não é de texto (a fórmula) e o mesmo nos dois não ligam', () => {
    const l = ligarOEspelho({ projeto: 'nao_ha', saida: 'projeto_win' }, CAMPOS);
    expect(l.projeto.problema).toBe('naoExiste');
    expect(textoDoProblemaDoEspelho(l.saida)).toBe('não é de texto (é fórmula)');
    expect(camposQueEspelham(l)).toEqual({ projeto: '', saida: '' });
    const dobro = ligarOEspelho({ projeto: 'saida_promeiro', saida: 'saida_promeiro' }, CAMPOS);
    expect(camposQueEspelham(dobro)).toEqual({ projeto: 'saida_promeiro', saida: '' });
    expect(dobro.saida.problema).toBe('repetido');
  });

  it('sem os campos lidos (o Teable fora na primeira vez), nada liga', () => {
    const l = ligarOEspelho(nomesDoEspelho({ TEABLE_FILMES_CAMPO_PROJETO: 'Projeto PROMeiro', TEABLE_FILMES_CAMPO_SAIDA: ' ' }), null);
    expect(l.projeto).toMatchObject({ nome: 'Projeto PROMeiro', campo: '', problema: 'semCampos' });
    expect(l.saida).toEqual({ id: 'saida', nome: '', campo: '' });
  });
});
