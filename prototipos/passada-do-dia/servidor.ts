/* O servidor de mentira do protótipo: o dia parado numa quarta-feira às 10h20 e as rotas do app sobre o mundo inventado
   de `dados.ts` e `pauta.ts`. O que a pessoa faz numa tela vale nas outras; nada sai para a rede. */
import type { AnexoDoCard } from '../../src/dados/armazenamento';
import { ehAlteracao } from '../../src/modelo/alteracoes';
import type { CardComPartes } from '../../src/modelo/escolhasDoJuntar';
import type { EquipeDaEscala } from '../../src/modelo/minhaEscala';
import type { Permissao } from '../../src/modelo/papeis';
import type { ColunaDoBloco } from '../../src/modelo/producoesPorPraca';
import { AGORA, ATRACOES, EDITORES, EMAIL, PESSOAS, as, cards, comecarODia, doPedido, fazerNoCard, guardar, juntar, mudarAEtapa, mundo, paginaDaCampanha, producaoAberta, producoesPorPraca, salvarOPedido, uma, voltar, type Dia, type Producao } from './dados';
import { escalaDaEquipe, hojeDe } from './hoje';
import { ausenciasDoMontar, claquetesDoMontar, comecarAPauta, diaDoMontar, marcarAusencia, naPautaDe, noMontar, ondeEsta, publicadas } from './pauta';

const DateDeVerdade = Date;
const quando = AGORA - DateDeVerdade.now();
window.Date = class extends DateDeVerdade {
  constructor(...a: unknown[]) {
    super(...((a.length ? a : [DateDeVerdade.now() + quando]) as [number]));
  }
  static override now = () => DateDeVerdade.now() + quando;
} as DateConstructor;

const BASE: Permissao[] = ['ver', 'revisar', 'filmes', 'comentar', 'cadastrar', 'ver-arquivo'];
const DESIGNER: Permissao[] = [...BASE, 'producoes', 'pedir-arte', 'campanhas'];
interface Papel {
  nome: string;
  papel: { id: string; nome: string };
  permissoes: Permissao[];
  area: 'designer' | 'editor' | 'redator';
  /** o nome ligado ao cadastro */
  designer?: string;
  editor?: string;
}
export const PAPEIS = {
  producaoDaEdicao: { nome: 'Rui Paiva', papel: { id: 'produtor-edicao', nome: 'Produtor da edição' }, permissoes: [...BASE, 'editar', 'pedir-arte', 'escrever-da-equipe', 'prazo', 'campanhas', 'ilhas', 'pauta', 'escala-edicao', 'roteiros-de-todos'], area: 'editor', editor: 'Rui Paiva' },
  producaoDoDesign: { nome: 'Vera Castro', papel: { id: 'produtor', nome: 'Produtor do design' }, permissoes: [...DESIGNER, 'prazo', 'escala-arte', 'cadastros', 'apagar', 'acervo', 'manutencao', 'excluir-arquivo', 'roteiros-de-todos'], area: 'designer', designer: 'Vera Castro' },
  administrador: { nome: 'Helena Couto', papel: { id: 'admin', nome: 'Administrador' }, permissoes: [...DESIGNER, 'editar', 'escrever', 'escala-arte', 'pauta', 'escala-edicao', 'configuracao'], area: 'designer' },
  redator: { nome: 'Rita Sales', papel: { id: 'redator', nome: 'Redator' }, permissoes: [...BASE, 'escrever', 'campanhas'], area: 'redator' },
  designer: { nome: 'Duda Lima', papel: { id: 'designer', nome: 'Designer' }, permissoes: DESIGNER, area: 'designer', designer: 'Duda Lima' },
} satisfies Record<string, Papel>;

/** Cada tela do manifesto: quem está usando e como está o dia. */
export const TELAS: Record<string, { quem: keyof typeof PAPEIS; dia?: Dia }> = {
  'colunas-design': { quem: 'producaoDoDesign' },
  'colunas-edicao': { quem: 'producaoDaEdicao' },
  'claquete-comum': { quem: 'producaoDaEdicao' },
  'claquete-em-dia': { quem: 'producaoDaEdicao', dia: 'em-dia' },
  'equipe-comum': { quem: 'producaoDoDesign' },
  'equipe-livre': { quem: 'producaoDoDesign', dia: 'livre' },
  'botao-pendencias': { quem: 'administrador' },
  'botao-redator': { quem: 'redator' },
  'campanha': { quem: 'designer' },
  'vencidos-comum': { quem: 'designer' },
  'vencidos-muitos': { quem: 'designer', dia: 'muitos-vencidos' },
  'vencidos-nenhum': { quem: 'designer', dia: 'em-dia' },
};
let eu: Papel = PAPEIS.designer;
/** A tela que o servidor passa a responder, com o dia de volta ao começo. */
export function responderPor(tela: string) {
  eu = PAPEIS[TELAS[tela].quem];
  comecarODia(TELAS[tela].dia ?? 'comum');
  comecarAPauta();
}

let vez = 0;
const euMesmo = () => ({ nome: eu.nome, email: EMAIL(eu.nome) });
const aberta = (id: unknown) => producaoAberta(String(id), eu.designer ?? null, eu.editor ?? null, naPautaDe(String(id)));
const cardEAberta = (id: unknown) => ({ feito: { eventos: [], trello: [] }, producao: uma(id)?.card, aberta: aberta(id) });
const anexoNovo = (nome: string): AnexoDoCard => ({ id: `anexo-${++vez}`, nome, mime: 'application/octet-stream', tamanho: 240_000, em: as(0, '10:20'), quem: eu.nome, caminho: '' });
const emPartes = (p: Producao): CardComPartes => {
  const partes = p.artes.map((a) => ({ nome: a.nome, feita: a.feita }));
  const { id, claquete, praca, etapa, atracao, prazo, designers, artes } = p.card;
  return { id, claquete, apelido: '', praca, etapa, atracao, prazo, descricao: p.descricao, roteiro: null, conta: { entregues: artes.entregues, total: artes.aProduzir ?? 0 }, artes: partes.filter((a) => !ehAlteracao(a.nome)), alteracoes: partes.filter((a) => ehAlteracao(a.nome)), anexos: [], designers };
};

type Corpo = Record<string, unknown>;

function naConversa(p: Producao, resto: string, metodo: string, corpo: Corpo): unknown {
  if (!resto && metodo === 'GET') return { comentarios: p.conversa.filter((c) => !c.apagado), ultimaVisita: null, pessoas: PESSOAS, escreve: true, admin: eu.papel.id === 'admin', eu: EMAIL(eu.nome) };
  if (!resto) {
    const comentario = { id: `c-${++vez}`, fio: (corpo.fio as string | undefined) ?? null, autor: euMesmo(), papel: eu.papel.nome, texto: String(corpo.texto ?? ''), criadoEm: as(0, '10:20'), ancora: null, resolvido: null };
    p.conversa.push(comentario);
    return { comentario };
  }
  if (resto === 'visto') return { vistos: [] };
  if (resto === 'arquivo') return { arquivo: anexoNovo('arquivo') };
  const [id, acao] = resto.split('/');
  const comentario = p.conversa.find((c) => c.id === id);
  if (!comentario) return undefined;
  if (acao === 'editar') Object.assign(comentario, { texto: corpo.texto, editadoEm: as(0, '10:20') });
  else comentario.apagado = acao === 'apagar';
  return { comentario };
}

function noPedido(acao: string, metodo: string, corpo: Corpo): unknown {
  if (!acao && metodo === 'GET') return doPedido();
  if (!acao) {
    const r = salvarOPedido(corpo);
    return { ...r, aberta: aberta(r.producao.id) };
  }
  if (acao === 'rascunho') {
    mundo.pedido.rascunho = metodo === 'DELETE' ? null : (corpo as Record<string, unknown>);
    return { rascunho: mundo.pedido.rascunho, anexos: mundo.pedido.anexos };
  }
  if (acao === 'anexo') return { anexo: anexoNovo('arquivo') };
  if (acao === 'anexo/tirar') return { ok: true };
  if (acao === 'sugestoes') return { parecidas: [], igual: null };
  if (acao === 'desfazer') return voltar(String(corpo.pedido)), { desfeito: true, producao: null };
  return undefined;
}

function naProducao(rota: string, metodo: string, q: URLSearchParams, corpo: Corpo): unknown {
  const p = uma(corpo.producao ?? q.get('producao'));
  if (rota === 'por-praca') return producoesPorPraca(eu.designer ?? null);
  if (rota === 'aberta') return aberta(q.get('producao'));
  if (rota === 'texto') return { roteiro: null };
  if (rota === 'busca') {
    const termo = (q.get('q') ?? '').toLowerCase();
    const achadas = cards().filter((c) => c.claquete.toLowerCase().includes(termo));
    return { cards: achadas, total: achadas.length, pagina: 1, mais: false };
  }
  if (rota === 'pedido' || rota.startsWith('pedido/')) return noPedido(rota.slice('pedido/'.length), metodo, corpo);
  if (rota === 'juntar' && metodo === 'GET') return { sugeridos: [], outros: cards().filter((c) => c.id !== p?.card.id) };
  if (rota === 'juntar/partes') {
    const [sai, fica] = [p, uma(corpo.destino ?? q.get('destino'))];
    return sai && fica && { sai: emPartes(sai), fica: emPartes(fica), visto: '', pessoas: PESSOAS, podePrazo: eu.permissoes.includes('prazo') };
  }
  if (rota === 'juntar') {
    const fica = uma(corpo.destino);
    if (!p || !fica) return undefined;
    juntar(p, fica);
    return { feito: { producao: p.card.id, destino: fica.card.id }, producao: p.card.id, destino: fica.card };
  }
  const conversa = /^([^/]+)\/conversa\/?(.*)$/.exec(rota);
  if (conversa) {
    const dela = uma(conversa[1]);
    return dela && naConversa(dela, conversa[2], metodo, corpo);
  }
  if (!p) return undefined;
  if (rota === 'etapa') return { feito: mudarAEtapa(p, corpo.etapa as ColunaDoBloco, eu.designer ?? null), producao: p.card };
  if (rota === 'desfazer') {
    const de = p.card.etapa;
    voltar(`etapa:${p.card.id}`);
    const card = uma(p.card.id)!.card;
    return { feito: { antes: de, depois: card.etapa, semCard: false }, producao: card };
  }
  if (rota === 'nota') {
    p.notas[String(corpo.arte)] = { texto: String(corpo.texto ?? ''), quem: eu.nome, em: as(0, '10:20') } as never;
    return { ok: true, aberta: aberta(p.card.id) };
  }
  if (rota.startsWith('anexo')) return { anexo: anexoNovo('arquivo'), aberta: aberta(p.card.id) };
  if (rota === 'apagar') {
    guardar(`apagar:${p.card.id}`);
    mundo.producoes = mundo.producoes.filter((x) => x !== p);
    return { feito: { eventos: [], trello: [] }, producao: p.card.id, trello: null };
  }
  const antes = p.descricao;
  if (fazerNoCard(rota, corpo) || ['caminhos', 'filme', 'arte-em-duvida', 'etiqueta', 'devolver'].includes(rota)) return { ...cardEAberta(p.card.id), antes };
  return undefined;
}

function resposta(caminho: string, metodo: string, corpo: Corpo): unknown {
  const [rota, busca = ''] = caminho.split('?');
  const q = new URLSearchParams(busca);
  const quem = { nome: eu.nome, permissoes: eu.permissoes, designer: eu.designer ?? null, editor: eu.editor ?? null };
  if (rota === '/api/eu') return { ...euMesmo(), origem: 'senha', papel: eu.papel, permissoes: eu.permissoes, minhasPracas: null, areas: [eu.area], area: eu.area, tour: { revisao: '2027-01-01' }, preferencias: {} };
  // o Sair com a senha da rede recarrega a página: aqui, o protótipo recomeça
  if (rota.startsWith('/api/eu/') || rota === '/api/sair') return { ok: true };
  if (rota === '/api/inicio') return hojeDe(quem);
  if (rota === '/api/inicio/avisos') return { avisos: [] };
  if (rota === '/api/inicio/escala') return escalaDaEquipe(q.get('equipe') as EquipeDaEscala, q.get('semana')!, quem);
  if (rota === '/api/inicio/aberto') return { ok: true };
  if (rota === '/api/prioridade') {
    const mudam = cards().filter((c) => (corpo.producoes as string[] | undefined)?.includes(c.id));
    const alta = !mudam.some((c) => c.alta);
    for (const c of mudam) c.alta = alta;
    return { alta, feito: { producoes: mudam.map((c) => ({ producao: c.id, antes: !alta })), trello: [] } };
  }
  if (rota === '/api/linha-do-tempo') return { producao: q.get('card'), eventos: [] };
  if (rota === '/api/etiquetas-da-arte') return { escolhas: [] };
  if (rota === '/api/etiquetas-da-edicao') return { lista: [] };
  if (rota === '/api/avisos') return { roteiros: {}, cards: {}, aprovacao: { aprovar: 0, corrigir: 0 } };
  if (['/api/cores', '/api/apelidos', '/api/roteiros', '/api/filmes/previas'].includes(rota)) return [];
  if (rota === '/api/vocabulario') return { programas: ATRACOES.map((nome) => ({ nome, chaves: [nome] })), redatores: ['Rita Sales'], editores: EDITORES, pauta: [] };
  if (rota === '/api/pauta/editada') return { ok: true, antes: null, aberta: aberta(corpo.producao) };
  if (rota === '/api/campanhas/verao') return paginaDaCampanha(eu.designer ?? null, publicadas());
  if (rota === '/api/montar-pauta') {
    const dia = q.get('dia')!;
    return metodo === 'PUT' ? noMontar('gravar', dia, corpo as Record<string, never>) : diaDoMontar(dia);
  }
  if (rota.startsWith('/api/montar-pauta/')) {
    const dia = q.get('dia')!;
    const acao = rota.slice('/api/montar-pauta/'.length);
    if (acao === 'claquetes') return claquetesDoMontar(dia);
    if (acao === 'casam') return { casam: {} };
    if (acao === 'foto') return { dia, foto: null, daFoto: null, diferencas: null };
    if (acao === 'ausencias') return metodo === 'POST' ? marcarAusencia(dia, corpo as never) : ausenciasDoMontar(dia);
    if (acao === 'ausencias/apagar') {
      mundo.ausencias = mundo.ausencias.filter((a) => a.id !== corpo.id);
      return ausenciasDoMontar(dia);
    }
    if (acao === 'ausencias/onde') return { escalada: ondeEsta(q.get('editor') ?? '', q.get('de') ?? '', q.get('ate') ?? '') };
    return noMontar(acao, dia, corpo as Record<string, never>);
  }
  if (rota.startsWith('/api/producoes/')) return naProducao(decodeURIComponent(rota.slice('/api/producoes/'.length)), metodo, q, corpo);
  return undefined;
}

window.fetch = async (alvo, init) => {
  const caminho = String(alvo instanceof Request ? alvo.url : alvo);
  const metodo = init?.method ?? 'GET';
  const dado = resposta(caminho, metodo, typeof init?.body === 'string' ? (JSON.parse(init.body) as Corpo) : {});
  // o robô de cliques lê o console: a rota sem resposta aparece nele
  if (dado === undefined) console.error(`sem resposta no protótipo: ${metodo} ${caminho}`);
  return new Response(JSON.stringify(dado ?? { erro: 'Não deu para fazer isso agora.' }), { status: dado === undefined ? 404 : 200, headers: { 'content-type': 'application/json' } });
};
// sem a escuta ao vivo: uma conexão que nunca abre
window.WebSocket = class extends EventTarget {
  close() {}
  send() {}
} as unknown as typeof WebSocket;
