/* Os dados fictícios do protótipo do arrastar para juntar (#608): as Produções de SP e do RJ e o caso de exemplo, dois
   cards da mesma chamada (Domingo de Estrelas) com nomes, prazos, artes e designers diferentes. A descrição só veio no
   card novo (o pedido avulso): no Juntar, o campo vazio no card que fica vem marcado no valor do outro. A arte DOMINGO está
   entregue no card novo e por fazer no outro: juntada, fica entregue. Nada real. */
import type { BlocoDaPraca, CardDaProducao } from '../../src/modelo/producoesPorPraca';
import type { AnexoDoCard } from '../../src/dados/armazenamento';
import type { CardNaComparacao } from '../../src/modelo/pendencias';
import type { PessoaDoCard } from '../../src/ui/pecasDoCard';
import { ANA, BETO, CLARA, POSTER, card } from '../../src/ui/vitrine/dadosFicticios';

export const HOJE = '2026-12-17';

/** O card que já existia: no Produzindo, com o roteiro e a primeira arte feita. */
export const FICA_DE_INICIO = 'dom-x';
/** O card novo (o pedido avulso que virou Produção), na Entrada: é o que se arrasta. */
export const ARRASTADO = 'dom-y';

export const CARDS: CardDaProducao[] = [
  card({ id: 'show', etapa: 'entrada', designers: [], claquete: 'Show da Noite 21/12 SP', atracao: 'Show da Noite', prazo: '2026-12-19T18:00:00-03:00', exibe: '2026-12-21', artes: { aProduzir: 2, entregues: 0, lista: [{ nome: 'HOJE', feita: false }, { nome: 'AMANHÃ', feita: false }] } }),
  card({ id: ARRASTADO, etapa: 'entrada', designers: [CLARA.nome], claquete: 'Domingo de Estrelas Final 20/12 SP', atracao: 'Domingo de Estrelas', prazo: '2026-12-19T10:00:00-03:00', exibe: '2026-12-20', artes: { aProduzir: 2, entregues: 1, lista: [{ nome: 'VINHETA FINAL', feita: false }, { nome: 'DOMINGO', feita: true }] } }),
  card({ id: FICA_DE_INICIO, etapa: 'produzindo', designers: [ANA.nome], claquete: 'Domingo de Estrelas 20/12 SP', atracao: 'Domingo de Estrelas', prazo: '2026-12-18T15:00:00-03:00', exibe: '2026-12-20', artes: { aProduzir: 3, entregues: 1, lista: [{ nome: 'HOJE', feita: true }, { nome: 'AMANHÃ', feita: false }, { nome: 'DOMINGO', feita: false }] } }),
  card({ id: 'cozinha', etapa: 'produzindo', designers: [ANA.nome, CLARA.nome], claquete: 'Cozinha de Exemplo 19/12 SP', atracao: 'Cozinha de Exemplo', prazo: '2026-12-18T12:00:00-03:00', exibe: '2026-12-19', artes: { aProduzir: 2, entregues: 1, lista: [{ nome: 'HOJE', feita: true }, { nome: 'AMANHÃ', feita: false }] } }),
  card({ id: 'jogo', etapa: 'entregue', designers: [ANA.nome], claquete: 'Jogo Final 16/12 SP', atracao: 'Jogo Final', prazo: '2026-12-15T15:00:00-03:00', exibe: '2026-12-16', entregaEm: '2026-12-15T17:00:00-03:00', artes: { aProduzir: 2, entregues: 2, lista: [{ nome: 'HOJE', feita: true }, { nome: 'AMANHÃ', feita: true }] } }),
  card({ id: 'festa', etapa: 'entrada', praca: 'RJ', designers: [], claquete: 'Festa na Praça 22/12 RJ', atracao: 'Festa na Praça', prazo: '2026-12-20T15:00:00-03:00', exibe: '2026-12-22', artes: { aProduzir: 1, entregues: 0, lista: [{ nome: 'HOJE', feita: false }] } }),
  card({ id: 'rio', etapa: 'produzindo', praca: 'RJ', designers: [BETO.nome], claquete: 'Rio Fictício 20/12 RJ', atracao: 'Rio Fictício', prazo: '2026-12-18T17:00:00-03:00', exibe: '2026-12-20', artes: { aProduzir: 3, entregues: 2, lista: [{ nome: 'HOJE', feita: true }, { nome: 'AMANHÃ', feita: true }, { nome: 'DOMINGO', feita: false }] } }),
];

export const blocosDe = (cards: CardDaProducao[]): BlocoDaPraca[] =>
  ['SP', 'RJ'].map((praca) => ({
    praca,
    nome: praca,
    letras: praca,
    colunas: {
      entrada: cards.filter((c) => c.praca === praca && c.etapa === 'entrada'),
      produzindo: cards.filter((c) => c.praca === praca && c.etapa === 'produzindo'),
      entregue: cards.filter((c) => c.praca === praca && c.etapa === 'entregue'),
    },
  }));

/** O que o card aberto tem além do que o quadro mostra: o que a escolha do Juntar compara. */
export interface DetalheDoCard {
  descricao: string;
  roteiro: string;
  alteracoes: string[];
  anexos: AnexoDoCard[];
}

const anexo = (id: string, nome: string, mime: string, quem: string, em: string): AnexoDoCard => ({ id, nome, mime, tamanho: 48_000, em, quem, caminho: mime.startsWith('image/') ? POSTER : '#' });

export const DETALHES: Record<string, DetalheDoCard> = {
  [FICA_DE_INICIO]: {
    descricao: '',
    roteiro: 'o de 16/12',
    alteracoes: ['Trocar a cor do lettering'],
    anexos: [],
  },
  [ARRASTADO]: {
    descricao: 'Chamada da final, 30 s. Usar a foto oficial do elenco.',
    roteiro: '',
    alteracoes: [],
    anexos: [anexo('ax1', 'foto-do-elenco.jpg', 'image/jpeg', BETO.nome, '2026-12-17T11:40:00.000Z'), anexo('ax2', 'logo-da-final.png', 'image/png', BETO.nome, '2026-12-17T11:42:00.000Z')],
  },
};
const SEM_DETALHE: DetalheDoCard = { descricao: '', roteiro: '', alteracoes: [], anexos: [] };
export const detalheDe = (id: string) => DETALHES[id] ?? SEM_DETALHE;

/** O prazo do card na tabela: "qui, 18/12 às 15h". */
export function prazoEscrito(iso: string) {
  const parte = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', ...o }).format(new Date(iso));
  return `${parte({ weekday: 'short' }).replace('.', '')}, ${parte({ day: '2-digit', month: '2-digit' })} às ${Number(parte({ hour: '2-digit', hourCycle: 'h23' }))}h`;
}

/** As pessoas do cadastro, com o e-mail: a cor da bolinha no quadro é a mesma da tabela. */
export const PESSOAS = [ANA, BETO, CLARA];

/** A pessoa do card pelo nome, para a pílula (`PessoaNoCard`): os designers são as pessoas fictícias da Vitrine. */
export const designerDe = (nome: string): PessoaDoCard => ({ ...(PESSOAS.find((p) => p.nome === nome) ?? { nome, email: '' }), papel: 'Designer' });

/** A outra confirmação com a dica curta: o apagar das Duplicadas (`ComparacaoDosCards`), num caso da mesma chamada, com
 *  o card mais velho já com as artes entregues. */
const naComparacao = (codigo: string, o: Partial<CardNaComparacao>): CardNaComparacao => ({
  card: `c0ffee00000000000000${codigo}`,
  producao: `p-${codigo}`,
  codigo,
  claquete: 'Domingo de Estrelas 20/12 SP',
  entrada: '2026-12-16T13:15:00.000Z',
  etapa: 'entrada',
  designers: [],
  roteiro: '2026-12-16T12:50:00.000Z',
  artes: [],
  url: 'https://trello.com/c/ficticio',
  ...o,
});
const artesDuplicadas = (entregue: boolean) => ['HOJE', 'AMANHÃ'].map((nome) => ({ nome, itens: [], feita: entregue, fogo: 1, entregue })) as unknown as CardNaComparacao['artes'];
export const DUPLICADAS: CardNaComparacao[] = [
  naComparacao('b71c', { etapa: 'entregue', designers: [ANA.nome], artes: artesDuplicadas(true) }),
  naComparacao('4e0a', { entrada: '2026-12-17T10:05:00.000Z', artes: artesDuplicadas(false) }),
];
