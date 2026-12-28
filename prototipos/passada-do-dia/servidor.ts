/* O servidor de mentira do protótipo: o dia parado numa quarta-feira às 10h20 e as respostas com os dados inventados.
   As telas do app leem daqui como leriam do servidor; nada sai para a rede. */
import type { Permissao } from '../../src/modelo/papeis';
import type { ColunaDoBloco } from '../../src/modelo/producoesPorPraca';
import { AGORA, PESSOAS, ausenciasDoMontar, diaDoMontar, distribuirNoMontar, hojeDaEdicao, hojeDoAdministrador, hojeDoDesign, hojeDoRedator, levarNoMontar, mudarAArte, mudarAEtapa, mudarNaPauta, paginaDaCampanha, producaoAberta, producoesDaArte, recomecar, semanaDaPauta } from './dados';

const DateDeVerdade = Date;
const quando = AGORA - DateDeVerdade.now();
window.Date = class extends DateDeVerdade {
  constructor(...a: unknown[]) {
    super(...((a.length ? a : [DateDeVerdade.now() + quando]) as [number]));
  }
  static override now = () => DateDeVerdade.now() + quando;
} as DateConstructor;

const BASE: Permissao[] = ['ver', 'revisar', 'filmes', 'comentar', 'cadastrar', 'ver-arquivo'];
const EDITOR: Permissao[] = [...BASE, 'editar', 'pedir-arte'];
const DESIGNER: Permissao[] = [...BASE, 'producoes', 'pedir-arte', 'campanhas'];
interface Papel {
  nome: string;
  papel: { id: string; nome: string };
  permissoes: Permissao[];
  pracas?: string[];
  area: 'designer' | 'editor' | 'redator';
}
export const PAPEIS = {
  editor: { nome: 'Téo Barreto', papel: { id: 'editor', nome: 'Editor' }, permissoes: EDITOR, pracas: ['SP'], area: 'editor' },
  producaoDaEdicao: { nome: 'Rui Paiva', papel: { id: 'produtor-edicao', nome: 'Produtor da edição' }, permissoes: [...EDITOR, 'escrever-da-equipe', 'prazo', 'campanhas', 'ilhas', 'pauta', 'escala-edicao', 'roteiros-de-todos'], area: 'editor' },
  producaoDoDesign: { nome: 'Vera Castro', papel: { id: 'produtor', nome: 'Produtor do design' }, permissoes: [...DESIGNER, 'prazo', 'escala-arte', 'cadastros', 'apagar', 'acervo', 'manutencao', 'excluir-arquivo', 'roteiros-de-todos'], area: 'designer' },
  administrador: { nome: 'Helena Couto', papel: { id: 'admin', nome: 'Administrador' }, permissoes: [...DESIGNER, 'editar', 'escrever', 'escala-arte', 'pauta', 'escala-edicao', 'configuracao'], area: 'designer' },
  redator: { nome: 'Rita Sales', papel: { id: 'redator', nome: 'Redator' }, permissoes: [...BASE, 'escrever', 'campanhas'], area: 'redator' },
  designer: { nome: 'Duda Lima', papel: { id: 'designer', nome: 'Designer' }, permissoes: DESIGNER, area: 'designer' },
} satisfies Record<string, Papel>;

/** Cada tela do manifesto: quem está usando e se o dia está vazio. */
export const TELAS: Record<string, { quem: keyof typeof PAPEIS; vazio?: boolean }> = {
  'edicao-editor': { quem: 'editor' },
  'edicao-producao': { quem: 'producaoDaEdicao' },
  'edicao-vazia': { quem: 'editor', vazio: true },
  'colunas-design': { quem: 'producaoDoDesign' },
  'colunas-edicao': { quem: 'producaoDaEdicao' },
  'claquete-comum': { quem: 'producaoDaEdicao' },
  'claquete-em-dia': { quem: 'producaoDaEdicao', vazio: true },
  'equipe-comum': { quem: 'producaoDoDesign' },
  'equipe-livre': { quem: 'producaoDoDesign', vazio: true },
  'botao-pendencias': { quem: 'administrador' },
  'botao-redator': { quem: 'redator' },
  'campanha': { quem: 'designer' },
  'vencidos-comum': { quem: 'designer' },
  'vencidos-nenhum': { quem: 'designer', vazio: true },
};
let tela = '';
/** A tela que o servidor passa a responder. */
export function responderPor(nova: string) {
  tela = nova;
  recomecar();
}

function resposta(caminho: string, corpo: Record<string, unknown>): unknown {
  const { quem, vazio = false } = TELAS[tela];
  const eu: Papel = PAPEIS[quem];
  const [rota, busca = ''] = caminho.split('?');
  const q = new URLSearchParams(busca);
  if (rota === '/api/eu') return { email: PESSOAS.find((p) => p.nome === eu.nome)?.email ?? 'pessoa@exemplo.com', nome: eu.nome, origem: 'acesso', papel: eu.papel, permissoes: eu.permissoes, minhasPracas: eu.pracas ?? null, areas: ['designer', eu.area], area: eu.area, tour: { revisao: '2027-01-01' }, preferencias: {} };
  if (rota === '/api/inicio') return { designer: () => hojeDoDesign(false), editor: () => hojeDaEdicao(false), producaoDaEdicao: () => hojeDaEdicao(vazio), producaoDoDesign: () => hojeDoDesign(vazio), administrador: hojeDoAdministrador, redator: hojeDoRedator }[quem]();
  if (rota === '/api/inicio/avisos') return { avisos: [] };
  if (rota === '/api/pauta/semana') return semanaDaPauta(q.get('inicio')!, eu.nome, vazio);
  if (rota === '/api/pauta/editada' || rota === '/api/pauta/edicao') return mudarNaPauta(String(corpo.producao), corpo.estado as 'entrada'), { ok: true };
  if (rota.startsWith('/api/montar-pauta')) {
    const dia = q.get('dia')!;
    const acao = rota.slice('/api/montar-pauta/'.length);
    if (acao === 'claquetes') return { dia, claquetes: [], producoesDoDia: [], deFora: [] };
    if (acao === 'ausencias') return ausenciasDoMontar(dia);
    if (acao === 'distribuir') return distribuirNoMontar(dia);
    if (acao === 'levar') levarNoMontar(String(corpo.id), String(corpo.posicao));
    return diaDoMontar(dia);
  }
  const aberta = (id: string) => producaoAberta(id, eu.area === 'designer' ? eu.nome : null, eu.area === 'editor' ? eu.nome : null);
  if (rota === '/api/producoes/aberta') return aberta(q.get('producao')!);
  if (/^\/api\/producoes\/[^/]+\/conversa$/.test(rota)) return { comentarios: [], ultimaVisita: null, pessoas: PESSOAS, escreve: true, admin: false, eu: PESSOAS.find((x) => x.nome === eu.nome)?.email ?? '' };
  if (rota === '/api/producoes/texto') return { roteiro: null };
  if (rota === '/api/producoes/etapa') return mudarAEtapa(String(corpo.producao), corpo.etapa as ColunaDoBloco);
  if (rota === '/api/producoes/arte') return mudarAArte(String(corpo.producao), String(corpo.arte), corpo.acao === 'marcar'), aberta(String(corpo.producao));
  if (rota === '/api/producoes/por-praca') return producoesDaArte(vazio);
  if (rota === '/api/campanhas/verao') return paginaDaCampanha();
  if (rota === '/api/cores' || rota === '/api/apelidos') return [];
  if (rota === '/api/producoes/pedido') return { rascunho: null };
  return undefined;
}

window.fetch = async (alvo, init) => {
  const caminho = String(alvo instanceof Request ? alvo.url : alvo);
  const dado = resposta(caminho, typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : {});
  const corpo = dado === undefined ? { erro: 'Fora do protótipo.' } : dado;
  return new Response(JSON.stringify(corpo), { status: dado === undefined ? 404 : 200, headers: { 'content-type': 'application/json' } });
};
// sem a escuta ao vivo: uma conexão que nunca abre
window.WebSocket = class extends EventTarget {
  close() {}
  send() {}
} as unknown as typeof WebSocket;
