import { describe, expect, it } from 'vitest';
import { fraseDosPalpites, resumoDoMandar, textoCorrido } from '../src/modelo/resumoDoMandar';
import type { NoJSON } from '../src/modelo/tipos';

/* O balão "Falta para mandar" do Mandar para aprovar (#460): o que barra (o título e a praça), o que só avisa (o tempo
   que passou, o texto igual ao de onde veio, os comentários abertos) e os palpites, que vão com o "Confirmar todos". */

const PRACAS = ['RJ', 'SP', 'G5'];
const pronto = { meta: { titulo: 'FANT(INTERPOL)6/12', praca: 'G5' }, siglas: PRACAS, segundos: 29, duracao: { seg: 30, palpite: false }, comentariosAbertos: 0, tiposEmPalpite: 0, igualA: null };

describe('o resumo do Mandar', () => {
  it('nada falta: pode mandar, "Pronto para mandar · nada falta"', () => {
    const r = resumoDoMandar(pronto);
    expect(r).toMatchObject({ pode: true, barra: [], avisos: [], palpites: null, titulo: 'Pronto para mandar', subtitulo: 'nada falta' });
  });

  it('sem o título ou sem a praça, barra: "Falta para mandar · N coisas"', () => {
    const r = resumoDoMandar({ ...pronto, meta: { titulo: '  ', praca: 'XX' } });
    expect(r).toMatchObject({ pode: false, barra: ['titulo', 'praca'], titulo: 'Falta para mandar', subtitulo: '2 coisas' });
    expect(resumoDoMandar({ ...pronto, meta: { titulo: 'X' } }).subtitulo).toBe('1 coisa');
  });

  it('o tempo que passou da duração, o texto igual e os comentários abertos avisam sem barrar', () => {
    const r = resumoDoMandar({ ...pronto, segundos: 34, comentariosAbertos: 2, igualA: 'FANT(INTERPOL)29/11' });
    expect(r.pode).toBe(true);
    expect(r.avisos).toEqual([
      { id: 'tempo', segundos: 34, duracao: 30 },
      { id: 'igual', claquete: 'FANT(INTERPOL)29/11' },
      { id: 'comentarios', n: 2 },
    ]);
    expect(r.subtitulo).toBe('3 avisos');
    // no limite, não passou; sem duração, não há o que passar
    expect(resumoDoMandar({ ...pronto, segundos: 30 }).avisos).toEqual([]);
    expect(resumoDoMandar({ ...pronto, segundos: 90, duracao: null }).avisos).toEqual([]);
  });

  it('os palpites (os tipos e a duração lida do texto) vão à parte e não barram', () => {
    const r = resumoDoMandar({ ...pronto, tiposEmPalpite: 22, duracao: { seg: 30, palpite: true } });
    expect(r).toMatchObject({ pode: true, subtitulo: 'nada falta', palpites: { tipos: 22, duracao: 30 } });
    expect(resumoDoMandar({ ...pronto, tiposEmPalpite: 3 }).palpites).toEqual({ tipos: 3, duracao: null });
    expect(fraseDosPalpites({ tipos: 22, duracao: 30 })).toBe("22 tipos do trecho e a duração 30''");
    expect(fraseDosPalpites({ tipos: 1, duracao: null })).toBe('1 tipo do trecho');
    expect(fraseDosPalpites({ tipos: 0, duracao: 75 })).toBe("a duração 1'15''");
  });
});

describe('o texto corrido (o "igual ao de onde veio")', () => {
  const doc = (...linhas: string[]): NoJSON => ({ type: 'doc', content: linhas.map((t) => ({ type: 'paragraph', content: t ? [{ type: 'text', text: t }] : undefined })) });
  it('compara só o texto: os trechos vazios e os espaços das pontas não contam', () => {
    expect(textoCorrido(doc('A INTERPOL.', '', '  NO FANTÁSTICO. '))).toBe(textoCorrido(doc('A INTERPOL.', 'NO FANTÁSTICO.')));
    expect(textoCorrido(doc('A INTERPOL.'))).not.toBe(textoCorrido(doc('A INTERPOL!')));
  });
});
