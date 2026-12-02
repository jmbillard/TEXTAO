import { describe, expect, it } from 'vitest';
import { claqueteComBarra, dataDaClaquete, jaFoiExibida, lerDataDaClaquete, lerOArquivo, periodoDaClaquete } from '../src/modelo/vocabularios';
import { textoDaExibicao } from '../src/ui/util';
import { interpretar } from '../src/importar/interpretar';

/* #405: a data "5 E 6/12" (o fim de semana, "FDS") é o período de 5/12 a 6/12, como o "26_12 a 10_1": a data da
   claquete é o começo. Com mais dias ("5, 6 E 7/12"), do primeiro ao último. Nomes fictícios. */

const DEZEMBRO = '2026-12-01';
const CLAQUETE = 'FDS(ESPORTE)5 E 6/12';

describe('#405: "5 E 6/12" é o período a partir do começo', () => {
  it('"FDS(ESPORTE)5 E 6/12" é o período de 5/12 a 6/12, com a data 5/12', () => {
    expect(lerDataDaClaquete(CLAQUETE)).toMatchObject({ dia: 5, mes: 12, comBarra: '5 E 6/12' });
    expect(dataDaClaquete(CLAQUETE, new Date('2026-12-01T12:00:00Z'))).toBe('2026-12-05');
    expect(periodoDaClaquete(CLAQUETE, '2026-12-05')).toEqual({ de: '2026-12-05', ate: '2026-12-06' });
    expect(textoDaExibicao(CLAQUETE, '2026-12-05', 'ate')).toBe('até 6/12');
  });

  it('com ou sem espaços, em maiúsculas ou minúsculas', () => {
    for (const data of ['5 E 6/12', '5e6/12', '5 e 6/12', '5E 6/12', '5 e6/12']) {
      const claquete = `FDS(ESPORTE)${data}`;
      expect(lerDataDaClaquete(claquete), data).toMatchObject({ dia: 5, mes: 12 });
      expect(periodoDaClaquete(claquete, '2026-12-05'), data).toEqual({ de: '2026-12-05', ate: '2026-12-06' });
    }
  });

  it('com mais de dois dias, do primeiro ao último', () => {
    for (const data of ['5, 6 E 7/12', '5,6 e 7/12', '5 , 6 E 7/12']) {
      const claquete = `FDS(ESPORTE)${data}`;
      expect(lerDataDaClaquete(claquete), data).toMatchObject({ dia: 5, mes: 12, comBarra: '5, 6 E 7/12' });
      expect(periodoDaClaquete(claquete, '2026-12-05'), data).toEqual({ de: '2026-12-05', ate: '2026-12-07' });
    }
  });

  it('a versão depois da data continua a versão', () => {
    expect(lerDataDaClaquete('FDS(ESPORTE)5 E 6/12-2')).toMatchObject({ dia: 5, mes: 12, comBarra: '5 E 6/12-2' });
    expect(periodoDaClaquete('FDS(ESPORTE)5 E 6/12-2', '2026-12-05')).toEqual({ de: '2026-12-05', ate: '2026-12-06' });
  });

  it('o período só foi exibido depois do último dia', () => {
    expect(jaFoiExibida(CLAQUETE, new Date('2026-12-06T15:00:00Z'))).toBe(false);
    expect(jaFoiExibida(CLAQUETE, new Date('2026-12-07T15:00:00Z'))).toBe(true);
  });

  it('a claquete digitada com traço ganha a barra', () => {
    expect(claqueteComBarra('FDS(ESPORTE)5 E 6-12')).toBe('FDS(ESPORTE)5 E 6/12');
  });

  it('os formatos antigos não mudam', () => {
    expect(lerDataDaClaquete('FDS(ESPORTE)5/12')).toMatchObject({ dia: 5, mes: 12, comBarra: '5/12' });
    expect(periodoDaClaquete('FDS(ESPORTE)5/12', '2026-12-05')).toBeNull();
    expect(lerDataDaClaquete('FDS(ESPORTE)5 A 6/12')).toMatchObject({ dia: 5, mes: 12, comBarra: '5 A 6/12' });
    expect(periodoDaClaquete('FDS(ESPORTE)5 A 6/12', '2026-12-05')).toEqual({ de: '2026-12-05', ate: '2026-12-06' });
    // o número colado na letra, sem espaço no "E", não abre o período: "CAP2E3/12" continua 3/12
    expect(lerDataDaClaquete('CAP2E3/12')).toMatchObject({ dia: 3, mes: 12, comBarra: '3/12' });
  });
});

describe('#405: no nome do arquivo e na entrada na Fila', () => {
  it('"FDS(ESPORTE)5_E_6_12" é o período de 5/12 a 6/12, no ano mais perto de hoje', () => {
    expect(lerOArquivo('FDS(ESPORTE)5_E_6_12.docx', [], DEZEMBRO)).toEqual({ claquete: 'FDS(ESPORTE)5 E 6/12', de: '2026-12-05', ate: '2026-12-06', aConfirmar: false });
    expect(lerOArquivo('Fds_(Esporte)_5e6_12_2.docx', [], DEZEMBRO)).toMatchObject({ claquete: 'FDS(ESPORTE)5 E 6/12-2', de: '2026-12-05', ate: '2026-12-06' });
  });

  it('a Fila põe a claquete no dia 5, com o período inteiro', () => {
    const imp = interpretar({ arquivo: 'FDS(ESPORTE)5_E_6_12.docx', formato: 'docx', autor: '', blocos: [{ tipo: 'p', par: [{ t: 'TEXTO DA CHAMADA' }] }] }, { hoje: DEZEMBRO });
    expect(imp.meta).toMatchObject({ claquete: 'FDS(ESPORTE)5 E 6/12', dataExibicao: '2026-12-05' });
    expect(textoDaExibicao(imp.meta.claquete, imp.meta.dataExibicao, 'ate')).toBe('até 6/12');
  });
});
