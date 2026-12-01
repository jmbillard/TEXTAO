import { describe, expect, it } from 'vitest';
import { metaComONome, reescreverAMarca, type NoDoTexto } from '../src/modelo/marcaNoTexto';

/* #339: a arte renomeada na lista reescreve a marca no texto do roteiro, e a arte continua a mesma. */

const arte = (texto: string, id: string, extra: NoDoTexto['marks'] = []): NoDoTexto => ({ type: 'text', text: texto, marks: [{ type: 'arte', attrs: { id, subtipo: 'gc', obs: 'na tela toda' } }, ...extra] });
const P = (...c: NoDoTexto[]): NoDoTexto => ({ type: 'paragraph', content: c });
const T = (texto: string): NoDoTexto => ({ type: 'text', text: texto });

describe('reescreverAMarca', () => {
  it('troca o texto da marca e guarda o id, o tipo e a observação', () => {
    const doc = { type: 'doc', content: [P(T('LOC: HOJE TEM '), arte('AO VIVO HOJE XYZ', 'a1'), T(' E MAIS'))] };
    const r = reescreverAMarca(doc, 'AO VIVO HOJE XYZ', 'AO VIVO HOJE');
    expect(r.trocadas).toBe(1);
    expect(r.doc.content[0].content).toEqual([T('LOC: HOJE TEM '), arte('AO VIVO HOJE', 'a1'), T(' E MAIS')]);
    // o original não muda
    expect(doc.content[0].content![1].text).toBe('AO VIVO HOJE XYZ');
  });

  it('acha a marca pela chave (sem caixa, acento e pontuação) e troca toda aparição dela, com os espaços das pontas', () => {
    const doc = { type: 'doc', content: [P(arte('Ao vivo! ', 'a1')), { type: 'linha', content: [{ type: 'celula', content: [P(arte('AO VIVO', 'a3'))] }] }] };
    const r = reescreverAMarca(doc, 'AO VIVO', 'AO VIVO AGORA');
    expect(r.trocadas).toBe(2);
    expect(JSON.stringify(r.doc)).toContain('"AO VIVO AGORA "');
    expect(r.doc.content[1].content![0].content![0].content![0].text).toBe('AO VIVO AGORA');
  });

  it('a marca em vários pedaços (o negrito no meio) vira um pedaço só; a outra arte e a "AOVIVO" ficam', () => {
    const negrito = [{ type: 'bold' }];
    const doc = { type: 'doc', content: [P(arte('AO ', 'a1'), arte('VIVO', 'a1', negrito), T(' '), arte('AOVIVO', 'a2'), arte('PAREDAO', 'a4'))] };
    const r = reescreverAMarca(doc, 'AO VIVO', 'HOJE');
    expect(r.trocadas).toBe(1);
    expect(r.doc.content[0].content!.map((n) => n.text)).toEqual(['HOJE', ' ', 'AOVIVO', 'PAREDAO']);
  });

  it('sem a marca, ou com o nome novo vazio, o documento fica o mesmo', () => {
    const doc = { type: 'doc', content: [P(arte('PAREDAO', 'a1'))] };
    expect(reescreverAMarca(doc, 'OUTRA', 'NOVA')).toEqual({ doc, trocadas: 0 });
    expect(reescreverAMarca(doc, 'PAREDAO', ' ! ')).toEqual({ doc, trocadas: 0 });
  });
});

describe('metaComONome', () => {
  it('o fogo e a arte devolvida à lista acompanham a chave nova', () => {
    expect(metaComONome({ complexidade: { 'AO VIVO HOJE XYZ': 3, PAREDAO: 2 }, produzir: ['AO VIVO HOJE XYZ'] }, 'Ao vivo hoje XYZ', 'AO VIVO HOJE')).toEqual({ complexidade: { PAREDAO: 2, 'AO VIVO HOJE': 3 }, produzir: ['AO VIVO HOJE'] });
  });
  it('a mesma chave (só a caixa ou a pontuação) não muda nada', () => {
    const meta = { complexidade: { PAREDAO: 2 as const } };
    expect(metaComONome(meta, 'PAREDAO', 'Paredão!')).toBe(meta);
  });
});
