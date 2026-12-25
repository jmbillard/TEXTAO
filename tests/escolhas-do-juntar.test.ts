import { describe, expect, it } from 'vitest';
import { PARTES, artesQueFicam, avisoDasEntregues, conferirEscolhas, daListaQueFicam, entreguesQueSaem, padraoDe, partesQueDiferem, type CardComPartes } from '../src/modelo/escolhasDoJuntar';

/* As escolhas do Juntar (#608): a regra pura, com o caso do protótipo aprovado (dois cards da mesma chamada). Fictício. */
const arte = (nome: string, feita = false) => ({ nome, feita });
const card = (o: Partial<CardComPartes>): CardComPartes => ({ id: 'x', claquete: 'Domingo 20/12 SP', apelido: '', praca: 'SP', etapa: 'produzindo', atracao: 'Domingo', prazo: null, descricao: '', roteiro: null, conta: { entregues: 0, total: 0 }, artes: [], alteracoes: [], anexos: [], designers: [], ...o });
const FICA = card({ id: 'fica', artes: [arte('HOJE', true), arte('AMANHÃ'), arte('DOMINGO')], designers: ['Ana Prado'] });
const SAI = card({ id: 'sai', claquete: 'Domingo Final 20/12 SP', descricao: 'A final.', artes: [arte('VINHETA'), arte('Domingo', true)], designers: ['Clara Reis'] });
const nomes = (l: { arte: { nome: string; feita: boolean } }[]) => l.map((a) => `${a.arte.nome}:${a.arte.feita}`);
const parte = (id: string) => PARTES.find((p) => p.id === id)!;

describe('as escolhas do Juntar (#608)', () => {
  it('só o que difere vira escolha; a ordem das artes não é diferença', () => {
    expect(partesQueDiferem(FICA, SAI).map((p) => p.id)).toEqual(['nome', 'descricao', 'artes', 'designers']);
    expect(partesQueDiferem(FICA, { ...FICA, id: 'y', artes: [...FICA.artes].reverse() })).toEqual([]);
  });

  it('o padrão: a lista junta; o campo é o do que fica, e o vazio nele vem do que sai, também invertido', () => {
    expect([padraoDe(parte('artes'), FICA, SAI), padraoDe(parte('nome'), FICA, SAI), padraoDe(parte('descricao'), FICA, SAI)]).toEqual(['juntar', 'fica', 'sai']);
    expect(padraoDe(parte('descricao'), SAI, FICA)).toBe('fica');
  });

  it('a arte entregue num card e por fazer no outro fica entregue, em toda escolha e com qualquer card ficando', () => {
    expect(nomes(artesQueFicam('artes', FICA, SAI, {}))).toEqual(['HOJE:true', 'AMANHÃ:false', 'DOMINGO:true', 'VINHETA:false']);
    expect(nomes(artesQueFicam('artes', FICA, SAI, { artes: 'fica' }))).toEqual(['HOJE:true', 'AMANHÃ:false', 'DOMINGO:true']);
    expect(nomes(artesQueFicam('artes', SAI, FICA, { artes: 'sai' }))).toEqual(['HOJE:true', 'AMANHÃ:false', 'DOMINGO:true']);
  });

  it('as entregues que saem contam; a renomeada continua no card e não conta', () => {
    expect([...entreguesQueSaem(FICA, SAI, { artes: 'sai' })]).toEqual(['HOJE']);
    expect([...entreguesQueSaem(FICA, SAI, {}, { HOJE: null })]).toEqual(['HOJE']);
    expect([...entreguesQueSaem(FICA, SAI, {}, { HOJE: 'HOJE À NOITE' })]).toEqual([]);
    expect([avisoDasEntregues(1), avisoDasEntregues(2)]).toEqual(['1 arte entregue sai do card', '2 artes entregues saem do card']);
  });

  it('renomear e apagar valem na lista dos dois juntos, também depois do inverter', () => {
    const mudancas = { AMANHA: 'AMANHÃ CEDO', VINHETA: null };
    expect(nomes(artesQueFicam('artes', FICA, SAI, {}, mudancas))).toEqual(['HOJE:true', 'AMANHÃ CEDO:false', 'DOMINGO:true']);
    expect(nomes(artesQueFicam('artes', SAI, FICA, {}, mudancas))).toEqual(['Domingo:true', 'HOJE:true', 'AMANHÃ CEDO:false']);
  });

  it('o card Entregue que recebe arte por fazer: as dele continuam entregues, só a que chegou fica por fazer', () => {
    const entregue = card({ etapa: 'entregue', artes: [arte('HOJE', true), arte('AMANHÃ', true)] });
    const novo = card({ artes: [arte('HOJE'), arte('CHROMA')] });
    expect(nomes(artesQueFicam('artes', entregue, novo, {}))).toEqual(['HOJE:true', 'AMANHÃ:true', 'CHROMA:false']);
  });

  it('a arte de outro tipo é outra arte, e o nome que os tipos têm em comum não vale para uma nova', () => {
    const fica = card({ artes: [arte('HOJE (RDP)'), arte('HOJE (CRT)'), arte('GC')] });
    const sai = card({ artes: [arte('HOJE (TV)', true), arte('HOJE (RDP)', true)] });
    expect(nomes(artesQueFicam('artes', fica, sai, {}))).toEqual(['HOJE (RDP):true', 'HOJE (CRT):false', 'GC:false', 'HOJE (TV):true']);
    expect(conferirEscolhas({ escolhas: {}, artes: { GC: 'Hoje' } }, fica, sai)).toEqual({ erro: 'Já há uma arte com o nome Hoje.' });
    expect(conferirEscolhas({ escolhas: {}, artes: { 'HOJE CRT': 'HOJE' } }, card({ artes: [arte('HOJE (CRT)')] }), card({}))).toHaveProperty('artes');
  });

  it('a lista dos dois juntos não repete o item', () => {
    expect(daListaQueFicam('juntar', ['a', 'b'], ['b', 'c'], (x) => x)).toEqual(['a', 'b', 'c']);
    expect(daListaQueFicam('sai', ['a', 'b'], ['b', 'c'], (x) => x)).toEqual(['b', 'c']);
  });

  it('o servidor confere: sem escolhas vale o padrão de antes; parte, valor, arte ou nome que não existe é recusado', () => {
    const conferir = (escolhas?: unknown, artes?: unknown) => conferirEscolhas({ escolhas, artes }, FICA, SAI);
    expect(conferir()).toEqual({ escolhas: {}, artes: {} });
    expect(conferir({ nome: 'sai', artes: 'juntar' }, { HOJE: ' HOJE  À NOITE ', VINHETA: null })).toEqual({ escolhas: { nome: 'sai', artes: 'juntar' }, artes: { HOJE: 'HOJE À NOITE', VINHETA: null } });
    for (const ruim of [conferir('sai'), conferir([]), conferir({ nome: 'juntar' }), conferir({ outra: 'fica' }), conferir({ artes: 'os dois' }), conferir(JSON.parse('{"__proto__":"fica"}')), conferir(undefined, { HOJE: null }), conferir({}, { NADA: null }), conferir({}, { HOJE: 3 }), conferir({ artes: 'fica' }, { HOJE: null }), conferir({}, { HOJE: ' · ' }), conferir({}, { HOJE: 'ALTERAÇÃO: x' }), conferir({}, { HOJE: 'X'.repeat(121) }), conferir({}, { HOJE: 'domingo' }), conferir({}, { HOJE: 'VINHETA', VINHETA: null }), conferir({}, { HOJE: 'NOVA', AMANHA: 'nova' })])
      expect(ruim).toEqual({ erro: expect.any(String) });
    // só a caixa ou o acento do próprio nome
    expect(conferir({}, { AMANHA: 'Amanha' })).toHaveProperty('artes');
  });
});
