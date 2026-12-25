import { describe, expect, it } from 'vitest';
import { areaDoComentario, avisosDaConversa, novosDesde, podeMexerNoComentario } from '../src/modelo/comentariosDoCard';
import type { Comentario } from '../src/modelo/comentarios';

const c = (id: string, email: string, criadoEm: string, fio: string | null = null): Comentario => ({ id, fio, autor: { nome: email, email }, papel: 'design', texto: 'oi', criadoEm, ancora: null, resolvido: null });

describe('a conversa do card (#246)', () => {
  it('os novos desde a última visita: só os dos outros, depois da visita; sem visita, todos os dos outros', () => {
    const lista = [c('a', 'lia@x', '2026-11-28T10:00:00Z'), c('b', 'edu@x', '2026-11-28T11:00:00Z'), c('c', 'edu@x', '2026-11-28T12:00:00Z', 'a'), c('d', 'lia@x', '2026-11-28T13:00:00Z')];
    expect(novosDesde(lista, '2026-11-28T11:30:00Z', 'lia@x')).toEqual(['c']);
    expect(novosDesde(lista, null, 'lia@x')).toEqual(['b', 'c']);
    expect(novosDesde(lista, '2026-11-29T00:00:00Z', 'lia@x')).toEqual([]);
    // a pessoa sem e-mail (quem só olha, sem servidor) não tem novos
    expect(novosDesde(lista, null, '')).toEqual([]);
    // o que veio de outro card (#608): já lido lá não é novo; o não lido é, pela hora da junção
    const vieram = lista.map((c) => ({ ...c, chegouEm: c.id === 'b' ? '' : '2026-11-30T00:00:00Z' }));
    expect(novosDesde(vieram, null, 'lia@x')).toEqual(['c']);
    expect(novosDesde(vieram, '2026-11-29T00:00:00Z', 'lia@x')).toEqual(['c']);
    expect(novosDesde(vieram, '2026-12-01T00:00:00Z', 'lia@x')).toEqual([]);
  });

  it('editar é só de quem escreveu, a qualquer momento; apagar é de quem escreveu e do administrador', () => {
    expect(podeMexerNoComentario({ acao: 'editar', autor: true, admin: false })).toBe(true);
    expect(podeMexerNoComentario({ acao: 'editar', autor: false, admin: true })).toBe(false);
    expect(podeMexerNoComentario({ acao: 'editar', autor: false, admin: false })).toBe(false);
    expect(podeMexerNoComentario({ acao: 'apagar', autor: true, admin: false })).toBe(true);
    expect(podeMexerNoComentario({ acao: 'apagar', autor: false, admin: true })).toBe(true);
    expect(podeMexerNoComentario({ acao: 'apagar', autor: false, admin: false })).toBe(false);
  });

  it('a área de quem escreve: design para quem é designer, edição para quem é editor; os outros, pelo papel', () => {
    expect(areaDoComentario({ designer: true, editor: false, papel: 'produção' })).toBe('design');
    expect(areaDoComentario({ designer: false, editor: true, papel: 'produção' })).toBe('edição');
    expect(areaDoComentario({ designer: true, editor: true, papel: 'arte' })).toBe('design');
    expect(areaDoComentario({ designer: false, editor: false, papel: 'redação' })).toBe('redação');
  });

  it('o aviso no topo: só quem foi citado, sem quem escreveu, cada um uma vez', () => {
    expect(avisosDaConversa({ autor: 'lia@x', citadas: ['edu@x', 'lia@x', 'edu@x', 'rita@x'] })).toEqual(['edu@x', 'rita@x']);
    expect(avisosDaConversa({ autor: 'lia@x', citadas: [] })).toEqual([]);
  });
});
