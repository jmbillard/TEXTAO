import { describe, expect, it } from 'vitest';
import { chaveDaClaquete, chaveDaClaqueteNoPadrao, claqueteComBarra, claqueteDoArquivo, dataDaClaquete, jaFoiExibida, lerDataDaClaquete, lerOArquivo, periodoDaClaquete, sugestoesDaData } from '../src/modelo/vocabularios';
import { chaveSemAsVersoes } from '../src/modelo/versoesDoRoteiro';
import { exportar, pendencias } from '../src/modelo/exportar';
import { interpretar } from '../src/importar/interpretar';

/* #342: a data do nome do arquivo que entra na Fila é lida pelo contexto. Quando os números permitem mais de uma
   leitura de dia e mês, vale a que cai mais perto de hoje, numa janela de alguns dias atrás até uns 3 meses à frente;
   o número que sobra é a versão do roteiro. Sem leitura na janela, a data fica vazia, para quem revisa confirmar. O
   período ("26_12 a 10_1") fica inteiro, e o começo vale para ordenar e cruzar. Nomes fictícios. */

const DEZEMBRO = '2026-12-01';
const MARCO = '2027-03-10';
const ler = (arquivo: string, hoje: string) => lerOArquivo(arquivo, [], hoje);

describe('a leitura mais perto de hoje (hoje em dezembro)', () => {
  it('"26_12_2" é 26/12, versão 2', () => {
    expect(ler('Show_26_12_2.docx', DEZEMBRO)).toEqual({ claquete: 'SHOW 26/12-2', de: '2026-12-26', ate: '', aConfirmar: false });
  });

  it('"CCXP_26_3_12" é 3/12 (o 26/3 cai longe demais)', () => {
    expect(ler('CCXP_26_3_12.docx', DEZEMBRO)).toEqual({ claquete: 'CCXP 26 3/12', de: '2026-12-03', ate: '', aConfirmar: false });
  });

  it('"5_12_2" é 5/12, versão 2 (o 12/2 também cabe na janela, mas cai mais longe)', () => {
    expect(ler('Show_5_12_2.docx', DEZEMBRO)).toEqual({ claquete: 'SHOW 5/12-2', de: '2026-12-05', ate: '', aConfirmar: false });
  });

  it('"26_12 a 10_1" é o período de 26/12 a 10/1, que vira o ano', () => {
    expect(ler('Show_26_12_a_10_1.docx', DEZEMBRO)).toEqual({ claquete: 'SHOW 26/12 A 10/1', de: '2026-12-26', ate: '2027-01-10', aConfirmar: false });
  });

  it('"26-12 a 10-1", "26_12 até 10_1" e "26_12-10_1" também são o período', () => {
    expect(ler('Show_26-12_a_10-1.docx', DEZEMBRO)).toMatchObject({ claquete: 'SHOW 26/12 A 10/1', de: '2026-12-26', ate: '2027-01-10' });
    expect(ler('Show 26-12 a 10-1.docx', DEZEMBRO)).toMatchObject({ claquete: 'SHOW 26/12 A 10/1', de: '2026-12-26', ate: '2027-01-10' });
    expect(ler('Show_26_12_até_10_1.docx', DEZEMBRO)).toMatchObject({ claquete: 'SHOW 26/12 ATÉ 10/1', de: '2026-12-26', ate: '2027-01-10' });
    expect(ler('Show_26_12-10_1.docx', DEZEMBRO)).toMatchObject({ claquete: 'SHOW 26/12-10/1', de: '2026-12-26', ate: '2027-01-10' });
  });

  it('sem leitura na janela, a data fica vazia, para confirmar', () => {
    expect(ler('Show_5_6.docx', DEZEMBRO)).toEqual({ claquete: 'SHOW 5 6', de: '', ate: '', aConfirmar: true });
  });

  it('o ano no nome não vira data nem versão', () => {
    expect(ler('Show_5_12_2026.docx', DEZEMBRO)).toEqual({ claquete: 'SHOW 5/12 2026', de: '2026-12-05', ate: '', aConfirmar: false });
    expect(ler('CCXP_2026_VT2_3_12.docx', DEZEMBRO)).toEqual({ claquete: 'CCXP 2026 VT2 3/12', de: '2026-12-03', ate: '', aConfirmar: false });
  });

  it('o nome sem números não pede confirmação', () => {
    expect(ler('Vem_Ai.docx', DEZEMBRO)).toEqual({ claquete: 'VEM AI', de: '', ate: '', aConfirmar: false });
  });
});

describe('a mesma leitura com hoje em março', () => {
  it('"CCXP_26_3_12" é 26/3, versão 12', () => {
    expect(ler('CCXP_26_3_12.docx', MARCO)).toEqual({ claquete: 'CCXP 26/3-12', de: '2027-03-26', ate: '', aConfirmar: false });
  });

  it('"26_12_2" e "5_12_2" não têm leitura na janela: a confirmar', () => {
    expect(ler('Show_26_12_2.docx', MARCO)).toEqual({ claquete: 'SHOW 26 12 2', de: '', ate: '', aConfirmar: true });
    expect(ler('Show_5_12_2.docx', MARCO)).toEqual({ claquete: 'SHOW 5 12 2', de: '', ate: '', aConfirmar: true });
  });

  it('o período de dezembro a janeiro já passou: a confirmar', () => {
    expect(ler('Show_26_12_a_10_1.docx', MARCO)).toMatchObject({ de: '', ate: '', aConfirmar: true });
    expect(ler('Show_26-12_a_10-1.docx', MARCO)).toMatchObject({ de: '', ate: '', aConfirmar: true });
  });

  it('o 5/6 já cabe na janela; com o ano no nome, o 5/12 não', () => {
    expect(ler('Show_5_6.docx', MARCO)).toMatchObject({ claquete: 'SHOW 5/6', de: '2027-06-05', aConfirmar: false });
    expect(ler('Show_5_12_2026.docx', MARCO)).toMatchObject({ de: '', aConfirmar: true });
  });

  it('o "hoje" de fábrica é o relógio de Brasília: o mesmo resultado sem passar o dia', () => {
    const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
    expect(claqueteDoArquivo('CCXP_26_3_12.docx')).toBe(claqueteDoArquivo('CCXP_26_3_12.docx', [], hoje));
  });
});

describe('o período na claquete', () => {
  it('a claquete com barra é lida de novo como o mesmo período; vale o começo', () => {
    expect(lerDataDaClaquete('SHOW 26/12 A 10/1')).toMatchObject({ dia: 26, mes: 12, ate: { dia: 10, mes: 1 } });
    expect(dataDaClaquete('SHOW 26/12 A 10/1', new Date('2026-12-01T12:00:00Z'))).toBe('2026-12-26');
    expect(periodoDaClaquete('SHOW 26/12 A 10/1', '2026-12-26')).toEqual({ de: '2026-12-26', ate: '2027-01-10' });
    expect(periodoDaClaquete('SHOW 26/12-10/1', '2026-12-26')).toEqual({ de: '2026-12-26', ate: '2027-01-10' });
    // a exibição trocada à mão: o período não é mais dela
    expect(periodoDaClaquete('SHOW 26/12 A 10/1', '2026-12-27')).toBeNull();
    expect(periodoDaClaquete('SHOW 26/12', '2026-12-26')).toBeNull();
  });

  it('a claquete digitada com traço ganha as duas barras', () => {
    expect(claqueteComBarra('SHOW 26-12 a 10-1')).toBe('SHOW 26/12 a 10/1');
  });

  it('o período só foi exibido depois do último dia', () => {
    expect(jaFoiExibida('SHOW 26/12 A 10/1', new Date('2027-01-05T15:00:00Z'))).toBe(false);
    expect(jaFoiExibida('SHOW 26/12 A 10/1', new Date('2027-01-11T15:00:00Z'))).toBe(true);
  });

  it('as chaves dos cruzamentos não dependem da leitura', () => {
    for (const [a, b] of [['CCXP 26 3/12', 'CCXP 26/3-12'], ['SHOW 26/12 A 10/1', 'SHOW 26-12 A 10-1']]) {
      expect(chaveDaClaquete(a)).toBe(chaveDaClaquete(b));
      expect(chaveDaClaqueteNoPadrao(a)).toBe(chaveDaClaqueteNoPadrao(b));
      expect(chaveSemAsVersoes(a, [])).toBe(chaveSemAsVersoes(b, []));
    }
  });
});

describe('a entrada na Fila', () => {
  const importar = (arquivo: string, hoje: string) => interpretar({ arquivo, formato: 'docx', autor: '', blocos: [{ tipo: 'p', par: [{ t: 'TEXTO DA CHAMADA' }] }] }, { hoje });

  it('a data de exibição é a leitura pelo contexto, e o período fica inteiro na claquete', () => {
    expect(importar('CCXP_26_3_12.docx', DEZEMBRO).meta).toMatchObject({ claquete: 'CCXP 26 3/12', dataExibicao: '2026-12-03' });
    expect(importar('CCXP_26_3_12.docx', MARCO).meta).toMatchObject({ claquete: 'CCXP 26/3-12', dataExibicao: '2027-03-26' });
    const periodo = importar('Show_26_12_a_10_1.docx', DEZEMBRO).meta;
    expect(periodo).toMatchObject({ claquete: 'SHOW 26/12 A 10/1', dataExibicao: '2026-12-26' });
    expect(periodoDaClaquete(periodo.claquete, periodo.dataExibicao)).toEqual({ de: '2026-12-26', ate: '2027-01-10' });
  });

  it('sem leitura na janela: a data vazia e a pendência "Confirme a data", que some quando quem revisa escolhe o dia', () => {
    const imp = importar('Show_26_12_2.docx', MARCO);
    expect(imp.meta).toMatchObject({ dataExibicao: '', dataAConfirmar: true });
    const roteiro = { id: 'r', meta: imp.meta, doc: { type: 'doc', content: [] }, revisao: 1, criadoEm: '', atualizadoEm: '' };
    expect(pendencias(exportar(roteiro as never))).toContain('Confirme a data');
    expect(pendencias(exportar(roteiro as never))).not.toContain('Sem data');
    const confirmado = { ...roteiro, meta: { ...imp.meta, dataExibicao: '2027-03-26' } };
    expect(pendencias(exportar(confirmado as never))).not.toContain('Confirme a data');
  });
});

describe('#346: o período que cruza a janela', () => {
  it('vale se qualquer parte dele cruza a janela, e não só pelo começo: "20_11 a 20_12" em 1/12', () => {
    expect(ler('Show_20_11_a_20_12.docx', DEZEMBRO)).toEqual({ claquete: 'SHOW 20/11 A 20/12', de: '2026-11-20', ate: '2026-12-20', aConfirmar: false });
  });

  it('o período que termina antes da janela continua a confirmar', () => {
    expect(ler('Show_1_10_a_20_11.docx', DEZEMBRO)).toMatchObject({ de: '', ate: '', aConfirmar: true });
  });

  it('o período do mesmo mês também vale pela parte que cruza a janela, e tem o fim', () => {
    expect(ler('Show_10_a_28_11.docx', DEZEMBRO)).toEqual({ claquete: 'SHOW 10 A 28/11', de: '2026-11-10', ate: '2026-11-28', aConfirmar: false });
    expect(ler('Show_8_a_20_12.docx', DEZEMBRO)).toEqual({ claquete: 'SHOW 8 A 20/12', de: '2026-12-08', ate: '2026-12-20', aConfirmar: false });
  });
});

describe('#346: o período do mesmo mês', () => {
  it('"8 A 20/9" é o período de 8/9 a 20/9 quando a exibição é o começo', () => {
    expect(periodoDaClaquete('SHOW 8 A 20/9', '2026-09-08')).toEqual({ de: '2026-09-08', ate: '2026-09-20' });
    expect(periodoDaClaquete('SHOW 8 A 20/9-2', '2026-09-08')).toEqual({ de: '2026-09-08', ate: '2026-09-20' });
    expect(periodoDaClaquete('SHOW 8 A 20/9', '2026-09-09')).toBeNull();
  });
});

describe('#346: as sugestões de leitura da data a confirmar', () => {
  it('as leituras possíveis, na ordem do nome, no primeiro ano que não ficou para trás', () => {
    expect(sugestoesDaData('SHOW 26 12 2', [], MARCO)).toEqual([
      { rotulo: '26/12', iso: '2027-12-26' },
      { rotulo: '12/2', iso: '2028-02-12' },
    ]);
    expect(sugestoesDaData('SHOW 5 6', [], DEZEMBRO)).toEqual([{ rotulo: '5/6', iso: '2027-06-05' }]);
  });

  it('a data que não fica a confirmar não tem sugestão', () => {
    expect(sugestoesDaData('SHOW 26/12-2', [], DEZEMBRO)).toEqual([]);
    expect(sugestoesDaData('VEM AI', [], DEZEMBRO)).toEqual([]);
  });
});
