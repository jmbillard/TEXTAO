// @vitest-environment node
/* O cartão da prévia de filmes no Teams (#396), as regras sem rede: o PROMeiro passa a mandar o aviso da prévia nova que
   chegou por e-mail, no lugar do n8n, com o mesmo template do nó "Cartão da prévia" do ramo da prévia (#158): o 🎬, o
   título "Prévia de filmes" (ou "· correção"), quando chegou, o texto "Chegou a prévia de <mês>" e o botão da aba
   Filmes. Endereços e nomes inventados. */
import { describe, expect, it } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { cartaoDaPrevia, deQueEAPrevia } from '../servidor/cartao-dos-filmes.mjs';

/** Os textos do card, na ordem. */
const textos = (c: unknown): string[] => (Array.isArray(c) ? c.flatMap(textos) : c && typeof c === 'object' ? [...('text' in c ? [String((c as { text: unknown }).text)] : []), ...Object.entries(c).filter(([k]) => k !== 'text').flatMap(([, v]) => textos(v))] : []);
const LINK = 'https://promeiro.exemplo.com/#/filmes';

describe('o cartão da prévia de filmes (#396)', () => {
  it('de que é a prévia, pelo nome do arquivo, como o n8n lia', () => {
    expect(deQueEAPrevia('PRÉVIA DEZEMBRO- 2026.pdf')).toBe('Dezembro 2026');
    expect(deQueEAPrevia('PRÉVIA NATAL E ANO NOVO 2026.pdf')).toBe('Natal e Ano Novo 2026');
    expect(deQueEAPrevia('previa_janeiro_2027 (1).pdf')).toBe('Janeiro 2027');
    expect(deQueEAPrevia('PRÉVIA.pdf')).toBe('PRÉVIA.pdf');
  });

  it('a prévia nova: o 🎬, o título, quando chegou (em São Paulo), o texto e o botão da aba Filmes', () => {
    const c = cartaoDaPrevia({ nome: 'PRÉVIA DEZEMBRO 2026.pdf', correcao: false, chegouEm: '2026-11-27T12:12:00.000Z', link: LINK });
    expect(c).toMatchObject({ type: 'AdaptiveCard', version: '1.3', $schema: 'https://adaptivecards.io/schemas/adaptive-card.json' });
    expect(textos(c)).toEqual([
      '🎬',
      'Prévia de filmes',
      'chegou por e-mail em 27/11 às 09:12',
      'Chegou a prévia de Dezembro 2026 · está na aba Filmes do PROMeiro',
      `[${LINK}](${LINK})`,
      'quem abrir a prévia primeiro dispara o preparo e a leitura das páginas.',
    ]);
    expect(c.actions).toEqual([{ type: 'Action.OpenUrl', title: 'Abrir a aba Filmes', url: LINK }]);
    expect(c.body[0]).toMatchObject({ type: 'ColumnSet', style: 'emphasis' });
  });

  it('a correção diz no título e no texto; sem o endereço do PROMeiro, sem o link e sem o botão', () => {
    const c = cartaoDaPrevia({ nome: 'PRÉVIA DEZEMBRO 2026 (1).pdf', correcao: true, chegouEm: '2026-11-28T18:40:00.000Z', link: '' });
    const t = textos(c);
    expect(t.slice(1, 4)).toEqual(['Prévia de filmes · correção', 'chegou por e-mail em 28/11 às 15:40', 'Chegou uma correção da prévia de Dezembro 2026 · está na aba Filmes do PROMeiro']);
    expect(t).toHaveLength(5);
    expect(c.actions).toBeUndefined();
  });
});
