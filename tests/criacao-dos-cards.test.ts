import { describe, expect, it } from 'vitest';
import { criacaoDosCards, rodadasEmCurso } from '../src/filmes/criacaoDosCards';
import type { EnvioDoFilme, FilmeLido, PaginaDaPrevia } from '../src/dados/armazenamento';

/* A criação dos cards da prévia: a regra pura que diz, pelo estado dos filmes, quais cards o Criar cards está criando,
   em que ordem, e quantos já saíram. Dados fictícios. */

const filme = (titulo: string, sessao: string, data: string, envio?: EnvioDoFilme, mais: Partial<FilmeLido> = {}): FilmeLido => ({
  titulo, ano: 2020, sessao, data, inedito: false, poster: null, ...(envio ? { envio } : {}), ...mais,
});
const pagina = (numero: number, filmes: FilmeLido[]): PaginaDaPrevia => ({
  numero, util: numero - 1, estado: 'lida', erro: '', filmes, sessoes: [], posteres: [], vagas: [], tamanho: null,
});
const indo = (rodada = 'r1'): EnvioDoFilme => ({ estado: 'enviando', rodada });
const foi = (rodada = 'r1', link = 'https://exemplo.com/c/1'): EnvioDoFilme => ({ estado: 'enviado', rodada, link });

describe('a criação dos cards', () => {
  it('um card por filme de sessão própria e um por semana da Sessão da Tarde, na ordem em que o servidor cria', () => {
    const paginas = [
      pagina(2, [
        filme('FILME UM', 'SUPERCINE', '05/12/2026', foi(), { poster: 0 }),
        filme('TARDE A', 'SESSÃO DA TARDE', '07/12/2026', indo()),
        filme('TARDE B', 'SESSÃO DA TARDE', '09/12/2026', indo()),
        filme('FILME DOIS', 'TELA QUENTE', '06/12/2026', indo()),
      ]),
      pagina(3, [filme('TARDE C', 'SESSÃO DA TARDE', '15/12/2026', indo())]),
    ];
    const c = criacaoDosCards(paginas, ['r1']);
    expect(c.cards.map((x) => [x.titulo, x.linha, x.estado])).toEqual([
      ['FILME UM (2020)', 'SUPERCINE · 05/12', 'criado'],
      ['FILME DOIS (2020)', 'TELA QUENTE · 06/12', 'esperando'],
      ['SESSÃO DA TARDE 07/12 A 09/12 - TÍTULOS', 'SESSÃO DA TARDE · 2 filmes', 'esperando'],
      ['SESSÃO DA TARDE 15/12 - TÍTULOS', 'SESSÃO DA TARDE · 1 filme', 'esperando'],
    ]);
    expect(c.cards[0]).toMatchObject({ capa: { numero: 2, poster: 0 }, link: 'https://exemplo.com/c/1' });
    expect([c.feitos, c.total, c.terminou]).toEqual([1, 4, false]);
  });

  it('o título é o do filme do banco, com o ano escolhido', () => {
    const f = filme('FILME LIDO', 'SUPERCINE', '05/12/2026', indo(), {
      conferencia: { marca: 'ok', filme: { id: 'recFicticio', titulo: 'Filme do Banco', ano: 1999 }, novo: false, ano: 1999, artes: { novas: [], existentes: [] } },
    });
    expect(criacaoDosCards([pagina(2, [f])], ['r1']).cards[0].titulo).toBe('Filme do Banco (1999)');
  });

  it('só os filmes das rodadas seguidas; o erro conta como feito, com o motivo', () => {
    const paginas = [
      pagina(2, [
        filme('DE ANTES', 'SUPERCINE', '01/12/2026', { estado: 'enviado', link: 'https://exemplo.com/c/0' }),
        filme('OUTRA RODADA', 'SUPERCINE', '02/12/2026', foi('r0')),
        filme('CRIADO', 'SUPERCINE', '03/12/2026', foi()),
        filme('RECUSADO', 'SUPERCINE', '04/12/2026', { estado: 'erro', rodada: 'r1', erro: 'o servidor não respondeu' }),
      ]),
    ];
    const c = criacaoDosCards(paginas, ['r1']);
    expect(c.cards.map((x) => x.titulo)).toEqual(['CRIADO (2020)', 'RECUSADO (2020)']);
    expect(c.cards[1]).toMatchObject({ estado: 'erro', erro: 'o servidor não respondeu' });
    expect([c.feitos, c.total, c.terminou, c.criados, c.comErro]).toEqual([2, 2, true, 1, 1]);
  });

  it('a semana que não precisou de card sai criada, sem link', () => {
    const c = criacaoDosCards([pagina(2, [filme('TARDE', 'SESSÃO DA TARDE', '07/12/2026', { estado: 'enviado', rodada: 'r1' })])], ['r1']);
    expect(c.cards[0]).toMatchObject({ estado: 'criado', semCard: true });
  });

  it('as rodadas em curso são as que ainda têm filme indo (a tela recarregada volta a segui-las)', () => {
    const paginas = [pagina(2, [filme('A', 'SUPERCINE', '01/12/2026', foi('r0')), filme('B', 'SUPERCINE', '02/12/2026', indo('r1')), filme('C', 'SUPERCINE', '03/12/2026', indo('r1'))])];
    expect(rodadasEmCurso(paginas)).toEqual(['r1']);
  });
});
