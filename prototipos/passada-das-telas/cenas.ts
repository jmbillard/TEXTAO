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

interface NaLista {
  id: string;
  meta: object;
  escrito?: string;
  escritoDe?: string;
}
/** Cada roteiro da lista abre: o escrito, com o texto da folha de escrita; o que chegou, com o da revisão. */
const abertos = (lista: NaLista[]): Respostas => {
  const folha = atalhos.escrita['GET /api/roteiros/demo-plantao-24'];
  const comentarios = atalhos.escrita['GET /api/roteiros/demo-plantao-24/comentarios'];
  const partes = (id: string, r: object, outras: Respostas = {}) => ({
    [`GET /api/roteiros/${id}`]: { ...r, id },
    ...Object.fromEntries(Object.entries({ ...revisao.partes, ...outras }).map(([parte, corpo]) => [`GET /api/roteiros/${id}${parte}`, corpo])),
  });
  const escrito = (id: string, r: NaLista) => partes(id, { ...folha, meta: { ...folha.meta, ...r.meta } }, { '/comentarios': { ...comentarios, comentarios: [] } });
  return Object.assign(
    { 'GET /api/no-roteiro': revisao['no-roteiro'], 'GET /api/claquetes-do-titulo': atalhos.escrita['GET /api/claquetes-do-titulo'] },
    ...lista.map((r) => ({
      ...(r.escrito ? escrito(r.id, r) : partes(r.id, { ...revisao.curto, meta: { ...revisao.curto.meta, ...r.meta } })),
      ...(r.escritoDe && escrito(r.escritoDe, r)),
    })),
  );
};
const naFila = (lista: NaLista[]) => cena('#/designer', 'designer', { ...abertos(lista), 'GET /api/roteiros': lista, 'GET /api/roteiros?soSemCard=1': lista, 'GET /api/andamento': fila.andamento, 'GET /api/producoes/agenda': fila.agenda });
const nosFilmes = (agenda: unknown) => cena('#/filmes', 'nosFilmes', { 'GET /api/filmes/agenda': agenda, 'GET /api/filmes/previas': [] });
const nosRoteiros = (todos: { roteiros: NaLista[] }) =>
  cena('#/roteiros', 'admin', { ...abertos(todos.roteiros), 'GET /api/meus-roteiros?area=redator&de=todos': todos, 'GET /api/meus-roteiros': { area: 'redator', nome: 'Bento Aguiar', roteiros: [] }, 'GET /api/roteiros-escritos': roteiros.escritos });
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
/** O Design que muda: a tela lê de volta o padrão, o turno e a semana que a pessoa mexeu. */
const noDesign = (escalaDaVez: typeof configuracao.escala = configuracao.escala, secoesDaVez: typeof secoes = secoes) => {
  const escala = structuredClone(escalaDaVez);
  const guardadas = structuredClone(secoesDaVez);
  return naConfiguracao('design', 'produtora', {
    'GET /api/configuracao': () => guardadas,
    'POST /api/configuracao/conferir': { ok: true, itens: [], muda: [] },
    'POST /api/configuracao/salvar': (_: URL, m: { turnosDaArte?: typeof escala.turnos; turnosDePlantao?: typeof escala.turnos }) => {
      if (m.turnosDaArte) escala.turnos = guardadas.turnosDaArte.salvo = m.turnosDaArte;
      if (m.turnosDePlantao) escala.turnosDePlantao = guardadas.turnosDePlantao.salvo = m.turnosDePlantao;
      return guardadas;
    },
    'GET /api/escala-da-arte': (endereco: URL) => ({ ...escala, semana: endereco.searchParams.get('semana') }),
    'PUT /api/escala-da-arte/padrao': (_: URL, padrao: (typeof escala.padroes)[number]) => {
      const antes = escala.padroes.find((x) => x.email === padrao.email) ?? null;
      escala.padroes = [...escala.padroes.filter((x) => x.email !== padrao.email), padrao];
      return { padrao, antes };
    },
  });
};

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
  'sistema/tudo-certo': naConfiguracao('sistema', 'admin'),
  'sistema/com-problema': naConfiguracao('sistema', 'admin', { 'GET /api/configuracao': { ...secoes, conexoes: configuracao.comProblema } }),
  'design/escala': noDesign(),
  'design/do-zero': noDesign(configuracao.semTurnos as unknown as typeof configuracao.escala, { ...secoes, ...configuracao.turnosVazios } as typeof secoes),
  'atalhos/fila': naFila(fila.comum),
  'atalhos/revisao': naRevisao(revisao.longo),
  'atalhos/comparar': cena(`#/comparar/${revisao.longo.id}`, 'designer', {
    [`GET /api/roteiros/${revisao.longo.id}`]: { ...revisao.longo, meta: { ...revisao.longo.meta, substitui: 'fic-antiga' } },
    'GET /api/roteiros/fic-antiga': { ...revisao.longo, id: 'fic-antiga', doc: { ...revisao.longo.doc, content: revisao.longo.doc.content.slice(0, -3) } },
  }),
  'atalhos/escrita': cena('#/roteiros/demo-plantao-24', 'redatora', atalhos.escrita),
  'atalhos/producoes': cena('#/designer/producoes', 'admin', atalhos.producoes),
  'atalhos/filmes': nosFilmes(sessoes.comum),
  'atalhos/design': noDesign(),
};
