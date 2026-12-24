/* Os dados do protótipo do Montar a pauta: nomes e claquetes inventados. Cada cena da moldura é um dia. */
import type { DadosDoMontar, PosicaoEscrita } from '../base/servidorDoMontar';

const publicado = (em: string, pendencias = 0) => ({ em, por: 'Lia Exemplo', pendencias });
const NOMES = ['Bia Amostra', 'Caio Rascunho', 'Davi Esboço', 'Elisa Modelo Guimarães', 'Fábio Croqui', 'Gina Ensaio', 'Hugo Provisório', 'Iara Exemplar', 'João Fictício', 'Bia Maquete', 'Miguel Gabarito', 'Nina Figurino', 'Otávio Teste', 'Paula Prova'];

/** Muitos editores: catorze posições nos quatro turnos. */
const cheia: PosicaoEscrita[] = NOMES.map((nome, i) => {
  const [turno, horario] = i < 3 ? ['madrugada', '22h às 6h'] : i < 8 ? ['manha', '6h às 15h'] : i < 12 ? ['tarde', '14h às 23h'] : ['noite', '20h às 2h'];
  return [turno, nome, i % 3 === 2 ? '' : ['a46', 'a22', 'v5'][i % 3], horario, i % 4 === 3 ? [] : [`Jornal de Exemplo ${(i % 3) + 1} 31/12 (AH)`, ...(i % 2 ? [`Novela Modelo ${i} 1/1 (NAH)`] : [])], i === 5 ? ['Chega às 7h30'] : []];
});

export const DADOS: DadosDoMontar = {
  editores: NOMES,
  ilhas: [
    { id: 'a22', tipo: 'AVID', numero: '22', nome: '' },
    { id: 'a46', tipo: 'AVID', numero: '46', nome: '' },
    { id: 'v5', tipo: 'VDI', numero: '5', nome: '' },
    { id: 'i12', tipo: 'ILHA', numero: '12', nome: '' },
  ],
  outraPessoa: { nome: 'Rui Exemplo', email: 'rui.exemplo@exemplo.com' },
  dias: {
    '2026-12-18': { posicoes: [['manha', 'Bia Amostra', 'a22', '6h às 15h', ['Manhã Modelo 18/12 (AH)']], ['manha', 'Davi Esboço', 'v5', '10h às 19h', ['Novela Modelo 19/12 (AH)']], ['madrugada', 'Fábio Croqui', 'a46', '22h às 6h', ['Terra de Exemplo 19/12']]], publicado: publicado('2026-12-17T21:10:00Z') },
    '2026-12-21': { posicoes: [['manha', 'Bia Amostra', 'a22', '6h às 15h', ['Manhã Modelo 22/12 (AH)']]], publicado: publicado('2026-12-20T20:00:00Z') },
    '2026-12-22': {
      posicoes: [
        ['madrugada', 'Fábio Croqui', 'a46', '22h às 6h', ['Terra de Exemplo 23/12 (AH)']],
        ['manha', 'Bia Amostra', 'a22', '6h às 15h', ['Manhã Modelo 23/12 (AH)', 'Bom Dia Modelo 23/12 (AH)']],
        ['tarde', 'Davi Esboço', 'v5', '14h às 23h', ['Novela Modelo 23/12 (NAH)'], ['Entregar até as 18h']],
      ],
      publicado: publicado('2026-12-21T21:32:00Z'),
    },
    '2026-12-23': { posicoes: [['manha', 'Bia Amostra', 'a22', '6h às 15h', ['Manhã Modelo 24/12 (AH)']], ['tarde', 'Caio Rascunho', 'v5', '14h às 23h', ['Cinema de Exemplo 26/12']]], publicado: publicado('2026-12-22T20:41:00Z') },
    '2026-12-24': {
      posicoes: [
        ['manha', 'Bia Amostra', 'a22', '6h às 15h', ['Manhã Modelo 25/12 (AH)', 'Bom Dia Modelo 25/12 (AH)']],
        ['manha', 'Elisa Modelo Guimarães', 'v5', '10h às 19h', ['Novela Modelo 25/12 (AH)', 'OBS: a trilha nova está na pasta', 'Novela Modelo (Prólogo) 25/12']],
        ['tarde', 'Caio Rascunho', 'a46', '14h às 23h', ['Cinema de Exemplo 29/12 (NAH)']],
      ],
      publicado: publicado('2026-12-23T21:05:00Z', 1),
    },
    '2026-12-25': {
      recado: 'Feriado: a sala abre às 7h.',
      posicoes: [
        ['madrugada', 'Fábio Croqui', 'a46', '22h às 6h', ['Rio de Exemplo (Teaser) 16/1 (AH)']],
        ['manha', 'Bia Amostra', 'a22', '6h às 15h', ['Manhã Modelo 25/12 (AH)', 'Bom Dia Modelo 25/12 (AH)', 'Bom Dia Modelo (Prólogo) 25/12']],
        ['manha', 'Caio Rascunho', 'v5', '6h às 15h', ['Terra de Exemplo 25/12 (AH)'], ['Levar o HD da Semana de Exemplo']],
        ['manha', 'Elisa Modelo Guimarães', 'i12', '10h às 19h', ['Novela Modelo 25/12 (AH)', 'OBS: a trilha nova está na pasta', 'Novela Modelo (Prólogo) 25/12', 'Novela Modelo 26/12 (AH)']],
        ['tarde', '', '', '14h às 23h', []],
      ],
      paraDistribuir: ['Cinema de Exemplo 29/12 (NAH)', 'Terra de Exemplo (Prólogo) 25/12'],
      foto: [
        ['', 'DIA', '25/12/2026'],
        ['', 'MANHÃ'],
        ['', 'AVID 22', '', 'VDI 5', ''],
        ['', 'EDITOR: ', 'BIA AMOSTRA', 'EDITOR: ', 'CAIO RASCUNHO'],
        ['', 'HORÁRIO: ', '7H AS 16H', 'HORÁRIO: ', '6H AS 15H'],
        ['', 'Manhã Modelo 25/12 (AH)', '', 'Terra de Exemplo 25/12 (AH)', ''],
        [''],
      ],
    },
    '2026-12-28': { posicoes: [['manha', 'Bia Amostra', 'a22', '6h às 15h', ['Manhã Modelo 28/12 (AH)']], ['tarde', 'Davi Esboço', 'v5', '14h às 23h', ['Novela Modelo 28/12 (AH)']]], publicado: publicado('2026-12-24T14:15:00Z'), mexido: 'Bom Dia Modelo 28/12 (AH)' },
    '2026-12-29': {
      posicoes: [
        ['manha', 'Elisa Modelo Guimarães', 'i12', '6h às 15h', ['Especial de Fim de Ano: A Grande Retrospectiva dos Melhores Momentos da Casa de Exemplo (Prólogo Estendido) 29/12 (NAH)', 'OBS: usar a versão longa da vinheta, com a assinatura do patrocinador no fim, e conferir o texto legal antes de fechar']],
        ['manha', 'Bia Amostra', 'a22', '10h às 19h', ['Manhã Modelo 29/12 (AH)'], ['A ilha só libera às 10h30, depois da manutenção marcada pela engenharia']],
      ],
      paraDistribuir: ['Festival de Verão dos Bairros de Exemplo: Transmissão Especial 30/12 (AH)'],
    },
    '2026-12-30': {
      posicoes: [
        ['manha', 'Bia Amostra', 'a22', '6h às 15h', ['Manhã Modelo 30/12 (AH)']],
        ['tarde', 'Caio Rascunho', 'v5', '14h às 23h', ['Novela Modelo 30/12 (AH)', 'Cinema de Exemplo 2/1']],
      ],
    },
    '2026-12-31': { posicoes: cheia },
  },
  producoes: [
    ['Bom Dia Modelo 26/12', 'AH', 'produzindo', ['SP']],
    ['Manhã Modelo 26/12', 'AH', 'produzindo', ['SP', 'RJ']],
    ['Terra de Exemplo 26/12', 'NAH', 'entrada', ['RJ']],
    ['Novela Modelo 27/12', 'AH', 'entregue', ['SP']],
    ['Cinema de Exemplo (Teaser) 2/1', '', 'entregue', ['SP']],
    ['Jornal de Exemplo 26/12', 'AH', 'entrada', ['BH']],
    ['Rio de Exemplo 17/1', '', 'entrada', ['RJ']],
    ['Futebol de Exemplo 27/12', 'NAH', 'produzindo', ['SP']],
    ['Show Modelo 31/12', 'AH', 'entrada', ['SP']],
    ['Quiz de Exemplo 28/12', '', 'produzindo', ['RJ']],
    // as que já estão em "Para distribuir": a coluna mostra a etapa, a praça e o Trello delas também
    ['Cinema de Exemplo 29/12', 'NAH', 'produzindo', ['RJ']],
    ['Terra de Exemplo (Prólogo) 25/12', '', 'entrada', ['SP']],
    ['Festival de Verão dos Bairros de Exemplo: Transmissão Especial 30/12', 'AH', 'produzindo', ['SP', 'RJ', 'BH']],
  ].map(([claquete, versoes, etapa, pracas], i) => ({ claquete, versoes, etapa, pracas, chave: `c${i}`, noTrello: i % 2 === 0, entradaEm: '2026-12-22T12:00:00Z', producoes: [`p${i}`] }) as DadosDoMontar['producoes'][number]),
  deFora: [
    { id: 'f1', editor: 'Caio Rascunho', tipo: 'tarefa', texto: 'ORGANIZAR A ILHA', infos: [] },
    { id: 'f2', editor: '', tipo: 'claquete', texto: 'Programa Sem Produção 25/12', infos: ['OBS: aguardando roteiro'] },
  ],
  ausencias: [
    { id: 'aus1', editor: 'Gina Ensaio', tipo: 'ferias', de: '2026-12-14', ate: '2027-01-04', observacao: '' },
    { id: 'aus2', editor: 'Davi Esboço', tipo: 'folga', de: '2026-12-25', ate: '2026-12-25', observacao: 'compensação do plantão' },
  ],
};
