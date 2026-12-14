import { describe, expect, it } from 'vitest';
import type { FilmeLido, PaginaDaPrevia } from '../src/dados/armazenamento';
import { corrigivel, faltaNaFicha, fichaVazia, sessoesDaFicha } from '../src/filmes/ficha';

const filme = (f: Partial<FilmeLido>): FilmeLido => ({ titulo: 'KONG', ano: 2017, sessao: 'SUPERCINE', data: '05/12/2026', inedito: false, poster: 0, ...f });
const pagina = (filmes: FilmeLido[], sessoes: string[] = []) => ({ numero: 2, util: 1, estado: 'lida', erro: '', filmes, sessoes, posteres: [], vagas: [], tamanho: null }) as PaginaDaPrevia;

describe('a ficha do filme na prévia (V3/V4)', () => {
  it('as sessões da ficha: as da pergunta do filme, as lidas na página e as dos filmes dela, sem repetir e sem a vazia', () => {
    const f = filme({ sessao: '', conferencia: { marca: 'atencao', pergunta: 'sessao', filme: null, novo: false, ano: null, artes: { novas: [], existentes: [] }, sessoes: [{ sessao: 'CINEMAÇO', coluna: true }] } });
    const p = pagina([f, filme({ sessao: 'Supercine' }), filme({ sessao: 'SESSÃO DA TARDE' }), filme({ sessao: '---' })], ['SUPERCINE', 'TELA QUENTE']);
    expect(sessoesDaFicha(p, f)).toEqual(['CINEMAÇO', 'SUPERCINE', 'TELA QUENTE', 'SESSÃO DA TARDE']);
    expect(sessoesDaFicha(p)).toEqual(['SUPERCINE', 'TELA QUENTE', 'SESSÃO DA TARDE']);
  });

  it('o filme novo só vai para a página com o título, a sessão e a data', () => {
    expect(faltaNaFicha(fichaVazia())).toEqual(['título', 'sessão', 'data']);
    expect(faltaNaFicha({ ...fichaVazia(), titulo: 'LUCA', sessao: 'SUPERCINE', data: '07/12' })).toEqual([]);
  });

  it('o filme que já foi (ou está indo) para o Trello não se corrige', () => {
    expect(corrigivel(filme({}))).toBe(true);
    expect(corrigivel(filme({ envio: { estado: 'enviando', por: 'Ana', em: '' } }))).toBe(false);
    expect(corrigivel(filme({ envio: { estado: 'enviado', por: 'Ana', em: '' } }))).toBe(false);
    expect(corrigivel(filme({ envio: { estado: 'erro', erro: 'x', por: 'Ana', em: '' } }))).toBe(true);
  });
});
