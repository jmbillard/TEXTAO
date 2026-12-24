// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';

/* A fila de reenvio da cópia dos cadastros no Sistema da Configuração (#432): em dia, esperando o Teable ou presa; só
   a presa acende o Sistema. */
const SEM_RECUSA = { recusados: [], esperandoRecusados: 0 };

describe('a cópia dos cadastros no Sistema (#432)', () => {
  it('o resumo diz quantas esperam; só a presa acende o Sistema', async () => {
    const { errosDoSistema, resumoDaCopia } = await import('../src/ui/SistemaDaConfiguracao');
    expect(resumoDaCopia({ pendentes: 0, presa: false, desde: null, erro: '', ...SEM_RECUSA })).toEqual({ cor: 'ok', texto: 'em dia' });
    expect(resumoDaCopia({ pendentes: 2, presa: false, desde: '2026-12-02T12:00:00.000Z', erro: '', ...SEM_RECUSA })).toEqual({ cor: 'tem', texto: '2 mudanças esperando o Teable' });
    expect(resumoDaCopia({ pendentes: 1, presa: true, desde: '2026-12-02T12:00:00.000Z', erro: 'fora do ar', ...SEM_RECUSA })).toEqual({ cor: 'falta', texto: 'presa · 1 mudança sem ir ao Teable' });
    const base = { conexoes: { quadro: 'q', avisos: [] } } as never as Parameters<typeof errosDoSistema>[0];
    expect(errosDoSistema({ ...base, copiaDosCadastros: { pendentes: 3, presa: false, desde: null, erro: '', ...SEM_RECUSA } })).toEqual([]);
    expect(errosDoSistema({ ...base, copiaDosCadastros: { pendentes: 3, presa: true, desde: null, erro: 'fora do ar', ...SEM_RECUSA } })).toEqual(['a cópia dos cadastros para o Teable está presa']);
  });

  it('a recusada não se confunde com a que espera o Teable, e acende o Sistema', async () => {
    const { errosDoSistema, resumoDaCopia } = await import('../src/ui/SistemaDaConfiguracao');
    const recusado = { item: 'a key SHOW, da atração Show Inventado', motivo: 'já existe', desde: '2026-12-02T12:00:00.000Z' };
    const c = { pendentes: 1, presa: false, desde: null, erro: '', recusados: [recusado], esperandoRecusados: 0 };
    expect(resumoDaCopia(c)).toEqual({ cor: 'falta', texto: '1 recusada pelo Teable' });
    expect(resumoDaCopia({ ...c, pendentes: 4, esperandoRecusados: 2 })).toEqual({ cor: 'falta', texto: '1 mudança esperando o Teable · 1 recusada pelo Teable · 2 esperando a recusada' });
    expect(resumoDaCopia({ ...c, pendentes: 5, presa: true, recusados: [recusado, recusado] })).toEqual({ cor: 'falta', texto: 'presa · 3 mudanças sem ir ao Teable · 2 recusadas pelo Teable' });
    const base = { conexoes: { quadro: 'q', avisos: [] } } as never as Parameters<typeof errosDoSistema>[0];
    expect(errosDoSistema({ ...base, copiaDosCadastros: c })).toEqual(['o Teable recusou 1 cadastro']);
  });
});
