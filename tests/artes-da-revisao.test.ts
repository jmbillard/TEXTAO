import { describe, expect, it } from 'vitest';
import { complexidadeDoCard, decidirNaLista, type ListaDaRevisao } from '../src/modelo/artesDaRevisao';

/** A lista da revisão antes da Produção: HOJE, AMANHA e SEXTA no texto, nada marcado, nada selecionado. */
const lista = (mais: Partial<ListaDaRevisao> = {}): ListaDaRevisao => ({
  meta: {},
  artes: [
    { id: 'a1', texto: 'HOJE' },
    { id: 'a2', texto: 'AMANHA' },
    { id: 'a3', texto: 'SEXTA' },
  ],
  selecionadas: [],
  ancora: null,
  celular: false,
  ...mais,
});

describe('a bolinha (✓) e o ✕ de uma arte', () => {
  it('a bolinha marca a arte a produzir como "já existe", com o aviso do acervo', () => {
    const d = decidirNaLista(lista(), { tipo: 'bolinha', id: 'a1' });
    expect(d?.meta).toEqual({ jaExiste: ['HOJE'], naoProduzir: undefined, produzir: undefined });
    expect(d?.aviso).toBe('"HOJE" já existe: sai do checklist e, no envio, entra no acervo.');
  });

  it('na arte que já existe ou está fora, a bolinha a devolve ao checklist', () => {
    expect(decidirNaLista(lista({ meta: { jaExiste: ['HOJE'] } }), { tipo: 'bolinha', id: 'a1' })).toMatchObject({
      meta: { jaExiste: undefined, naoProduzir: undefined, produzir: undefined },
      aviso: '"HOJE" volta para o checklist.',
    });
    expect(decidirNaLista(lista({ meta: { naoProduzir: ['HOJE'] } }), { tipo: 'bolinha', id: 'a1' })?.meta).toEqual({ jaExiste: undefined, naoProduzir: undefined, produzir: undefined });
  });

  it('a arte do acervo devolvida fica lembrada como "produzir", para não voltar riscada', () => {
    const acervo = { jaExistem: [{ arte: 'Hoje', chave: 'HOJE', tipo: '', claquete: 'X' }] };
    expect(decidirNaLista(lista({ meta: acervo }), { tipo: 'bolinha', id: 'a1' })?.meta).toEqual({ jaExiste: undefined, naoProduzir: undefined, produzir: ['HOJE'] });
  });

  it('o ✕ tira a arte do checklist sem dizer que existe (e tira o "já existe" que ela tinha)', () => {
    expect(decidirNaLista(lista({ meta: { jaExiste: ['HOJE', 'SEXTA'] } }), { tipo: 'naoProduzir', id: 'a1' })).toMatchObject({
      meta: { jaExiste: ['SEXTA'], naoProduzir: ['HOJE'], produzir: undefined },
      aviso: '"HOJE" não vai ser produzida.',
    });
  });

  it('a bolinha e o ✕ valem só para a arte deles: a seleção do lote fica como está', () => {
    const d = decidirNaLista(lista({ selecionadas: ['a2', 'a3'], ancora: 'a3' }), { tipo: 'naoProduzir', id: 'a1' });
    expect(d).toMatchObject({ selecionadas: ['a2', 'a3'], ancora: 'a3' });
  });

  it('a arte que não está mais na lista não decide nada', () => {
    expect(decidirNaLista(lista(), { tipo: 'bolinha', id: 'sumiu' })).toBeNull();
  });
});

describe('o lote: a barra marca as selecionadas juntas', () => {
  it('"Já existem", "Não produzir" e "Produzir" valem para as selecionadas, e a seleção limpa', () => {
    const sel = lista({ selecionadas: ['a3', 'a1'], ancora: 'a3' });
    expect(decidirNaLista(sel, { tipo: 'lote', como: 'existe' })).toEqual({
      meta: { jaExiste: ['HOJE', 'SEXTA'], naoProduzir: undefined, produzir: undefined },
      selecionadas: [],
      ancora: 'a3',
      aviso: '2 artes já existem: saem do checklist.',
    });
    expect(decidirNaLista(sel, { tipo: 'lote', como: 'fora' })).toMatchObject({ meta: { naoProduzir: ['HOJE', 'SEXTA'] }, aviso: '2 artes não vão ser produzidas.' });
    expect(decidirNaLista(lista({ meta: { jaExiste: ['HOJE'], naoProduzir: ['SEXTA'] }, selecionadas: ['a1', 'a3'] }), { tipo: 'lote', como: null })).toMatchObject({
      meta: { jaExiste: undefined, naoProduzir: undefined },
      aviso: '2 artes voltam para o checklist.',
    });
  });

  it('no celular, a barra do lote também limpa a seleção', () => {
    expect(decidirNaLista(lista({ celular: true, selecionadas: ['a1'] }), { tipo: 'lote', como: 'fora' })).toMatchObject({ selecionadas: [], aviso: '1 arte não vão ser produzidas.' });
  });

  it('sem nenhuma selecionada que ainda esteja na lista, a barra não decide nada', () => {
    expect(decidirNaLista(lista(), { tipo: 'lote', como: 'existe' })).toBeNull();
    expect(decidirNaLista(lista({ selecionadas: ['sumiu'] }), { tipo: 'lote', como: 'existe' })).toBeNull();
  });
});

describe('o fogo (a complexidade da arte)', () => {
  it('o clique no fogo sobe um nível (BAIXA → MÉDIA → ALTA → BAIXA), sem aviso; só MÉDIA e ALTA ficam guardadas', () => {
    let l = lista();
    const subir = () => {
      const d = decidirNaLista(l, { tipo: 'fogo', nome: 'HOJE' });
      expect(d?.aviso).toBe('');
      l = { ...l, meta: { ...l.meta, ...d?.meta } };
      return l.meta.complexidade;
    };
    expect(subir()).toEqual({ HOJE: 2 });
    expect(subir()).toEqual({ HOJE: 3 });
    expect(subir()).toBeUndefined();
  });

  it('mexe só na arte do fogo, vale para a arte fora do texto e não mexe na seleção', () => {
    const l = lista({ meta: { complexidade: { AMANHA: 2 }, artesForaDoTexto: ['QR CODE'] }, selecionadas: ['a1'] });
    expect(decidirNaLista(l, { tipo: 'fogo', nome: 'QR CODE' })).toEqual({ meta: { complexidade: { AMANHA: 2, 'QR CODE': 2 } }, selecionadas: ['a1'], ancora: null, aviso: '' });
  });

  it('os fogos do lote levam as selecionadas direto ao nível, com o aviso, e a seleção limpa', () => {
    const l = lista({ meta: { complexidade: { HOJE: 3 } }, selecionadas: ['a1', 'a2'] });
    expect(decidirNaLista(l, { tipo: 'nivel', n: 2 })).toEqual({ meta: { complexidade: { HOJE: 2, AMANHA: 2 } }, selecionadas: [], ancora: null, aviso: '2 artes com complexidade MÉDIA.' });
    expect(decidirNaLista(l, { tipo: 'nivel', n: 1 })?.meta).toEqual({ complexidade: undefined });
  });

  it('no celular, o lote continua depois do fogo (dá para seguir com "Já existem")', () => {
    const l = lista({ celular: true, selecionadas: ['a1', 'a2'] });
    expect(decidirNaLista(l, { tipo: 'nivel', n: 3 })).toMatchObject({ selecionadas: ['a1', 'a2'], aviso: '2 artes com complexidade ALTA.' });
  });

  it('a arte que já existe e a que está fora não têm fogo: ficam como estão', () => {
    const l = lista({ meta: { jaExiste: ['HOJE'], naoProduzir: ['SEXTA'] }, selecionadas: ['a1', 'a2', 'a3'] });
    expect(decidirNaLista(l, { tipo: 'nivel', n: 3 })?.meta).toEqual({ complexidade: { AMANHA: 3 } });
  });
});

describe('as teclas da lista (E, 1, 2 e 3)', () => {
  it('a tecla pega a seleção inteira; sem seleção, a arte sob o mouse; sem ela, a última clicada', () => {
    const l = lista({ ancora: 'a3' });
    expect(decidirNaLista({ ...l, selecionadas: ['a1', 'a2'] }, { tipo: 'tecla', tecla: '3', sobOMouse: 'a3' })?.meta).toEqual({ complexidade: { HOJE: 3, AMANHA: 3 } });
    expect(decidirNaLista(l, { tipo: 'tecla', tecla: '3', sobOMouse: 'a2' })?.meta).toEqual({ complexidade: { AMANHA: 3 } });
    expect(decidirNaLista(l, { tipo: 'tecla', tecla: '3', sobOMouse: null })?.meta).toEqual({ complexidade: { SEXTA: 3 } });
  });

  it('sem alvo, ou com outra tecla, nada acontece (a tecla segue para quem mais a ouve)', () => {
    expect(decidirNaLista(lista(), { tipo: 'tecla', tecla: 'e', sobOMouse: null })).toBeNull();
    expect(decidirNaLista(lista({ ancora: 'sumiu' }), { tipo: 'tecla', tecla: '2', sobOMouse: null })).toBeNull();
    expect(decidirNaLista(lista(), { tipo: 'tecla', tecla: '4', sobOMouse: 'a1' })).toBeNull();
    expect(decidirNaLista(lista(), { tipo: 'tecla', tecla: 'x', sobOMouse: 'a1' })).toBeNull();
  });

  it('1, 2 e 3 numa arte sem seleção: o nível, sem aviso', () => {
    expect(decidirNaLista(lista(), { tipo: 'tecla', tecla: '2', sobOMouse: 'a1' })).toEqual({ meta: { complexidade: { HOJE: 2 } }, selecionadas: [], ancora: null, aviso: '' });
  });

  it('1, 2 e 3 na seleção: o aviso, e a seleção limpa', () => {
    expect(decidirNaLista(lista({ selecionadas: ['a1', 'a2'] }), { tipo: 'tecla', tecla: '1', sobOMouse: null })).toMatchObject({ selecionadas: [], aviso: '2 artes com complexidade BAIXA.' });
  });

  it('o E é a bolinha: "já existe" na arte a produzir, de volta ao checklist na que já saiu, com o aviso dela', () => {
    expect(decidirNaLista(lista(), { tipo: 'tecla', tecla: 'e', sobOMouse: 'a1' })).toEqual({
      meta: { jaExiste: ['HOJE'], naoProduzir: undefined, produzir: undefined },
      selecionadas: [],
      ancora: null,
      aviso: '"HOJE" já existe: sai do checklist e, no envio, entra no acervo.',
    });
    expect(decidirNaLista(lista({ meta: { naoProduzir: ['HOJE'] } }), { tipo: 'tecla', tecla: 'E', sobOMouse: 'a1' })).toMatchObject({
      meta: { naoProduzir: undefined },
      aviso: '"HOJE" volta para o checklist.',
    });
  });

  it('o E na seleção: se alguma ainda vai ser produzida, todas já existem; se todas já saíram, todas voltam; a seleção limpa', () => {
    const d = decidirNaLista(lista({ meta: { jaExiste: ['HOJE'] }, selecionadas: ['a1', 'a2'] }), { tipo: 'tecla', tecla: 'e', sobOMouse: null });
    expect(d).toMatchObject({ selecionadas: [], aviso: '2 artes já existem: saem do checklist.' });
    expect(d?.meta?.jaExiste?.sort()).toEqual(['AMANHA', 'HOJE']);
    expect(decidirNaLista(lista({ meta: { jaExiste: ['HOJE'], naoProduzir: ['AMANHA'] }, selecionadas: ['a1', 'a2'] }), { tipo: 'tecla', tecla: 'e', sobOMouse: null })).toMatchObject({
      meta: { jaExiste: undefined, naoProduzir: undefined, produzir: undefined },
      aviso: '2 artes voltam para o checklist.',
    });
  });

  it('o E com uma só selecionada dá o aviso da arte (e limpa a seleção, até no celular)', () => {
    expect(decidirNaLista(lista({ celular: true, selecionadas: ['a2'] }), { tipo: 'tecla', tecla: 'e', sobOMouse: null })).toMatchObject({
      selecionadas: [],
      aviso: '"AMANHA" já existe: sai do checklist e, no envio, entra no acervo.',
    });
  });
});

describe('o "+ arte" da arte fora do texto (#372)', () => {
  it('inclui a arte em maiúsculas; a mesma, pela chave, não entra duas vezes', () => {
    const d = decidirNaLista(lista(), { tipo: 'incluir', nome: '  qr  code exemplo.com ' });
    expect(d).toEqual({ meta: { artesForaDoTexto: ['QR CODE EXEMPLO.COM'] }, selecionadas: [], ancora: null, aviso: '' });
    expect(decidirNaLista(lista({ meta: { artesForaDoTexto: ['QR CODE EXEMPLO.COM'] } }), { tipo: 'incluir', nome: 'Qr Code exemplo.com' })?.meta).toEqual({ artesForaDoTexto: ['QR CODE EXEMPLO.COM'] });
  });

  it('a arte que o texto já tem não entra: só o aviso', () => {
    expect(decidirNaLista(lista(), { tipo: 'incluir', nome: 'Hoje' })).toEqual({ meta: null, selecionadas: [], ancora: null, aviso: '"Hoje" já está no texto.' });
  });

  it('o × da arte fora do texto a tira', () => {
    expect(decidirNaLista(lista({ meta: { artesForaDoTexto: ['QR CODE', 'PROPOSTA'] } }), { tipo: 'tirar', nome: 'QR CODE' })?.meta).toEqual({ artesForaDoTexto: ['PROPOSTA'] });
  });
});

describe('a seleção da lista', () => {
  it('o clique simples na arte leva a ela no texto: a seleção limpa e a arte vira a última clicada', () => {
    expect(decidirNaLista(lista({ selecionadas: ['a1', 'a2'] }), { tipo: 'clicar', id: 'a3', modo: 'ir' })).toEqual({ meta: null, selecionadas: [], ancora: 'a3', aviso: '' });
  });

  it('Ctrl/⌘+clique soma a arte à seleção, ou a tira se já estava', () => {
    expect(decidirNaLista(lista({ selecionadas: ['a1'] }), { tipo: 'clicar', id: 'a3', modo: 'somar' })).toMatchObject({ selecionadas: ['a1', 'a3'], ancora: 'a3' });
    expect(decidirNaLista(lista({ selecionadas: ['a1', 'a3'] }), { tipo: 'clicar', id: 'a1', modo: 'somar' })).toMatchObject({ selecionadas: ['a3'], ancora: 'a1' });
  });

  it('Shift+clique soma o trecho da última clicada até a arte, nos dois sentidos', () => {
    expect(decidirNaLista(lista({ ancora: 'a1' }), { tipo: 'clicar', id: 'a3', modo: 'trecho' })).toMatchObject({ selecionadas: ['a1', 'a2', 'a3'], ancora: 'a3' });
    expect(decidirNaLista(lista({ selecionadas: ['a1'], ancora: 'a3' }), { tipo: 'clicar', id: 'a2', modo: 'trecho' })).toMatchObject({ selecionadas: ['a1', 'a2', 'a3'], ancora: 'a2' });
  });

  it('Shift+clique sem última clicada soma só a arte, como o Ctrl/⌘; com a última clicada fora da lista, também', () => {
    expect(decidirNaLista(lista(), { tipo: 'clicar', id: 'a2', modo: 'trecho' })).toMatchObject({ selecionadas: ['a2'], ancora: 'a2' });
    expect(decidirNaLista(lista({ ancora: 'sumiu' }), { tipo: 'clicar', id: 'a2', modo: 'trecho' })).toMatchObject({ selecionadas: ['a2'], ancora: 'a2' });
  });

  it('no celular: segurar a linha começa o lote; cada toque marca ou desmarca; a última desmarcada sai do lote', () => {
    let l = lista({ celular: true });
    const fazer = (g: Parameters<typeof decidirNaLista>[1]) => {
      const d = decidirNaLista(l, g);
      l = { ...l, selecionadas: d?.selecionadas ?? l.selecionadas, ancora: d?.ancora ?? null };
      return l.selecionadas;
    };
    expect(fazer({ tipo: 'segurar', id: 'a2' })).toEqual(['a2']);
    expect(fazer({ tipo: 'tocar', id: 'a1' })).toEqual(['a2', 'a1']);
    expect(fazer({ tipo: 'tocar', id: 'a2' })).toEqual(['a1']);
    expect(fazer({ tipo: 'tocar', id: 'a1' })).toEqual([]);
  });

  it('o Esc e o "Limpar" limpam a seleção', () => {
    expect(decidirNaLista(lista({ selecionadas: ['a1'], ancora: 'a1' }), { tipo: 'limpar' })).toEqual({ meta: null, selecionadas: [], ancora: 'a1', aviso: '' });
  });
});

describe('a complexidade do card que a lista vai criar', () => {
  it('a maior das artes a produzir, as do texto e as fora dele; a que já existe e a que está fora não contam; sem nenhuma, BAIXA', () => {
    const artes = lista().artes;
    expect(complexidadeDoCard({}, artes)).toBe(1);
    expect(complexidadeDoCard({ complexidade: { AMANHA: 2 } }, artes)).toBe(2);
    expect(complexidadeDoCard({ complexidade: { HOJE: 3, AMANHA: 2 }, jaExiste: ['HOJE'] }, artes)).toBe(2);
    expect(complexidadeDoCard({ complexidade: { HOJE: 3, AMANHA: 2 }, jaExiste: ['HOJE'], naoProduzir: ['AMANHA'] }, artes)).toBe(1);
    // a do acervo vem riscada sozinha
    expect(complexidadeDoCard({ complexidade: { SEXTA: 3 }, jaExistem: [{ arte: 'Sexta', chave: 'SEXTA', tipo: '', claquete: 'X' }] }, artes)).toBe(1);
    expect(complexidadeDoCard({ complexidade: { HOJE: 3 } }, [])).toBe(1);
    expect(complexidadeDoCard({ complexidade: { 'QR CODE': 3 }, artesForaDoTexto: ['QR CODE'] }, artes)).toBe(3);
  });
});
