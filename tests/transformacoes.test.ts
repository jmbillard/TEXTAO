import { describe, expect, it } from 'vitest';
import { artesPorVersao, entregasDoCard, estadoPelasVersoes, letrasDaClaquete, producaoDaLinha, versoesDoPedidoDaEdicao, versoesNaPauta } from '../src/modelo/transformacoes';
import type { Versao } from '../src/modelo/pauta';

/* As transformações (#407): uma Produção, várias versões. A claquete da Pauta mostra as letras das versões (do roteiro
   e da planilha, sem repetir), cada uma com o estado da edição (montada ou falta) e o da arte daquela versão (a arte
   que diz a versão: "…HOJE" é a H, "…AMANHÃ" é a A). A claquete só fica editada com todas as versões montadas.
   Claquetes fictícias; 27/11/2026 é uma sexta. */

const v = (codigo: string, extra: Partial<Versao> = {}): Versao => ({ codigo, rotulo: codigo, conhecida: true, ...extra });

describe('letrasDaClaquete: as versões vêm do roteiro e da planilha, sem repetir', () => {
  it('junta as duas, sem repetir, na ordem de exibição (M D P N A H)', () => {
    expect(letrasDaClaquete([v('H'), v('A')], [v('N'), v('A')])).toEqual(['N', 'A', 'H']);
  });

  it('só a planilha ou só o roteiro', () => {
    expect(letrasDaClaquete([v('A'), v('H')], [])).toEqual(['A', 'H']);
    expect(letrasDaClaquete([], [v('D')])).toEqual(['D']);
    expect(letrasDaClaquete([], [])).toEqual([]);
  });

  it('DIA é D e MÊS é M; em qualquer caixa', () => {
    expect(letrasDaClaquete([v('DIA'), v('h')], [v('MÊS')])).toEqual(['M', 'D', 'H']);
  });

  it('o MNT e o código que o PROMeiro não conhece não são versões a montar', () => {
    expect(letrasDaClaquete([v('MNT')], [])).toEqual([]);
    expect(letrasDaClaquete([v('XYZ', { conhecida: false })], [v('A')])).toEqual(['A']);
  });

  it('a lida só do dia da semana (a conferir) também entra', () => {
    expect(letrasDaClaquete([v('H')], [v('N', { aConferir: true })])).toEqual(['N', 'H']);
  });
});

describe('artesPorVersao: a arte de cada versão é a que diz a versão', () => {
  const claquete = 'Show da Tarde 27/11';
  const hoje = '2026-11-25';

  it('"…HOJE" é a H e "…AMANHÃ" é a A; a arte sem versão é a comum', () => {
    const artes = [
      { nome: 'VEJA EM EXEMPLO.COM/BBB HOJE', feita: true },
      { nome: 'VEJA EM EXEMPLO.COM/BBB AMANHÃ', feita: false },
      { nome: 'LOGO DO PROGRAMA', feita: false },
    ];
    expect(artesPorVersao(artes, claquete, hoje, 'produzindo')).toEqual({ H: { artes: 1, prontas: 1 }, A: { artes: 1, prontas: 0 }, comum: { artes: 1, prontas: 0 } });
  });

  it('nesta sexta é a N (o dia conferido pela data da claquete); duas artes da mesma versão somam', () => {
    const artes = [
      { nome: 'NESTA SEXTA, 22H', feita: true },
      { nome: 'LETTERING NESTA SEXTA', feita: false },
      { nome: 'NESTA QUARTA', feita: true },
    ];
    expect(artesPorVersao(artes, claquete, hoje, 'produzindo')).toEqual({ N: { artes: 2, prontas: 1 }, comum: { artes: 1, prontas: 1 } });
  });

  it('o card entregue ou arquivado conta tudo como pronto (#382, #395)', () => {
    const artes = [{ nome: 'AMANHÃ', feita: false }];
    expect(artesPorVersao(artes, claquete, hoje, 'entregue')).toEqual({ A: { artes: 1, prontas: 1 } });
    expect(artesPorVersao(artes, claquete, hoje, 'arquivada')).toEqual({ A: { artes: 1, prontas: 1 } });
  });

  it('sem artes, nada', () => {
    expect(artesPorVersao([], claquete, hoje, 'entrada')).toEqual({});
  });
});

describe('versoesNaPauta: cada letra com a edição e a arte', () => {
  it('montada ou falta, pela Produção; a arte pronta, a fazer ou sem arte nenhuma', () => {
    expect(versoesNaPauta(['N', 'A', 'H'], ['N'], { N: { artes: 1, prontas: 1 }, A: { artes: 2, prontas: 1 } })).toEqual([
      { letra: 'N', montada: true, arte: 'pronta' },
      { letra: 'A', montada: false, arte: 'falta' },
      { letra: 'H', montada: false, arte: null },
    ]);
  });

  it('a arte comum conta para todas as letras, junto com as da própria versão', () => {
    const artes = { H: { artes: 1, prontas: 1 }, comum: { artes: 2, prontas: 1 } };
    expect(versoesNaPauta(['A', 'H'], [], artes)).toEqual([
      { letra: 'A', montada: false, arte: 'falta' },
      { letra: 'H', montada: false, arte: 'falta' },
    ]);
    expect(versoesNaPauta(['A', 'H'], [], { H: { artes: 1, prontas: 1 }, comum: { artes: 1, prontas: 1 } })).toEqual([
      { letra: 'A', montada: false, arte: 'pronta' },
      { letra: 'H', montada: false, arte: 'pronta' },
    ]);
  });

  it('a montada que não é mais versão da claquete não aparece', () => {
    expect(versoesNaPauta(['H'], ['A', 'H'], {})).toEqual([{ letra: 'H', montada: true, arte: null }]);
  });
});

describe('estadoPelasVersoes: a claquete só fica editada com todas as versões montadas', () => {
  const com = (...montadas: boolean[]) => montadas.map((m, i) => ({ letra: (['N', 'A', 'H'] as const)[i], montada: m, arte: null }));

  it('todas montadas: editada', () => {
    expect(estadoPelasVersoes('entrada', com(true, true, true))).toEqual({ estado: 'editada', faltam: [] });
  });

  it('enquanto falta alguma: editando, com as letras que faltam', () => {
    expect(estadoPelasVersoes('entrada', com(true, false, false))).toEqual({ estado: 'editando', faltam: ['A', 'H'] });
    // a editada marcada à mão também espera as versões
    expect(estadoPelasVersoes('editada', com(true, true, false))).toEqual({ estado: 'editando', faltam: ['H'] });
  });

  it('nenhuma montada: o estado marcado, e a editada vira editando', () => {
    expect(estadoPelasVersoes('entrada', com(false, false))).toEqual({ estado: 'entrada', faltam: [] });
    expect(estadoPelasVersoes('editando', com(false, false))).toEqual({ estado: 'editando', faltam: ['N', 'A'] });
    expect(estadoPelasVersoes('editada', com(false, false))).toEqual({ estado: 'editando', faltam: ['N', 'A'] });
  });

  it('sem versões, vale o estado marcado (como antes)', () => {
    expect(estadoPelasVersoes('editada', [])).toEqual({ estado: 'editada', faltam: [] });
    expect(estadoPelasVersoes('entrada', [])).toEqual({ estado: 'entrada', faltam: [] });
  });
});

describe('producaoDaLinha: a Produção da claquete da Pauta', () => {
  const rj = { id: 'p-rj', praca: 'RJ' };
  const sp = { id: 'p-sp', praca: 'SP' };

  it('a da praça escrita no fim da claquete (antes do código)', () => {
    expect(producaoDaLinha('Show da Tarde 27/11 SP (H)', [rj, sp])).toBe('p-sp');
  });

  it('sem praça escrita, a primeira pela praça; sem Produção, null', () => {
    expect(producaoDaLinha('Show da Tarde 27/11', [sp, rj])).toBe('p-rj');
    expect(producaoDaLinha('Show da Tarde 27/11', [])).toBeNull();
  });
});

describe('as versões que o pedido da edição leva (#418)', () => {
  it('o Entregar e o "Desmarcar editada" levam todas as da claquete', () => {
    expect(versoesDoPedidoDaEdicao(['A', 'H'])).toEqual(['A', 'H']);
  });
  it('o desfazer leva só as que o servidor disse que mudaram, cada uma volta como estava', () => {
    expect(versoesDoPedidoDaEdicao(['A', 'H'], { mudaram: ['H'] })).toEqual(['H']);
    expect(versoesDoPedidoDaEdicao(['A', 'H'], { mudaram: [] })).toEqual([]);
  });
  it('sem a resposta (o mudaram), o desfazer não mexe em nenhuma: nunca desmarca todas', () => {
    expect(versoesDoPedidoDaEdicao(['A', 'H'], { mudaram: undefined })).toEqual([]);
  });
});

describe('as entregas por versão do card do editor (#504)', () => {
  const vs = (...l: [string, boolean][]) => l.map(([letra, montada]) => ({ letra: letra as 'N', montada }));
  it('até 2 versões a entregar: todas em botões e nada no menu', () => {
    expect(entregasDoCard(vs(['N', false], ['H', false]))).toEqual({ botoes: ['N', 'H'], menu: [] });
    expect(entregasDoCard(vs(['H', false]))).toEqual({ botoes: ['H'], menu: [] });
  });
  it('mais de 2: as 2 primeiras em botões e as demais no menu "…"', () => {
    expect(entregasDoCard(vs(['N', false], ['A', false], ['H', false]))).toEqual({ botoes: ['N', 'A'], menu: ['H'] });
    expect(entregasDoCard(vs(['M', false], ['D', false], ['N', false], ['A', false]))).toEqual({ botoes: ['M', 'D'], menu: ['N', 'A'] });
  });
  it('a entregue (montada) some, e a próxima sobe para o botão', () => {
    expect(entregasDoCard(vs(['N', true], ['A', false], ['H', false]))).toEqual({ botoes: ['A', 'H'], menu: [] });
    expect(entregasDoCard(vs(['M', true], ['D', false], ['N', false], ['A', false]))).toEqual({ botoes: ['D', 'N'], menu: ['A'] });
  });
  it('sem versões, ou com todas entregues, nada a entregar', () => {
    expect(entregasDoCard([])).toEqual({ botoes: [], menu: [] });
    expect(entregasDoCard(vs(['N', true], ['H', true]))).toEqual({ botoes: [], menu: [] });
  });
});
