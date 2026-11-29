import { describe, expect, it } from 'vitest';
import { DIAS_PARA_VOLTAR, diasDaSemana, reaparicoesNaPauta, type LinhaDaPauta, type ProducaoNaPauta, type Versao } from '../src/modelo/pauta';

/* A claquete provavelmente editada, nos dias que passaram (#207): a que não reaparece na pauta dos dias seguintes
   provavelmente foi editada; a que reaparece foi repassada. A mesma claquete pela chave da Pauta; a letra nova é outra
   chamada (não conta), a versão nova conta. Só nos dias antes de hoje. */

const HOJE = '2026-11-28';
let n = 0;
const producao = (letraEVersao = ''): ProducaoNaPauta => ({ id: `p${++n}`, claquete: '', praca: '', etapa: 'entregue', artes: 1, designers: [], alta: false, entradaEm: null, entregaEm: null, ...(letraEVersao ? { letraEVersao } : {}) });
const v = (codigo: string): Versao => ({ codigo, rotulo: codigo, conhecida: true });
function linha(dia: string, chave: string, { editor = 'Ana Ribeiro', letra = '', versoes = [] as string[], tipo = 'claquete' as LinhaDaPauta['tipo'] } = {}): LinhaDaPauta {
  return { id: `l${++n}`, dia, editor, tipo, texto: chave, turno: null, versoes: versoes.map(v), semVersao: chave, chave, producoes: [producao(letra)] };
}
/** Os dias lidos: a semana passada, esta e a próxima (como a Pauta lê). */
const LIDOS = new Set(['2026-11-16', '2026-11-23', '2026-11-30'].flatMap(diasDaSemana));
const marcas = (linhas: LinhaDaPauta[], diasLidos: ReadonlySet<string> = LIDOS) => reaparicoesNaPauta(linhas, { hoje: HOJE, diasLidos });

describe('a claquete provavelmente editada (#207)', () => {
  it('a que não reaparece nos dias seguintes: provavelmente editada', () => {
    const a = linha('2026-11-25', 'NOVELA SOL 26 11');
    expect(marcas([a]).get(a.id)).toEqual({ tipo: 'editada' });
  });

  it('a que reaparece, pela chave, num dos dias seguintes: voltou, com o primeiro dia e o editor', () => {
    const a = linha('2026-11-24', 'SHOW 30 11');
    const b = linha('2026-11-27', 'SHOW 30 11', { editor: 'Bruno Teixeira' });
    const c = linha('2026-11-29', 'SHOW 30 11');
    const m = marcas([c, b, a]);
    expect(m.get(a.id)).toEqual({ tipo: 'voltou', dia: '2026-11-27', editor: 'Bruno Teixeira' });
    // a de ontem voltou no futuro (a pauta de amanhã já montada)
    expect(m.get(b.id)).toEqual({ tipo: 'voltou', dia: '2026-11-29', editor: 'Ana Ribeiro' });
  });

  it('hoje e os dias futuros não ganham a marca', () => {
    const hoje = linha(HOJE, 'FILME 28 11');
    const amanha = linha('2026-11-29', 'FILME 28 11');
    const m = marcas([hoje, amanha]);
    expect(m.has(hoje.id)).toBe(false);
    expect(m.has(amanha.id)).toBe(false);
  });

  it(`conta até ${DIAS_PARA_VOLTAR} dias à frente; depois, é outra passada`, () => {
    expect(DIAS_PARA_VOLTAR).toBe(7);
    const a = linha('2026-11-17', 'JOGO 1 12');
    const dentro = linha('2026-11-24', 'JOGO 1 12');
    expect(marcas([a, dentro]).get(a.id)).toMatchObject({ tipo: 'voltou', dia: '2026-11-24' });
    const fora = linha('2026-11-25', 'JOGO 1 12');
    expect(marcas([a, fora]).get(a.id)).toEqual({ tipo: 'editada' });
  });

  it('o mesmo dia não conta (outra linha da mesma claquete, outra praça ou outro editor)', () => {
    const a = linha('2026-11-25', 'SHOW 25 11');
    const b = linha('2026-11-25', 'SHOW 25 11', { editor: 'Bruno Teixeira' });
    expect(marcas([a, b]).get(a.id)).toEqual({ tipo: 'editada' });
  });

  it('a letra nova é outra chamada: não conta como reaparição', () => {
    const a = linha('2026-11-24', 'NOVELA 30 11');
    const b = linha('2026-11-26', 'NOVELA 30 11', { letra: 'B' });
    const m = marcas([a, b]);
    expect(m.get(a.id)).toEqual({ tipo: 'editada' });
    // e a B, que também não voltou
    expect(m.get(b.id)).toEqual({ tipo: 'editada' });
    // a mesma letra B, com a versão nova: voltou (foi repassada)
    const c = linha('2026-11-27', 'NOVELA 30 11', { letra: 'B V2' });
    expect(marcas([a, b, c]).get(b.id)).toMatchObject({ tipo: 'voltou', dia: '2026-11-27' });
  });

  it('a versão nova conta como reaparição: foi repassada', () => {
    const a = linha('2026-11-24', 'SERIE 30 11');
    const b = linha('2026-11-25', 'SERIE 30 11', { letra: 'V2' });
    expect(marcas([a, b]).get(a.id)).toMatchObject({ tipo: 'voltou', dia: '2026-11-25' });
  });

  it('as versões da chamada: o código sem nenhuma em comum é outra versão; com uma em comum ou sem código, a mesma', () => {
    const a = linha('2026-11-24', 'FESTA 26 11', { versoes: ['A'] });
    const outra = linha('2026-11-25', 'FESTA 26 11', { versoes: ['H'] });
    expect(marcas([a, outra]).get(a.id)).toEqual({ tipo: 'editada' });
    const juntas = linha('2026-11-25', 'FESTA 26 11', { versoes: ['A', 'H'] });
    expect(marcas([a, juntas]).get(a.id)).toMatchObject({ tipo: 'voltou' });
    const semCodigo = linha('2026-11-25', 'FESTA 26 11');
    expect(marcas([a, semCodigo]).get(a.id)).toMatchObject({ tipo: 'voltou' });
  });

  it('sem todos os dias seguintes lidos, não estima a editada (a que voltou, sim)', () => {
    const lidos = new Set(diasDaSemana('2026-11-23'));
    const a = linha('2026-11-25', 'SHOW 30 11');
    expect(marcas([a], lidos).has(a.id)).toBe(false);
    const b = linha('2026-11-26', 'SHOW 30 11');
    expect(marcas([a, b], lidos).get(a.id)).toMatchObject({ tipo: 'voltou', dia: '2026-11-26' });
  });

  it('só a claquete: a tarefa, a info e o aviso ficam sem marca; e a claquete sem chave também', () => {
    const t = linha('2026-11-25', 'COMUNICACAO', { tipo: 'tarefa' });
    const semChave = { ...linha('2026-11-25', ''), chave: '' };
    const m = marcas([t, semChave]);
    expect(m.size).toBe(0);
  });
});

describe('a claquete editada, marcada à mão (#233)', () => {
  it('vale mais que a dedução: a que voltou na pauta, marcada, fica editada (à mão)', () => {
    const a = { ...linha('2026-11-24', 'SHOW 1 12'), editada: true as const };
    const b = linha('2026-11-26', 'SHOW 1 12');
    expect(marcas([a, b]).get(a.id)).toEqual({ tipo: 'editada', aMao: true });
  });
  it('hoje também (quem editou marca no mesmo dia), e sem os dias seguintes lidos', () => {
    const a = { ...linha(HOJE, 'SHOW 28 11'), editada: true as const };
    expect(marcas([a], new Set()).get(a.id)).toEqual({ tipo: 'editada', aMao: true });
  });
  it('a sem a marca continua com a estimativa', () => {
    const a = linha('2026-11-25', 'NOVELA LUA 26 11');
    expect(marcas([a]).get(a.id)).toEqual({ tipo: 'editada' });
  });
});
