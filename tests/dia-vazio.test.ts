/* Montar a pauta, o dia vazio (#129; #630, A-S2 e A-F9): primeiro as opções do Repetir que trazem alguma coisa; as sem
   dado viram as notas, uma por linha (#638), com o motivo de verdade (o dia que a Pauta mostra veio da planilha, sem escala no
   PROMeiro). Datas fictícias: a semana de 7/12/2026 começa numa segunda. */
import { describe, expect, it } from 'vitest';
import { opcoesDoDiaVazio } from '../src/ui/DiaVazio';

describe('opcoesDoDiaVazio', () => {
  it('sem nada para repetir: nenhum botão do Repetir, e a nota diz o motivo de cada um', () => {
    const r = opcoesDoDiaVazio({ semanaPassada: { origem: '2026-12-01', posicoes: 0 }, ontem: { origem: '2026-12-07', posicoes: 0 }, semanaInteira: [], daPlanilha: ['2026-12-07'] });
    expect(r.usaveis).toEqual([]);
    expect(r.notas).toEqual(['nada montado em ter 1/12', 'seg 7/12 veio da planilha, sem escala no PROMeiro', 'nada para repetir na semana passada']);
  });
  it('a que traz posições vira botão, na ordem; a outra fica na nota', () => {
    const r = opcoesDoDiaVazio({ semanaPassada: { origem: '2026-12-01', posicoes: 2 }, ontem: { origem: '2026-12-07', posicoes: 0 }, semanaInteira: [{ origem: '2026-12-01', destino: '2026-12-08' }] });
    expect(r.usaveis.map((x) => x.de)).toEqual(['semana-passada', 'semana-inteira']);
    expect(r.usaveis[0]).toEqual({ de: 'semana-passada', titulo: 'A escala de ter 1/12', sub: 'o mesmo dia, na semana passada · 2 posições' });
    expect(r.notas).toEqual(['nada montado em seg 7/12']);
  });
});
