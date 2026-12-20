import { describe, expect, it } from 'vitest';
import { fraseDosPalpites, resumoDoMandar, rotuloDoMandar, textoCorrido } from '../src/modelo/resumoDoMandar';
import type { NoJSON } from '../src/modelo/tipos';

/* O balão "Falta para mandar" do Mandar para aprovar (#460): o que barra (os 7 campos da claquete e as artes sem tipo,
   P2 do teste de uso), o que só avisa (o tempo
   que passou, o texto igual ao de onde veio, os comentários abertos) e os palpites, que vão com o "Confirmar todos". */

const IDS = ['titulo', 'atracao', 'exibicao', 'praca', 'redator', 'duracao', 'classificacao'] as const;
const campos = (...faltam: string[]) => IDS.map((id) => ({ id, feito: !faltam.includes(id) }));
const pronto = { campos: campos(), segundos: 29, duracao: { seg: 30, palpite: false }, comentariosAbertos: 0, tiposEmPalpite: 0, igualA: null };

describe('o resumo do Mandar', () => {
  it('nada falta: pode mandar, "Pronto para mandar · nada falta"', () => {
    const r = resumoDoMandar(pronto);
    expect(r).toMatchObject({ pode: true, barra: [], avisos: [], palpites: null, titulo: 'Pronto para mandar', subtitulo: 'nada falta' });
  });

  it('cada campo vazio da claquete barra, na ordem dela: "Falta para mandar · N coisas"', () => {
    const r = resumoDoMandar({ ...pronto, campos: campos('classificacao', 'titulo', 'praca') });
    expect(r).toMatchObject({ pode: false, barra: ['titulo', 'praca', 'classificacao'], titulo: 'Falta para mandar', subtitulo: '3 coisas' });
    // P2: o redator e a exibição que a claquete conta já não passam como "nada falta"
    expect(resumoDoMandar({ ...pronto, campos: campos('redator') })).toMatchObject({ pode: false, barra: ['redator'], subtitulo: '1 coisa' });
    expect(resumoDoMandar({ ...pronto, campos: campos('exibicao') }).pode).toBe(false);
  });

  it('a arte sem tipo só avisa (Jean, 20/12: "Só avisar")', () => {
    const r = resumoDoMandar({ ...pronto, artesSemTipo: [{ texto: 'SELO NATAL', marca: 'a1' }] });
    expect(r).toMatchObject({ pode: true, barra: [], artesSemTipo: [{ texto: 'SELO NATAL', marca: 'a1' }], subtitulo: '1 aviso' });
    expect(resumoDoMandar({ ...pronto, campos: campos('redator'), artesSemTipo: [{ texto: 'SELO NATAL', marca: 'a1' }] })).toMatchObject({ pode: false, subtitulo: '1 coisa' });
  });

  it('o tempo que passou da duração, o texto igual e os comentários abertos avisam sem barrar', () => {
    const r = resumoDoMandar({ ...pronto, segundos: 34, comentariosAbertos: 2, igualA: 'VENTO(CENAS)29/11' });
    expect(r.pode).toBe(true);
    expect(r.avisos).toEqual([
      { id: 'tempo', segundos: 34, duracao: 30 },
      { id: 'igual', claquete: 'VENTO(CENAS)29/11' },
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

  it('com palpites, o botão principal confirma e manda', () => {
    expect(rotuloDoMandar(null)).toBe('Mandar para aprovar');
    expect(rotuloDoMandar({ tipos: 3, duracao: null })).toBe('Confirmar os 3 tipos e mandar');
    expect(rotuloDoMandar({ tipos: 1, duracao: null })).toBe('Confirmar o tipo e mandar');
    expect(rotuloDoMandar({ tipos: 0, duracao: 30 })).toBe('Confirmar a duração e mandar');
    expect(rotuloDoMandar({ tipos: 2, duracao: 30 })).toBe('Confirmar os palpites e mandar');
  });
});

describe('o texto corrido (o "igual ao de onde veio")', () => {
  const doc = (...linhas: string[]): NoJSON => ({ type: 'doc', content: linhas.map((t) => ({ type: 'paragraph', content: t ? [{ type: 'text', text: t }] : undefined })) });
  it('compara só o texto: os trechos vazios e os espaços das pontas não contam', () => {
    expect(textoCorrido(doc('A CAPITAL.', '', '  NO DOMINGO ANIMADO. '))).toBe(textoCorrido(doc('A CAPITAL.', 'NO DOMINGO ANIMADO.')));
    expect(textoCorrido(doc('A CAPITAL.'))).not.toBe(textoCorrido(doc('A CAPITAL!')));
  });
});
