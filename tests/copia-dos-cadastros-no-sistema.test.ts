// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';

/* A fila de reenvio da cópia dos cadastros no Sistema da Configuração (#432): em dia, esperando o Teable ou presa; só
   a presa acende o Sistema. */
describe('a cópia dos cadastros no Sistema (#432)', () => {
  it('o resumo diz quantas esperam; só a presa acende o Sistema', async () => {
    const { errosDoSistema, resumoDaCopia } = await import('../src/ui/SistemaDaConfiguracao');
    expect(resumoDaCopia({ pendentes: 0, presa: false, desde: null, erro: '' })).toEqual({ cor: 'ok', texto: 'em dia' });
    expect(resumoDaCopia({ pendentes: 2, presa: false, desde: '2026-12-02T12:00:00.000Z', erro: '' })).toEqual({ cor: 'tem', texto: '2 mudanças esperando o Teable' });
    expect(resumoDaCopia({ pendentes: 1, presa: true, desde: '2026-12-02T12:00:00.000Z', erro: 'fora do ar' })).toEqual({ cor: 'falta', texto: 'presa · 1 mudança sem ir ao Teable' });
    const base = { conexoes: { quadro: 'q', avisos: [] } } as never as Parameters<typeof errosDoSistema>[0];
    expect(errosDoSistema({ ...base, copiaDosCadastros: { pendentes: 3, presa: false, desde: null, erro: '' } })).toEqual([]);
    expect(errosDoSistema({ ...base, copiaDosCadastros: { pendentes: 3, presa: true, desde: null, erro: 'fora do ar' } })).toEqual(['a cópia dos cadastros para o Teable está presa']);
  });
});
