/* O Roteiro escrito no PROMeiro (#189, spec #186): o estado dele (sendo escrito, antes do primeiro Enviar) e quem o lê
   e quem o escreve. Puro e compartilhado: o servidor decide com estas regras (no acesso e na lista) e o navegador só
   mostra o que o servidor disse. Só sintaxe que o Node apaga. */
import { metaVazia, type Meta } from './tipos.ts';

/** O estado do Roteiro escrito no PROMeiro, guardado pelo servidor: 'sendo-escrito' antes do primeiro Enviar; o Enviar
    (#194) acrescenta 'enviado'. O roteiro que chegou de fora não tem estado (null). */
export type EstadoDoEscrito = 'sendo-escrito' | 'enviado';

export const ehEstadoDoEscrito = (x: unknown): x is EstadoDoEscrito => x === 'sendo-escrito' || x === 'enviado';

/** O que a regra do escrito lê de uma pessoa diante de um roteiro. */
export interface QuemDiante {
  /** é o autor (o dono) */
  autor: boolean;
  /** foi convidada pelo autor: 'ler' ou 'escrever'; null sem convite */
  convite: 'ler' | 'escrever' | null;
  /** o roteiro está visível para a equipe (o `publico`) */
  visivel: boolean;
  /** é da coordenação ou administradora: escreve no roteiro que vê */
  coordenaOuAdministra: boolean;
  /** aprova roteiros (#425) e o roteiro já foi mandado para aprovação: lê (e comenta), mesmo fechado */
  aprovaEsteRoteiro?: boolean;
}

/**
 * Quem lê e quem escreve o Roteiro escrito no PROMeiro. Vale sempre, também com o servidor aberto (ACESSO): o autor
 * tudo; o convidado lê e, com "pode escrever", escreve; com o roteiro visível, a equipe toda lê, e a coordenação e o
 * administrador também escrevem. Fechado, é só do autor e de quem ele convidou. Designer, editor e produtor só leem
 * (o comentário chega no #192). Quem aprova roteiros (#425) lê o roteiro mandado para aprovação, também o fechado:
 * sem isso, não aprovaria nem deixaria os comentários da reprovação.
 */
export function regraDoEscrito(q: QuemDiante): { ler: boolean; escrever: boolean } {
  const escrever = q.autor || q.convite === 'escrever' || (q.visivel && q.coordenaOuAdministra);
  return { ler: escrever || q.convite !== null || q.visivel || !!q.aprovaEsteRoteiro, escrever };
}

/** Quem pode começar um Roteiro novo: quem é redator (pelo cadastro), a coordenação e o administrador. */
export const podeComecar = (q: { redator: boolean; coordenacao: boolean; admin: boolean }) => q.redator || q.coordenacao || q.admin;

/** O descartar do roteiro (#231): o autor descarta o próprio enquanto ele não foi enviado; quem apaga o Roteiro de outra
    pessoa (o administrador, a permissão "apagar") apaga qualquer um, também depois do Enviar. */
export type DescarteDoEscrito = 'descartar' | 'apagar';

/** Quem descarta ou apaga o Roteiro escrito no PROMeiro: 'descartar' (o autor, antes do Enviar), 'apagar' (quem apaga o
    de outra pessoa) ou null. O servidor decide com ela; a tela só oferece o que ela diz. */
export function descarteDoEscrito(q: { autor: boolean; estado: EstadoDoEscrito; apaga: boolean }): DescarteDoEscrito | null {
  if (q.autor && q.estado === 'sendo-escrito') return 'descartar';
  return q.apaga ? 'apagar' : null;
}

/** Algum texto de verdade num nó do documento (ProseMirror JSON), em qualquer fundura. */
/** O texto tem alguma letra (#427: a primeira versão do escrito é a da primeira letra)? */
export const temTexto = (no: unknown): boolean => {
  if (!no || typeof no !== 'object') return false;
  const n = no as { text?: unknown; content?: unknown };
  if (typeof n.text === 'string' && n.text.trim()) return true;
  return Array.isArray(n.content) && n.content.some(temTexto);
};

/** O roteiro em branco (#231): sem título e sem texto nenhum. Ele some sozinho quando a pessoa sai dele. */
export const emBranco = (meta: { titulo?: unknown } | null | undefined, doc: unknown) => !tituloLimpo(meta?.titulo) && !temTexto(doc);

/** O título do Roteiro novo: o que a pessoa deu, sem espaços sobrando, até 200 letras. */
export const tituloLimpo = (t: unknown) => (typeof t === 'string' ? t.replace(/\s+/g, ' ').trim().slice(0, 200) : '');

/** Os campos da meta que o roteiro aberto de um arquivo (ou colado, #195) traz para a folha: o que a leitura da fila
    achou no cabeçalho e serve ao Enviar (a atração, a data, a praça, quem edita e quem grava). A claquete fica de fora
    (ela é proposta no Enviar), e o redator é quem escreve. */
const CAMPOS_DE_FORA = {
  programa: 'texto',
  tipoPrograma: ['novela', 'ao_vivo', 'esporte', 'auditorio', 'outro'],
  dataExibicao: 'data',
  capitulo: 'inteiro',
  edicao: 'texto',
  praca: 'texto',
  editor: 'texto',
  locutor: 'texto',
  selo: 'texto',
  duracaoAlvoSeg: 'inteiro',
  duracaoModo: ['fechar', 'max'],
  lidoPorOcr: 'sim',
  paginasOriginal: 'inteiro',
} as const;

const valeComo = (regra: (typeof CAMPOS_DE_FORA)[keyof typeof CAMPOS_DE_FORA], v: unknown): boolean => {
  if (Array.isArray(regra)) return regra.includes(v as never);
  if (regra === 'texto') return typeof v === 'string' && v.length <= 200;
  if (regra === 'data') return typeof v === 'string' && /^(\d{4}-\d{2}-\d{2})?$/.test(v);
  if (regra === 'inteiro') return v === null || (Number.isInteger(v) && (v as number) >= 0 && (v as number) < 100_000);
  return typeof v === 'boolean';
};

/** Do que chegou (a meta lida do arquivo, ou o corpo do pedido), só os campos de fora que valem, cada um no seu tipo. */
export function metaDeFora(m: unknown): Partial<Meta> {
  if (!m || typeof m !== 'object') return {};
  const out: Record<string, unknown> = {};
  for (const [campo, regra] of Object.entries(CAMPOS_DE_FORA)) {
    const v = (m as Record<string, unknown>)[campo];
    if (v !== undefined && valeComo(regra, v)) out[campo] = v;
  }
  return out as Partial<Meta>;
}

/** A meta do Roteiro que começa a ser escrito: sem claquete (ela é proposta no Enviar), com o título e o redator, no
    status de rascunho (que é o sendo escrito). `deFora`: o que o arquivo aberto trouxe (#195, `metaDeFora`). */
export const metaDoNovo = (titulo: string, redator: string, deFora: unknown = {}): Meta => ({ ...metaVazia(), ...metaDeFora(deFora), titulo, redator, status: 'rascunho', layout: 'coluna_unica' });

/** O título para mostrar: o dado, ou "Sem título". */
export const tituloParaMostrar = (meta: Pick<Meta, 'titulo' | 'claquete'> | undefined) => meta?.titulo?.trim() || meta?.claquete?.trim() || 'Sem título';

/** O `tituloParaMostrar` é a claquete (sem título escrito). */
export const mostraAClaquete = (meta: Pick<Meta, 'titulo' | 'claquete'> | undefined) => !meta?.titulo?.trim() && !!meta?.claquete?.trim();

/* ---------- a lista de "Roteiros" (#189) ---------- */

/** As abas da lista de "Roteiros" (#231): Meus (só os roteiros da pessoa: os que ela escreve e aqueles em que é a
    redatora) e Todos (o ciclo de todo mundo, com o filtro "de quem"; só para quem vê os roteiros de todos). O que as
    abas de antes mostravam (da equipe, sendo escritos, enviados) vem dos estados do ciclo e do filtro dos escritos no
    PROMeiro. */
export const ABAS_DOS_ROTEIROS = [
  { id: 'meus', nome: 'Meus' },
  { id: 'todos', nome: 'Todos' },
] as const;
export type AbaDosRoteiros = (typeof ABAS_DOS_ROTEIROS)[number]['id'];

/** As abas que saíram (#231): o link ou a preferência antiga que aponta para uma delas leva a Todos (ou a Meus, para
    quem não vê os de todos). */
const ABAS_QUE_SAIRAM = ['equipe', 'sendo', 'enviados'];

/** A aba que vale para o pedido (o link, a preferência, a entrada): Todos só para quem vê os roteiros de todos. */
export function abaDosRoteiros(pedida: unknown, podeTodos: boolean): AbaDosRoteiros {
  if (pedida === 'todos' || ABAS_QUE_SAIRAM.includes(pedida as string)) return podeTodos ? 'todos' : 'meus';
  return 'meus';
}

/** A aba em que a lista abre: quem vê a Todos e não tem roteiro seu entra direto na Todos; quem tem, na Meus. A escolha
    espera a lista dos seus carregar (`meus` nulo: ainda nenhuma aba), para não abrir na Meus e pular para a Todos. */
export function abaDeEntrada(pedida: unknown, podeTodos: boolean, meus: number | null): AbaDosRoteiros | null {
  const aba = abaDosRoteiros(pedida, podeTodos);
  if (aba === 'todos' || !podeTodos) return aba;
  if (meus === null) return null;
  return meus > 0 ? 'meus' : 'todos';
}

/** O roteiro escrito no PROMeiro (o filtro discreto da lista, #231): o sendo escrito e o envio de um escrito. */
export const ehEscritoNoPromeiro = (r: { escrito?: unknown; escritoDe?: unknown }) => !!r.escrito || !!r.escritoDe;

/** Sem caixa e sem acento, para a busca. */
const comparavel = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** O roteiro bate com a busca (cada palavra em algum lugar): o título, a claquete, a atração, o redator, o editor e o
    nome de quem escreve. Busca vazia, todos. */
export function bateComABusca(r: { meta: Partial<Pick<Meta, 'titulo' | 'claquete' | 'programa' | 'redator' | 'editor'>>; dono?: { nome: string } | null }, busca: string): boolean {
  const palavras = comparavel(busca).split(/\s+/).filter(Boolean);
  if (!palavras.length) return true;
  const onde = comparavel([r.meta.titulo, r.meta.claquete, r.meta.programa, r.meta.redator, r.meta.editor, r.dono?.nome].filter(Boolean).join(' '));
  return palavras.every((p) => onde.includes(p));
}
