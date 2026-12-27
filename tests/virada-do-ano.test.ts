/* A virada do ano: a claquete traz só o dia e o mês, e o ano é o do dia de referência (o do registro ou, sem ele, hoje
   em Brasília), salvo a data longe dele, que vai para o ano vizinho (src/modelo/anoDaData.ts). Cada
   relógio lê todas as claquetes de 20/12 a 31/1. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { interpretar } from '../src/importar/interpretar';
import { FOLGA_DA_CLAQUETE, FOLGA_DE_MEIO_ANO, noAnoDaReferencia } from '../src/modelo/anoDaData';
import { diaDoNome } from '../src/modelo/cardsDeFilme';
import { avisosDoEnvio, propostaDaClaquete } from '../src/modelo/enviar';
import { dataDaVersao, lerVersoes } from '../src/modelo/pauta';
import { claqueteComBarra, dataDaClaquete, jaFoiExibida, lerOArquivo, periodoDaClaquete } from '../src/modelo/vocabularios';
import { exibicaoDoTitulo } from '../src/ui/claqueteDaEtapa';
import { textoDaExibicao } from '../src/ui/util';
// @ts-expect-error módulo JS sem tipos
import { diaNoAr } from '../servidor/api-das-producoes.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarFilmeDoAnexo } from '../servidor/filme-do-anexo.mjs';
// @ts-expect-error módulo JS sem tipos
import { cabecalhosDasColunas, dataDaFicha } from '../servidor/filmes.mjs';

const RELOGIOS = ['2026-12-28T12:00:00-03:00', '2026-12-31T23:59:00-03:00', '2027-01-01T00:01:00-03:00', '2027-01-01T07:00:00-03:00', '2027-01-04T12:00:00-03:00', '2027-01-15T12:00:00-03:00', '2027-01-31T12:00:00-03:00'];
const hojeDe = (t: string) => t.slice(0, 10);

/** De 20/12/2026 a 31/1/2027: [o dia, "D/M"]. */
const DIAS = Array.from({ length: 43 }, (_, i) => {
  const iso = new Date(Date.UTC(2026, 11, 20 + i, 12)).toISOString().slice(0, 10);
  return [iso, `${Number(iso.slice(8))}/${Number(iso.slice(5, 7))}`] as const;
});
/** As que uma leitura errou: "D/M → o que saiu". Vazia quando todas saem no ano certo. */
const errosDe = (ler: (dm: string) => unknown, certo: (iso: string) => unknown = (iso) => iso) =>
  DIAS.flatMap(([iso, dm]) => (ler(dm) === certo(iso) ? [] : [`${dm} → ${ler(dm)}`]));
const arquivo = (nome: string, linhas: string[]) => ({ arquivo: nome, formato: 'txt' as const, autor: '', blocos: linhas.map((t) => ({ tipo: 'p' as const, par: [{ t }] })) });

afterEach(() => vi.useRealTimers());

describe.each(RELOGIOS)('a virada do ano, no relógio de %s', (t) => {
  const hoje = hojeDe(t);
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(t));
  });

  it('a data da claquete', () => expect(errosDe((dm) => dataDaClaquete(`SESSÃO DE SÁBADO ${dm} SP`))).toEqual([]));
  it('a exibição do título e a proposta do Enviar', () => {
    expect(errosDe((dm) => exibicaoDoTitulo(`FESTA ${dm}`).dataExibicao)).toEqual([]);
    expect(errosDe((dm) => propostaDaClaquete({ meta: { titulo: `Festa ${dm}` }, doc: { type: 'doc', content: [] } }).dataExibicao)).toEqual([]);
  });
  it('o Enviar não avisa que a claquete e a exibição, no mesmo dia, são diferentes', () =>
    expect(DIAS.flatMap(([iso, dm]) => avisosDoEnvio({ claquete: `FESTA ${dm}`, programa: 'Festa', dataExibicao: iso }).filter((a) => a.id === 'data').map((a) => a.texto))).toEqual([]));
  it('o dia no ar da Produção que entrou agora, e o da que não tem a entrada', () => {
    expect(errosDe((dm) => diaNoAr(null, `Festa ${dm}`, new Date().toISOString()))).toEqual([]);
    expect(errosDe((dm) => diaNoAr(null, `Festa ${dm}`, null))).toEqual([]);
  });
  it('a data das versões sem o dia da linha', () => expect(errosDe((dm) => dataDaVersao(`Festa ${dm}`, '')?.toISOString().slice(0, 10))).toEqual([]));
  it('já foi exibida', () => expect(errosDe((dm) => jaFoiExibida(`Festa ${dm} (H)`), (iso) => iso < hoje)).toEqual([]));
  it('o dia do nome do card de filme', () => expect(errosDe((dm) => diaDoNome(`TELA QUENTE ${dm} - UM FILME`, hoje))).toEqual([]));
  it('a data escrita no roteiro importado, com e sem a data da redação', () => {
    expect(errosDe((dm) => interpretar(arquivo('chamada.txt', [`PGM: Festa ${dm}`, 'TEXTO DA CHAMADA'])).meta.dataExibicao)).toEqual([]);
    expect(errosDe((dm) => interpretar(arquivo('chamada.txt', ['28/12/2026', `PGM: Festa ${dm}`, 'TEXTO DA CHAMADA'])).meta.dataExibicao)).toEqual([]);
  });
  it('a data corrigida na prévia dos filmes', () => expect(errosDe((dm) => dataDaFicha(dm, hoje).split('/').reverse().join('-'))).toEqual([]));
  it('o filme da grade é procurado no dia certo, também na Produção sem a entrada', async () => {
    const erros: string[] = [];
    for (const [iso, dm] of DIAS)
      for (const entradaEm of [null, '2026-12-22T15:00:00.000Z']) {
        const pedidos: string[] = [];
        const producoes = { uma: () => ({ claquete: `SESSÃO DE SÁBADO ${dm} SP`, atracao: 'Sessão de Sábado', entradaEm }) };
        const trello = () => ({ exibicoesDoDia: async (dia: string) => (pedidos.push(dia), null) });
        await criarFilmeDoAnexo({ producoes, trello }).pelaGrade('p1');
        if (pedidos.join() !== iso) erros.push(`${dm} → ${pedidos.join()}`);
      }
    expect(erros).toEqual([]);
  });
});

describe('o dia de referência é o do próprio registro', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2027-08-10T12:00:00-03:00'));
  });
  it('a Produção de dezembro lida em agosto continua em dezembro do ano dela', () => expect(diaNoAr(null, 'Festa 26/12', '2026-12-20T12:00:00.000Z')).toBe('2026-12-26'));
  it('o filme da grade conta o ano de hoje, e a exibição gravada no mesmo dia vale antes', async () => {
    const diaPedido = async (hoje: string, claquete: string, exibicaoEm: string | null = null) => {
      const pedidos: string[] = [];
      const producoes = { uma: () => ({ claquete, atracao: 'Festa', entradaEm: '2026-06-20T12:00:00.000Z', criadaEm: '2026-06-20T12:00:00.000Z', exibicaoEm }) };
      const trello = () => ({ exibicoesDoDia: async (dia: string) => (pedidos.push(dia), null) });
      await criarFilmeDoAnexo({ producoes, trello }).pelaGrade('p1', new Date(`${hoje}T12:00:00-03:00`));
      return pedidos.join();
    };
    // a Produção entrou em junho: o ano não sai dela
    expect(await diaPedido('2026-12-28', 'Festa 2/1')).toBe('2027-01-02');
    expect(await diaPedido('2027-01-01', 'Festa 26/12')).toBe('2026-12-26');
    // às 23h de 26/12/2026 em Brasília, já é dia 27 em UTC
    expect(await diaPedido('2027-08-10', 'Festa 26/12', '2026-12-27T02:00:00.000Z')).toBe('2026-12-26');
    // o card mudou de dia: a gravada é do dia velho
    expect(await diaPedido('2026-12-28', 'Festa 2/1', '2026-12-26')).toBe('2027-01-02');
  });
  it('mexer no título sem trocar o dia não troca o ano da exibição gravada; o dia novo segue a regra', () => {
    expect(exibicaoDoTitulo('FESTA(PROLOGO) 26/12', new Date(), '2026-12-26')).toEqual({ dataExibicao: '2026-12-26' });
    expect(exibicaoDoTitulo('FESTA 20/8', new Date(), '2026-12-26')).toEqual({ dataExibicao: '2027-08-20' });
  });
  it('a data do card da prévia corrigida e a do alto da coluna seguem a data da página', () => {
    expect(dataDaFicha('2/1', '2026-12-28')).toBe('02/01/2027');
    expect(dataDaFicha('30/12', '2027-01-02')).toBe('30/12/2026');
    expect(dataDaFicha('30/12/2025', '2027-01-02')).toBe('30/12/2025');
    expect(dataDaFicha('31/2', '2027-01-02')).toBe('');
    expect(dataDaFicha('29/2/2027', '2027-01-02')).toBe('');
    for (const d of ['01/01/2025', '31/12/2025', '29/02/2028']) expect(dataDaFicha(d, '2027-01-02')).toBe(d);
    const posteres = [{ caixa: { x: 0, y: 100, width: 100, height: 150 } }];
    const textos = [{ str: '2/1', x: 10, top: 60, width: 30, height: 10 }];
    expect(cabecalhosDasColunas({ posteres, textos, filmes: [{ sessao: 'CORUJÃO', data: '28/12/2026' }] })[0].data).toBe('02/01/2027');
  });
});

describe('o período que passa de um mês para o outro, com o mês só no fim', () => {
  it('"28 A 3/1" e "31 E 1/1" começam em dezembro', () => {
    for (const hoje of ['2026-12-28', '2027-01-01', '2027-01-04']) {
      const em = new Date(`${hoje}T12:00:00-03:00`);
      expect(dataDaClaquete('FESTA 28 A 3/1', em), hoje).toBe('2026-12-28');
      expect(dataDaClaquete('FESTA 31 E 1/1', em), hoje).toBe('2026-12-31');
      expect(dataDaClaquete('FESTA 30, 31 E 1/1', em), hoje).toBe('2026-12-30');
    }
    expect(periodoDaClaquete('FESTA 28 A 3/1', '2026-12-28')).toEqual({ de: '2026-12-28', ate: '2027-01-03' });
    expect(textoDaExibicao('FESTA 28 A 3/1', '2026-12-28')).toBe('seg, 28/12 a dom, 03/01');
    expect(jaFoiExibida('FESTA 28 A 3/1', new Date('2027-01-03T12:00:00-03:00'))).toBe(false);
    expect(jaFoiExibida('FESTA 28 A 3/1', new Date('2027-01-04T12:00:00-03:00'))).toBe(true);
  });
  it('no nome do arquivo e com outro separador, a claquete não muda de texto', () => {
    expect(lerOArquivo('Festa_28_a_3_1.docx', [], '2026-12-27')).toMatchObject({ claquete: 'FESTA 28 A 3/1', de: '2026-12-28', ate: '2027-01-03' });
    expect(claqueteComBarra('FESTA 28 A 3-1 SP')).toBe('FESTA 28 A 3/1 SP');
  });
  it('o dia que não existe no mês de antes e o período do mesmo mês ficam como eram', () => {
    expect(dataDaClaquete('FESTA 31 A 2/12', new Date('2026-12-10T12:00:00Z'))).toBe('2026-12-31');
    expect(dataDaClaquete('FESTA 8 A 20/12', new Date('2026-12-10T12:00:00Z'))).toBe('2026-12-08');
  });
});

it('a etiqueta da versão sem o dia da linha sai do dia da semana certo', () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-01-01T07:00:00-03:00'));
  // 8/1/2027 é sexta; 8/1/2026 era quinta
  expect(lerVersoes('Festa 8/1 (N)', '').versoes[0].rotulo).toBe('nesta sex');
});

/* A regra de antes de cada lugar, escrita à parte: durante o ano, nada a até 9 meses da referência muda. */
describe('durante o ano, de 1/2 a 31/10, a regra não muda o que já valia', () => {
  const dias = (de: string, ate: string) => Math.round((Date.parse(ate) - Date.parse(de)) / 864e5);
  const doAno = (ano: number) => Array.from({ length: 366 }, (_, i) => new Date(Date.UTC(ano, 0, 1 + i)).toISOString().slice(0, 10)).filter((d) => d.startsWith(`${ano}`));
  const pares = [2026, 2027, 2028].flatMap((ano) => {
    const todos = doAno(ano);
    return todos.filter((r) => r.slice(5) >= '02-01' && r.slice(5) <= '10-31').flatMap((r) => todos.filter((d) => !d.endsWith('02-29')).map((d) => [r, d] as const));
  });
  const nomeDoDia = (d: string) => [Number(d.slice(8)), Number(d.slice(5, 7))] as const;
  const comAno = (d: string, mais: number) => `${Number(d.slice(0, 4)) + mais}${d.slice(4)}`;
  const porMeses = (r: string, d: string) => comAno(d, nomeDoDia(d)[1] - Number(r.slice(5, 7)) > 6 ? -1 : Number(r.slice(5, 7)) - nomeDoDia(d)[1] > 6 ? 1 : 0);

  it('a claquete: só muda a que ficaria a mais de 9 meses à frente, que é do ano anterior', () => {
    const mudam = pares.filter(([r, d]) => noAnoDaReferencia(...nomeDoDia(d), r, FOLGA_DA_CLAQUETE) !== (dias(r, d) <= -183 ? comAno(d, 1) : d));
    expect(mudam.filter(([r, d]) => dias(r, d) <= 274)).toEqual([]);
    expect(mudam.every(([r, d]) => noAnoDaReferencia(...nomeDoDia(d), r, FOLGA_DA_CLAQUETE) === comAno(d, -1))).toBe(true);
    expect([mudam[0], mudam.filter(([r]) => r.startsWith('2026')).at(-1)]).toEqual([['2026-02-01', '2026-11-03'], ['2026-03-31', '2026-12-31']]);
  });
  it('o roteiro importado e a prévia: até 9 meses, o ano da referência', () =>
    expect(pares.filter(([r, d]) => (noAnoDaReferencia(...nomeDoDia(d), r) === d) !== Math.abs(dias(r, d)) <= 274)).toEqual([]));
  it('o card de filme, a coluna da prévia e o "já foi exibida": os 6 meses de antes', () =>
    expect(pares.filter(([r, d]) => noAnoDaReferencia(...nomeDoDia(d), r, FOLGA_DE_MEIO_ANO) !== porMeses(r, d))).toEqual([]));
  it('os exemplos', () => {
    const em = (c: string, hoje: string) => dataDaClaquete(c, new Date(`${hoje}T12:00:00-03:00`));
    expect(em('NOVELA 5/12', '2026-05-20')).toBe('2026-12-05');
    expect(em('NOVELA 26/12', '2027-01-01')).toBe('2026-12-26');
    expect(em('NOVELA 5/1', '2026-11-20')).toBe('2027-01-05');
    expect(em('NOVELA 25/6', '2027-12-25')).toBe('2028-06-25');
  });
});
