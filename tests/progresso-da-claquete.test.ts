/* A barra do preenchimento da claquete na folha de escrita (19/12/2026): os mesmos campos da claquete preta, com a
   duração e a classificação valendo também lidas do texto. Dados inventados. */
import { describe, expect, it } from 'vitest';
import { atracaoEExibicao, camposDaClaquete } from '../src/modelo/progressoDaClaquete';
import { registrarVocabulario } from '../src/modelo/vocabularios';
import { metaVazia, type NoJSON } from '../src/modelo/tipos';

const vazio: NoJSON = { type: 'doc', content: [{ type: 'paragraph' }] };
const feitos = (m: Parameters<typeof camposDaClaquete>[0], d: NoJSON = vazio) => camposDaClaquete(m, d).filter((c) => c.feito).map((c) => c.nome);

describe('o preenchimento da claquete', () => {
  it('a claquete vazia: nada feito, seis campos', () => {
    expect(camposDaClaquete(metaVazia(), vazio)).toHaveLength(7);
    expect(feitos(metaVazia())).toEqual([]);
  });
  it('conta o título, a atração, a exibição, a praça, o redator, a duração e a classificação escolhidos', () => {
    const m = { ...metaVazia(), titulo: 'Desafio da Brasa · a final', programa: 'Desafio da Brasa', dataExibicao: '2026-12-20', praca: 'RJ', redator: 'Ana Lima', duracaoAlvoSeg: 30, selo: 'Livre' };
    expect(feitos(m)).toEqual(['título', 'atração', 'exibição', 'praça', 'redator', 'duração', 'classificação']);
    expect(feitos({ ...m, redator: '  ' })).not.toContain('redator');
  });
  it('a claquete escrita conta como título (e a data dela, como exibição); espaço não conta', () => {
    expect(feitos({ ...metaVazia(), claquete: 'BRASA_FINAL_20/12' })).toEqual(['título', 'exibição']);
    expect(feitos({ ...metaVazia(), claquete: 'BRASA_FINAL' })).toEqual(['título']);
    expect(feitos({ ...metaVazia(), titulo: '   ', praca: ' ' })).toEqual([]);
  });
  it('a atração e a exibição lidas da claquete escrita no título, antes do envio', () => {
    registrarVocabulario({ programas: [{ nome: 'Show da Noite', chaves: ['NOITE'] }], redatores: [] });
    const hoje = new Date('2026-12-19T12:00:00-03:00');
    const m = { ...metaVazia(), titulo: 'NOITE 20/12' };
    expect(atracaoEExibicao(m, hoje)).toEqual({ programa: 'Show da Noite', dataExibicao: '2026-12-20' });
    expect(feitos(m).slice(0, 3)).toEqual(['título', 'atração', 'exibição']);
    // a escolhida vale mais que a lida
    expect(atracaoEExibicao({ ...m, programa: 'Outra', dataExibicao: '2026-12-25' }, hoje)).toEqual({ programa: 'Outra', dataExibicao: '2026-12-25' });
    registrarVocabulario(null);
  });
  it('"Deixar em branco" na atração deixa a atração vazia, sem a lida do título', () => {
    registrarVocabulario({ programas: [{ nome: 'Show da Noite', chaves: ['NOITE'] }], redatores: [] });
    const m = { ...metaVazia(), titulo: 'NOITE 20/12' };
    expect(atracaoEExibicao(m).programa).toBe('Show da Noite');
    expect(atracaoEExibicao({ ...m, semAtracao: true }).programa).toBe('');
    registrarVocabulario(null);
  });
  it('#610: a atração deixada em branco de propósito e o "Sem selo" contam como respondidos', () => {
    expect(feitos({ ...metaVazia(), semAtracao: true })).toEqual(['atração']);
    expect(feitos({ ...metaVazia(), selo: 'Sem selo' })).toEqual(['classificação']);
  });
});
