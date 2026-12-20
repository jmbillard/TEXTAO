import { describe, expect, it } from 'vitest';
import { comoDuracao, duracaoDaChamada, duracaoNoTexto, seloDaChamada, folgaDoTempo, lerDuracao, seloNoTexto, tempoDaChamada } from '../src/modelo/tempoDaChamada';
import { contagemDoTexto } from '../src/modelo/trecho';
import type { NoJSON } from '../src/modelo/tipos';

/* O tempo da chamada num número só (#460, D1a): a locução e as falas das sonoras, no ritmo médio; a régua mostra as
   partes. A duração se escreve como no roteiro e aceita qualquer valor. */

const txt = (texto: string, marks?: NoJSON['marks']): NoJSON => ({ type: 'text', text: texto, ...(marks ? { marks } : {}) });
const par = (tipo: string, ...content: NoJSON[]): NoJSON => ({ type: 'paragraph', attrs: { tipo, confirmado: true }, content });
const doc = (...content: NoJSON[]): NoJSON => ({ type: 'doc', content });
const arte = (texto: string, id: string) => txt(texto, [{ type: 'arte', attrs: { id, subtipo: '' } }]);

// 13 palavras a 2,6 por segundo = 5''; a fala da sonora, 9 palavras a 3 por segundo = 3''
const LOCUCAO = 'QUANDO A GENTE PISA EM UM AEROPORTO JÁ TÁ NA MIRA DE UMA';
const SONORA = '03:00 Valdecy: Nosso banco de dados hoje aqui possui mais registros.';

describe('o tempo da chamada (#460)', () => {
  it('soma a locução e as falas das sonoras num número só, o mesmo do rodapé', () => {
    const d = doc(par('locucao', txt(LOCUCAO)), par('edicao', txt('00:02 Cenas de aeroporto')), par('sonora', txt(SONORA)));
    const t = tempoDaChamada(d);
    expect(t.segundos).toBe(contagemDoTexto(d).segundos);
    expect(t.locucao + t.sonoras + t.edicao).toBe(t.segundos);
    expect(t.locucao).toBe(5);
    expect(t.falas.map((f) => f.sonora)).toEqual([false, true]);
  });

  it('cada fala começa onde a anterior acabou e guarda o trecho de onde veio', () => {
    const t = tempoDaChamada(doc(par('locucao', txt(LOCUCAO)), par('edicao', txt('Cenas')), par('locucao', txt('A CAPITAL.'))));
    expect(t.falas).toHaveLength(2);
    expect(t.falas[0]).toMatchObject({ trecho: 0, ini: 0 });
    expect(t.falas[1].trecho).toBe(2);
    expect(t.falas[1].ini).toBeCloseTo(t.falas[0].seg);
  });

  it('P30 (teste de uso, 19/12/2026): o total se arredonda uma vez só, e cada parte por si: a que ninguém mexeu não muda', () => {
    // 7,4'' de locução e 21,4'' de sonora: o total é 29 (28,8), e as partes, 7 e 21
    const loc = Array.from({ length: 19 }, () => 'PALAVRA').join(' ');
    const fala = Array.from({ length: 64 }, () => 'fala').join(' ');
    const t = tempoDaChamada(doc(par('locucao', txt(loc)), par('sonora', txt(`Fulano: ${fala}`))));
    expect(t.segundos).toBe(29);
    expect([t.locucao, t.sonoras]).toEqual([7, 21]);
    // a locução cresce um pouco: as sonoras ficam com o mesmo valor (antes, eram o total menos a locução e mudavam)
    const t2 = tempoDaChamada(doc(par('locucao', txt(`${loc} MAIS`)), par('sonora', txt(`Fulano: ${fala}`))));
    expect(t2.sonoras).toBe(21);
  });

  it('P30: a imagem da edição conta pelo TC; na linha com áudio, vale o mais longo dos dois', () => {
    // a edição sozinha: 5''
    expect(tempoDaChamada(doc(par('edicao', txt('Fogo, 00:00:01:00 a 00:00:06:00, em \\\\sv\\a.mp4')))).segundos).toBe(5);
    // 5'' de locução ao lado de 3'' de imagem: 5''; ao lado de 9'' de imagem: 9'' (os 4'' que passam são da edição)
    const curta = tempoDaChamada(doc(par('edicao', txt('00:00:10:00 a 00:00:13:00')), par('locucao', txt(LOCUCAO))));
    expect([curta.segundos, curta.edicao]).toEqual([5, 0]);
    const longa = tempoDaChamada(doc(par('edicao', txt('00:00:10:00 a 00:00:19:00')), par('locucao', txt(LOCUCAO))));
    expect([longa.segundos, longa.locucao, longa.edicao]).toEqual([9, 5, 4]);
    expect(longa.falas.map((f) => [f.edicao ?? false, f.trecho])).toEqual([[false, 1], [true, 0]]);
    // o TC solto (sem o fim) não é duração
    expect(tempoDaChamada(doc(par('edicao', txt('00:02 Cenas de aeroporto')))).segundos).toBe(0);
  });

  it('as artes viram pinos com o número da lista das artes, e o TC da sonora, um pino do relógio', () => {
    const d = doc(par('arte', txt('GC: CAPITAL')), par('locucao', txt('A '), arte('CAPITAL', 'a1'), txt(' CHEGA.')), par('arte', txt('GC: capital')), par('sonora', txt(SONORA)));
    const t = tempoDaChamada(d);
    const artes = t.pinos.filter((p) => p.tipo === 'arte');
    expect(artes.map((p) => [p.trecho, p.n])).toEqual([
      [0, 1],
      [1, 2],
      [2, 1],
    ]);
    // o trecho de arte cai onde a fala de cima acabou; o sublinhado, no meio da fala
    expect(artes[0].t).toBe(0);
    expect(artes[1].t).toBeCloseTo(t.falas[0].seg / 2);
    const tcs = t.pinos.filter((p) => p.tipo === 'tc');
    expect(tcs).toHaveLength(1);
    expect(tcs[0]).toMatchObject({ trecho: 3, titulo: 'TC 03:00' });
    expect(tcs[0].t).toBeCloseTo(t.falas[1].ini);
  });

  it('a folha vazia dá zero', () => {
    expect(tempoDaChamada(doc(par('texto')))).toMatchObject({ segundos: 0, locucao: 0, sonoras: 0, falas: [], pinos: [] });
  });
});

describe('a folga contra a duração', () => {
  it('diz quanto sobra ou quanto passou', () => {
    expect(folgaDoTempo(29, 30)).toEqual({ passou: false, texto: "sobra 1''" });
    expect(folgaDoTempo(25, 30)).toEqual({ passou: false, texto: "sobram 5''" });
    expect(folgaDoTempo(30, 30)).toEqual({ passou: false, texto: 'na medida' });
    expect(folgaDoTempo(34, 30)).toEqual({ passou: true, texto: "passou 4''" });
    expect(folgaDoTempo(75, 60)).toEqual({ passou: true, texto: "passou 15''" });
  });
});

describe('a duração como no roteiro', () => {
  it('se escreve em aspas: 37\'\', 1\'15\'\', 1\'', () => {
    expect(comoDuracao(37)).toBe("37''");
    expect(comoDuracao(75)).toBe("1'15''");
    expect(comoDuracao(60)).toBe("1'");
    expect(comoDuracao(125)).toBe("2'05''");
  });

  it('lê como se fala', () => {
    expect(lerDuracao("37''")?.seg).toBe(37);
    expect(lerDuracao('37')?.seg).toBe(37);
    expect(lerDuracao('45 seg')?.seg).toBe(45);
    expect(lerDuracao('90s')?.seg).toBe(90);
    expect(lerDuracao("1'15''")?.seg).toBe(75);
    expect(lerDuracao('1 min 30')?.seg).toBe(90);
    expect(lerDuracao('1min e meio')?.seg).toBe(90);
    expect(lerDuracao('meio minuto')?.seg).toBe(30);
    expect(lerDuracao('2 min')?.seg).toBe(120);
    expect(lerDuracao('quarenta')).toBeNull();
    expect(lerDuracao('')).toBeNull();
  });
});

describe('o que o texto traz', () => {
  it('a duração do "FECHAR COM" é palpite', () => {
    expect(duracaoNoTexto(doc(par('producao', txt("FECHAR COM 30''")), par('locucao', txt('OI.'))))).toBe(30);
    expect(duracaoNoTexto(doc(par('producao', txt('Fechar com 1 min')))) ).toBe(60);
    expect(duracaoNoTexto(doc(par('locucao', txt('AOS 30 ANOS, ELE VOLTA.'))))).toBeNull();
  });

  it('o selo da classificação só quando o texto traz', () => {
    expect(seloNoTexto(doc(par('producao', txt('A12'))))).toBe('A12');
    expect(seloNoTexto(doc(par('producao', txt('Classificação indicativa: livre'))))).toBe('Livre');
    expect(seloNoTexto(doc(par('producao', txt('Selo: 16'))))).toBe('A16');
    expect(seloNoTexto(doc(par('producao', txt('Verifique a classificação indicativa'))))).toBe('Verifique a classificação indicativa');
    expect(seloNoTexto(doc(par('locucao', txt('ELE TEM 12 ANOS.'))))).toBe('');
  });
});

describe('a duração e o selo da claquete da escrita', () => {
  const comFechar = doc(par('producao', txt("FECHAR COM 30''")));
  it('a duração escolhida vale; sem ela, o palpite do texto, com o "?"', () => {
    expect(duracaoDaChamada(45, comFechar)).toEqual({ seg: 45, palpite: false });
    expect(duracaoDaChamada(null, comFechar)).toEqual({ seg: 30, palpite: true });
    expect(duracaoDaChamada(null, doc(par('texto')))).toBeNull();
  });
  it('o selo escolhido vale; o "Com selo" e o "Sem selo" da importação não são selo', () => {
    expect(seloDaChamada('A14', comFechar)).toBe('A14');
    expect(seloDaChamada('Com selo', doc(par('producao', txt('A12'))))).toBe('A12');
    expect(seloDaChamada('Sem selo', comFechar)).toBe('');
  });
});
