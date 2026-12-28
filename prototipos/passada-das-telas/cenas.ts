/* As cenas do protótipo: o endereço, quem está usando e as respostas da API, por proposta e caso. */
import type { Respostas } from '../base/appNoServidorDeMentira';
import atalhos from './dados/atalhos.json';
import comum from './dados/comum.json';
import configuracao from './dados/configuracao.json';
import fila from './dados/fila.json';
import revisao from './dados/revisao.json';
import roteiros from './dados/roteiros.json';
import sessoes from './dados/sessoes.json';

interface Cena {
  hash: string;
  dados: Respostas;
}
const cena = (hash: string, quem: keyof typeof comum.pessoas, dados: Respostas): Cena => ({ hash, dados: { ...comum.respostas, 'GET /api/eu': comum.pessoas[quem], ...dados } });

const naFila = (lista: unknown[]) => cena('#/designer', 'designer', { 'GET /api/roteiros': lista, 'GET /api/roteiros?soSemCard=1': lista, 'GET /api/andamento': fila.andamento, 'GET /api/producoes/agenda': fila.agenda });
const nosFilmes = (agenda: unknown) => cena('#/filmes', 'nosFilmes', { 'GET /api/filmes/agenda': agenda, 'GET /api/filmes/previas': [] });
const nosRoteiros = (todos: unknown) =>
  cena('#/roteiros', 'admin', { 'GET /api/meus-roteiros?area=redator&de=todos': todos, 'GET /api/meus-roteiros': { area: 'redator', nome: 'Bento Aguiar', roteiros: [] }, 'GET /api/roteiros-escritos': roteiros.escritos });
const naRevisao = (r: typeof revisao.longo) =>
  cena(`#/r/${r.id}`, 'designer', {
    [`GET /api/roteiros/${r.id}`]: r,
    ...Object.fromEntries(Object.entries(revisao.partes).map(([parte, corpo]) => [`GET /api/roteiros/${r.id}${parte}`, corpo])),
    'GET /api/no-roteiro': revisao['no-roteiro'],
    'GET /api/roteiros': fila.comum,
    'GET /api/andamento': fila.andamento,
  });

const secoes = configuracao.respostas['GET /api/configuracao'];
const naConfiguracao = (pagina: string, quem: keyof typeof comum.pessoas, dados: Respostas = {}) => cena(`#/configuracao/${pagina}`, quem, { ...configuracao.respostas, 'GET /api/escala-da-arte': configuracao.escala, ...dados });
const noDesign = () => naConfiguracao('design', 'produtora');

/** A cena de cada "proposta/caso" do manifesto. */
export const CENAS: Record<string, Cena> = {
  'fila/comum': naFila(fila.comum),
  'fila/cheia': naFila(fila.cheia),
  'fila/vazia': naFila([]),
  'sessoes/comum': nosFilmes(sessoes.comum),
  'sessoes/cheia': nosFilmes(sessoes.cheia),
  'sessoes/vazia': nosFilmes({ ...sessoes.comum, filmes: [] }),
  'roteiros/comum': nosRoteiros(roteiros.comum),
  'roteiros/cheia': nosRoteiros(roteiros.cheia),
  'revisao/longo': naRevisao(revisao.longo),
  'revisao/curto': naRevisao(revisao.curto),
  'configuracao/edicao': naConfiguracao('edicao', 'daEdicao'),
  'configuracao/design': noDesign(),
  'configuracao/filmes': naConfiguracao('filmes', 'admin'),
  'sistema/tudo-certo': naConfiguracao('sistema', 'admin'),
  'sistema/com-problema': naConfiguracao('sistema', 'admin', { 'GET /api/configuracao': { ...secoes, conexoes: configuracao.comProblema } }),
  'design/escala': noDesign(),
  'design/do-zero': naConfiguracao('design', 'produtora', { 'GET /api/configuracao': { ...secoes, ...configuracao.turnosVazios }, 'GET /api/escala-da-arte': configuracao.semTurnos }),
  'atalhos/fila': naFila(fila.comum),
  'atalhos/revisao': naRevisao(revisao.longo),
  'atalhos/escrita': cena('#/roteiros/demo-plantao-24', 'redatora', atalhos.escrita),
  'atalhos/producoes': cena('#/designer/producoes', 'admin', atalhos.producoes),
  'atalhos/filmes': nosFilmes(sessoes.comum),
  'atalhos/design': noDesign(),
};
