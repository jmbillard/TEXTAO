import { describe, expect, it } from 'vitest';
import { lerVersoesConhecidas } from '../src/modelo/pauta';
import { nomeNaTela, sufixoDasVersoes, versoesDaChamada, versoesDoRoteiro } from '../src/modelo/versoesDoRoteiro';
import { entradasDaEdicao, trechosDosDias, turnoEscrito } from '../src/modelo/entradasDaEdicao';

/* #439: o código da versão vem da Pauta; no máximo, o texto do roteiro preenche quando a pauta não traz (a
   chamada de tempo: hoje, amanhã, em janeiro, quarta); o título, nunca. O que está entre parênteses e o PROMeiro não
   conhece ("(Making Maes)") é do título, não é versão. Claquetes fictícias; 3/12/2026 é uma quinta. */

const HOJE = '2026-12-03';
const codigo = (v: { lista: { codigo: string }[] }) => v.lista.map((x) => x.codigo).join('');

describe('#439: de onde vem a versão', () => {
  it('a pauta manda: o código conhecido da linha da pauta vale sobre o texto do roteiro', () => {
    const lidas = versoesDoRoteiro(['AMANHÃ, 22H'], 'Show Fictício 4/12', HOJE);
    const v = versoesDaChamada({ lidas, claquete: 'Show Fictício 4/12', planilha: 'Show Fictício 4/12 (H)', apelido: '', dia: HOJE });
    expect([codigo(v), v.de]).toEqual(['H', 'planilha']);
  });

  it('o "(Making Maes)" da pauta é do título, não é versão: sem a chamada no texto, fica sem versão', () => {
    const v = versoesDaChamada({ lidas: [], claquete: 'Fant(Making Maes)', planilha: 'Fant(Making Maes)', apelido: '', dia: HOJE });
    expect(v).toEqual({ lista: [], de: null });
    const depoisDaData = versoesDaChamada({ lidas: [], claquete: 'Gala 6/12 (Making Maes)', planilha: 'Gala 6/12 (Making Maes)', apelido: '', dia: HOJE });
    expect(depoisDaData).toEqual({ lista: [], de: null });
  });

  it('sem o código na pauta, o texto do roteiro preenche: a chamada de tempo (hoje, amanhã, em janeiro, quarta)', () => {
    const lidas = versoesDoRoteiro(['ESTREIA EM JANEIRO', 'NESTA QUARTA', 'AMANHÃ', 'HOJE'], 'Fant 9/12', HOJE);
    const v = versoesDaChamada({ lidas, claquete: 'Fant(Making Maes)', planilha: 'Fant(Making Maes)', apelido: '', dia: HOJE });
    expect([codigo(v), v.de]).toEqual(['MNAH', 'roteiro']);
  });

  it('o código entre parênteses no nome aparece; o título nunca', () => {
    const doNome = versoesDaChamada({ lidas: [], claquete: 'S.Tarde 4/12 (H)', apelido: '', dia: HOJE });
    expect([codigo(doNome), doNome.de]).toEqual(['H', 'nome']);
    expect(versoesDaChamada({ lidas: [], claquete: 'Fant(Making Maes)', apelido: '', dia: HOJE })).toEqual({ lista: [], de: null });
  });

  it('o título com a pauta: vale só o código da pauta, nunca o do nome', () => {
    const v = versoesDaChamada({ lidas: [], claquete: 'S.Tarde 4/12 (H)', planilha: 'S.Tarde 4/12 (A)', apelido: '', dia: HOJE });
    expect([codigo(v), v.de]).toEqual(['A', 'planilha']);
  });
});

describe('#439: o que o PROMeiro não conhece fica no nome', () => {
  it('lerVersoesConhecidas: o código conhecido sai do nome; o desconhecido fica nele, sem versão', () => {
    expect(lerVersoesConhecidas('Gala 6/12 (Making Maes)', HOJE)).toEqual({ versoes: [], semVersao: 'Gala 6/12 (Making Maes)' });
    expect(lerVersoesConhecidas('Fant(Making Maes)', HOJE)).toEqual({ versoes: [], semVersao: 'Fant(Making Maes)' });
    expect(lerVersoesConhecidas('S.Tarde 4/12 (H)', HOJE)).toEqual({ versoes: [{ codigo: 'H', rotulo: 'hoje', conhecida: true }], semVersao: 'S.Tarde 4/12' });
  });

  it('o sufixo das versões nunca mostra o desconhecido; o nome na tela o mantém', () => {
    const lidas = lerVersoesConhecidas('Gala 6/12 (Making Maes)', HOJE).versoes;
    expect(sufixoDasVersoes(lidas)).toBe('');
    expect(sufixoDasVersoes([{ codigo: 'Making Maes', rotulo: 'Making Maes', conhecida: false }])).toBe('');
    expect(nomeNaTela('Fant(Making Maes)')).toBe('Fant(Making Maes)');
  });
});

describe('#439: a seção Edição junta as entradas seguidas do mesmo editor', () => {
  const linha = (dia: string, editor: string, claquete: string, turno: { inicio: string; fim?: string } | null = { inicio: '06:00', fim: '15:00' }) => ({ dia, editor, claquete, turno });

  it('as seguidas do mesmo editor viram uma, com os dias e as versões das pautas juntas (sem o título)', () => {
    const entradas = entradasDaEdicao([
      linha('2026-12-03', 'Ana Ribeiro', 'Gala 6/12 (Making Maes)'),
      linha('2026-12-01', 'Ana Ribeiro', 'Gala 6/12 (M)'),
      linha('2026-12-02', 'Ana Ribeiro', 'Gala 6/12 (A)'),
      linha('2026-12-04', 'Bruno Teixeira', 'Gala 6/12 (H)', { inicio: '14:00', fim: '22:53' }),
    ]);
    expect(entradas.map((e) => [e.editor, e.dias, e.versao, e.turnos])).toEqual([
      ['Ana Ribeiro', ['2026-12-01', '2026-12-02', '2026-12-03'], '(MA)', ['6h–15h']],
      ['Bruno Teixeira', ['2026-12-04'], '(H)', ['14h–22h53']],
    ]);
    expect(entradas[0].linhas).toHaveLength(3);
  });

  it('só as seguidas: o mesmo editor depois de outro abre outra entrada', () => {
    const entradas = entradasDaEdicao([linha('2026-12-01', 'Ana Ribeiro', 'Gala 6/12 (A)'), linha('2026-12-02', 'Bruno Teixeira', 'Gala 6/12'), linha('2026-12-03', 'Ana Ribeiro', 'Gala 6/12 (H)')]);
    expect(entradas.map((e) => [e.editor, e.dias, e.versao])).toEqual([
      ['Ana Ribeiro', ['2026-12-01'], '(A)'],
      ['Bruno Teixeira', ['2026-12-02'], ''],
      ['Ana Ribeiro', ['2026-12-03'], '(H)'],
    ]);
  });

  it('o mesmo dia duas vezes conta uma; os turnos diferentes aparecem, sem repetir', () => {
    const [e] = entradasDaEdicao([linha('2026-12-02', 'Ana Ribeiro', 'Gala 6/12 (A)'), linha('2026-12-02', 'Ana Ribeiro', 'Gala 6/12 (H)', { inicio: '08:00', fim: '17:00' }), linha('2026-12-03', 'Ana Ribeiro', 'Gala 6/12 (H)')]);
    expect([e.dias, e.versao, e.turnos]).toEqual([['2026-12-02', '2026-12-03'], '(AH)', ['6h–15h', '8h–17h']]);
  });

  it('sem editor também junta; sem versão em nenhuma pauta, a versão fica vazia', () => {
    const [e] = entradasDaEdicao([linha('2026-12-02', '', 'Fant(Making Maes)', null), linha('2026-12-03', '', 'Fant(Making Maes)', null)]);
    expect([e.editor, e.dias, e.versao, e.turnos]).toEqual(['', ['2026-12-02', '2026-12-03'], '', []]);
  });

  it('os dias seguidos viram um trecho "de – até"; os soltos ficam separados', () => {
    expect(trechosDosDias(['2026-12-02', '2026-12-03'])).toEqual([{ de: '2026-12-02', ate: '2026-12-03' }]);
    expect(trechosDosDias(['2026-12-01', '2026-12-02', '2026-12-03'])).toEqual([{ de: '2026-12-01', ate: '2026-12-03' }]);
    expect(trechosDosDias(['2026-12-01', '2026-12-03', '2026-12-04'])).toEqual([{ de: '2026-12-01', ate: '2026-12-01' }, { de: '2026-12-03', ate: '2026-12-04' }]);
    expect(trechosDosDias(['2026-11-30', '2026-12-01'])).toEqual([{ de: '2026-11-30', ate: '2026-12-01' }]);
  });
});

describe('o turno escrito na tela', () => {
  it('a hora curta, "14h–22h", como na data e na Sua semana; sem o fim, só o começo', () => {
    expect(turnoEscrito({ inicio: '14:00', fim: '22:00' })).toBe('14h–22h');
    expect(turnoEscrito({ inicio: '08:00', fim: '09:40' })).toBe('8h–9h40');
    expect(turnoEscrito({ inicio: '06:00' })).toBe('6h');
    expect(turnoEscrito(null)).toBe('');
  });
});
