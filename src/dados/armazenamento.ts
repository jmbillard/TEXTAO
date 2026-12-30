import { oQuePodeNoMontar, type OQuePodeNoMontar } from '../modelo/permissoesDoMontar';
import type { PessoaPeloNome } from '../modelo/cardResumido';
import type { VoltaDoEnvio } from '../modelo/botaoDaRevisao';
import type { CardComPartes, Escolhas as EscolhasDoJuntar, MudancasNasArtes } from '../modelo/escolhasDoJuntar';
import type { CaminhosDaArte } from '../modelo/caminhosDaArte';
import type { QualCaminhoDoFilme, RegraDosCaminhosDosFilmes } from '../modelo/caminhosDoFilme';
import type { CampoDoEspelho, LigacaoDoEspelho } from '../modelo/espelhoDosFilmes';
import type { Comentario } from '../modelo/comentarios';
import type { UsoDeIa } from '../modelo/usoDeIa';
import type { EtiquetaDaEdicao } from '../modelo/etiquetas';
import type { AjusteDosCaminhos, PastasDaAtracao, QualCaminho, SubpastaDaSaida } from '../modelo/caminhosDoCard';
import { CHAVE_DAS_SECOES, comASecao, funcaoNoCard, secoesAbertas, type FuncaoNoCard, type SecaoDoCard } from '../modelo/secoesDoCard';
import type { Ausencia, EscaladaNoDia, PainelDasAusencias } from '../modelo/ausencias';
import type { ConflitoDeKey, PastaDaArea } from '../modelo/atracoesDaConfiguracao';
import { chaveDoArquivo, naPauta, redatoresDoCadastro, registrarVocabulario, type VocabularioExterno } from '../modelo/vocabularios';
import { registrarPracas } from '../modelo/pracas';
import { registrarCodigosDeVersao, type CodigoDeVersao } from '../modelo/codigosDeVersao';
import { ADMIN, TODAS, ehPermissao, leOsRoteirosDeTodos, pode as podeNoPapel, recusaDaClaquete, recusaDaPraca, type Permissao } from '../modelo/papeis';
import { dadoAdiantado, largarOsAdiantados } from './adiantado';
import { buscar, semORuidoDaRede } from './buscar';
import { CABECALHO_DO_VER_COMO, PARAMETRO_DO_VER_COMO, permissoesVistas, type PapelParaVer } from '../modelo/verComo';
import { areaDeEntrada, areasDaPessoa, chaveDaExibicao, ehArea, exibicaoDaArea, type Area, type AreaDosRoteiros, type Exibicao } from '../modelo/areas';
import type { CicloDoRoteiro } from '../modelo/cicloDoRoteiro';
import type { AvisoDoHoje } from '../modelo/avisosDoHoje';
import type { ArtesDoRoteiro } from '../modelo/artesDoRoteiro';
import type { DicaNoCard } from '../modelo/copiaDasArtes';
import type { RascunhoGuardado } from '../modelo/pedidoAvulso';
import { redatorNoTexto, sugestoesDoRedator, type RedatorDoHistorico } from '../modelo/redator';
import { artesParaOCard, artesUnicas, exportar, quantasAProduzir } from '../modelo/exportar';
import { manterAsDuas, substituirVersao } from '../modelo/versoes';
import { SUBSTITUIU } from '../modelo/versoesDoTexto';
import type { EventoDaLinha, ProducaoDaLinha } from '../modelo/linhaDoTempo';
import type { Versao as VersaoDaChamada } from '../modelo/pauta';
import { CHAVE_DO_CODIGO_DAS_VERSOES, mostraOCodigoDasVersoes, type VersoesDaChamada } from '../modelo/versoesDoRoteiro';
import { CHAVE_DA_LISTA_DE_ARTES, listaDeArtesRecolhida } from '../modelo/listaDeArtes';
import { CHAVE_DO_TEMPO_DA_REVISAO, tempoDaRevisaoAbertoDe } from '../modelo/tempoDaRevisao';
import { CHAVE_DA_COLUNA, colunaRecolhida, paginasQueVe } from '../modelo/paginasDaConfiguracao';
import { corEscolhida, registrarCores } from './cores';
import { comExemplo, ehDoTour } from '../tour/exemplo';
import { bytesDaMiniaturaAntiga, ehMiniaturaAntiga } from '../modelo/miniaturaDoArquivo';
import type { AvisosDaImportacao, Escolhas, LinhaDaImportacao, LinhaDoAcervo, PlacarDaImportacao, RegraLembrada } from '../../servidor/importacao-do-acervo.mjs';
import { novoId, type ArteDoAcervo, type Meta, type NaProducao, type NoJSON, type Pessoa, type ProducaoCompleta, type Roteiro, type SugestaoRedator, type TrechoDaDecupagem } from '../modelo/tipos';
import type { MudancaNosTrechos } from '../modelo/trechosDaDecupagem';
import type { EstadoDoEscrito } from '../modelo/escrito';
import type { AcaoDaAprovacao, AprovacaoDoRoteiro, EstadoDaAprovacao, LeituraDoAprovador, ParaAprovar } from '../modelo/aprovacao';
import type { ClaqueteConferida } from '../modelo/enviar';

/* Camada de persistência. Duas implementações com a mesma interface:
   - servidor (SQLite, com dono, público/privado e histórico), quando a API responde;
   - navegador (IndexedDB), quando o app roda como site estático. */

export interface Resumo {
  id: string;
  meta: Meta;
  /** As artes a produzir (`quantasAProduzir`): sem as que já existem e as que não vão ser produzidas, como o checklist. */
  nArtes: number;
  /** As versões da chamada lidas nas artes do roteiro guardado (#120), na ordem do padrão; ausente fora do servidor. */
  versoesLidas?: VersaoDaChamada[];
  /** As versões da chamada do card da agenda (#121), prontas: as à mão no apelido, as da planilha ou as do roteiro (#334). */
  versoesDaChamada?: VersoesDaChamada;
  /** A claquete como a planilha da edição a escreve (#334), achada pela chave; ausente sem a linha na planilha. */
  planilha?: string;
  atualizadoEm: string;
  dono: Pessoa | null;
  publico: boolean;
  podeEditar?: boolean;
  /** Servidor em modo aberto: todos veem e editam tudo. */
  aberto?: boolean;
  /** Quem mexeu por último depois que o roteiro chegou. */
  revisadoPor?: Pessoa | null;
  /** Compartilhado com pessoas específicas. */
  compartilhado?: boolean;
  meu: boolean;
  /** O que aconteceu ao mandar para o Trello. */
  trello?: EnvioTrello;
  /** O arquivo que subiu está guardado no servidor (vira o PDF do card). */
  temOriginal?: boolean;
  /** O Roteiro escrito no PROMeiro (#189): o estado; ausente no que chegou de fora. */
  escrito?: EstadoDoEscrito;
  /** Quando o Roteiro escrito no PROMeiro começou (só nele). */
  criadoEm?: string;
  /** A pessoa foi convidada pelo autor (só no Roteiro escrito no PROMeiro). */
  convidado?: boolean;
  /** O roteiro da fila que saiu do Enviar (#194): o id do Roteiro escrito no PROMeiro de onde veio. */
  escritoDe?: string;
  /** Os avisos de comentário que a pessoa ainda não viu neste roteiro (#192): a bolinha na lista. */
  avisos?: { n: number; mencao: boolean };
  /** A aprovação do escrito (#425): o estado; ausente sendo escrito e nunca mandado. */
  aprovacao?: EstadoDaAprovacao;
  /** #571: a etapa da Produção que o roteiro herdou (o envio "herdado", #426 e #347) e que espera a revisão; ausente
      nos outros. Entregue, o roteiro sai da conta da Fila e da tecla R, mas continua na lista dela. */
  etapaDaProducao?: 'entrada' | 'produzindo' | 'entregue';
}
export interface EnvioTrello {
  /** "duplicado": a claquete já tinha entrado hoje na produção da arte (pelo upload antigo). "herdado" (#347): o
      reenvio (V2 ou letra) que ficou com o card do envio anterior e espera a revisão enviar as artes a ele. */
  estado: 'enviando' | 'enviado' | 'duplicado' | 'erro' | 'herdado';
  /** o card do Trello (o id): a linha do tempo da Produção é lida por ele */
  card?: string;
  url?: string;
  erro?: string;
  em: string;
  por?: string;
  /** #645: o envio parou no meio, e o card pode estar incompleto; enviar de novo completa o mesmo card */
  incompleto?: boolean;
}
export interface Versao {
  n: number;
  criadoEm: string;
  por: Pessoa | null;
  motivo: string;
}
export interface ConteudoVersao {
  n: number;
  criadoEm: string;
  meta: Meta;
  doc: NoJSON;
}

/** A releitura de um roteiro aberto: com o mesmo texto guardado, a tela fica com a leitura que já tinha. */
export const releitura = (antes: Leitura | undefined, agora: Leitura): Leitura => {
  if (antes?.estado !== 'ok') return agora;
  // foi apagado, e o que está na tela não ficou em histórico nenhum: a folha continua, só para ler e copiar
  if (agora.estado === 'apagado' && agora.lapide && !agora.lapide.guardado) return { ...antes, apagado: agora.lapide };
  const mesma = agora.estado === 'ok' ? agora.roteiro.troca === antes.roteiro.troca : agora.estado === 'erro' && !!antes.roteiro.semSala;
  return mesma ? antes : agora;
};

/** O roteiro apagado, como o servidor lembra dele: a claquete, quem apagou, quando e, se houver, a versão nova. */
export interface Lapide {
  claquete: string;
  por: string;
  /** ISO */
  em: string;
  /** o id da versão nova (um roteiro vivo com a mesma chave da claquete) */
  substituto?: string;
  /** o que esta pessoa escreveu nele foi para o histórico da versão nova */
  guardado?: true;
}
/** O que veio ao abrir um roteiro pelo id: ele, ou por que não deu (a tela de link quebrado diz qual). */
export type Leitura =
  | { estado: 'ok'; roteiro: Roteiro; /** foi apagado com a folha aberta */ apagado?: Lapide }
  | { estado: 'apagado'; lapide?: Lapide }
  | { estado: 'sem-permissao' }
  | { estado: 'nao-existe' }
  | { estado: 'erro'; mensagem: string };
/** O roteiro da leitura, quando ela deu certo. */
export const roteiroDa = (l: Leitura): Roteiro | undefined => (l.estado === 'ok' ? l.roteiro : undefined);

export interface Armazenamento {
  /** "servidor" guarda por conta, com histórico; "navegador" guarda só neste computador. */
  tipo: 'servidor' | 'navegador';
  /** `soSemCard`: só os que ainda não foram ao Trello, para quem conta a fila sem precisar dos enviados (no navegador,
      sem o Trello, são todos). */
  listar(quais?: { soSemCard?: boolean }): Promise<Resumo[]>;
  /** Nunca falha: a rede caída também é uma leitura (estado "erro"). `abreAFolha`: quem lê para abrir a folha de escrita
      (e só ela) manda a ficha da aba e pode ganhar a vez de preencher a sala (#618). */
  ler(id: string, abreAFolha?: boolean): Promise<Leitura>;
  /** `marco` registra uma versão no histórico (ex.: "exportou"). */
  /** automatico: o app preencheu sozinho (não conta como revisão de quem está usando). */
  salvar(roteiro: Roteiro, marco?: string, automatico?: boolean): Promise<void>;
  apagar(id: string): Promise<void>;
  versoes(id: string): Promise<Versao[]>;
  lerVersao(id: string, n: number): Promise<ConteudoVersao>;
  /** As outras pessoas que já usaram a plataforma. */
  usuarios(): Promise<Pessoa[]>;
  /** Como anda na produção da arte o que já está no Trello, por roteiro (lido do Teable), e quais roteiros (enviados
      ou na fila de revisão) estão na lista de prioridade. */
  andamento(): Promise<Record<string, Andamento>>;
}

export interface Andamento {
  /** FINALIZADO, EM APROVAÇÃO, PRODUZINDO, AGUARDANDO MATERIAL, PEDIDO DE ALTERAÇÃO, CAIU, FILME */
  status: string[];
  designers: string[];
  entregue: boolean;
  entrega: string | null;
  /** Quando o card entrou na produção da arte (a data_entrada da ARTE_producao, ISO). */
  entrada?: string | null;
  /** A claquete como está hoje na produção da arte (o nome do card no Trello): é a que a tela mostra. Só para mostrar;
      o nome guardado no PROMeiro não muda. Ausente quando a produção não tem o nome. */
  claquete?: string;
  /** Quantas artes foram para a produção da arte, cada uma uma vez (a coluna "artes" do Teable). Ausente quando a
      coluna está vazia: vale a contagem do PROMeiro (`Resumo.nArtes`). */
  artes?: number;
  /** A claquete está na lista de prioridade (a mesma que dá a prioridade ALTA no envio). Vem também para os roteiros
      da fila de revisão, com o andamento vazio. */
  prioridade?: true;
  /** As campanhas das Produções do card (#181), a primeira ligada primeiro: a etiqueta do card da agenda. Só do
      PROMeiro; ausente sem campanha. */
  campanhas?: CampanhaDoCard[];
  /** O prazo da Produção do card (#222, o instante ISO): por entrega, o card que ainda não saiu fica no dia dele. Só do
      PROMeiro; ausente ou null sem Produção ou sem prazo. */
  prazo?: string | null;
  /** A Produção do card (#241, o id): o card resumido da Agenda abre o card completo dela. Ausente sem Produção. */
  producao?: string;
  /** O card da Produção (#455), o mesmo das Produções: o card compacto da coluna da Agenda (o nome, a prioridade e a
      atração dela). Ausente sem Produção: vale o minicard do roteiro. */
  card?: CardDaProducao;
}

/* ---------- navegador ---------- */

const BANCO = 'roteirista';
const LOJA = 'roteiros';

function abrir(): Promise<IDBDatabase> {
  return new Promise((ok, erro) => {
    const req = indexedDB.open(BANCO, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(LOJA, { keyPath: 'id' });
    req.onsuccess = () => ok(req.result);
    req.onerror = () => erro(req.error);
  });
}
async function operar<T>(modo: IDBTransactionMode, acao: (loja: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await abrir();
  try {
    return await new Promise<T>((ok, erro) => {
      const req = acao(db.transaction(LOJA, modo).objectStore(LOJA));
      req.onsuccess = () => ok(req.result);
      req.onerror = () => erro(req.error);
    });
  } finally {
    db.close();
  }
}

const noNavegador: Armazenamento = {
  tipo: 'navegador',
  async listar() {
    const todos = await operar<Roteiro[]>('readonly', (l) => l.getAll());
    return todos
      .sort((a, b) => b.atualizadoEm.localeCompare(a.atualizadoEm))
      .map((r) => ({ id: r.id, meta: r.meta, nArtes: quantasAProduzir(exportar(r)), atualizadoEm: r.atualizadoEm, dono: r.criadoPor ?? null, publico: false, meu: true }));
  },
  ler: (id) =>
    operar<Roteiro | undefined>('readonly', (l) => l.get(id)).then(
      (roteiro): Leitura => (roteiro ? { estado: 'ok', roteiro } : { estado: 'nao-existe' }),
      (e): Leitura => ({ estado: 'erro', mensagem: e instanceof Error ? e.message : String(e) }),
    ),
  async salvar(roteiro) {
    await operar('readwrite', (l) => l.put(roteiro));
  },
  async apagar(id) {
    await operar('readwrite', (l) => l.delete(id));
  },
  versoes: async () => [],
  usuarios: async () => [],
  andamento: async () => ({}),
  lerVersao: async () => {
    throw new Error('Sem histórico neste modo.');
  },
};

/* ---------- servidor ---------- */

let cabecalhos: Record<string, string> = {};
let perfilLocal: Pessoa | null = null;

/** O WebSocket do navegador não envia cabeçalhos; no modo de demonstração o perfil vai na URL. */
export const parametrosDoPerfil = (): Record<string, string> => (perfilLocal?.email ? { email: perfilLocal.email, nome: perfilLocal.nome } : {});
/** Os parâmetros da URL do tempo real (o WebSocket não leva cabeçalhos): o perfil local e o papel visto no "ver como"
    (#404), que o servidor confere como no pedido. */
export const parametrosDoTempoReal = (): Record<string, string> => ({ ...parametrosDoPerfil(), ...(vista ? { [PARAMETRO_DO_VER_COMO]: vista.id } : {}) });

export async function pedir<T>(caminho: string, init?: RequestInit): Promise<T> {
  if (!init) {
    const dado = await dadoAdiantado<T>(caminho, cabecalhos);
    if (dado !== undefined) return dado;
  } else if (init.method && init.method !== 'GET') largarOsAdiantados();
  const r = await buscar(caminho, { ...init, credentials: 'same-origin', headers: { 'content-type': 'application/json', ...cabecalhos, ...init?.headers } });
  if (!r.ok) {
    const erro = (await r.json().catch(() => null)) as { erro?: string } | null;
    // o corpo vai junto: a recusa que parou no meio traz o passo do que já gravou
    throw Object.assign(new Error(erro?.erro ?? `O servidor não respondeu (${r.status}${r.status === 524 ? ', demorou demais' : ''}).`), { status: r.status, corpo: erro });
  }
  return semORuidoDaRede(r.json() as Promise<T>);
}

const ehLapide = (x: unknown): x is Lapide => {
  const l = x as Partial<Lapide> | null;
  return typeof l?.claquete === 'string' && typeof l.por === 'string' && typeof l.em === 'string';
};

/** A ficha desta aba (no sessionStorage, então continua a mesma ao recarregar). O servidor dá a vez de preencher a sala
    à aba, não à leitura: a mesma aba que lê de novo (o modo estrito do React, o recarregar) continua com a vez. A sala ao
    vivo leva a mesma ficha, para a vez cair quando a aba sai sem preencher (#623). */
let abaSemArmazenamento = '';
export function abaDoEditor(): string {
  const nova = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
  try {
    const guardada = sessionStorage.getItem('promeiro:aba');
    if (guardada) return guardada;
    const f = nova();
    sessionStorage.setItem('promeiro:aba', f);
    return f;
  } catch {
    // sem sessionStorage (janela privada, site bloqueado): a ficha vale enquanto a página estiver aberta
    return (abaSemArmazenamento ||= nova());
  }
}

/** Abre o roteiro no servidor: 410 é apagado (com a lápide, quando o servidor sabe), 403 sem permissão, 404 (e o id
    malformado, 400) não existe; a rede caída e o servidor com erro são "erro", para a tela oferecer tentar de novo. */
export async function lerDoServidor(id: string, abreAFolha = false): Promise<Leitura> {
  let r: Response;
  try {
    r = await buscar(`/api/roteiros/${encodeURIComponent(id)}`, { credentials: 'same-origin', headers: { 'content-type': 'application/json', ...(abreAFolha ? { 'x-aba-do-editor': abaDoEditor() } : {}), ...cabecalhos } });
  } catch (e) {
    return { estado: 'erro', mensagem: e instanceof Error ? e.message : String(e) };
  }
  const corpo: unknown = await r.json().catch(() => null);
  if (r.ok && corpo) return { estado: 'ok', roteiro: corpo as Roteiro };
  if (r.status === 410) {
    if (!ehLapide(corpo)) return { estado: 'apagado' };
    const { claquete, por, em, substituto, guardado } = corpo;
    return { estado: 'apagado', lapide: { claquete, por, em, ...(typeof substituto === 'string' ? { substituto } : {}), ...(guardado ? { guardado: true } : {}) } };
  }
  if (r.status === 403) return { estado: 'sem-permissao' };
  if (r.status === 404 || r.status === 400) return { estado: 'nao-existe' };
  return { estado: 'erro', mensagem: (corpo as { erro?: string } | null)?.erro ?? `O servidor não respondeu (${r.status}).` };
}

const noServidor: Armazenamento = {
  tipo: 'servidor',
  listar: ({ soSemCard } = {}) => pedir<Resumo[]>(`/api/roteiros${soSemCard ? '?soSemCard=1' : ''}`),
  andamento: () => pedir<Record<string, Andamento>>('/api/andamento').catch(() => ({})),
  ler: lerDoServidor,
  async salvar(roteiro, marco, automatico) {
    await pedir(`/api/roteiros/${encodeURIComponent(roteiro.id)}`, {
      method: 'PUT',
      headers: { 'x-aba-do-editor': abaDoEditor() },
      body: JSON.stringify({ roteiro, nArtes: quantasAProduzir(exportar(roteiro)), marco, ...(automatico ? { automatico: true } : {}) }),
    });
  },
  async apagar(id) {
    await pedir(`/api/roteiros/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
  versoes: (id) => pedir<Versao[]>(`/api/roteiros/${encodeURIComponent(id)}/versoes`),
  lerVersao: (id, n) => pedir<ConteudoVersao>(`/api/roteiros/${encodeURIComponent(id)}/versoes/${n}`),
  usuarios: () => pedir<Pessoa[]>('/api/usuarios'),
};

/** Nomes da casa e Pauta, quando o servidor está ligado ao Teable. A pauta muda ao longo do dia. */
export async function atualizarVocabulario() {
  if (armazenamento.tipo !== 'servidor') return;
  const v = await pedir<VocabularioExterno>('/api/vocabulario').catch((e) => void (ultimoErroVocabulario = e instanceof Error ? e.message : String(e)));
  if (v) registrarVocabulario(v);
}

/** O apelido de uma Claquete guardado no servidor (#120), pelo id dela (ADR 0015), com o nome que ela mostra (o do
    roteiro mais novo), os roteiros e as Produções dela: só dentro do PROMeiro, o envio leva a original. */
export interface ApelidoGuardado {
  /** o id da Claquete */
  id: string;
  original: string;
  /** o nome novo; '' no apelido só com as versões à mão (a tela mostra a claquete original) */
  apelido: string;
  /** as versões feitas à mão (#152), no padrão ("AH", "MNT"); '' sem elas */
  versoes: string;
  /** as versões que valem, com a origem (à mão, da planilha ou do roteiro, #334) */
  versoesDaChamada?: VersoesDaChamada;
  por: string;
  em: string;
  /** os roteiros da Claquete que a pessoa lê; vazia na Claquete sem roteiro no PROMeiro */
  roteiros: string[];
  producoes: string[];
}
/** De quem é o apelido: do roteiro ou da Produção (a Claquete deles). A linha da pauta sem Produção não tem apelido. */
export type AlvoDoApelido = { roteiro: string } | { producao: string };
/** Os apelidos das claquetes; fora do servidor, nenhum. */
export const lerApelidos = async (): Promise<ApelidoGuardado[]> => (armazenamento.tipo === 'servidor' ? pedir<ApelidoGuardado[]>('/api/apelidos') : []);
/** Dá, troca ou tira o nome do apelido da claquete (o vazio: "voltar ao original") ou as versões à mão (#152; as vazias
    voltam ao valor inicial); o que não vem fica como está. Devolve os apelidos de agora. */
export const gravarApelido = (alvo: AlvoDoApelido, mudanca: { apelido?: string; versoes?: string }) => pedir<ApelidoGuardado[]>('/api/apelidos', { method: 'PUT', body: JSON.stringify({ ...alvo, ...mudanca }) });

/** Quem está com a claquete na Pauta. Pergunta ao servidor; sem resposta, usa a pauta que já veio no vocabulário. */
export async function consultarPauta(claquete: string): Promise<{ editor: string; claquete: string }> {
  if (armazenamento.tipo === 'servidor') {
    const r = await pedir<{ editor: string; claquete: string }>(`/api/pauta?chave=${encodeURIComponent(chaveDoArquivo(claquete))}`).catch(() => null);
    if (r) return r;
  }
  return naPauta(claquete);
}

/* ---------- Trello ---------- */

let trelloLigado = false;
let conectores: Conectores = TODOS_OS_CONECTORES;
let filmesLigado = false;
let novidades = 0;
/** O papel de quem está usando e as permissões dele (#203), como o /api/eu disse. O servidor decide; a tela só esconde
    o que a pessoa não pode. */
let minhasPermissoes: string[] = [];
let meuPapel: { id: string; nome: string } | null = null;
let minhasPracas: string[] | null = null;
/** O e-mail de quem está usando (sem caixa), como o /api/eu disse; vazio sem servidor. */
let meuEmailDoServidor = '';
/** O e-mail de quem está usando (sem caixa); vazio sem servidor. */
export const meuEmail = () => meuEmailDoServidor;
/** É o e-mail de quem está usando? (Quem criou a Produção define o prazo dela, #222.) */
export const souEu = (email: string | null | undefined) => !!email && !!meuEmailDoServidor && email.trim().toLowerCase() === meuEmailDoServidor;
/** Os papéis do "ver como" (#276), como o /api/eu disse: só o Administrador recebe; para os outros, nenhum. */
let papeisDoVerComo: PapelParaVer[] = [];
/** O papel que o Administrador está vendo (#276; o app inteiro desde o #404), ou null: com ele, valem as permissões que
    ele tem e o papel visto também tem, e cada pedido leva o papel no cabeçalho (o servidor confere e responde como o
    papel visto). As praças e o nome continuam os dele. */
let vista: PapelParaVer | null = null;
/** As permissões que valem agora: as de verdade, ou, no "ver como", só as que o papel visto também tem. */
const permissoesQueValem = (): string[] => (vista ? permissoesVistas(minhasPermissoes, vista.permissoes) : minhasPermissoes);
/** Os papéis que o seletor do "ver como" mostra (#276): vazio para quem não é Administrador (sem o seletor). */
export const papeisParaVerComo = (): readonly PapelParaVer[] => (armazenamento.tipo === 'servidor' && meuPapel?.id === ADMIN ? papeisDoVerComo : []);
/** O papel que o app está mostrando no "ver como", ou null (a visão de sempre). */
export const vendoComo = () => vista;
/** Onde o navegador lembra o papel escolhido no "ver como" (#404): vale ao recarregar, até voltar para "Administrador". */
const CHAVE_DO_VER_COMO = 'promeiro.verComo';
const verComoLembrado = (): string | null => {
  try {
    return localStorage.getItem(CHAVE_DO_VER_COMO);
  } catch {
    return null;
  }
};
/** Põe o papel visto (só um da lista do Administrador vale; o resto é a visão de sempre) e o cabeçalho dos pedidos. */
function aplicarVerComo(id: string | null) {
  vista = (id && papeisParaVerComo().find((p) => p.id === id)) || null;
  const { [CABECALHO_DO_VER_COMO]: _antes, ...sem } = cabecalhos;
  cabecalhos = vista ? { ...sem, [CABECALHO_DO_VER_COMO]: vista.id } : sem;
  // as preferências mudadas no papel de antes valiam só na tela (#410): trocar de papel (ou voltar) traz as gravadas
  mudadasNoVerComo = {};
  avisarDasPreferencias();
}
/**
 * O Administrador escolhe no seletor o papel que vê (#276, #404), ou null ("Administrador", a visão de sempre): o app
 * inteiro passa a seguir o papel, os pedidos levam o papel (o servidor confere) e a escolha fica lembrada neste
 * navegador. Quem não é Administrador não escolhe nada.
 */
export function escolherVerComo(id: string | null) {
  aplicarVerComo(id);
  try {
    if (vista) localStorage.setItem(CHAVE_DO_VER_COMO, vista.id);
    else localStorage.removeItem(CHAVE_DO_VER_COMO);
  } catch {
    /* sem armazenamento local, vale só nesta visita */
  }
}
/** A pessoa pode? Com a praça, as permissões que mudam as coisas valem só nas praças dela (#203). Sem servidor (os
    roteiros só neste navegador), tudo é dela. No "ver como" (#276), só o que o papel visto também pode. */
export const pode = (permissao: Permissao, praca?: string | null) => armazenamento.tipo !== 'servidor' || podeNoPapel({ permissoes: permissoesQueValem(), pracas: minhasPracas }, permissao, praca);
/** A pessoa lê os roteiros de todos (a aba Todos dos Roteiros): a mesma regra do servidor. */
export const leRoteirosDeTodos = () => armazenamento.tipo !== 'servidor' || leOsRoteirosDeTodos({ permissoes: permissoesQueValem(), pracas: minhasPracas });
/** Por que a pessoa não pode mexer nesta praça ("só para quem é de SP"), ou null: o motivo da ação desabilitada. */
export const motivoDaPraca = (permissao: Permissao, praca?: string | null) => (armazenamento.tipo === 'servidor' ? recusaDaPraca({ permissoes: permissoesQueValem(), pracas: minhasPracas }, permissao, praca) : null);
/** Por que a pessoa não pode mexer nesta claquete do Montar a pauta (#212: "é do Rio: só para quem é de SP"), pelas
    praças das Produções dela, ou null. Sem as praças (a claquete que a tela ainda não conhece), o servidor decide. */
export const motivoDaClaquete = (pracas: readonly string[] | undefined) => (armazenamento.tipo === 'servidor' && pracas ? recusaDaClaquete({ permissoes: permissoesQueValem(), pracas: minhasPracas }, pracas) : null);
/** As praças de quem está usando (#203; null: todas, e sem servidor também). */
export const minhasPracasNoPapel = () => (armazenamento.tipo === 'servidor' ? minhasPracas : null);
/** O papel de quem está usando (null sem servidor). */
export const papelDeQuemUsa = () => (armazenamento.tipo !== 'servidor' ? null : vista ? { id: vista.id, nome: vista.nome } : meuPapel);
/** O Convidado sem o OK (#203): só a tela de espera. */
export const naEspera = () => armazenamento.tipo === 'servidor' && !minhasPermissoes.includes('ver');
/** Quem está usando vê a Configuração (e o Andamento): o menu do perfil mostra as duas. */
/** As permissões de quem usa (#269: os blocos do Hoje e os caminhos do celular); sem o servidor, todas. */
export const permissoesDeQuemUsa = (): readonly Permissao[] => (armazenamento.tipo === 'servidor' ? (permissoesQueValem().filter(ehPermissao) as Permissao[]) : TODAS);
export const souAdministrador = () => armazenamento.tipo === 'servidor' && permissoesQueValem().includes('configuracao');
/** O Administrador de verdade (o papel, não a permissão), agindo como ele mesmo (fora do "ver como"): a regra do
    `administraDeVerdade` do servidor, para o que é só dele (as Pendências, #594). */
export const souAdministradorDeVerdade = () => armazenamento.tipo === 'servidor' && !vista && meuPapel?.id === ADMIN;
/** O que esta instância tem, para as páginas da Configuração (#436): o Trello, a tela dos Filmes e (#437) o Teams. */
export const instanciaDasPaginas = () => ({ trello: temConector('trello'), filmes: haTelaDeFilmes(), teams: temConector('teams'), demonstracao: ehDemonstracao() });
/** As permissões que abrem páginas da Configuração: sem servidor, nenhuma (só as Preferências, guardadas no aparelho). */
export const permissoesDaConfiguracao = () => (armazenamento.tipo === 'servidor' ? permissoesQueValem() : []);
/** As páginas da Configuração que quem está usando vê (#218): as Preferências sempre, até sem servidor. */
export const minhasPaginasDaConfiguracao = () => paginasQueVe(permissoesDaConfiguracao(), instanciaDasPaginas());
/** Quem vê a Correção de grafia (#114): quem tem a manutenção, com o servidor (ela só pede a ele) e fora da
    demonstração (#583: ela lê a pauta do Teable). */
export const haCorrecaoDeGrafia = () => armazenamento.tipo === 'servidor' && !ehDemonstracao() && pode('manutencao');
/** Quem está usando monta a pauta (#123; o Produtor, #203): vê e usa o "Montar a pauta". */
export const souCoordenacao = () => armazenamento.tipo === 'servidor' && permissoesQueValem().includes('pauta');
/** O que quem está usando pode no Montar a pauta (#373): entrar (com a pauta ou a Escala da edição), a pauta, a escala
    e o Colar da planilha (as duas). Sem servidor, nada: o Montar é do servidor. */
export const noMontar = (): OQuePodeNoMontar => oQuePodeNoMontar(armazenamento.tipo === 'servidor' ? permissoesQueValem() : []);
/** Quantas novidades há no quadro (quem entrou, quem saiu), da última verificação: o pontinho no menu do perfil. */
export const novidadesNoQuadro = () => (souAdministrador() ? novidades : 0);
/** O servidor sabe mandar para o Trello (TRELLO_KEY, TRELLO_TOKEN e TRELLO_LISTA configurados). */
export const temTrello = () => armazenamento.tipo === 'servidor' && trelloLigado;
/** O conector está configurado nesta instância (#436, ADR 0013)? Sem ele, nenhuma tela fala dele nem avisa por falta
    dele. Não é o `temTrello` (o envio ligado: a chave, o token e a lista): o Trello configurado sem a lista continua
    um conector, e a tela diz o que falta. */
export const temConector = (qual: keyof Conectores) => armazenamento.tipo === 'servidor' && conectores[qual];
/** A tela dos Filmes existe nesta instância (#436)? Com a prévia ligada (`temFilmes`) ou com o Teable, de onde a agenda
    e o banco de filmes são lidos. Sem os dois, ela não aparece (nem pelo endereço). */
export const haTelaDeFilmes = () => telaDeFilmesNaInstancia({ previa: temFilmes(), teable: temConector('teable') });

/** A miniatura de um arquivo dos Arquivos da escrita (21/12/2026) sobe ao banco do PROMeiro, para o roteiro dela (só
    quem o edita envia), e volta a referência que a meta guarda. Sem o servidor (o navegador, o tour), ela fica como veio: não há para onde subir. */
export async function subirMiniatura(miniatura: string, roteiro: string): Promise<string> {
  if (armazenamento.tipo !== 'servidor' || !ehMiniaturaAntiga(miniatura)) return miniatura;
  const { tipo, dados } = bytesDaMiniaturaAntiga(miniatura);
  const r = await pedir<{ miniatura: string }>('/api/miniaturas', { method: 'POST', headers: { 'content-type': tipo, 'x-roteiro': roteiro }, body: dados, signal: AbortSignal.timeout(15_000) });
  return r.miniatura;
}

/** Guarda o arquivo como veio: é ele que vira o PDF anexado ao card. */
/** O texto do original, parágrafo a parágrafo, com o sublinhado (e negrito, itálico) exatamente como veio. */
export type TextoOriginal = { t: string; u?: 1; b?: 1; i?: 1 }[][];

export async function guardarOriginal(id: string, arquivo: File, texto?: TextoOriginal) {
  if (armazenamento.tipo !== 'servidor' || ehDoTour(id)) return;
  const r = await buscar(`/api/roteiros/${encodeURIComponent(id)}/original`, {
    method: 'PUT',
    credentials: 'same-origin',
    headers: { ...cabecalhos, 'content-type': arquivo.type || 'application/octet-stream', 'x-arquivo': encodeURIComponent(arquivo.name) },
    body: arquivo,
  });
  if (!r.ok) throw new Error('Não consegui guardar o arquivo original.');
  // é dele que sai o PDF do card quando não há conversão fiel (Stirling): o sublinhado do redator, nem mais nem menos
  if (texto?.length) await pedir(`/api/roteiros/${encodeURIComponent(id)}/original-texto`, { method: 'PUT', body: JSON.stringify({ pars: texto }) }).catch(() => {});
}

/* ---------- aba Filmes: as prévias de filmes ---------- */

/** O servidor lê as prévias de filmes (N8N_FILMES_LER configurado). */
export const temFilmes = () => armazenamento.tipo === 'servidor' && filmesLigado;

export interface CaixaDaPagina {
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface FilmeLido {
  titulo: string;
  ano: number | null;
  sessao: string;
  data: string;
  inedito: boolean;
  /** o pôster da página (a posição na ordem de leitura), ou null */
  poster: number | null;
  /** a pessoa subiu o filme da Sessão da Tarde para a vaga dele na fileira de cima (e ele pede a sessão) */
  subiu?: boolean;
  /** o título que a leitura trouxe, quando a pessoa o corrigiu (a correção sobrevive a ler a página de novo) */
  tituloLido?: string;
  /** a sessão que a leitura trouxe, quando a pessoa escolheu outra (na pergunta ou na ficha) */
  sessaoLida?: string;
  /** a data, o ano e o inédito que a leitura trouxe, quando a pessoa os corrigiu na ficha (V3) */
  dataLida?: string;
  anoLido?: number | null;
  ineditoLido?: boolean;
  /** o filme que a pessoa acrescentou à mão (V4): a leitura não o achou; a identidade dele */
  acrescentado?: string;
  /** a leitura nova da página não achou este filme, que tinha correção ou já foi enviado: ele espera a pessoa
      decidir se fica ou sai */
  naoAchado?: boolean;
  /** o que a pessoa escolheu no ! (um candidato, "novo" ou um dos anos) */
  escolha?: { filme?: string; ano?: number };
  /** a conferência com o banco; sem o banco configurado, não vem */
  conferencia?: Conferencia;
  /** o resultado do Enviar: o card criado (com o link), quem mandou e quando, ou o erro */
  envio?: EnvioDoFilme;
}
export interface EnvioDoFilme {
  estado: 'enviando' | 'enviado' | 'erro';
  /** o Enviar em que o filme foi (o mesmo do "enviando" ao resultado): a criação dos cards conta por ela */
  rodada?: string;
  card?: string;
  link?: string;
  por?: string;
  em?: string;
  erro?: string;
  avisos?: string[];
}
export interface FilmeDoBanco {
  id: string;
  titulo: string;
  ano: number | null;
}
/** A conferência de um filme lido com o banco: ✓ (ok), ! (atencao, com a pergunta), o Trello (já tem card) ou repetido
    (o mesmo filme, no mesmo dia e na mesma sessão, já está na prévia: vai uma vez só). */
export interface Conferencia {
  marca: 'ok' | 'atencao' | 'trello' | 'repetido';
  /** repetido: a página útil onde está o outro */
  repetido?: { pagina: number };
  /** sem-data (V15): a prévia não traz a data do filme; sem ela não há exibição nem card, e ele não vai no Enviar */
  pergunta?: 'qual-filme' | 'ano-diferente' | 'sem-titulo' | 'sessao' | 'nao-achado' | 'sem-data';
  /** o filme do banco; null é filme novo (ou ainda sem resposta para "qual filme?") */
  filme: FilmeDoBanco | null;
  novo: boolean;
  ano: number | null;
  candidatos?: FilmeDoBanco[];
  /** "sessão: ???": as sessões para escolher, a da coluna do filme na página primeiro (com a data do alto da coluna) */
  sessoes?: { sessao: string; data?: string; coluna?: boolean }[];
  /** "ano diferente": [o da prévia, o do banco] */
  anos?: [number, number];
  link?: string;
  /** a semana da Sessão da Tarde sem título a produzir: a exibição foi gravada, mas não precisou de card (V18) */
  semCard?: boolean;
  /** as artes do card: as novas e as que o filme já tem no acervo */
  artes: { novas: string[]; existentes: string[] };
}
export type MudancaNoFilme = { titulo: string } | { filme: string } | { ano: number } | { subir: true } | { sessao: string } | { fica: true } | { sai: true } | { data: string } | { inedito: boolean };
export interface PaginaDaPrevia {
  numero: number;
  util: number;
  estado: 'esperando' | 'fila' | 'lendo' | 'lida' | 'erro';
  erro: string;
  filmes: FilmeLido[];
  sessoes: string[];
  /** a caixa do pôster, a coluna dele (o cabeçalho, o pôster e a legenda), o que o cabeçalho diz (a data
      "DD/MM/AAAA" e a sessão) e se ele ficou livre porque a pessoa tirou o filme dele da página */
  posteres: { caixa: CaixaDaPagina; coluna?: CaixaDaPagina; data?: string; sessao?: string; doFilmeTirado?: boolean }[];
  vagas: { caixa: CaixaDaPagina; texto: string }[];
  tamanho: { width: number; height: number } | null;
  /** os pôsteres da fileira de cima da página (identidade própria) */
  fileiraDeCima?: number[];
}
/** Um card da prévia: o filme i da página (o número da página no PDF). */
export interface CardDaPrevia {
  numero: number;
  i: number;
}
/** Outra pessoa com a prévia aberta, e o card em que está mexendo (o título sendo corrigido, o balão aberto ou o arrasto). */
export interface PessoaNaPrevia {
  nome: string;
  email: string;
  card?: CardDaPrevia | null;
}
export interface Previa {
  id: string;
  nome: string;
  por: string;
  criada: string;
  /** muda quando muda qualquer coisa da prévia no servidor */
  versao?: string;
  paginas: PaginaDaPrevia[];
  erroDaConferencia?: string;
  /** o envio ao Trello está configurado? (sem a lista dos filmes, por exemplo, não está) */
  envio?: { ligado: boolean; faltando: string[] };
  /** de onde veio (#157): a subida à mão ou o e-mail (o n8n mandou o PDF inteiro) */
  origem?: OrigemDaPrevia;
  /** chegou por e-mail e ainda não foi preparada (sem páginas, ou com página que não chegou): o navegador prepara */
  porPreparar?: boolean;
  /** a prévia que esta corrige (o mesmo nome, outro PDF, chegado por e-mail); null quando não corrige nenhuma */
  corrige?: string | null;
}
export type OrigemDaPrevia = 'navegador' | 'email';
export interface PreviaNaLista {
  id: string;
  nome: string;
  por: string;
  criada: string;
  paginas: number;
  /** a prévia toda enviada: em quantos dias ela é apagada (null enquanto não está toda enviada) */
  diasParaApagar?: number | null;
  /** quem está com ela aberta agora (sem a própria pessoa) */
  pessoas?: PessoaNaPrevia[];
  origem?: OrigemDaPrevia;
  porPreparar?: boolean;
  corrige?: string | null;
  /** a leitura das páginas: as lidas, as na fila ou lendo e as que deram erro */
  leitura?: { lidas: number; lendo: number; erros: number };
}
export interface PaginaPreparada {
  pdf: string;
  imagem: string;
  tamanho: { width: number; height: number };
  posteres: { dados: string; caixa: CaixaDaPagina }[];
  textos: { str: string; x: number; top: number; width: number; height: number }[];
  vagas: { caixa: CaixaDaPagina; texto: string }[];
}

export const listarPrevias = () => pedir<PreviaNaLista[]>('/api/filmes/previas');
/** O PDF inteiro da prévia que chegou por e-mail (#157), como um arquivo, para preparar como na subida à mão. */
export async function baixarPdfDaPrevia(id: string, nome: string) {
  const r = await buscar(`/api/filmes/previas/${encodeURIComponent(id)}/pdf`, { credentials: 'same-origin', headers: cabecalhos });
  if (!r.ok) throw new Error(`Não consegui baixar o PDF da prévia (${r.status}).`);
  return new File([await semORuidoDaRede(r.blob())], nome, { type: 'application/pdf' });
}
export const criarPrevia = (nome: string, hash: string, paginas: number[]) =>
  pedir<{ id: string; existente: boolean; correcao?: boolean }>('/api/filmes/previas', { method: 'POST', body: JSON.stringify({ nome, hash, paginas }) });
export const abrirPrevia = (id: string) => pedir<Previa>(`/api/filmes/previas/${encodeURIComponent(id)}`);
export const mandarPagina = (id: string, numero: number, pagina: PaginaPreparada) =>
  pedir<{ ok: true }>(`/api/filmes/previas/${encodeURIComponent(id)}/paginas/${numero}`, { method: 'PUT', body: JSON.stringify(pagina) });
export const relerPagina = (id: string, numero: number) => pedir<{ ok: true }>(`/api/filmes/previas/${encodeURIComponent(id)}/paginas/${numero}/reler`, { method: 'POST' });
/** Grava na hora uma mudança num filme lido (título, candidato, ano, subir da Sessão da Tarde, a sessão, ou ficar ou sair
    o que a leitura nova não achou) e devolve o filme conferido de novo; o que sai da página volta só { saiu: true }. */
export const mudarFilme = (id: string, numero: number, i: number, mudanca: MudancaNoFilme) =>
  pedir<{ filme: FilmeLido; saiu?: undefined; erroDaConferencia?: string } | { saiu: true; filme?: undefined; erroDaConferencia?: undefined }>(`/api/filmes/previas/${encodeURIComponent(id)}/paginas/${numero}/filmes/${i}`, {
    method: 'PATCH',
    body: JSON.stringify(mudanca),
  });
/** Tira o filme da página (V3); o `desfazer` o põe de volta no lugar (`porNaPagina`). */
export const tirarFilme = (id: string, numero: number, i: number) =>
  pedir<{ saiu: true; desfazer: string }>(`/api/filmes/previas/${encodeURIComponent(id)}/paginas/${numero}/filmes/${i}`, { method: 'PATCH', body: JSON.stringify({ tirar: true }) });
/** Põe um filme na página: o acrescentado à mão (V4), no fim (com `poster`, no pôster que ficou sem filme), ou o que foi
    tirado, de volta (o id do desfazer). */
export const porNaPagina = (id: string, numero: number, corpo: { filme: { titulo: string; sessao: string; data: string; ano: number | null; inedito: boolean }; poster?: number } | { voltar: string }) =>
  pedir<{ filme?: FilmeLido; voltou?: true; erroDaConferencia?: string }>(`/api/filmes/previas/${encodeURIComponent(id)}/paginas/${numero}/filmes`, { method: 'POST', body: JSON.stringify(corpo) });
/** O Enviar: os filmes prontos de toda a prévia vão para o Trello (o servidor continua sozinho). */
export const enviarPrevia = (id: string) => pedir<{ enviando: number; rodada: string }>(`/api/filmes/previas/${encodeURIComponent(id)}/enviar`, { method: 'POST' });
/** Avisa que a prévia está aberta (e o card em que mexe); volta quem mais está nela e a versão da prévia no servidor. */
export const avisarNaPrevia = (id: string, card: CardDaPrevia | null) =>
  pedir<{ versao: string; pessoas: PessoaNaPrevia[] }>(`/api/filmes/previas/${encodeURIComponent(id)}/presenca`, { method: 'POST', body: JSON.stringify({ card }) });
/** Sai da prévia, mesmo com a página fechando (o pedido sobrevive à saída). */
export function sairDaPrevia(id: string) {
  void fetch(`/api/filmes/previas/${encodeURIComponent(id)}/presenca`, {
    method: 'POST', keepalive: true, credentials: 'same-origin', headers: { 'content-type': 'application/json', ...cabecalhos }, body: JSON.stringify({ saiu: true }),
  }).catch(() => {});
}
export const posterDoFilme = (id: string) => `/api/filmes/poster/${encodeURIComponent(id)}`;
export const imagemDaPagina = (id: string, numero: number, poster = 0) =>
  `/api/filmes/previas/${encodeURIComponent(id)}/paginas/${numero}/${poster ? `poster/${poster}` : 'imagem'}`;

/* ---------- cadastros (atrações, redatores, editores) ---------- */

export interface KeyCadastro {
  id: string;
  key: string;
}
/** O acervo da atração: próprio (as artes são dela), do filme (sessão de filme) ou sem acervo. */
export type AcervoDaAtracao = 'proprio' | 'filme' | 'sem';
export interface AtracaoCadastro {
  id: string;
  nome: string;
  categoria: string;
  acervo: AcervoDaAtracao;
  keys: KeyCadastro[];
  caminhos: Record<string, string>;
  campos: Record<string, string>;
  /** as subpastas do output (#249), o padrão do card; ausente sem nenhuma */
  subpastas?: SubpastaDaSaida[];
  /** a imagem própria da atração (#514), guardada no PROMeiro: o endereço; ausente sem ela */
  imagem?: string;
}
export interface RedatorCadastro {
  id: string;
  nome: string;
  /** o e-mail do login (#106): liga quem entra no PROMeiro a este cadastro; '' sem nenhum */
  email: string;
  /** como aparece nos roteiros: o autor do Word, o login */
  keys: KeyCadastro[];
  trello: boolean;
}
export interface EditorCadastro {
  id: string;
  nome: string;
  email: string;
  keys: KeyCadastro[];
  trello: boolean;
}
/** "É Fulana, dos redatores?" (#106): quem já entrou no PROMeiro e parece, pelo nome, ser este cadastro sem e-mail. */
export interface SugestaoDeEmail {
  tipo: 'redatores' | 'editores';
  /** o cadastro */
  id: string;
  nome: string;
  /** o e-mail e o nome de quem entrou */
  email: string;
  usuario: string;
}
export interface CampoCaminho {
  nome: string;
  tipo: string;
  opcoes: string[] | null;
}
/** Um designer do cadastro do PROMeiro (#423): o e-mail do login deixa pegar um card; o membro, o id no Trello. */
export interface DesignerCadastro {
  registro: string;
  nome: string;
  ativo: boolean;
  email: string;
  idNoTrello: string;
}
export interface Cadastros {
  ligado: boolean;
  /** o Teable conectado, que recebe a cópia do cadastro do PROMeiro (#423) */
  teable?: boolean;
  /** os designers do cadastro do PROMeiro (#423) */
  designers?: DesignerCadastro[];
  atracoes: AtracaoCadastro[];
  redatores: RedatorCadastro[];
  editores: EditorCadastro[];
  categorias: string[];
  camposCaminho: CampoCaminho[];
  formulas: Record<string, string>;
  podeApagar: boolean;
  /** só para administradores (vazio para os outros) */
  sugestoes: SugestaoDeEmail[];
  /** os e-mails de quem é da coordenação (#123), que monta a pauta */
  coordenacao?: string[];
  /** os nomes novos da pauta, pendentes (#132): só para quem cuida dos cadastros */
  nomesNovos?: NomeNovoDaPauta[];
  /** as pastas por área (#220): os campos que cada fórmula de caminho usa direto */
  camposDasPastas?: Partial<Record<PastaDaArea, string[]>>;
  /** a key em duas atrações (#220) */
  conflitos?: ConflitoDeKey[];
  /** as pastas que a pessoa muda (#220) */
  minhasPastas?: PastaDaArea[];
  /** onde abrir a tabela dos editores no Teable ('' sem o endereço) */
  teableEditores?: string;
  /** as pastas dos projetos que o Padeiro registrou (#244): as referências do autocompletar dos caminhos */
  pastasDoPadeiro?: string[];
  /** as redes conhecidas (`redesConhecidas`), para o `/Volumes/…` no Windows */
  caminhosDeRede?: string[];
}
/** Um editor que a coordenação escreveu na pauta e não está nos Cadastros (#132), pendente de um administrador. */
export interface NomeNovoDaPauta {
  /** como foi escrito */
  nome: string;
  /** os dias em que está na escala; publicado: na publicação que vale */
  dias: { dia: string; publicado: boolean }[];
  /** "é a mesma pessoa?": o editor que tem o nome como key, ou o que parece pelo nome */
  sugestao: { id: string; nome: string; por: 'key' | 'parecido' } | null;
}
export type TipoCadastro = 'atracoes' | 'redatores' | 'editores';

/** Minha cor de destaque, para os colegas ('' volta para a sorteada). */
export async function escolherMinhaCor(email: string, cor: string) {
  const antes = corEscolhida(email);
  registrarCores([{ email, cor }]);
  if (armazenamento.tipo !== 'servidor') return;
  try {
    await pedir('/api/eu/cor', { method: 'PUT', body: JSON.stringify({ cor }) });
  } catch (erro) {
    // o servidor não guardou: a cor de antes volta, aqui também
    registrarCores([{ email, cor: antes }]);
    throw erro;
  }
}

/** Há servidor para guardar os cadastros (o Teable em si é conferido na tela). */
export const temCadastros = () => armazenamento.tipo === 'servidor';

export const lerCadastros = (renovar = false) => pedir<Cadastros>(`/api/cadastros${renovar ? '?renovar=1' : ''}`);
export const cadastrar = <T = { id: string; nome: string }>(tipo: TipoCadastro, dados: object) =>
  pedir<T>(`/api/cadastros/${tipo}`, { method: 'POST', body: JSON.stringify(dados) });
export const darKey = (tipo: TipoCadastro, id: string, key: string) =>
  pedir<KeyCadastro>(`/api/cadastros/${tipo}/${encodeURIComponent(id)}/keys`, { method: 'POST', body: JSON.stringify({ key }) });
export const mudarAcervo = (id: string, acervo: AcervoDaAtracao) =>
  pedir<{ id: string; nome: string; acervo: AcervoDaAtracao }>(`/api/cadastros/atracoes/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ acervo }) });
/** Muda a atração na ficha (#220): o nome, a categoria ('' a deixa sem) e os campos das pastas da área de quem muda. */
export const mudarAtracao = (id: string, mudanca: { nome?: string; categoria?: string; campos?: Record<string, string> }) =>
  pedir<{ id: string; nome: string; categoria: string }>(`/api/cadastros/atracoes/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(mudanca) });
/** As subpastas do output da atração (#249): a lista inteira (a vazia tira todas), de quem muda o Output. */
export const mudarSubpastasDaAtracao = (id: string, subpastas: SubpastaDaSaida[]) =>
  pedir<{ id: string; subpastas: SubpastaDaSaida[] }>(`/api/cadastros/atracoes/${encodeURIComponent(id)}/subpastas`, { method: 'PUT', body: JSON.stringify({ subpastas }) });
/** A imagem própria da atração (#514), no PROMeiro: trocar ({ mime, dados em base64 }), tirar e desfazer a mudança. */
const daImagemDaAtracao = (id: string, acao = '') => `/api/cadastros/atracoes/${encodeURIComponent(id)}/imagem${acao ? `/${acao}` : ''}`;
export const trocarImagemDaAtracao = (id: string, imagem: { mime: string; dados: string }) => pedir<{ mudanca: string; imagem: string | null }>(daImagemDaAtracao(id), { method: 'PUT', body: JSON.stringify(imagem) });
export const tirarImagemDaAtracao = (id: string) => pedir<{ mudanca: string; imagem: null }>(daImagemDaAtracao(id, 'tirar'), { method: 'POST', body: '{}' });
export const desfazerImagemDaAtracao = (id: string, mudanca: string) => pedir<{ imagem: string | null }>(daImagemDaAtracao(id, 'desfazer'), { method: 'POST', body: JSON.stringify({ mudanca }) });
/** "Fica com" (#220): a key em conflito fica só nesta atração. */
export const ficarComAKey = (key: string, atracao: string) =>
  pedir<{ key: string; ficou: string; sairam: string[] }>('/api/cadastros/atracoes/ficar-com', { method: 'POST', body: JSON.stringify({ key, atracao }) });
/** Ignora o nome novo (não volta para a lista); `desfazer` o traz de volta. */
export const ignorarNomeNovo = (nome: string, desfazer = false) =>
  desfazer
    ? pedir<{ ok: true }>(`/api/cadastros/nomes-novos/ignorar?${new URLSearchParams({ nome })}`, { method: 'DELETE' })
    : pedir<{ ok: true }>('/api/cadastros/nomes-novos/ignorar', { method: 'POST', body: JSON.stringify({ nome }) });
/** O e-mail do login no cadastro de redator ou de editor (#106; '' tira); devolve o de antes, para o desfazer. */
export const mudarEmailDoCadastro = (tipo: 'redatores' | 'editores', id: string, email: string) =>
  pedir<{ id: string; nome: string; email: string; antes: string }>(`/api/cadastros/${tipo}/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ email }) });
/* ---------- os designers do cadastro do PROMeiro (#423) ---------- */
export const cadastrarDesigner = (dados: { nome: string; email?: string }) => pedir<DesignerCadastro>('/api/cadastros/designers', { method: 'POST', body: JSON.stringify(dados) });
/** Muda o nome, o e-mail, o membro do Trello ('' tira) ou o ativo; devolve o novo e o de antes (o desfazer). */
export const mudarDesigner = (registro: string, mudanca: { nome?: string; email?: string; ativo?: boolean; membro?: string }) =>
  pedir<DesignerCadastro & { antes: DesignerCadastro }>(`/api/cadastros/designers/${encodeURIComponent(registro)}`, { method: 'PATCH', body: JSON.stringify(mudanca) });
/** Um membro do quadro do Trello (#432): o que o Pegar põe no card. */
export interface MembroDoTrello {
  id: string;
  nome: string;
  usuario: string;
}
/** Os membros do quadro (#432), para a linha do designer; `ligado` falso sem o Trello conectado (a tela não mostra). */
export const lerMembrosDoTrello = () => pedir<{ ligado: boolean; membros: MembroDoTrello[] }>('/api/cadastros/membros-do-trello');
export const removerDesigner = (registro: string) => pedir<{ ok: true; antes: DesignerCadastro }>(`/api/cadastros/designers/${encodeURIComponent(registro)}`, { method: 'DELETE' });
export const removerCadastro = (tipo: TipoCadastro, id: string, keyId?: string) =>
  pedir<{ ok: true }>(`/api/cadastros/${tipo}/${encodeURIComponent(id)}${keyId ? `/keys/${encodeURIComponent(keyId)}` : ''}`, { method: 'DELETE' });

/* ---------- a página Padeiros (#137): a chave do Padeiro, só para administradores ---------- */
export type EstadoDaChave = 'pendente' | 'ligada' | 'revogada';
export interface DesignerDoPadeiro {
  registro: string;
  nome: string;
}
/** Um Padeiro cadastrado: um usuário num computador, com a chave (que nunca vem ao navegador) e o estado dela. */
export interface Padeiro {
  id: string;
  usuario: string;
  computador: string;
  sistema: string;
  sigla: string;
  estado: EstadoDaChave;
  designer: DesignerDoPadeiro | null;
  /** O pedido novo do mesmo computador: a chave que, aprovada, troca a ligada (`substitui`, o id dela). */
  pedidoNovo: boolean;
  substitui: string | null;
  /** O designer sugerido (só nos pendentes): o da chave que o pedido novo troca ou, senão, o que a sigla indica. */
  sugestao: DesignerDoPadeiro | null;
  mudadoPor: string | null;
  mudadoEm: string | null;
  criadoEm: string;
  ultimoAviso: string | null;
}
export const lerPadeiros = () => pedir<{ padeiros: Padeiro[]; designers: DesignerDoPadeiro[] }>('/api/cadastros/padeiros');
export const ligarPadeiro = (id: string, designer: string) =>
  pedir<{ padeiro: Padeiro }>(`/api/cadastros/padeiros/${encodeURIComponent(id)}/ligar`, { method: 'POST', body: JSON.stringify({ designer }) });
export const revogarPadeiro = (id: string) => pedir<{ padeiro: Padeiro }>(`/api/cadastros/padeiros/${encodeURIComponent(id)}/revogar`, { method: 'POST' });

/** Uma key que aparece nas claquetes e nenhuma atração reconhece. */
export interface KeySemCadastro {
  key: string;
  roteiros: number;
  /** as claquetes com a key, as mais novas primeiro (até 10) */
  claquetes: string[];
  /** outra atração se parece com a key tanto quanto a `sugestao` */
  empate?: boolean;
  /** Uma atração cadastrada parecida (o nome), ou ''. */
  sugestao: string;
}
/** A key de uma claquete e a atração parecida (para ligar sem sair da revisão). */
/** As claquetes de exemplo de uma key do Sem cadastro: as duas mais novas. */
export const exemplosDaKey = (k: Pick<KeySemCadastro, 'claquetes'>) => k.claquetes.slice(0, 2);
export const sugerirLigacao = (claquete: string) => pedir<{ key: string; sugestao: string }>(`/api/cadastros/sugerir?claquete=${encodeURIComponent(claquete)}`);
/** As claquetes dos últimos 90 dias que têm atração: quantas (distintas) e as ~20 mais recentes. */
export interface ReconhecidasDoSem {
  total: number;
  amostra: string[];
}
/** O Sem cadastro: as keys sem atração e as claquetes reconhecidas (a comemoração do Sem cadastro zerado). */
export const lerSemCadastro = () => pedir<{ keys: KeySemCadastro[]; reconhecidas: ReconhecidasDoSem }>('/api/cadastros/sem-cadastro?com=reconhecidas');
export const ignorarKey = (key: string) => pedir<{ ok: true }>('/api/cadastros/ignorar', { method: 'POST', body: JSON.stringify({ key }) });
export const designorarKey = (key: string) => pedir<{ ok: true }>(`/api/cadastros/ignorar/${encodeURIComponent(key)}`, { method: 'DELETE' });

/** O arquivo como subiu, para baixar de novo. */
export async function baixarOriginal(id: string): Promise<Blob> {
  const r = await buscar(`/api/roteiros/${encodeURIComponent(id)}/original`, { credentials: 'same-origin', headers: cabecalhos });
  if (!r.ok) throw new Error(r.status === 404 ? 'O arquivo original deste roteiro não foi guardado.' : 'Não consegui baixar o original.');
  return semORuidoDaRede(r.blob());
}

/** As artes que a atração já tem prontas (acervo do Teable); numa sessão de filme, as do filme daquele dia.
    Sem servidor ou sem acervo: lista vazia. */
export async function consultarAcervo(atracao: string, dataExibicao = ''): Promise<{ ligado: boolean; podeZerar?: boolean; artes: ArteDoAcervo[] }> {
  if (armazenamento.tipo !== 'servidor' || !atracao.trim()) return { ligado: false, artes: [] };
  return pedir<{ ligado: boolean; podeZerar?: boolean; artes: ArteDoAcervo[] }>(`/api/acervo?atracao=${encodeURIComponent(atracao)}&data=${encodeURIComponent(dataExibicao)}`).catch(() => ({ ligado: false, artes: [] }));
}

/** Quem escreveu as últimas claquetes da atração, na mesma praça (a sugestão do histórico). Sem servidor, sem atração
    ou sem o Postgres do Teable: null. */
export async function consultarRedatorProvavel(atracao: string, praca: string): Promise<RedatorDoHistorico | null> {
  if (armazenamento.tipo !== 'servidor' || !atracao.trim()) return null;
  const r = await pedir<{ redator: RedatorDoHistorico | null }>(`/api/redator-provavel?atracao=${encodeURIComponent(atracao)}&praca=${encodeURIComponent(praca)}`).catch(() => null);
  return r?.redator ?? null;
}

/** Os palpites de redator do roteiro que chegou sem redator: o do texto (os parágrafos do roteiro) e o das últimas
    claquetes da atração. Só redatores ativos; os que quem revisa já recusou ficam de fora. */
export async function palpitesDoRedator(meta: Pick<Meta, 'programa' | 'praca' | 'redatorRecusado'>, paragrafos: string[]): Promise<SugestaoRedator[]> {
  const redatores = redatoresDoCadastro();
  const historico = await consultarRedatorProvavel(meta.programa, meta.praca);
  return sugestoesDoRedator({ texto: redatorNoTexto(paragrafos, redatores), historico, atracao: meta.programa, redatores, recusados: meta.redatorRecusado });
}

/** Uma linha do acervo da atração, como a ficha mostra (a mesma arte em dois tipos são duas linhas). */
export interface ArteDaFicha {
  id: string;
  arte: string;
  /** a sigla do tipo ('' sem tipo) */
  tipo: string;
}
/** O acervo na ficha da atração (Cadastros): as linhas, o total e quantas de cada tipo ('' é "sem tipo", no fim). */
export interface AcervoDaFicha {
  ligado: boolean;
  acervo: AcervoDaAtracao;
  podeZerar: boolean;
  total: number;
  porTipo: { tipo: string; n: number }[];
  artes: ArteDaFicha[];
}
export const lerAcervoDaFicha = (atracao: string) => pedir<AcervoDaFicha>(`/api/acervo/atracao?atracao=${encodeURIComponent(atracao)}`);
/** Quantas artes cada atração tem no acervo, pelo nome (a lista de atrações dos Cadastros). */
export const lerTotaisDoAcervo = () => pedir<{ ligado: boolean; totais: Record<string, number> }>('/api/acervo/totais');

/* A conferência da importação roda igual no servidor e aqui: os tipos e as funções puras são os do módulo do servidor
   (servidor/importacao-do-acervo.mjs, tipado em .d.mts), sem nada do servidor junto. */
export type {
  AvisoDaPasta,
  AvisoDeJaImportado,
  AvisosDaImportacao,
  EstadoDaImportacao,
  Escolha,
  Escolhas,
  LinhaDaImportacao,
  LinhaDoAcervo,
  MudancaDaImportacao,
  PerguntaDaImportacao,
  PlacarDaImportacao,
  RegraLembrada,
} from '../../servidor/importacao-do-acervo.mjs';

/** A prévia da importação: o que o CSV faria no acervo da atração, antes de gravar. */
export interface PreviaDaImportacao {
  atracao: string;
  arquivo: string;
  /** o CSV lido, que volta ao servidor no gravar */
  csv: string;
  /** quantas linhas o acervo da atração tem agora */
  antes: number;
  /** as opções do campo tipo do acervo */
  tipos: string[];
  /** o acervo da atração, para conferir de novo a cada escolha */
  acervo: LinhaDoAcervo[];
  linhas: LinhaDaImportacao[];
  placar: PlacarDaImportacao;
  faltam: number;
  /** a pasta de output (o CSV de outra atração pede confirmação para gravar) e o já importado (#62) */
  avisos: AvisosDaImportacao;
}
/** O que a importação gravou: o total do acervo antes e depois, e os nomes do acervo corrigidos no lugar. */
export interface ResultadoDaImportacao {
  antes: number;
  depois: number;
  novas: number;
  ganharamTipo: number;
  /** as linhas do acervo renomeadas (o mesmo id), com o nome antigo */
  renomeadas: { id: string; antes: string; depois: string }[];
  semMudanca: number;
  /** o id da importação no histórico (null quando nada mudou: não entra no histórico) */
  importacao: string | null;
  /** quantas regras desta atração as decisões viraram (com "lembrar as decisões"; 0 sem) */
  lembradas?: number;
}
/** Uma linha que o desfazer não devolveu: alguém mexeu nela no Teable depois da importação. */
export interface LinhaQueNaoVoltou {
  id: string;
  arte: string;
  tipo: string;
  /** o que ficou: "continua no acervo", "não voltou a “X”", "o tipo não voltou" */
  motivo: string;
}
/** Uma importação no histórico da ficha: quando, o arquivo, quem e o que fez; desfaz e retoma por 7 dias. */
export interface ImportacaoNoHistorico {
  id: string;
  em: string;
  arquivo: string;
  por: string;
  /** gravada inteira, interrompida num lote (dá para retomar) ou desfeita */
  estado: 'gravada' | 'interrompida' | 'desfeita';
  antes: number;
  novas: number;
  /** das novas, quantas chegaram a ser criadas (na interrompida, menos que as novas) */
  criadas: number;
  ganharamTipo: number;
  renomeadas: number;
  semMudanca: number;
  /** até quando dá para desfazer */
  ate: string;
  podeDesfazer: boolean;
  podeRetomar: boolean;
  desfeita?: { em: string; por: string; naoVoltaram: LinhaQueNaoVoltou[] };
}
/** O que o desfazer fez: o total antes da importação e agora, e as linhas que não voltaram. */
export interface ImportacaoDesfeita {
  antes: number;
  depois: number;
  apagadas: number;
  devolvidas: number;
  naoVoltaram: LinhaQueNaoVoltou[];
}
export const lerImportacoes = (atracao: string) => pedir<{ importacoes: ImportacaoNoHistorico[] }>(`/api/acervo/importacoes?atracao=${encodeURIComponent(atracao)}`);
/** Desfaz a importação (só administradores, por 7 dias): apaga as criadas e devolve o tipo e o nome antigos. */
export const desfazerImportacao = (id: string) => pedir<ImportacaoDesfeita>('/api/acervo/importacoes/desfazer', { method: 'POST', body: JSON.stringify({ id }) });
/** Retoma a gravação interrompida no meio: os lotes que faltaram, sem duplicar. */
export const retomarImportacao = (id: string) => pedir<ResultadoDaImportacao>('/api/acervo/importacoes/retomar', { method: 'POST', body: JSON.stringify({ id }) });
/** A importação do acervo por CSV (só administradores, só acervo próprio): a prévia não grava nada. */
export const preverImportacao = async (atracao: string, arquivo: string, csv: string): Promise<PreviaDaImportacao> => ({
  ...(await pedir<Omit<PreviaDaImportacao, 'csv'>>('/api/acervo/importar/previa', { method: 'POST', body: JSON.stringify({ atracao, arquivo, csv }) })),
  csv,
});
/** Grava o CSV com as escolhas da conferência; o servidor classifica de novo contra o acervo relido, não duplica e
    recusa com decisão pendente. O CSV de fora da pasta de output da atração só grava com confirmouAtracao (#62). */
export const gravarImportacao = (previa: Pick<PreviaDaImportacao, 'atracao' | 'arquivo' | 'csv'>, escolhas: Escolhas, lembrar = false, confirmouAtracao = false) =>
  pedir<ResultadoDaImportacao>('/api/acervo/importar', { method: 'POST', body: JSON.stringify({ atracao: previa.atracao, arquivo: previa.arquivo, csv: previa.csv, escolhas, lembrar, ...(confirmouAtracao ? { confirmouAtracao } : {}) }) });

/** Uma regra desta atração (#63): a decisão lembrada de uma importação, com quem a lembrou e quando. */
export interface RegraDaAtracao extends RegraLembrada {
  id: number;
  quem: string;
  em: string;
}
/** As regras desta atração (só administradores): a ficha mostra, para apagar a lembrada errada. */
export const lerRegrasDaAtracao = (atracao: string) => pedir<{ regras: RegraDaAtracao[] }>(`/api/acervo/regras?atracao=${encodeURIComponent(atracao)}`);
export const apagarRegraDaAtracao = (id: number) => pedir<{ apagada: number }>('/api/acervo/regras/apagar', { method: 'POST', body: JSON.stringify({ id }) });

/** Pacote gráfico novo: as artes da atração deixam de valer. */
export const zerarAcervo = (atracao: string) => pedir<{ zeradas: number }>('/api/acervo/zerar', { method: 'POST', body: JSON.stringify({ atracao }) });

/** O PDF anexado ao card que já está na produção da arte (null se o card não tiver). */
export async function pdfDaProducao(claquete: string): Promise<ArrayBuffer | null> {
  const r = await buscar(`/api/producao/pdf?claquete=${encodeURIComponent(claquete)}`, { credentials: 'same-origin', headers: cabecalhos });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('Não consegui baixar o PDF do card.');
  return semORuidoDaRede(r.arrayBuffer());
}

/** O roteiro em PDF, como vai para o card. */
export async function pdfDoRoteiro(roteiro: Roteiro): Promise<ArrayBuffer> {
  const artes = artesUnicas(exportar(roteiro).artes).map((a) => ({ texto: a.texto, tipo: a.subtipo ? a.subtipoNome : '' }));
  const r = await buscar(`/api/roteiros/${encodeURIComponent(roteiro.id)}/pdf`, {
    method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json', ...cabecalhos }, body: JSON.stringify({ artes }),
  });
  if (!r.ok) throw new Error('Não consegui montar o PDF do roteiro.');
  return semORuidoDaRede(r.arrayBuffer());
}

/** Versão nova que substitui outra: herda o card do Trello que a anterior já tinha. */
async function herdarEnvio(novo: string, anterior: string) {
  if (armazenamento.tipo !== 'servidor') return;
  await pedir(`/api/roteiros/${encodeURIComponent(novo)}/trello`, { method: 'POST', body: JSON.stringify({ herdarDe: anterior }) });
}

/** A anterior já foi para o Trello (ou já estava lá)? Sem servidor, nunca. */
async function anteriorNoTrello(id: string) {
  if (armazenamento.tipo !== 'servidor') return false;
  const e = await pedir<{ estado: EnvioTrello['estado'] } | null>(`/api/roteiros/${encodeURIComponent(id)}/trello`).catch(() => null);
  return e?.estado === 'enviado' || e?.estado === 'duplicado';
}

/** As duas saídas da versão nova de um roteiro que já estava na fila (o aviso da ficha no celular e a comparação). */
export const versaoNova = {
  /** Fica a nova, com o trabalho da anterior (modelo/versoes); o card que a anterior já tinha passa para ela, e a anterior sai da fila.
   *  @param liberada a resposta de "Essa chamada já foi liberada para exibição?" (#166): sim, a letra seguinte; não, a versão seguinte */
  async substituir(novaId: string, liberada: boolean): Promise<{ roteiro: Roteiro; herdadas: number; cardHerdado: boolean } | undefined> {
    const rn = roteiroDa(await armazenamento.ler(novaId));
    if (!rn) return undefined;
    const ra = rn.meta.substitui ? roteiroDa(await armazenamento.ler(rn.meta.substitui)) : undefined;
    // a anterior já saiu da fila: só a pergunta sai
    if (!ra) {
      const roteiro = manterAsDuas(rn);
      await armazenamento.salvar(roteiro);
      return { roteiro, herdadas: 0, cardHerdado: false };
    }
    const { roteiro, herdadas } = substituirVersao(rn, ra, { liberada });
    await armazenamento.salvar(roteiro, SUBSTITUIU);
    // o card que a anterior já tinha fica com a nova, antes que ela saia
    const cardHerdado = await anteriorNoTrello(ra.id);
    if (cardHerdado) await herdarEnvio(rn.id, ra.id).catch(() => {});
    await armazenamento.apagar(ra.id);
    return { roteiro, herdadas, cardHerdado };
  },
  /** As duas ficam na fila; a nova só deixa de perguntar. */
  async manter(novaId: string): Promise<Roteiro | undefined> {
    const rn = roteiroDa(await armazenamento.ler(novaId));
    if (!rn) return undefined;
    const roteiro = manterAsDuas(rn);
    await armazenamento.salvar(roteiro);
    return roteiro;
  },
};

/** Cria o card no Trello. As artes e o texto saem daqui, do mesmo jeito que o app mostra. Com `segurar` (#645, quando é a
    pessoa que manda), o servidor espera o prazo do desfazer antes de mandar, e a volta é 'enviando'. */
export async function mandarParaTrello(roteiro: Roteiro, { segurar = false }: { segurar?: boolean } = {}) {
  // o exemplo do tour nunca vai ao Trello (o envio dele é simulado pelo próprio tour)
  if (ehDoTour(roteiro.id)) throw new Error('O roteiro de exemplo do tour não vai ao Trello.');
  const saida = exportar(roteiro);
  // cada arte uma vez (a repetida no texto é a mesma produção). A que já existe (✓, ou do acervo, que já vem riscada)
  // vai no PDF (sublinhada, como no roteiro), fora do checklist; o servidor guarda no acervo da atração as confirmadas
  // (da próxima vez, ela já vem riscada). A que não vai ser produzida nem vai para o card (o PDF é o original, ela
  // continua lá). Cada arte leva a sua complexidade; o servidor calcula a maior das que vão ser produzidas para o card
  return pedir<{ estado: EnvioTrello['estado']; url?: string; avisos?: string[]; erro?: string; nasceu?: boolean }>(`/api/roteiros/${encodeURIComponent(roteiro.id)}/trello`, {
    method: 'POST',
    body: JSON.stringify({ artes: artesParaOCard(saida, roteiro.meta), texto: saida.texto.completo, segurar }),
  });
}

/** O Desfazer do Enviar (#645): o servidor solta o que estava segurando, e nada sai. Lança quando já saiu. */
export const desfazerOEnvio = (id: string) => pedir<{ desfeito: true }>(`/api/roteiros/${encodeURIComponent(id)}/trello`, { method: 'POST', body: JSON.stringify({ desfazer: true }) });
/** O envio de agora, com o que ele respondeu a quem mandou (`volta`); sem envio, null. */
export const lerOEnvio = (id: string) => pedir<(EnvioTrello & { volta?: VoltaDoEnvio | null }) | null>(`/api/roteiros/${encodeURIComponent(id)}/trello`);

/**
 * O roteiro de um .json exportado volta com o mesmo id; se esse id é de outra pessoa ou foi apagado, com o de `comOutroId`.
 * @returns `noHistorico`: o roteiro tem uma versão nova desde a exportação, e o texto do arquivo foi para o histórico dele
 */
export async function reabrirDoJson(roteiro: Roteiro, comOutroId: () => Roteiro): Promise<{ id: string; noHistorico: boolean }> {
  try {
    await armazenamento.salvar(roteiro);
  } catch (e) {
    const status = (e as { status?: number }).status ?? 0;
    if (status === 409) return { id: roteiro.id, noHistorico: true };
    if (![403, 404, 410].includes(status)) throw e;
    const outro = comOutroId();
    await armazenamento.salvar(outro);
    return { id: outro.id, noHistorico: false };
  }
  return { id: roteiro.id, noHistorico: false };
}

/** Apaga mesmo com a página fechando ou recarregando (o pedido sobrevive à saída). */
export function apagarAoSair(id: string) {
  if (armazenamento.tipo !== 'servidor' || ehDoTour(id)) return void armazenamento.apagar(id).catch(() => {});
  void fetch(`/api/roteiros/${encodeURIComponent(id)}`, { method: 'DELETE', keepalive: true, credentials: 'same-origin', headers: cabecalhos }).catch(() => {});
}

/** Descarta (ou apaga) o Roteiro escrito no PROMeiro (#231). Com `emBranco`, o servidor só apaga se não houver texto
    nenhum (o em branco que some sozinho ao sair). O pedido sobrevive à página fechando (keepalive). */
export async function descartarRoteiro(id: string, { emBranco = false }: { emBranco?: boolean } = {}): Promise<void> {
  if (armazenamento.tipo !== 'servidor') return armazenamento.apagar(id);
  await pedir(`/api/roteiros/${encodeURIComponent(id)}${emBranco ? '?embranco=1' : ''}`, { method: 'DELETE', keepalive: true });
}

/** A atração da claquete pelas keys do Teable, perguntando ao servidor ('' se ele não achar ou não houver servidor). */
export async function atracaoNoServidor(claquete: string): Promise<string> {
  if (armazenamento.tipo !== 'servidor' || !claquete.trim()) return '';
  return (await pedir<{ atracao: string }>(`/api/atracao?claquete=${encodeURIComponent(claquete)}`).catch((e) => ((ultimoErroAtracao = e instanceof Error ? e.message : String(e)), { atracao: '' }))).atracao;
}
let ultimoErroAtracao = '';
let ultimoErroVocabulario = '';

/** Roteiro que chegou sem atração: conta ao servidor o que o navegador tinha (aparece em /api/diagnostico). */
export function relatarSemAtracao(dados: Record<string, unknown>) {
  if (armazenamento.tipo !== 'servidor') return;
  void pedir('/api/diagnostico/navegador', { method: 'POST', body: JSON.stringify({ ...dados, erroAtracao: ultimoErroAtracao, erroVocabulario: ultimoErroVocabulario, pagina: location.pathname + location.hash }) }).catch(() => {});
}

/** A claquete já está na produção da arte (Teable)? Só com servidor; sem resposta, segue como novo. */
export async function consultarProducao(claquete: string): Promise<ProducaoCompleta | null> {
  if (armazenamento.tipo !== 'servidor' || !claquete.trim()) return null;
  return pedir<ProducaoCompleta | null>(`/api/producao?claquete=${encodeURIComponent(claquete)}`).catch(() => null);
}

/** Só o resumo fica no roteiro; o texto e as artes de lá se buscam na hora de comparar. */
export const resumoDaProducao = ({ card, url, registro, claquete, entrada, status, artes }: ProducaoCompleta): NaProducao => ({ card, url, registro, claquete, entrada, status, artes });

/** "É o mesmo roteiro que já está na produção": liga ao card que já existe, sem mandar nada. */
export const ligarAoCardExistente = (id: string, card: string) =>
  pedir<{ estado: EnvioTrello['estado']; url?: string }>(`/api/roteiros/${encodeURIComponent(id)}/trello`, { method: 'POST', body: JSON.stringify({ jaEsta: { card } }) });

/** O armazenamento em uso. Começa no navegador e passa para o servidor quando `conectar` o encontra. Os dois levam o
    roteiro de exemplo do tour da revisão, que vive só na memória. */
const doNavegador = comExemplo(noNavegador);
const doServidor = comExemplo(noServidor);
export let armazenamento: Armazenamento = doNavegador;

/** Quem está com cada roteiro aberto agora (id → pessoas), como o servidor conta nas salas de edição simultânea. */
export type PresencaNosRoteiros = Record<string, Pessoa[]>;

/** Pergunta ao servidor, na hora, quem está em cada roteiro: o editor não ouve a fila ao vivo, então consulta antes de
    escolher o próximo. Sem servidor (ou sem resposta), ninguém. */
export async function quemNosRoteiros(): Promise<PresencaNosRoteiros> {
  if (armazenamento.tipo !== 'servidor') return {};
  return pedir<PresencaNosRoteiros>('/api/no-roteiro').catch(() => ({}));
}

/* ---------- áreas de trabalho (#101) ---------- */

let minhasAreas: Area[] = ['designer'];
/** As áreas de trabalho da pessoa (#101), para o menu do perfil (#105). Sem servidor, só a Designer. No "ver como"
    (#404), as do papel visto, pela mesma regra do servidor. */
export const minhasAreasDeTrabalho = (): readonly Area[] => (vista ? areasDaPessoa({ admin: pode('roteiros-de-todos'), redator: pode('escrever'), editor: pode('editar') }) : minhasAreas);
let areaLembrada: Area = 'designer';
/** As preferências da pessoa como o servidor devolveu (e o que ela gravou desde então): a exibição de cada área (#103). */
let minhasPreferencias: Record<string, unknown> = {};
/** No "ver como" (#410), as preferências mudadas só na tela, por cima das gravadas: nada vai ao servidor nem ao
    navegador, e somem ao trocar de papel, ao voltar para "Administrador" ou ao recarregar. */
let mudadasNoVerComo: Record<string, unknown> = {};
/** As preferências que valem na tela: as gravadas e, no "ver como", as mudadas só nele. */
const preferencias = (): Record<string, unknown> => (vista ? { ...minhasPreferencias, ...mudadasNoVerComo } : minhasPreferencias);

/** A pessoa entrou numa área: o servidor guarda, e o PROMeiro abre nela da próxima vez, em qualquer aparelho. A área
    que ela não tem não é guardada (o endereço abre, mas não conta como a dela). */
export async function lembrarArea(area: Area) {
  if (armazenamento.tipo !== 'servidor' || area === areaLembrada || !minhasAreas.includes(area)) return;
  areaLembrada = area;
  await mudarPreferencia('area', area);
}

/** A exibição de "meus roteiros" que a pessoa escolheu na área (#103); sem escolha, por dia. */
export const exibicaoLembrada = (area: AreaDosRoteiros): Exibicao => exibicaoDaArea(preferencias(), area);

/** A pessoa escolheu a exibição da área: o servidor guarda, por pessoa e por área, e ela vale em qualquer aparelho.
    Como a área, a exibição da área que a pessoa não tem não é guardada (a lista troca, mas só nesta visita). Devolve se
    ficou guardada. */
export async function lembrarExibicao(area: AreaDosRoteiros, exibicao: Exibicao): Promise<boolean> {
  if (armazenamento.tipo !== 'servidor' || !minhasAreas.includes(area)) return false;
  return mudarPreferencia(chaveDaExibicao(area), exibicao);
}

/** A ordem em que a pessoa arrumou as praças da tela de produções, arrastando (#159); sem escolha, a da Configuração. */
export const ordemDasPracas = (): string[] => ordemDe(preferencias());

/** As preferências das Produções da tela: as da edição ficam nas chaves dela. */
const dasProducoes = (edicao: boolean) => (edicao ? preferenciasDaEdicao(preferencias()) : preferencias());
const chaveDasProducoes = (chave: string, edicao: boolean) => (edicao ? chaveNaEdicao(chave) : chave);

/** O quadro das Produções (#520): a opção das colunas, o subgrupo, a ordem dos conjuntos e as etapas automáticas
    desligadas, por pessoa; sem escolha, o de fábrica. */
export const quadroLembrado = (edicao = false): EscolhaDoQuadro => quadroDe(dasProducoes(edicao));
/** As colunas do quadro que a pessoa recolheu ou abriu (a Entregue, sobretudo); sem escolha, como cada uma começa. */
export const colunasRecolhidasLembradas = (edicao = false): ColunasRecolhidas => colunasRecolhidasDe(dasProducoes(edicao));
/** A pessoa recolheu ou abriu uma coluna: como o quadro, vale na hora e o servidor guarda, por pessoa. */
export const lembrarColunasRecolhidas = (c: ColunasRecolhidas, edicao = false): Promise<boolean> => guardarPreferencia(chaveDasProducoes(CHAVE_DAS_COLUNAS_RECOLHIDAS, edicao), { ...c });
export const lembrarOQuadro = (q: EscolhaDoQuadro, edicao = false): Promise<boolean> => guardarPreferencia(chaveDasProducoes(CHAVE_DO_QUADRO, edicao), q);
/** A ordem livre dos cards de cada coluna do quadro (#520), por pessoa. */
export const ordemDosCardsLembrada = (edicao = false): OrdemDosCards => ordemDosCardsDe(dasProducoes(edicao));
export const lembrarAOrdemDosCards = (o: OrdemDosCards, edicao = false): Promise<boolean> => guardarPreferencia(chaveDasProducoes(CHAVE_DA_ORDEM_DOS_CARDS, edicao), o);

/** Os filtros "sem designer" e "meus cards" da tela de produções (#217); sem escolha, nenhum. */
export const filtrosDasProducoes = (edicao = false): FiltrosDasProducoes => filtrosDe(dasProducoes(edicao));

/** A pessoa ligou ou desligou um dos filtros: como a campanha, vale na hora e o servidor guarda, por pessoa. */
export const lembrarFiltrosDasProducoes = (f: FiltrosDasProducoes, edicao = false): Promise<boolean> => guardarPreferencia(chaveDasProducoes(CHAVE_DOS_FILTROS, edicao), { semDesigner: f.semDesigner, meus: f.meus });

/** As praças que a pessoa desligou no filtro de praças da Dock das Produções (#607); sem escolha, todas ligadas. */
export const pracasDesligadasLembradas = (edicao = false): string[] => pracasDesligadasDe(dasProducoes(edicao));

/** A pessoa ligou ou desligou uma praça no filtro: como os outros filtros, vale na hora e o servidor guarda, por pessoa. */
export const lembrarPracasDesligadas = (pracas: readonly string[], edicao = false): Promise<boolean> => guardarPreferencia(chaveDasProducoes(CHAVE_DAS_PRACAS_DESLIGADAS, edicao), [...pracas]);

/** A visão da tela de produções (#223, #239): a visualização (Lista ou Kanban) e o agrupamento; sem escolha, o Kanban por praça. */
export const visaoDasProducoes = (edicao = false): EscolhaDaVisao => visaoDe(dasProducoes(edicao));

/** A pessoa trocou a visualização ou o agrupamento: vale na hora e o servidor guarda, por pessoa, para qualquer aparelho. */
export const lembrarVisaoDasProducoes = (e: EscolhaDaVisao, edicao = false): Promise<boolean> => guardarPreferencia(chaveDasProducoes(CHAVE_DA_VISAO, edicao), { visualizacao: e.visualizacao, agrupamento: e.agrupamento });

/** A escala e o agrupamento do Gantt da campanha (#256); sem escolha, o dia por praça. */
export const escolhaDoGantt = (): EscolhaDoGantt => ganttDe(preferencias());

/** A pessoa trocou a escala ou o agrupamento do Gantt: vale na hora e o servidor guarda, por pessoa. */
export const lembrarEscolhaDoGantt = (e: EscolhaDoGantt): Promise<boolean> => guardarPreferencia(CHAVE_DO_GANTT, { escala: e.escala, agrupamento: e.agrupamento });

/** O agrupamento da linha do tempo (#403), na revisão e no card aberto; sem escolha, por etapa. */
export const agrupamentoDoTempo = (): AgrupamentoDoTempo => agrupamentoDoTempoDe(preferencias());

/** A pessoa trocou o agrupamento da linha do tempo: como o do Gantt, vale na hora e o servidor guarda, por pessoa. */
export const lembrarAgrupamentoDoTempo = (a: AgrupamentoDoTempo): Promise<boolean> => guardarPreferencia(CHAVE_DO_AGRUPAMENTO_DO_TEMPO, a);

/** A folha do editor do roteiro (#257): a única ou as páginas A4; sem escolha, a única. */
export const escolhaDaFolha = (): FolhaDoRoteiro => folhaDe(preferencias());

/** A pessoa trocou a folha do editor: vale na hora, na revisão e na escrita (#460), e o servidor guarda, por pessoa. */
export const lembrarFolha = (f: FolhaDoRoteiro): Promise<boolean> => guardarEAvisar(CHAVE_DA_FOLHA, f);

/** As campanhas (#178), as mexidas por último primeiro, com quantas Produções cada uma tem; com o termo, só as que
    casam pelo nome (sem caixa e acento). */
export const lerCampanhas = async (q = ''): Promise<(CampanhaDoCard & { producoes: number; mexidaEm: string })[]> =>
  (await pedir<{ campanhas: (CampanhaDoCard & { producoes: number; mexidaEm: string })[] }>(`/api/campanhas${q ? `?q=${encodeURIComponent(q)}` : ''}`)).campanhas;

/** A função de quem olha no card aberto universal (#233): pelo papel (as permissões) e, quando ele não decide, pela
    área de trabalho em que a pessoa está. Sem servidor, pela área. */
export const funcaoDeQuemUsa = (): FuncaoNoCard => funcaoNoCard({ permissoes: armazenamento.tipo === 'servidor' ? permissoesQueValem() : [], area: areaDeEntrada(areaLembrada, minhasAreasDeTrabalho()) });

/** As seções do card aberto universal (#233) abertas para a função: as de início, com as que a pessoa abriu ou fechou. */
export const secoesDoCardAbertas = (funcao: FuncaoNoCard, { celular = false }: { celular?: boolean } = {}): Set<SecaoDoCard> => secoesAbertas(preferencias(), funcao, { celular });

/** A pessoa abriu ou fechou uma seção do card: vale na hora e o servidor guarda, por pessoa, para qualquer aparelho. */
export const lembrarSecaoDoCard = (funcao: FuncaoNoCard, secao: SecaoDoCard, aberta: boolean): Promise<boolean> => guardarPreferencia(CHAVE_DAS_SECOES, comASecao(preferencias()[CHAVE_DAS_SECOES], funcao, secao, aberta));

/** A forma de ver a agenda de filmes da aba Filmes (#169): por data de exibição (sem escolha) ou por sessão. */
export const formaDaAgendaDeFilmes = (): FormaDaAgenda => formaDaAgenda(preferencias());

/** A pessoa trocou a forma de ver a agenda de filmes: vale na hora e o servidor guarda, por pessoa, para qualquer
    aparelho. Devolve se ficou guardada. */
export const lembrarFormaDaAgendaDeFilmes = (forma: FormaDaAgenda): Promise<boolean> => guardarPreferencia(CHAVE_DA_AGENDA_DE_FILMES, forma);

/** Os grupos recolhidos de um banco em grade (#514: o de filmes e o de atrações); sem escolha, nenhum. */
export const gruposRecolhidosDoBanco = (banco: BancoEmGrade): string[] => gruposRecolhidosDe(preferencias(), banco);

/** A pessoa recolheu ou abriu um grupo do banco: vale na hora e o servidor guarda, por pessoa, para qualquer aparelho
    (a lista dos outros bancos fica como estava). Devolve se ficou guardada. */
export const lembrarGruposRecolhidosDoBanco = (banco: BancoEmGrade, grupos: readonly string[]): Promise<boolean> => guardarPreferencia(CHAVE_DOS_GRUPOS_RECOLHIDOS, comOsRecolhidos(preferencias(), banco, grupos));

/** A agenda de filmes (#169): os filmes com exibição perto de hoje, com todas as exibições, o pôster e a Produção. */
export const lerAgendaDeFilmes = () => pedir<AgendaDeFilmes>('/api/filmes/agenda');
/** O banco de filmes (#420): o cadastro inteiro, no mesmo formato da agenda (o filme sem exibição perto de hoje vem sem
    exibições), para a grade por pasta. */
export const lerBancoDeFilmes = () => pedir<AgendaDeFilmes>('/api/filmes/banco');
/** O "ver todas" da ficha do filme (#420): o histórico inteiro das exibições, lido só quando a pessoa pede. */
export const lerTodasAsExibicoes = (filme: string) => pedir<{ exibicoes: ExibicaoDoFilme[] }>(`/api/filmes/todas-as-exibicoes/${encodeURIComponent(filme)}`).then((r) => r.exibicoes);

/* Editar o filme pela ficha (#216): o filme do cadastro com o histórico, o cadastro inteiro (a busca do filme da
   exibição), a mudança do título, do ano e do título original, a troca do pôster (e o desfazer) e o filme da exibição. */
const doFilme = (id: string) => `/api/filmes/cadastro/${encodeURIComponent(id)}`;
export const lerFichaDoFilme = (id: string) => pedir<{ filme: FilmeDoCadastro; historico: MudancaDoFilme[]; caminhosDeRede?: string[] }>(doFilme(id));
export const lerCadastroDosFilmes = () => pedir<FilmeNaBusca[]>('/api/filmes/cadastro');
export const mudarOFilmeDoCadastro = (id: string, campos: Partial<Record<CampoDoFilme, string | number | null>>) =>
  pedir<{ filme: FilmeDoCadastro; antes: Partial<Record<CampoDoFilme, string | number | null>>; pastas?: PastasDaFicha }>(doFilme(id), { method: 'PATCH', body: JSON.stringify(campos) });
/** Os caminhos do filme que a ficha recebe depois de uma mudança, já no formato da agenda (#518). */
export type PastasDaFicha = Pick<FilmeDaAgenda, 'projeto' | 'output' | 'caminhos'>;
/** O caminho à mão do filme (#518), cru (com os tokens): o vazio volta ao automático. `antes` e `depois` são o à mão
    cru de cada caminho pedido ('' no automático). */
export const mudarOCaminhoDoFilme = (id: string, caminhos: Partial<Record<QualCaminhoDoFilme, string>>) =>
  pedir<{ pastas: PastasDaFicha; antes: Partial<Record<QualCaminhoDoFilme, string>>; depois: Partial<Record<QualCaminhoDoFilme, string>> }>(`/api/filmes/pastas/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(caminhos) });
export const trocarPosterDoFilme = (id: string, poster: { mime: string; dados: string }) => pedir<{ mudanca: string; aviso: string }>(`${doFilme(id)}/poster`, { method: 'PUT', body: JSON.stringify(poster) });
export const desfazerPosterDoFilme = (id: string, mudanca: string) => pedir<{ mudanca: string; aviso: string }>(`${doFilme(id)}/poster/desfazer`, { method: 'POST', body: JSON.stringify({ mudanca }) });
export const trocarFilmeDaExibicao = (exibicao: string, filme: string) =>
  pedir<{ exibicao: string; filme: FilmeDoCadastro; antes: string; aviso?: string }>(`/api/filmes/exibicoes/${encodeURIComponent(exibicao)}`, { method: 'PATCH', body: JSON.stringify({ filme }) });

/**
 * O ponto único onde uma preferência da pessoa muda: vale na hora (também fora do servidor, até recarregar) e o servidor
 * grava. No "ver como" (#410), vale só na tela: nada vai ao servidor, e as gravadas voltam ao trocar de papel. Devolve
 * se ficou como a pessoa pediu (sem servidor, false); se o servidor recusar, lança, e a que não ficou volta à de antes
 * na próxima visita (se nenhuma escolha mais nova passou na frente).
 */
async function mudarPreferencia(chave: string, valor: unknown): Promise<boolean> {
  if (vista) {
    mudadasNoVerComo = { ...mudadasNoVerComo, [chave]: valor };
    return true;
  }
  const antes = minhasPreferencias[chave];
  minhasPreferencias = { ...minhasPreferencias, [chave]: valor };
  if (armazenamento.tipo !== 'servidor') return false;
  try {
    await pedir('/api/eu/preferencias', { method: 'PUT', body: JSON.stringify({ [chave]: valor }) });
    return true;
  } catch (e) {
    if (minhasPreferencias[chave] === valor) minhasPreferencias = { ...minhasPreferencias, [chave]: antes };
    throw e;
  }
}

/** Guarda uma preferência da pessoa pelo ponto único; devolve se ficou guardada (a recusa do servidor vira false). */
const guardarPreferencia = (chave: string, valor: unknown): Promise<boolean> => mudarPreferencia(chave, valor).catch(() => false);

/** A cópia de uma preferência no navegador (o tema e a textura, para a tela não piscar antes do servidor responder), ou
    null para apagar. No "ver como" (#410), nada fica no navegador: a cópia continua a das gravadas. */
export function copiarPreferenciaNoNavegador(chave: string, valor: string | null) {
  if (vista) return;
  try {
    if (valor === null) localStorage.removeItem(chave);
    else localStorage.setItem(chave, valor);
  } catch {
    /* sem armazenamento: só a preferência do servidor */
  }
}

/** Quem redesenha quando uma preferência que vale no PROMeiro todo muda (o código das versões, #152). */
const ouvintesDasPreferencias = new Set<() => void>();
const avisarDasPreferencias = () => {
  for (const f of ouvintesDasPreferencias) f();
};
/** Assina as mudanças das preferências (para o useSyncExternalStore); devolve como desassinar. */
export function assinarPreferencias(f: () => void): () => void {
  ouvintesDasPreferencias.add(f);
  return () => void ouvintesDasPreferencias.delete(f);
}

/** "Mostrar o código das versões" (#152): a opção da pessoa, para o PROMeiro todo; sem escolha, ligada. */
export const codigoDasVersoesLigado = (): boolean => mostraOCodigoDasVersoes(preferencias());

/** A pessoa ligou ou desligou o código das versões no menu do perfil: vale na hora, em todas as telas, e o servidor
    guarda, por pessoa, para qualquer aparelho. Devolve se ficou guardada. */
export async function lembrarCodigoDasVersoes(ligado: boolean): Promise<boolean> {
  if (codigoDasVersoesLigado() === ligado) return true;
  return guardarEAvisar(CHAVE_DO_CODIGO_DAS_VERSOES, ligado);
}

/** Guarda a preferência que mais de uma tela mostra e avisa quem assinou: na hora e de novo quando o servidor responde
    (a que não ficou guardada pode ter voltado à de antes). */
async function guardarEAvisar(chave: string, valor: unknown): Promise<boolean> {
  const guardou = guardarPreferencia(chave, valor);
  avisarDasPreferencias();
  const ok = await guardou;
  avisarDasPreferencias();
  return ok;
}

/** A textura do papel (#262): com ou sem, a escolha da pessoa no perfil; sem escolha, com. */
export const texturaDoPapel = (): TexturaDoPapel => texturaDe(preferencias());

/** A pessoa escolheu a textura do papel no perfil: vale na hora, em todas as folhas, e o servidor guarda, por pessoa,
    para qualquer aparelho. Devolve se ficou guardada. */
export async function lembrarTexturaDoPapel(textura: TexturaDoPapel): Promise<boolean> {
  if (texturaDoPapel() === textura) return true;
  return guardarEAvisar(CHAVE_DA_TEXTURA, textura);
}

/** O tema visual (#265): a escolha da pessoa no perfil; sem escolha, o Clássico. */
export const estiloVisual = (): EstiloVisual => estiloDe(preferencias());

/** A pessoa escolheu o tema no perfil: vale na hora, em todas as telas, e o servidor guarda, por pessoa, para qualquer
    aparelho. Devolve se ficou guardado. */
export async function lembrarEstiloVisual(estilo: EstiloVisual): Promise<boolean> {
  if (estiloVisual() === estilo) return true;
  return guardarEAvisar(CHAVE_DO_ESTILO, estilo);
}

/** A coluna das páginas da Configuração recolhida (#218), lembrada por pessoa. */
export const colunaDaConfiguracaoRecolhida = (): boolean => colunaRecolhida(preferencias());

/** A pessoa recolheu ou abriu a coluna da Configuração: vale na hora, e o servidor guarda, por pessoa, para qualquer
    aparelho. Devolve se ficou guardada. */
export async function lembrarColunaDaConfiguracao(recolhida: boolean): Promise<boolean> {
  if (colunaDaConfiguracaoRecolhida() === recolhida) return true;
  return guardarEAvisar(CHAVE_DA_COLUNA, recolhida);
}

/** A lista das artes ao lado do texto recolhida (a da folha de escrita e a da revisão, a mesma escolha); `semEscolha`
    vale enquanto a pessoa não escolheu. */
export const artesRecolhidas = (semEscolha = false): boolean => listaDeArtesRecolhida(preferencias(), semEscolha);

/** A pessoa recolheu ou abriu a lista das artes: vale na hora, nas duas telas, e o servidor guarda, por pessoa, para
    qualquer aparelho. Devolve se ficou guardada. */
export async function lembrarArtesRecolhidas(recolhida: boolean, semEscolha = false): Promise<boolean> {
  if (artesRecolhidas(semEscolha) === recolhida) return true;
  return guardarEAvisar(CHAVE_DA_LISTA_DE_ARTES, recolhida);
}

/** A linha do tempo da lateral da revisão aberta (#414); sem escolha, recolhida. */
export const tempoDaRevisaoAberto = (): boolean => tempoDaRevisaoAbertoDe(preferencias());

/** A pessoa abriu ou recolheu a linha do tempo da revisão: vale na hora, e o servidor guarda, por pessoa, para qualquer
    aparelho. Devolve se ficou guardada. */
export async function lembrarTempoDaRevisao(aberto: boolean): Promise<boolean> {
  if (tempoDaRevisaoAberto() === aberto) return true;
  return guardarEAvisar(CHAVE_DO_TEMPO_DA_REVISAO, aberto);
}

/** "Meus roteiros" do Redator ou do Editor: os roteiros em que a pessoa é o redator (ou o editor), pelo nome do
    cadastro ligado ao e-mail dela; `nome` vazio quando o e-mail não está em nenhum cadastro da área. */
export interface MeusRoteiros {
  area: AreaDosRoteiros;
  nome: string | null;
  roteiros: MeuRoteiro[];
  /** só no pedido do administrador (#105): "todos" ou o nome escolhido no filtro "de quem" */
  de?: string;
  /** só no pedido do administrador: quem aparece nos roteiros da área, com quantos roteiros, para o filtro "de quem" */
  pessoas?: { nome: string; roteiros: number }[];
}
/** O roteiro de "meus roteiros", com o ciclo (#102), quem da arte está com ele (os designers da Produção) e as artes com
    o estado e a origem (#104). */
export interface MeuRoteiro extends Resumo {
  ciclo: CicloDoRoteiro;
  daArte: string[];
  artes: ArtesDoRoteiro;
  /** a Produção ligada ao roteiro (pelo card do envio ou pelo Roteiro); null sem nenhuma */
  producao?: string | null;
  /** no Redator, sem o editor gravado (#589): quem a Pauta escalou para a Produção do roteiro */
  editoresNaPauta?: string[];
}
/** Os Roteiros escritos no PROMeiro que a pessoa lê (#189), para a lista de "Roteiros", e se ela pode começar um. */
export interface RoteirosEscritos {
  podeComecar: boolean;
  roteiros: (Resumo & { escrito: EstadoDoEscrito })[];
}
export async function lerRoteirosEscritos(): Promise<RoteirosEscritos> {
  if (armazenamento.tipo !== 'servidor') return { podeComecar: false, roteiros: [] };
  return pedir<RoteirosEscritos>('/api/roteiros-escritos');
}
/* ---------- o Enviar (#194) ---------- */

/** Um envio do Roteiro escrito no PROMeiro: a foto do texto como foi, com a claquete, a letra e a versão. */
export interface EnvioDoEscrito {
  n: number;
  em: string;
  por: Pessoa;
  /** o que o redator escreveu no envio ('' sem nada) */
  motivo: string;
  claquete: string;
  letra: string;
  versao: number;
}
/** Os envios (do mais novo ao mais velho) e o roteiro da fila do último, com o card e o andamento da arte. */
export interface EnviosDoEscrito {
  envios: EnvioDoEscrito[];
  fila: { id: string; claquete: string; trello?: { estado: EnvioTrello['estado']; url?: string }; designers: string[]; andamento: { id: 'entrada' | 'produzindo' | 'entregue'; nome: string; situacao: 'feito' | 'agora' | 'depois'; quando: string | null }[] } | null;
}
export const lerEnviosDoEscrito = (id: string) => pedir<EnviosDoEscrito>(`/api/roteiros-escritos/${encodeURIComponent(id)}/envios`);
/** O último envio do Roteiro escrito no PROMeiro, como a edição lê pela Pauta (#197): o envio, o roteiro com o texto da
    foto (não o texto vivo), se a pessoa comenta (lê o escrito) e se ela escreve nele. */
export interface UltimoEnvio {
  envio: EnvioDoEscrito;
  roteiro: Roteiro;
  comenta: boolean;
  escreve: boolean;
  /** #621: grava os trechos da Decupagem (quem escreve no roteiro e a edição dele) */
  decupa: boolean;
  /** #460: há um texto novo em aprovação, que chega à edição quando for aprovado */
  emAprovacao?: boolean;
}
/** A aprovação do roteiro (#425): mandar (quem escreve), aprovar e reprovar (quem aprova, com o motivo opcional). */
export const agirNaAprovacao = (id: string, acao: AcaoDaAprovacao, motivo = '', conferida: Partial<ClaqueteConferida> | null = null, liberada?: boolean) =>
  pedir<{ aprovacao: AprovacaoDoRoteiro; podeAprovar: boolean; producao?: { id: string; nova: boolean; ligada?: boolean }; fila?: string; aviso?: string }>(`/api/roteiros-escritos/${encodeURIComponent(id)}/aprovacao`, {
    method: 'POST',
    // #433: na reaprovação, a resposta de "já foi liberada para exibição?" (`liberada`)
    body: JSON.stringify({ acao, ...(motivo ? { motivo } : {}), ...(conferida ? { conferida } : {}), ...(typeof liberada === 'boolean' ? { liberada } : {}) }),
  });
/** O Desfazer do Mandar para aprovar e do Reprovar (#645). Lança quando alguém já agiu depois. */
export const desfazerNaAprovacao = (id: string) =>
  pedir<{ aprovacao: AprovacaoDoRoteiro | null }>(`/api/roteiros-escritos/${encodeURIComponent(id)}/aprovacao`, { method: 'POST', body: JSON.stringify({ acao: 'desfazer' }) });
/** A aprovação de agora (a releitura ao vivo da faixa). #460: para quem aprova, o que ele leu antes desta volta. */
export const lerAprovacao = (id: string) => pedir<{ aprovacao: AprovacaoDoRoteiro | null; podeAprovar: boolean; leitura?: LeituraDoAprovador | null }>(`/api/roteiros-escritos/${encodeURIComponent(id)}/aprovacao`);
export const lerUltimoEnvio = (id: string) => pedir<UltimoEnvio>(`/api/roteiros-escritos/${encodeURIComponent(id)}/ultimo-envio`);
/** #621: as mudanças nos trechos da Decupagem pela edição (o envio, sem sala), na ordem; devolve os trechos guardados
    depois delas. Grava quem escreve no roteiro e a edição dele. */
export const gravarOsTrechos = (id: string, mudancas: readonly MudancaNosTrechos[]) =>
  pedir<{ decupagem: TrechoDaDecupagem[] }>(`/api/roteiros-escritos/${encodeURIComponent(id)}/decupagem`, { method: 'POST', body: JSON.stringify({ mudancas }) }).then((r) => r.decupagem);
/** O que o Enviar devolve: a cópia do envio que entrou na fila, o envio e o escrito como ficou. */
export interface EnvioFeito {
  copia: Roteiro;
  envio: { n: number; claquete: string; letra: string; versao: number };
  cardHerdado: boolean;
  substituiu: string | null;
  escrito: Roteiro;
}
/** O Enviar: grava a foto e põe a cópia do envio na fila (no reenvio, com a resposta da liberação). */
export const enviarOEscrito = (id: string, corpo: { roteiro: Pick<Roteiro, 'meta' | 'doc'>; copia: string; motivo?: string; liberada?: boolean }) =>
  pedir<EnvioFeito>(`/api/roteiros-escritos/${encodeURIComponent(id)}/enviar`, { method: 'POST', body: JSON.stringify(corpo) });

/** O Novo roteiro (#189): nasce sendo escrito, visível para a equipe, com a pessoa de redatora. `deFora` (#195): o
    texto de um arquivo aberto ou colado, já lido no navegador (com os tipos e as artes), e o que a leitura achou. */
export const comecarRoteiro = (titulo = '', deFora?: { doc: NoJSON; meta: Partial<Meta>; nArtes: number; origem?: string }) =>
  pedir<Roteiro>('/api/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id: novoId(), titulo, ...deFora }) });

/** O roteiro em branco que a etapa da claquete começa (Jean, 19/12): o título e os campos de fora da meta (a atração, a
    praça, a duração e a classificação); o redator é quem começa, como no Novo roteiro. Repetir o pedido com o
    mesmo `id` não cria outro.
    @param comeco `de`: o e-mail de quem começou (com outra pessoa na sessão, o servidor recusa); `sala`: o documento da
      folha que já está aberta, em base64 */
export async function comecarPelaClaquete(id: string, titulo: string, meta: Partial<Meta>, comeco: { de?: string; sala: string }): Promise<Roteiro> {
  try {
    return await pedir<Roteiro>('/api/roteiros-escritos', { method: 'POST', body: JSON.stringify({ id, titulo, meta, ...comeco }) });
  } catch (e) {
    // o roteiro já existe: o pedido de antes chegou, e só a resposta se perdeu
    const lido = (e as { status?: number }).status === 409 ? await lerDoServidor(id, true) : undefined;
    if (lido?.estado === 'ok' && lido.roteiro.meu) return lido.roteiro;
    throw e;
  }
}

/** Com `de` (só administradores, #105), os roteiros de todos ("todos") ou os de uma pessoa, pelo nome. */
export async function lerMeusRoteiros(area: AreaDosRoteiros, de?: string): Promise<MeusRoteiros> {
  if (armazenamento.tipo !== 'servidor') return { area, nome: null, roteiros: [] };
  return pedir<MeusRoteiros>(`/api/meus-roteiros?area=${area}${de === undefined ? '' : `&de=${encodeURIComponent(de)}`}`);
}

let marcaDoTour: Promise<unknown> = Promise.resolve();
/** A pessoa viu o tour da revisão (terminou, pulou ou disse "Agora não"): o servidor guarda e o convite não volta. */
export async function marcarTourVisto() {
  if (armazenamento.tipo !== 'servidor') return;
  const pedido = pedir('/api/eu/tour', { method: 'POST', body: JSON.stringify({ tour: 'revisao' }), keepalive: true });
  marcaDoTour = pedido.catch(() => {});
  await pedido;
}
/** A marca do tour que está a caminho chegou, falhou ou passou de 2 s sem resposta. Depois do fim da sessão o servidor a
    recusaria: o Sair espera por aqui. */
export const marcaDoTourChegou = () => Promise.race([marcaDoTour, new Promise((ok) => setTimeout(ok, 2000))]);

/** A pessoa viu o tour de uma tela (#434): o servidor guarda, por pessoa. Na demonstração, o visto fica no navegador (#579). */
export async function marcarTourDaTelaVisto(tela: string) {
  if (armazenamento.tipo !== 'servidor') return;
  await pedir('/api/eu/tour', { method: 'POST', body: JSON.stringify({ tela }) });
}

/** De onde veio quem usa: o Cloudflare Access, a senha da rede local (#213) ou o perfil local (só nos testes). */
/** 'demo': uma das pessoas fictícias da instância de demonstração (#428) */
export type Origem = 'acesso' | 'senha' | 'local' | 'demo';

export interface Conexao {
  /** Quem o servidor reconheceu, se houver servidor e login. */
  eu: (Pessoa & { origem: Origem }) | null;
  /** Veio direto pela rede local, sem o Cloudflare Access (#213): a tela de entrar, com e-mail e senha. */
  entrar?: boolean;
  /** A instância de demonstração (#428), sem ninguém escolhido: a entrada dela (a senha e a pessoa). */
  demo?: EstadoDaDemo;
  /** Há servidor, mas ele espera que a pessoa se apresente com o perfil local. */
  pedePerfil: boolean;
  /** Há servidor, mas ele não reconheceu o login (Cloudflare Access): os roteiros ficam só neste navegador. */
  semLogin?: boolean;
  /** Quando a pessoa viu o tour da revisão (null = ainda não viu). Só com servidor e login. */
  tourRevisao?: string | null;
  /** As telas cujo tour a pessoa já viu (#434). Só com servidor e login. */
  toursDasTelas?: string[];
  /** As áreas de trabalho da pessoa (#101) e a de entrada (a última usada). Sem servidor, só a Designer. */
  areas?: Area[];
  area?: Area;
  /** O Convidado sem o OK (#203): o PROMeiro mostra só a tela de espera. */
  espera?: boolean;
}

/** A versão das mudanças (#344) quando a entrada foi lida; null depois de conferida. */
let versaoDaEntrada: number | null = null;
/** A escuta abriu na `versao`: algo mudou desde a entrada? Só a primeira escuta pergunta: ela reabre a cada troca de tela,
    que já lê tudo de novo. */
export function mudouDesdeAEntrada(versao: number): boolean {
  const mudou = versaoDaEntrada !== null && versao !== versaoDaEntrada;
  versaoDaEntrada = null;
  return mudou;
}

/** Procura o servidor. `perfil` é o perfil local, usado só quando o servidor aceita esse modo (demonstração). */
import { ehDemonstracao, registrarDemonstracao, type EstadoDaDemo } from './demonstracao';
import { conectoresLidos, haTelaDeFilmes as telaDeFilmesNaInstancia, TODOS_OS_CONECTORES, type Conectores } from '../modelo/conectores';

type LeituraDeQuemEntrou = { email: string | null; versao?: number; nome?: string; origem?: Origem; perfilLocal?: boolean; entrar?: boolean; trello?: boolean; filmes?: boolean; tour?: { revisao: string | null }; toursDasTelas?: unknown[]; pracas?: unknown[]; codigosDeVersao?: unknown[]; admin?: boolean; coordenacao?: boolean; novidades?: number; areas?: unknown[]; area?: unknown; preferencias?: Record<string, unknown>; papel?: { id: string; nome: string }; permissoes?: unknown[]; minhasPracas?: unknown[] | null; papeisParaVer?: PapelParaVer[] };
async function lerQuemEntrou(): Promise<LeituraDeQuemEntrou> {
  const controle = new AbortController();
  // os 3 s valem para a leitura adiantada também: passou disso, a tela segue sem servidor
  const passou = new Promise<never>((_, falha) => controle.signal.addEventListener('abort', () => (largarOsAdiantados(), falha(new Error('sem servidor')))));
  const prazo = setTimeout(() => controle.abort(), 3000);
  const adiantado = await Promise.race([dadoAdiantado<LeituraDeQuemEntrou>('/api/eu', cabecalhos), passou]);
  if (adiantado) return clearTimeout(prazo), adiantado;
  const r = await fetch('/api/eu', { credentials: 'same-origin', headers: cabecalhos, signal: controle.signal });
  clearTimeout(prazo);
  if (!r.ok || !(r.headers.get('content-type') ?? '').includes('json')) throw new Error('sem servidor');
  return r.json();
}

export async function conectar(perfil: Pessoa | null): Promise<Conexao> {
  perfilLocal = perfil;
  cabecalhos = perfil?.email ? { 'x-perfil-email': encodeURIComponent(perfil.email), 'x-perfil-nome': encodeURIComponent(perfil.nome) } : {};
  try {
    const d = await lerQuemEntrou();
    versaoDaEntrada = d.versao ?? null;
    const demo = registrarDemonstracao((d as { demo?: unknown }).demo);
    if (d.email) {
      armazenamento = doServidor;
      // as praças da Configuração, antes de qualquer roteiro ser lido (até aqui, e sem servidor, valem as de fábrica)
      registrarPracas(d.pracas);
      // o universo dos códigos de versão (#442), antes de qualquer versão ser lida
      registrarCodigosDeVersao(d.codigosDeVersao);
      trelloLigado = !!d.trello;
      conectores = conectoresLidos((d as { conectores?: unknown }).conectores);
      filmesLigado = !!d.filmes;
      minhasPermissoes = (d.permissoes ?? []).filter((p): p is string => typeof p === 'string');
      meuPapel = d.papel ?? null;
      papeisDoVerComo = Array.isArray(d.papeisParaVer) ? d.papeisParaVer.filter((p) => typeof p?.id === 'string' && typeof p.nome === 'string' && Array.isArray(p.permissoes)) : [];
      // o "ver como" lembrado neste navegador (#404): ao recarregar, o Administrador continua vendo como o papel escolhido
      aplicarVerComo(verComoLembrado());
      meuEmailDoServidor = d.email.trim().toLowerCase();
      minhasPracas = Array.isArray(d.minhasPracas) ? d.minhasPracas.filter((p): p is string => typeof p === 'string') : null;
      novidades = Number(d.novidades ?? 0) || 0;
      // o Convidado sem o OK (#203) não lê nada: só a tela de espera, que pergunta de novo de tempo em tempo
      if (naEspera()) return { eu: { email: d.email, nome: d.nome ?? d.email, origem: d.origem ?? 'acesso' }, pedePerfil: false, espera: true, areas: ['designer'], area: 'designer' };
      // as cores que cada um escolheu, para a orelha, o grifo e os cursores saírem certos, e os nomes da casa (atrações e redatores), quando o servidor está ligado ao Teable
      await Promise.all([pedir<{ email: string; cor: string }[]>('/api/cores').then(registrarCores, () => {}), atualizarVocabulario()]);
      minhasAreas = (d.areas ?? []).filter(ehArea);
      if (!minhasAreas.includes('designer')) minhasAreas.unshift('designer');
      areaLembrada = areaDeEntrada(d.area, minhasAreas);
      minhasPreferencias = d.preferencias && typeof d.preferencias === 'object' ? d.preferencias : {};
      avisarDasPreferencias();
      return { eu: { email: d.email, nome: d.nome ?? d.email, origem: d.origem ?? 'acesso' }, pedePerfil: false, tourRevisao: d.tour?.revisao ?? null, toursDasTelas: Array.isArray(d.toursDasTelas) ? d.toursDasTelas.filter((t): t is string => typeof t === 'string') : [], areas: minhasAreas, area: areaLembrada };
    }
    armazenamento = doNavegador;
    if (demo) return { eu: null, pedePerfil: false, demo };
    return { eu: null, pedePerfil: !!d.perfilLocal, semLogin: !d.perfilLocal && !d.entrar, entrar: !!d.entrar };
  } catch {
    armazenamento = doNavegador;
    return { eu: null, pedePerfil: false };
  }
}

/* ---------- o recriar do card apagado e a Linha do tempo ---------- */

import type { Etapa, PainelDaMeta } from '../modelo/andamento';
import { type ClaqueteParaEscolher, type ProducaoNaPauta, type DeForaDaPauta, type DiaDaPauta, type FiltroDaPauta, type LeituraDaPauta, type LinhaDaPauta, type SemanaDaPauta, type Turno } from '../modelo/pauta';
import type { AusenciaMarcada, EdicaoDoDia, LinhaDoBlocoPendencias, PanoramaDoDia, PautaDeAmanha, PessoaDaEquipe, ProximoDoEditor, RoteirosDoRedator, TrabalhoNaEquipe } from '../modelo/hoje';
import type { EquipeDaEscala, EscalaDaEquipe, MinhaEscala } from '../modelo/minhaEscala';
import type { DiaDaEscala, PosicaoDaEscala, TurnoDaEscala } from '../modelo/escala';
import type { EscalaDaArte, ExcecaoDaArte, PadraoDaArte } from '../modelo/escalaDaArte';
import type { RodizioDaSupervisao, SupervisaoDoPlantao, TrocaDaSupervisao } from '../modelo/supervisaoDoPlantao';
import type { FotoDoDia } from '../modelo/fotoDaPlanilha';
import type { DeOndeRepetir } from '../modelo/repetir';
import type { HorarioDoCartao } from '../modelo/horariosDoCartao';
import type { Ilha } from '../modelo/ilhas';
import type { AplicacaoDaCorrecao, Desfeitas, GrupoDaPauta, JuncaoDeAtracoes, PaginaDaCorrecao, PaginaDasAtracoes, PaginaDoRegistro } from '../modelo/correcaoDeGrafia';
import { CHAVE_DAS_COLUNAS_RECOLHIDAS, CHAVE_DA_ORDEM_DOS_CARDS, CHAVE_DO_QUADRO, colunasRecolhidasDe, ordemDosCardsDe, quadroDe, type ColunasRecolhidas, type EscolhaDoQuadro, type OrdemDosCards } from '../modelo/quadroDasProducoes';
import { CHAVE_DAS_PRACAS_DESLIGADAS, pracasDesligadasDe, ordemDe, type CardDaProducao, type TelaDeProducoes } from '../modelo/producoesPorPraca';
import type { CampanhaDoCard, CampanhaNaLista, ContagensDaCampanha } from '../modelo/campanhas';
import { CHAVE_DOS_FILTROS, filtrosDe, type FiltrosDasProducoes } from '../modelo/filmesEVts';
import { CHAVE_DA_VISAO, visaoDe, type EscolhaDaVisao } from '../modelo/visoesDasProducoes';
import { chaveNaEdicao, preferenciasDaEdicao } from '../modelo/preferenciasDaEdicao';
import { CHAVE_DO_GANTT, ganttDe, type EscolhaDoGantt } from '../modelo/ganttDaCampanha';
import { CHAVE_DO_AGRUPAMENTO_DO_TEMPO, agrupamentoDoTempoDe, type AgrupamentoDoTempo } from '../modelo/gruposDaLinhaDoTempo';
import { CHAVE_DA_FOLHA, folhaDe, type FolhaDoRoteiro } from '../modelo/folhaDoRoteiro';
import { CHAVE_DA_TEXTURA, texturaDe, type TexturaDoPapel } from '../modelo/texturaDoPapel';
import { CHAVE_DO_ESTILO, estiloDe, type EstiloVisual } from '../modelo/estiloVisual';
import { CHAVE_DOS_GRUPOS_RECOLHIDOS, comOsRecolhidos, gruposRecolhidosDe, type BancoEmGrade } from '../modelo/gradeDoBanco';
import { CHAVE_DA_AGENDA_DE_FILMES, formaDaAgenda, type AgendaDeFilmes, type ExibicaoDoFilme, type FilmeDaAgenda, type FormaDaAgenda } from '../modelo/agendaDeFilmes';
import type { CampoDoFilme, FilmeDoCadastro, FilmeNaBusca, MudancaDoFilme } from '../modelo/edicaoDoFilme';
/** O card recriado da cópia (#68): o card novo e o que voltou para ele. */
export interface RecriadoDaDuplicada {
  registro: number;
  card: string;
  codigo: string;
  url: string;
  fica: string;
  /** a linha da produção do card novo existe (sem ela, as artes do acervo não voltam: artesSemLinha) */
  linha: boolean;
  religadas: number;
  artesSemLinha: number;
  roteiros: number;
  pdfs: number;
  comentou: boolean;
  /** o que não entrou no card (a checklist, um campo, o anexo) */
  avisos: string[];
}
export type RecriarDuplicada = { ok: true; recriado: RecriadoDaDuplicada } | { ok: false; erro: string };
/** A Linha do tempo (#89) da Produção de um card: o estado de agora e os eventos. Sem Produção, producao é null. */
export interface LinhaDoTempo {
  producao: (ProducaoDaLinha & { id: string; claquete: string }) | null;
  eventos: EventoDaLinha[];
}
export const lerLinhaDoTempo = (card: string) => pedir<LinhaDoTempo>(`/api/linha-do-tempo?card=${encodeURIComponent(card)}`);

/* ---------- a tela de Configuração (só administradores) ---------- */

import type { ConferenciaDasPracas, EstadoDasPracas, LigacoesDasPracas, QuadroLido } from '../modelo/ligarPeloNome';
import type { EstadoDoCard, LigacoesDoCard } from '../modelo/ligarOCard';
import type { EstadoDosFilmes, LigacoesDosFilmes } from '../modelo/ligarOsFilmes';
/** O Trello ou o Teable fora do ar (#79): desde quando não responde e de quando são os nomes que valem ('' = nenhuma
    leitura guardada). A parte que depende dele fica travada. */
export interface ForaDoAr {
  servico: string;
  desde: string;
  lidoEm: string;
}
/** A seção Praças como o servidor manda: o salvo, a proposta (o salvo com o que o nome acha um só), o estado e o
    quadro lido do Trello (as listas e os campos). Sem quadro, `erro` diz o que falta. */
export interface SecaoPracas {
  primeiraVez: boolean;
  salvo: LigacoesDasPracas;
  proposta: LigacoesDasPracas;
  estado: EstadoDasPracas | null;
  quadro: (QuadroLido & { id: string; de: 'variavel' | 'lista' }) | null;
  erro?: string;
  /** o Trello fora do ar (#79): o salvo com os nomes da última leitura, e a edição travada */
  foraDoAr?: ForaDoAr;
}
/** A seção Card (#74) como o servidor manda: o salvo, a proposta e o estado (o quadro é o mesmo das praças). */
export interface SecaoCard {
  primeiraVez: boolean;
  salvo: LigacoesDoCard;
  proposta: LigacoesDoCard;
  estado: EstadoDoCard | null;
  erro?: string;
  foraDoAr?: ForaDoAr;
}
/** A seção Filmes (#75) como o servidor manda: o salvo, a proposta e o estado (o quadro é o mesmo das praças). Sem o
    cadastro de atrações, `avisoDasSessoes` diz que as sessões são só as já salvas. */
export interface SecaoFilmes {
  primeiraVez: boolean;
  salvo: LigacoesDosFilmes;
  proposta: LigacoesDosFilmes;
  estado: EstadoDosFilmes | null;
  avisoDasSessoes?: string;
  erro?: string;
  foraDoAr?: ForaDoAr;
}
/** As Conexões (#76): o quadro do Trello e a base do Teable de agora, as tabelas achadas pelo nome na base e o aviso
    do topo (a tabela ou a coluna que falta). Com o Teable fora, `foraDoAr` e as tabelas da última leitura. */
export interface ConexoesDaConfiguracao {
  quadro: { id: string; nome: string; de: 'variavel' | 'lista' } | null;
  erroDoQuadro?: string;
  base: { id: string; nome: string } | null;
  tabelas: { nome: string; id: string; pg: string; nomeLido: string; como: 'variavel' | 'lembrado' | 'nome' | ''; problema: '' | 'nenhum' | 'dobro' }[];
  avisos: { tabela: string; texto: string }[];
  lidasEm?: string;
  foraDoAr?: string;
  semTeable?: string;
  /** #436: os conectores configurados nesta instância; sem um deles, o Sistema não fala dele nem avisa (o servidor de
      antes não diz: vale como com todos) */
  conectores?: Conectores;
  /** #79: o Trello (trocar o quadro trava) e o Teable (trocar a base trava) fora do ar, desde quando */
  trelloForaDoAr?: ForaDoAr;
  teableForaDoAr?: ForaDoAr;
}
export interface SecoesDaConfiguracao {
  pracas: SecaoPracas;
  card: SecaoCard;
  filmes: SecaoFilmes;
  conexoes: ConexoesDaConfiguracao;
  /** os turnos da edição (#124), os da montagem da pauta: os salvos, ou os de fábrica */
  turnos: { salvo: TurnoDaEscala[]; deFabrica: boolean };
  /** os turnos da arte (#175): os salvos, ou os de fábrica (manhã e noite); são os da escala da arte (#224) */
  turnosDaArte: { salvo: TurnoDaEscala[]; deFabrica: boolean };
  /** os turnos de plantão da arte (#384): os horários do plantão (em teste), os salvos ou os de fábrica */
  turnosDePlantao: { salvo: TurnoDaEscala[]; deFabrica: boolean };
  /** o cartão da pauta no Teams (#135): os horários, o segredo que falta no Portainer e o último envio */
  teams: CartaoDoTeamsDaConfiguracao;
  /** o universo dos códigos de versão (#442): os salvos, ou os de fábrica; só o admin muda */
  versoes: { salvo: CodigoDeVersao[]; deFabrica: boolean };
  /** a chave da virada (#134): publicar grava a pauta no Teable; `tabela`: a tabela da pauta foi achada na base */
  virada?: ViradaDaPauta;
  /** o aviso do Trello (#386): ligado ou não, e o que falta para o webhook (vazio: nada falta) */
  avisoDoTrello?: AvisoDoTrelloNoSistema;
  /** o banco e o backup (#205): o tamanho do arquivo e o backup (null: o servidor não faz backup, como nos testes) */
  banco?: BancoDaConfiguracao;
  /** o cartão do plantão (#389): o aviso do card que não saiu (falta confirmar, ou o Teams recusou); null, nada */
  plantao?: { aviso: string | null };
  /** a fila de reenvio da cópia dos cadastros para o Teable (#432): só com o Teable conectado (ou com algo na fila) */
  copiaDosCadastros?: CopiaDosCadastros;
}
/** A fila de reenvio da cópia dos cadastros (#432): quantas há ao todo. `presa`, `desde` e `erro` são das que esperam o
    Teable; `recusados`, as que ele respondeu que não aceita e, com `conferir`, as que têm mais de um registro igual lá
    (#648); `esperandoRecusados`, quantas dependem de uma delas. */
export interface CopiaDosCadastros {
  pendentes: number;
  presa: boolean;
  desde: string | null;
  erro: string;
  recusados: { item: string; motivo: string; desde: string; conferir?: boolean }[];
  esperandoRecusados: number;
}
/** O que quem tem só a pauta recebe da Configuração (#218): a Pauta e escala, sem o que é do Trello. */
export type SecoesDaPauta = Pick<SecoesDaConfiguracao, 'turnos' | 'turnosDaArte' | 'turnosDePlantao' | 'teams' | 'versoes'> & { parcial?: true };
/** Os backups de uma pasta: quantos, o tamanho somado e o dia do último (AAAA-MM-DD). */
export interface BackupsDaPasta {
  quantos: number;
  bytes: number;
  ultimo: string | null;
}
export interface BancoDaConfiguracao {
  bytes: number;
  /** `fora` null: sem o destino fora da máquina (BACKUP_FORA), o backup fica só no volume */
  backup: { manter: number; local: BackupsDaPasta; fora: (BackupsDaPasta & { emDia: boolean; erro?: string }) | null } | null;
}
/** O tamanho de cada tabela (com os índices) e de cada chave da cópia do Teable (#205), da maior para a menor. */
export interface TamanhosDoBanco extends BancoDaConfiguracao {
  livres: number;
  wal: number;
  tabelas: { nome: string; bytes: number; linhas: number }[];
  copia: { chave: string; bytes: number; em: string }[];
}
export const lerTamanhosDoBanco = () => pedir<TamanhosDoBanco>('/api/configuracao/banco');
export interface ViradaDaPauta {
  ligada: boolean;
  tabela: boolean;
}
/** Liga ou desliga a chave da virada (#134): vale na hora e entra no histórico. */
export const mudarAVirada = (ligada: boolean) => pedir<{ virada: ViradaDaPauta }>('/api/configuracao/virada', { method: 'POST', body: JSON.stringify({ ligada }) }).then((r) => r.virada);
export interface CartaoDoTeamsDaConfiguracao {
  horarios: HorarioDoCartao[];
  deFabrica: boolean;
  /** os cartões sem endereço na Configuração › Teams (#388: ['pauta'] quando falta o da pauta; sem ele, nada é mandado) */
  falta: string[];
  ultimo: { dia: string; tipo: 'pauta' | 'alterada'; em: string; ok: boolean; erro?: string } | null;
}
/** O que vai para conferir e salvar: só as seções que mudaram. */
export interface MudancasDaConfiguracao {
  pracas?: LigacoesDasPracas;
  card?: LigacoesDoCard;
  filmes?: LigacoesDosFilmes;
  turnos?: TurnoDaEscala[];
  turnosDaArte?: TurnoDaEscala[];
  turnosDePlantao?: TurnoDaEscala[];
  teams?: HorarioDoCartao[];
  versoes?: CodigoDeVersao[];
}
export const lerConfiguracao = () => pedir<SecoesDaConfiguracao | (SecoesDaPauta & { parcial: true })>('/api/configuracao');
/** Os quadros do Trello e as bases do Teable que os tokens enxergam (para trocar, em Conexões). */
export const lerQuadrosDoTrello = () => pedir<{ quadros: { id: string; nome: string }[] }>('/api/configuracao/quadros').then((r) => r.quadros);
export const lerBasesDoTeable = () => pedir<{ bases: { id: string; nome: string }[] }>('/api/configuracao/bases').then((r) => r.bases);
/** Troca o quadro ou a base: o nome digitado confirma. Devolve as seções ligadas de novo pelo nome. */
export async function trocarConexao(m: { quadro: string; confirmacao: string } | { base: string; confirmacao: string }): Promise<SecoesDaConfiguracao> {
  const s = await pedir<SecoesDaConfiguracao>('/api/configuracao/trocar', { method: 'POST', body: JSON.stringify(m) });
  registrarPracas(s.pracas.salvo.pracas);
  return s;
}
/** Uma novidade do quadro (#77): quem entrou e não é designer, ou o designer ativo que saiu. */
export interface NovidadeDoQuadro {
  chave: string;
  tipo: 'entrou' | 'saiu';
  nome: string;
  /** o e-mail da tabela designers ou do Trello */
  email: string;
  /** em quantas linhas da produção apareceu (só em quem entrou, #176) */
  vezes?: number;
  /** o registro do designer no cadastro do PROMeiro (só em quem saiu, #423: o "Marcar inativo") */
  registro?: string;
  /** o e-mail para tornar administrador: o do Trello ou o de quem já entrou no PROMeiro com o mesmo nome */
  emailSugerido: string;
  /** é administrador (pela chave-mestra ou pelo salvo) */
  administrador: boolean;
  /** está nos administradores salvos na tela (dá para tirar) */
  salvo: boolean;
  por?: string;
  em?: string;
}
/** A seção Pessoas (#77): os administradores, quem já entrou no PROMeiro, as novidades do quadro e as ignoradas. */
/** Uma pessoa do PROMeiro na Configuração › Pessoas (#203): o papel, o OK e o grupo (quem espera o OK, quem tem OK e
    nenhuma função, quem já tem papel e quem foi ignorado). A dica diz de que tabela do Teable veio. */
export interface PessoaComPapel {
  email: string;
  nome: string;
  papel: string;
  /** as praças da pessoa (null: todas) */
  pracas: string[] | null;
  ok: boolean;
  okPor: string;
  dica: string;
  entrouEm: string;
  mestra: boolean;
  eu?: boolean;
  grupo: 'esperando' | 'comOk' | 'comPapel' | 'ignorada';
}
/** Um papel (#203), com as permissões e quantas pessoas o têm. */
export interface PapelDoPromeiro {
  id: string;
  nome: string;
  fixo: boolean;
  /** tudo o que o papel pode: as a mais e as que vêm da base (#215) */
  permissoes: Permissao[];
  /** as a mais: as do próprio papel, fora as da base */
  proprias: Permissao[];
  /** o papel de base (#215), ou null */
  herda: string | null;
  /** as que vêm da base (ligadas e travadas na tela) */
  herdadas: Permissao[];
  /** #383: bate ponto (o turno com horário, na escala da arte); sem ponto, só os dias */
  batePonto: boolean;
  /** #394: faz plantão (a escala da arte oferece o plantão); sem ele, não oferece */
  fazPlantao: boolean;
  pessoas: number;
}
export interface PessoasDaConfiguracao {
  /** quantos designers, editores e redatores há no cadastro do PROMeiro (#423: a aba Cadastros) */
  cadastros?: number;
  eu: string;
  papeis: PapelDoPromeiro[];
  /** as praças da Configuração, para escolher as de cada pessoa */
  pracas: string[];
  pessoas: PessoaComPapel[];
  administradores: { email: string; nome: string; mestra: boolean }[];
  quemJaEntrou: { email: string; nome: string }[];
  novidades: NovidadeDoQuadro[];
  ignoradas: NovidadeDoQuadro[];
  verificadoEm: string;
  erro?: string;
  /** #79: o Teable fora do ar, desde quando: valem as novidades da última leitura */
  foraDoAr?: { servico: string; desde: string };
  /** #219: onde abrir a tabela designers no Teable (cadastrar como designer e marcar inativo são lá); vazio, sem link */
  teable?: string;
}
export type AcaoNasPessoas =
  | { acao: 'administrador'; email: string; chave?: string }
  | { acao: 'tirar'; email: string }
  | { acao: 'papel'; email: string; papel: string; nome?: string }
  | { acao: 'ok' | 'ignorarPessoa' | 'voltarPessoa'; email: string; nome?: string }
  | { acao: 'pracas'; email: string; pracas: string[] | null }
  | { acao: 'adicionar'; email: string; nome?: string; ok?: boolean; papel?: string; pracas?: string[] | null }
  | { acao: 'grupo'; mudancas: ({ email: string; papel: string } | { email: string; pracas: string[] | null })[] }
  | { acao: 'ignorar' | 'desfazer'; chave: string };
const comNovidades = (p: PessoasDaConfiguracao) => ((novidades = p.novidades.length + (p.pessoas ?? []).filter((x) => x.grupo === 'esperando' || x.grupo === 'comOk').length), p);
/** Uma ação nos papéis (#203): criar, renomear, ligar ou desligar uma permissão, o papel de base (#215) e apagar.
    Devolve os papéis. */
export type AcaoNosPapeis =
  | { acao: 'criar'; nome: string; permissoes?: Permissao[] }
  | { acao: 'renomear'; papel: string; nome: string }
  | { acao: 'permissao'; papel: string; permissao: Permissao; liga: boolean }
  | { acao: 'base'; papel: string; base: string | null }
  | { acao: 'ponto'; papel: string; liga: boolean }
  | { acao: 'plantao'; papel: string; liga: boolean }
  | { acao: 'apagar'; papel: string };
export const mudarPapeis = (a: AcaoNosPapeis) => pedir<{ papeis: PapelDoPromeiro[]; papel?: PapelDoPromeiro }>('/api/configuracao/papeis', { method: 'POST', body: JSON.stringify(a) });
/** O Convidado na tela de espera (#203) pergunta de novo se já tem o OK ou o papel: true quando já pode ver. */
export async function jaPodeVer(): Promise<boolean> {
  try {
    const r = await fetch('/api/eu', { credentials: 'same-origin', headers: cabecalhos });
    const d = (await r.json()) as { permissoes?: unknown[] };
    return Array.isArray(d.permissoes) && d.permissoes.includes('ver');
  } catch {
    return false;
  }
}
/* ---------- o acesso pela rede local (#213) ---------- */

/** Entra pela rede local com e-mail e senha: o servidor devolve o cookie da sessão. Lança com a mensagem do servidor. */
export const entrarPelaRede = (email: string, senha: string) => pedir<{ ok: true }>('/api/entrar', { method: 'POST', body: JSON.stringify({ email, senha }) });
/** Sai da sessão da rede local. */
export const sairDaRede = () => pedir<{ ok: true }>('/api/sair', { method: 'POST' }).catch(() => ({ ok: true }));
export interface SenhaDaRede {
  tem: boolean;
  minimo: number;
}
/** A senha da rede local do próprio administrador (Configuração › Pessoas): se tem, definir ou trocar, apagar. */
export const lerSenhaDaRede = () => pedir<SenhaDaRede>('/api/configuracao/senha');
export const mudarSenhaDaRede = (nova: string, atual = '') => pedir<SenhaDaRede>('/api/configuracao/senha', { method: 'PUT', body: JSON.stringify({ nova, atual }) });
export const apagarSenhaDaRede = () => pedir<SenhaDaRede>('/api/configuracao/senha', { method: 'DELETE' });

/** Verifica de novo o quadro e lê a seção Pessoas. */
export const lerPessoas = () => pedir<PessoasDaConfiguracao>('/api/configuracao/pessoas').then(comNovidades);
/** Uma ação na seção Pessoas (vale na hora); devolve a seção de novo. */
export const mudarPessoas = (a: AcaoNasPessoas) => pedir<PessoasDaConfiguracao>('/api/configuracao/pessoas', { method: 'POST', body: JSON.stringify(a) }).then(comNovidades);
/** Um cartão do Teams na Configuração › Teams (#388): se há endereço salvo, quem salvou e quando. O endereço nunca volta. */
export interface WebhookDoTeams {
  cartao: 'pauta' | 'filmes' | 'plantao';
  nome: string;
  salvo: boolean;
  por: string | null;
  /** quem salvou, pelo nome (o migrado: "Portainer (TEAMS_PAUTA_URL)") */
  quem: string | null;
  em: string | null;
  /** a pessoa tem a permissão deste cartão (o administrador, todos) */
  podeMudar: boolean;
  /** #389, só o do plantão: a hora do card na véspera ("HH:MM"), o último envio e o aviso do card que não saiu */
  hora?: string;
  ultimo?: { plantao: string; quando: string; tipo: 'plantao' | 'atualizado'; estado: 'enviando' | 'enviado' | 'falhou' | 'sem-confirmacao'; em: string; erro?: string } | null;
  aviso?: string | null;
}
export const lerWebhooksDoTeams = () => pedir<{ cartoes: WebhookDoTeams[] }>('/api/configuracao/teams').then((r) => r.cartoes);
/** Grava o endereço do cartão ('' tira); vale na hora e devolve os cartões de novo. */
export const salvarWebhookDoTeams = (cartao: string, endereco: string) => pedir<{ cartoes: WebhookDoTeams[] }>('/api/configuracao/teams', { method: 'PUT', body: JSON.stringify({ cartao, endereco }) }).then((r) => r.cartoes);
/** Muda a hora do cartão do plantão (#389, na véspera); vale na hora e devolve os cartões de novo. */
export const salvarHoraDoPlantao = (hora: string) => pedir<{ cartoes: WebhookDoTeams[] }>('/api/configuracao/teams', { method: 'PUT', body: JSON.stringify({ cartao: 'plantao', hora }) }).then((r) => r.cartoes);
/** Posta o cartão de prova no canal pelo endereço salvo: { ok } ou { ok: false, erro }. */
export const testarWebhookDoTeams = (cartao: string) => pedir<{ ok: boolean; erro?: string }>('/api/configuracao/teams/teste', { method: 'POST', body: JSON.stringify({ cartao }) });
/** Uma linha do histórico da Configuração (#78): quem, quando, o antigo → o novo legível, e se dá para voltar. */
export interface EntradaDoHistorico {
  id: number;
  em: string;
  por: string;
  /** o nome de quem mudou ('sistema' quando não foi pela tela) */
  quem: string;
  linhas: { oque: string; antes: string; depois: string }[];
  /** a linha de que esta voltou */
  voltouDe: number | null;
  /** jaVale: os valores de antes dela já são os de agora */
  voltar: { pode: boolean; jaVale?: boolean; motivo?: string };
}
export const lerHistoricoDaConfiguracao = () => pedir<{ entradas: EntradaDoHistorico[] }>('/api/configuracao/historico').then((r) => r.entradas);
/** Volta a uma linha do histórico (vale na hora); devolve o histórico de novo. */
export async function voltarNoHistorico(id: number): Promise<EntradaDoHistorico[]> {
  const r = await pedir<{ entradas: EntradaDoHistorico[]; pracas?: unknown[]; codigosDeVersao?: unknown[] }>('/api/configuracao/voltar', { method: 'POST', body: JSON.stringify({ id }) });
  // as praças e os códigos de versão de antes valem na hora também neste navegador
  if (r.pracas) registrarPracas(r.pracas);
  if (r.codigosDeVersao) registrarCodigosDeVersao(r.codigosDeVersao);
  return r.entradas;
}
/** Uma variável na página "Pode apagar do Portainer" (#79), com o porquê. */
export interface VariavelDoPortainer {
  nome: string;
  porque: string;
}
/** O que pode sair do Portainer (o valor já está salvo na tela, ou não é mais lido), o que ainda não e o que fica. */
export interface ListaDoPortainer {
  podeApagar: VariavelDoPortainer[];
  aindaNao: VariavelDoPortainer[];
  ficam: VariavelDoPortainer[];
}
export const lerListaDoPortainer = () => pedir<ListaDoPortainer>('/api/configuracao/portainer');

/** O Andamento (#92), o painel da meta (#242), só o admin: a trilha, o painel (a leitura do GitHub) e de quando é. */
export interface AndamentoDoProjeto {
  etapas: Etapa[];
  /** o painel da meta (#242): a leitura de agora ou a última guardada; null quando nunca houve uma */
  painel: PainelDaMeta | null;
  lidoEm: string | null;
  /** as variáveis que faltam no Portainer (GITHUB_TOKEN, GITHUB_REPO) */
  falta: string[];
  /** o GitHub não respondeu: o motivo e desde quando */
  foraDoAr: { motivo: string; desde: string } | null;
  repo: string;
}
/** A tela de produções (#109): as Produções abertas, por praça (nada do Trello). */
export const lerProducoesPorPraca = () => pedir<TelaDeProducoes>('/api/producoes/por-praca');
/** As Produções da Agenda da Fila que caem entre `de` e `ate` pelo critério; `ha`: existe alguma Produção. */
export const lerAgendaDasProducoes = (de: string, ate: string, criterio: string, sinal?: AbortSignal) =>
  pedir<{ ha: boolean; cards: { roteiro: string | null; andamento: Andamento }[] }>(`/api/producoes/agenda?${new URLSearchParams({ de, ate, criterio }).toString()}`, sinal ? { signal: sinal } : undefined);
/** A busca da tela de produções (#161): no histórico todo (também os entregues antigos), pela claquete, pela atração e
    pelas pessoas, uma página por vez (de 0), das mais recentes para as mais antigas. */
export const buscarProducoes = (termo: string, pagina = 0, sinal?: AbortSignal) =>
  pedir<{ cards: CardDaProducao[]; total: number; pagina: number; mais: boolean }>(`/api/producoes/busca?q=${encodeURIComponent(termo)}&pagina=${pagina}`, sinal ? { signal: sinal } : undefined);
/** Pegar, voltar para a Entrada (#110: o Sair do card e o Reabrir, #567) ou entregar (#111, sem conferir as artes: Entregue vale como pronto, #382): o que
    foi feito e a Produção como a tela mostra agora. O erro traz o motivo. */
export const mudarEtapaDaProducao = (producao: string, etapa: 'produzindo' | 'entrada' | 'entregue', { arrasto = false }: { arrasto?: boolean } = {}) =>
  pedir<{ feito?: { antes: string; depois: string; semCard: boolean }; producao: CardDaProducao | null; aviso?: string }>('/api/producoes/etapa', {
    method: 'POST',
    // #520: o arrasto do quadro da Entrada direto para a Entregue risca as artes pendentes
    body: JSON.stringify({ producao, etapa, ...(arrasto ? { arrasto: true } : {}) }),
  });
/** Desfazer (#112) a última mudança da etapa da pessoa naquele card: o que foi feito e a Produção como a tela mostra
    agora. Se a etapa mudou depois (outra pessoa, o Trello) ou já foi desfeita, o erro diz. */
export const desfazerEtapaDaProducao = (producao: string) =>
  pedir<{ feito?: { antes: string; depois: string; semCard: boolean }; producao: CardDaProducao | null }>('/api/producoes/desfazer', {
    method: 'POST',
    body: JSON.stringify({ producao }),
  });
/** A Produção aberta na tela de produções (#113): a linha do tempo, as artes do checklist (marcadas ou não) e o link
    do card no Trello (null sem card). */
export interface ProducaoAberta extends LinhaDoTempo {
  artes: { nome: string; marcada: boolean }[];
  trello: string | null;
  /** #160: as artes como a janela do After mostra (a de vários tipos é uma só), com o fogo (o do Roteiro ou, sem ele, o da Produção, #174) */
  artesDoCard?: ArteDoCard[];
  /** #347: as artes do texto mudadas que não casaram sozinhas com nenhuma do card: "qual arte é esta?" */
  artesEmDuvida?: ArteEmDuvida[];
  /** #297: o card não está mais no Trello (apagado ou arquivado lá): sem o link, com a marca */
  foraDoTrello?: boolean;
  /** #160: a versão do Roteiro ligado (V1 sem versão nova) e quando ele chegou; null sem Roteiro */
  roteiro?: { versao: number; em: string; /** #255: as artes do texto (a conta do checklist), o "N no texto" */ artesNoTexto?: number; /** #391: as artes do texto que ficaram fora do checklist (as que já existem e as ✕), com as contas */ artesDoTexto?: import('../modelo/exportar').ArtesForaDoCard; selo?: string; duracaoAlvoSeg?: number; duracaoModo?: 'fechar' | 'max'; duracaoEstimadaSeg?: number } | null;
  /** #160: para escolher no card aberto: os designers ativos e as atrações do cadastro */
  designersAtivos?: string[];
  atracoes?: string[];
  /** #178: as campanhas da Produção, todas as que existem (para ligar) e se quem pede cria, liga e tira */
  campanhas?: CampanhaDoCard[];
  todasAsCampanhas?: CampanhaDoCard[];
  podeLigarCampanhas?: boolean;
  /** #202: o output e o projeto, do registro do projeto do Padeiro pelo card; ausente sem projeto */
  caminhos?: CaminhosDaArte;
  /** #233, o card aberto universal: a Produção como o card da tela (a Pauta abre o card só pelo id) */
  card?: CardDaProducao;
  /** #233: as pastas da atração no cadastro (null sem atração) e as raízes, para o caminho sem atração */
  pastas?: PastasDaAtracao | null;
  raizes?: PastasDaAtracao;
  /** as redes conhecidas (`redesConhecidas`), para o `/Volumes/…` no Windows */
  caminhosDeRede?: string[];
  /** #260: a categoria da atração no cadastro (o {categoria} das bases); '' sem ela */
  categoria?: string;
  /** #249: os caminhos ajustados à mão neste card (valem sobre os da atração); null sem ajuste */
  ajusteDosCaminhos?: AjusteDosCaminhos | null;
  /** a Descrição do card (#253), em markdown; '' sem ela */
  descricao?: string;
  /** #441: a atração é uma sessão de filme (o acervo "do filme" no cadastro, ou a Sessão da Tarde): o card mostra o Filme */
  sessaoDeFilme?: boolean;
  /** #441: o filme da Produção (o id do banco; null no digitado), de onde veio ('anexo', 'grade' ou 'mao'); null sem filme */
  filme?: FilmeDaProducao | null;
  /** #254: os caminhos que o PROMeiro conhece (as atrações e os projetos do Padeiro), para o autocompletar */
  caminhosConhecidos?: string[];
  /** #233: as linhas da Pauta em que a Produção está (a Edição) */
  naPauta?: { dia: string; editor: string; claquete: string; turno: { inicio: string; fim?: string } | null; edicao?: 'editando' | 'editada'; etiquetas?: string[] }[];
  /** #233: as pessoas que o card mostra, com o e-mail (a cor da bolinha) e o papel (o balão da pessoa) */
  pessoas?: { nome: string; email: string; papel: string }[];
  /** #234: as notas das alterações, pela chave da alteração, no formato dos comentários da escrita */
  notas?: Record<string, Comentario[]>;
  /** #237: a lista das etiquetas da edição */
  etiquetasDaEdicao?: EtiquetaDaEdicao[];
  /** #235: os anexos do card, guardados pelo PROMeiro, na ordem em que entraram */
  anexos?: AnexoDoCard[];
  /** #233: o designer e o editor de quem pede (null sem a ligação) */
  voce?: string | null;
  voceEditor?: string | null;
  /** #233: o roteiro para ler pelo "Ver o roteiro": o escrito no PROMeiro (o último envio) ou o que chegou à fila */
  ler?: { escrito?: string; roteiro?: string };
}
/** Um anexo do card aberto (#235): guardado pelo PROMeiro (o endereço fixo em `caminho`) e espelhado nos anexos do card
    no Trello (`noTrello`); `trelloFalhou` é o motivo quando o Trello não recebeu. */
export interface AnexoDoCard {
  id: string;
  nome: string;
  mime: string;
  tamanho: number;
  /** ISO */
  em: string;
  /** o nome de quem incluiu */
  quem: string;
  caminho: string;
  noTrello?: boolean;
  trelloFalhou?: string;
  /** #530: o id do arquivo da conversa de onde o anexo veio (o "pôr no card") */
  daConversa?: string;
}
/** O que as ações dos anexos respondem: o anexo, a Produção aberta de novo e o aviso do Trello que falhou. */
export interface RespostaDoAnexo {
  anexo: AnexoDoCard;
  aberta: ProducaoAberta | null;
  aviso?: string;
}
/** Anexar um arquivo ao card (#235): o arquivo vai no corpo e o nome no cabeçalho. O PROMeiro guarda e o card do Trello
    recebe a cópia; a recusa (o tipo, o tamanho, a permissão) vem com a mensagem. */
export const anexarNoCard = (producao: string, arquivo: File, nome = arquivo.name) =>
  pedir<RespostaDoAnexo>(`/api/producoes/anexo?producao=${encodeURIComponent(producao)}`, { method: 'POST', body: arquivo, headers: { 'content-type': 'application/octet-stream', 'x-arquivo': encodeURIComponent(nome) } });
/** Tirar o anexo (o espelho sai do Trello junto), devolver (o desfazer) ou tentar o Trello de novo (#235). */
export const mudarAnexoDoCard = (producao: string, anexo: string, acao: 'tirar' | 'voltar' | 'trello') =>
  pedir<RespostaDoAnexo>(`/api/producoes/anexo/${acao}`, { method: 'POST', body: JSON.stringify({ producao, anexo }) });
/** Pôr no card um arquivo da conversa (#530): a cópia vai aos anexos do card e ao Trello; pôr de novo não duplica. */
export const porNoCardDaConversa = (producao: string, arquivo: string) =>
  pedir<RespostaDoAnexo>('/api/producoes/anexo/da-conversa', { method: 'POST', body: JSON.stringify({ producao, arquivo }) });
/** Uma arte no card aberto (#160): o nome, os itens do checklist dela, se está feita e o fogo (1 a 3, com ou sem Roteiro, #174). */
export interface ArteDoCard {
  nome: string;
  itens: string[];
  feita: boolean;
  fogo: 1 | 2 | 3;
  /** #548: o uso de IA da arte (0, sem IA, a 4); sem ele, sem IA */
  ia?: UsoDeIa;
  /** #487 (ADR 0014): o nome de origem, o nome da arte no roteiro (a cópia do card é mexida quando o nome é outro); sem
      ele, a arte não tem vínculo com o roteiro (a de fora do texto, a alteração, o card sem roteiro) */
  origem?: string;
  /** #541: os designers da arte, quem foi posto nela (sem ninguém, vale para todos os designers do card) */
  designers?: string[];
  /** #605: a alteração que quem pede incluiu (quem edita chamadas edita o texto dela) */
  incluidaPorVoce?: boolean;
}
/** A dica de leitura (#487, regra 2): a arte do roteiro (o nome dele) que tem outro nome na cópia do card. */
export type { DicaNoCard };
/** As artes do roteiro com outro nome na cópia do card (#487): a dica "no card: X" da revisão e da escrita. Só leitura;
    sem servidor, nenhuma. */
export const lerArtesNoCard = async (roteiro: string): Promise<DicaNoCard[]> =>
  armazenamento.tipo !== 'servidor' ? [] : ((await pedir<{ artes: DicaNoCard[] }>(`/api/roteiros/${encodeURIComponent(roteiro)}/artes-no-card`)).artes ?? []);
/** Os caminhos da arte do roteiro aberto (#228): os de cada Produção ligada ao Roteiro, com a praça; vazio sem nenhum. */
export const lerCaminhosDoRoteiro = (roteiro: string) => pedir<{ producoes: { praca: string; caminhos: CaminhosDaArte }[] }>(`/api/roteiros/${encodeURIComponent(roteiro)}/caminhos`);
/** As Produções do Roteiro (#240): o id e a praça de cada uma (vazio antes de ir para a produção da arte). */
export const lerProducoesDoRoteiro = (roteiro: string) => pedir<{ producoes: { id: string; praca: string }[] }>(`/api/roteiros/${encodeURIComponent(roteiro)}/producoes`);
/** O card completo do roteiro sem Produção (#241, a Agenda da fila): a atração pela claquete, as pastas dela, as raízes
    e as pessoas (o e-mail e o papel de cada uma). */
export interface CardSemProducao {
  atracao: string;
  pastas: PastasDaAtracao | null;
  /** #260: a categoria da atração no cadastro; '' sem ela */
  categoria?: string;
  raizes: PastasDaAtracao;
  /** as redes conhecidas (`redesConhecidas`), para o `/Volumes/…` no Windows */
  caminhosDeRede?: string[];
  pessoas: { nome: string; email: string; papel: string }[];
}
export const lerCardSemProducao = (roteiro: string) => pedir<CardSemProducao>(`/api/roteiros/${encodeURIComponent(roteiro)}/card`);
/** O que um card dos blocos do Hoje traz a mais (#269): nos Meus cards, as artes do checklist e o que o caminho do output
    pede; no Chegou, quando entrou. */
export interface ExtrasDoCardNoHoje {
  artesDoCard?: ArteDoCard[];
  pastas?: PastasDaAtracao | null;
  categoria?: string;
  ajusteDosCaminhos?: AjusteDosCaminhos | null;
  entradaEm?: string | null;
}
/** A pauta do Editor no Hoje (#272, `pautaDoEditor`): o hoje dele e os próximos dias, o turno e a ilha de hoje e o
    recado do dia; com a Pauta fora do ar, o motivo em `erro`. */
export interface PautaDoEditorNoHoje {
  editor: string;
  hoje: { card: CardDaProducao }[];
  proximos: ProximoDoEditor[];
  turno: Turno | null;
  ilha: string;
  recado: LinhaDaPauta[];
  erro?: string;
}
/** A leitura do Hoje (#269): os blocos do Designer (os Meus cards e o que Chegou), os do Editor (#272, `pauta`), os do
    Redator (#273, `roteiros`) e as raízes das pastas. */
export interface LeituraDoHoje {
  voce: { designer: string | null; editor?: string | null };
  pauta?: PautaDoEditorNoHoje;
  /** os blocos do Redator (#273), para quem escreve roteiros: Escrevendo, Voltou para você e O resto do ciclo */
  roteiros?: RoteirosDoRedator & { redator: string | null };
  /** o Para aprovar (#425), para quem aprova roteiros: os em aprovação, do mais antigo ao mais novo */
  paraAprovar?: ParaAprovar[];
  meus: CardDaProducao[];
  chegou: CardDaProducao[];
  extras: Record<string, ExtrasDoCardNoHoje>;
  /** #402: os designers com o e-mail (a cor das bolinhas, a mesma das Produções) */
  pessoas?: { nome: string; email: string }[];
  raizes: PastasDaAtracao;
  /** as redes conhecidas (`redesConhecidas`), para o `/Volumes/…` no Windows */
  caminhosDeRede?: string[];
  /** a marca "mudou" (#271): os cards dos blocos que outra pessoa mudou depois da última vez que você os abriu */
  mudou?: string[];
  /** os do Produtor do design (#274), para quem atribui arte e cuida da escala da arte: o Panorama da equipe inteira,
      A equipe hoje (pela escala da arte) e os designers ativos, para o Atribuir */
  panorama?: PanoramaDoDia;
  equipe?: PessoaDaEquipe[];
  /** #573: o total d'A equipe hoje, cada card uma vez (o de dois designers também) */
  totalDaEquipe?: TrabalhoNaEquipe;
  designers?: string[];
  /** a Minha escala (#320): as equipes da pessoa (as abas da escala da equipe) e, de cada escala que ela tem (a da arte,
      a da edição), a semana e os próximos plantões; sem escala, não vem */
  escala?: MinhaEscalaNoHoje;  /** os do Produtor da edição (#275), para quem monta a pauta: Hoje na edição (a arte atrasada e o que sobrou sem
      editor; com a Pauta fora do ar, o motivo em `erro`), a pauta de amanhã no Montar e as ausências que chegaram (com o
      nome de quem marcou) */
  edicao?: EdicaoDoDia & { erro?: string };
  amanha?: PautaDeAmanha;
  ausencias?: AusenciaMarcada[];
  /** o bloco Pendências (#276, #595): as listas das Pendências, as pessoas esperando o OK e o sistema */
  pendencias?: LinhaDoBlocoPendencias[];
  /** o No ar hoje (#276), de quem só vê (o Convidado liberado): as Produções que vão ao ar hoje, só para ler */
  noAr?: CardDaProducao[];
}
/** A Minha escala no Hoje (#320). */
export interface MinhaEscalaNoHoje {
  equipes: EquipeDaEscala[];
  /** `supervisiona` (#384): os dias em que a pessoa supervisiona o plantão da arte */
  minhas: (MinhaEscala & { equipe: EquipeDaEscala; supervisiona?: string[] })[];
}
/** O "abriu o card" que ainda vai ao servidor (#271): a leitura do Hoje espera por ele, para a marca não voltar. */
let abrindo: Promise<unknown> = Promise.resolve();
export const lerHoje = () => abrindo.then(() => pedir<LeituraDoHoje>('/api/inicio'));
/** A escala da equipe (#320), por cima do Hoje: a semana (qualquer dia dela) da arte ou da edição. */
export const lerEscalaDaEquipe = (equipe: EquipeDaEscala, semana: string) => pedir<EscalaDaEquipe>(`/api/inicio/escala?equipe=${equipe}&semana=${encodeURIComponent(semana)}`);
/** A pessoa abriu (ou fechou) o card (#271): o instante fica guardado por pessoa e a marca "mudou" sai. Sem o servidor,
    nada; a falha não atrapalha o card. */
export function marcarCardAberto(producao: string): void {
  if (armazenamento.tipo !== 'servidor') return;
  abrindo = Promise.all([abrindo, pedir<{ ok: boolean }>('/api/inicio/aberto', { method: 'POST', body: JSON.stringify({ producao }) }).catch(() => null)]);
}
/** Os Avisos do Hoje (#270): as menções e as alterações pedidas, sem os tirados no ×; sem o servidor, nenhum. */
export const lerAvisosDoHoje = () => (armazenamento.tipo === 'servidor' ? pedir<{ avisos: AvisoDoHoje[] }>('/api/inicio/avisos').then((r) => r.avisos ?? []) : Promise.resolve([] as AvisoDoHoje[]));
/** O × do aviso (lembrado por pessoa); com `voltar`, o desfazer. */
export const tirarAvisoDoHoje = (id: string, voltar = false) => pedir<{ ok: boolean }>('/api/inicio/avisos', { method: 'POST', body: JSON.stringify(voltar ? { id, voltar: true } : { id }) });
/** O texto do roteiro no card aberto (#408, a C do #409): o documento de agora e a versão guardada mais nova (#512: só
    ela, a da linha curta do card; null sem nenhuma e para quem não as vê). */
export interface TextoDoCard {
  roteiro: string | null;
  meta?: Meta;
  doc?: NoJSON;
  versao?: Versao | null;
}
export const lerTextoDoCard = (producao: string) =>
  armazenamento.tipo === 'servidor'
    ? pedir<TextoDoCard>(`/api/producoes/texto?producao=${encodeURIComponent(producao)}`).then((t) => (lembrarOTexto(producao, t), t))
    : Promise.resolve<TextoDoCard>({ roteiro: null });
/* #506: a memória do texto já lido, por Produção: o card aberto de novo mostra o texto na hora, sem voltar ao "Lendo o
   texto…", e a leitura de sempre vale por cima quando chega. Só nesta aba e só os mais recentes (o texto de um roteiro
   grande tem dezenas de KB). */
const TEXTOS_LEMBRADOS = 30;
const textosLidos = new Map<string, TextoDoCard>();
function lembrarOTexto(producao: string, t: TextoDoCard) {
  textosLidos.delete(producao);
  textosLidos.set(producao, t);
  if (textosLidos.size > TEXTOS_LEMBRADOS) textosLidos.delete(textosLidos.keys().next().value!);
}
/** O texto do card já lido nesta aba (o último que chegou), ou undefined. */
export const textoDoCardLembrado = (producao: string): TextoDoCard | undefined => textosLidos.get(producao);
/** A Produção do card aberto. #441: `rapida` responde com o que o PROMeiro já sabe, sem esperar o checklist do Trello (o
    card aparece com as artes na hora; a leitura de sempre, logo depois, traz o que mudou lá). */
export const lerProducaoAberta = (producao: string, { rapida = false }: { rapida?: boolean } = {}) => pedir<ProducaoAberta>(`/api/producoes/aberta?producao=${encodeURIComponent(producao)}${rapida ? '&sincronizar=0' : ''}`);
/** #499: a lista das artes leve do card aberto (o que a leitura rápida traz das artes e do que fica em volta delas). */
export type ArtesDaAberta = Pick<ProducaoAberta, 'artesDoCard' | 'artesEmDuvida' | 'descricao' | 'roteiro' | 'voce'>;
/** #499: só as artes do card aberto, do banco do servidor, em poucos ms (sem nenhuma leitura de rede lá). */
export const lerArtesDaAberta = (producao: string) => pedir<ArtesDaAberta>(`/api/producoes/aberta?producao=${encodeURIComponent(producao)}&so=artes`);
/* ---------- o Pedido avulso na Entrada (#211) ---------- */
/** O que o rascunho do pedido lê: as atrações (com as keys, para a claquete sugerida) e as praças em que a pessoa pede. */
export interface RascunhoDoPedidoLido {
  atracoes: { nome: string; chaves: string[] }[];
  pracas: string[];
  /** o nome das praças sem opção no Trello (#282: FILMES → Filmes, VTS → VTs), que o seletor mostra no lugar da sigla */
  nomes?: Record<string, string>;
  /** a praça da pessoa, quando é uma só ('' sem ela) */
  praca: string;
  /** o pedido em criação da pessoa (#289), com os anexos já enviados; null sem ele */
  rascunho: (RascunhoGuardado & { anexos: AnexoDoCard[] }) | null;
}
/** A resposta sem as atrações ou sem as praças lê como a de quem não tem nenhuma: o pedido abre mesmo assim. */
export const lerORascunhoDoPedido = () =>
  pedir<Partial<RascunhoDoPedidoLido>>('/api/producoes/pedido').then((l): RascunhoDoPedidoLido => ({ ...l, atracoes: l.atracoes ?? [], pracas: l.pracas ?? [], praca: l.praca ?? '', rascunho: l.rascunho ?? null }));
/** Guarda o pedido em criação (#289; o vazio apaga); `voltar`: os anexos do descarte desfeito. `keepalive` na saída da página. */
export const guardarORascunhoDoPedido = (rascunho: RascunhoGuardado, { voltar, keepalive }: { voltar?: string[]; keepalive?: boolean } = {}) =>
  pedir<{ rascunho: RascunhoDoPedidoLido['rascunho'] }>('/api/producoes/pedido/rascunho', { method: 'PUT', body: JSON.stringify(voltar ? { rascunho, voltar } : { rascunho }), keepalive });
/** Descarta o pedido em criação (#289): responde o descartado e os anexos tirados (para o desfazer). */
export const descartarORascunhoDoPedido = () => pedir<{ rascunho: RascunhoGuardado | null; anexos: string[] }>('/api/producoes/pedido/rascunho', { method: 'DELETE' });
/** Os anexos do pedido em criação (#289): sobem na hora (ficam no PROMeiro, com a pessoa, até salvar) e saem. */
export const anexarNoRascunhoDoPedido = (arquivo: File, nome = arquivo.name) =>
  pedir<{ anexo: AnexoDoCard }>('/api/producoes/pedido/anexo', { method: 'POST', body: arquivo, headers: { 'content-type': 'application/octet-stream', 'x-arquivo': encodeURIComponent(nome) } });
export const tirarDoRascunhoDoPedido = (anexo: string) => pedir<{ ok: boolean }>('/api/producoes/pedido/anexo/tirar', { method: 'POST', body: JSON.stringify({ anexo }) });
/** As Produções parecidas com o rascunho, enquanto a pessoa digita, e a claquete igual (que trava o criar). */
export const sugestoesDoPedido = (r: { praca: string; atracao: string; claquete: string; /** #293: a exibição (AAAA-MM-DD) e as artes, para o prazo sugerido */ exibe?: string; artes?: string }) =>
  pedir<{ parecidas: CardDaProducao[]; igual: { id: string; claquete: string } | null; prazoSugerido?: string }>(`/api/producoes/pedido/sugestoes?${new URLSearchParams(r).toString()}`);
/** O que salvar o pedido responde: o registro (para o desfazer), o card como a tela mostra e a frase das artes. */
export interface RespostaDoPedido {
  pedido: string;
  producao: CardDaProducao | null;
  aberta: ProducaoAberta | null;
  frase: string;
  aviso?: string;
}
/** Salvar o pedido: juntar a uma Produção ou criar o card novo (no PROMeiro e no Trello). */
export const salvarOPedido = (corpo: { acao: 'juntar'; producao: string; artes: string[]; classificacao: string; praca: string } | { acao: 'criar'; claquete: string; praca: string; artes: string[]; classificacao: string; atracao: string; prazo: string | null }) =>
  pedir<RespostaDoPedido>('/api/producoes/pedido', { method: 'POST', body: JSON.stringify(corpo) });
/** Desfazer o pedido (só quem pediu, logo depois): o card novo sai; as artes juntadas saem. */
export const desfazerOPedido = (pedido: string) => pedir<{ desfeito: 'criar' | 'juntar'; producao: CardDaProducao | null; aviso?: string }>('/api/producoes/pedido/desfazer', { method: 'POST', body: JSON.stringify({ pedido }) });
/** O que as ações do card aberto (#160) respondem: o que foi feito, o card como a tela mostra e a Produção aberta. */
export interface RespostaDoCardAberto {
  feito: { eventos: string[]; trello: string[] };
  producao: CardDaProducao | null;
  aberta: ProducaoAberta | null;
  /** o que mudou só no PROMeiro (o Trello recusou o prazo, #222) */
  aviso?: string;
}
const noCardAberto = (o: string, corpo: object) => pedir<RespostaDoCardAberto>(`/api/producoes/${o}`, { method: 'POST', body: JSON.stringify(corpo) });
/** O prazo da Produção (#222): o instante ISO (o dia e a hora de São Paulo), ou null para tirar. O PROMeiro grava, e o
    due do card no Trello recebe o mesmo (o aviso diz quando o Trello recusou). */
export const mudarPrazoDaProducao = (producao: string, prazo: string | null) => noCardAberto('prazo', { producao, prazo });
/** Um caminho do card ajustado à mão, só neste card (#249): o caminho com os tokens (nas subpastas, a lista), ou null
    para voltar ao da atração. Só no PROMeiro. */
export const mudarCaminhoDoCard = (producao: string, qual: QualCaminho, valor: string | SubpastaDaSaida[] | null) => noCardAberto('caminhos', { producao, qual, valor });
/** O filme da Produção no card aberto (#441). */
export interface FilmeDaProducao {
  id: string | null;
  titulo: string;
  por: 'anexo' | 'grade' | 'mao' | null;
}
/** O Filme do card (#441): o do banco ({ id, titulo }), o digitado ({ titulo }) ou null (tirar). Só no PROMeiro: nada vai ao
    Trello nem ao Teable. */
export const mudarFilmeDoCard = (producao: string, filme: { id?: string; titulo: string } | null) => noCardAberto('filme', { producao, filme });
/** A Descrição do card (#253), em markdown ('' tira): só no PROMeiro, nada vai ao Trello. Devolve o texto de antes. */
export const mudarDescricaoDoCard = (producao: string, descricao: string) => noCardAberto('descricao', { producao, descricao }) as Promise<RespostaDoCardAberto & { antes: string }>;
/** O estado da edição da claquete daquela posição da Pauta (#233): na pauta (entrada), editando ou editada. Só no
    PROMeiro, com o evento na linha do tempo da Produção. Devolve o de antes e a Produção aberta de novo. Com as
    `versoes` da claquete (#407), o "Entregar" monta todas e sair da editada desmarca todas, e `mudaram` diz as letras
    que mudaram de fato; o desfazer (#418, `desfazer`) manda só essas, e cada uma volta como estava. */
export const mudarEdicaoDaClaquete = (producao: string, dia: string, claquete: string, estado: 'entrada' | 'editando' | 'editada', versoes: readonly string[] = [], desfazer = false) =>
  pedir<{ ok: true; antes: string; mudaram?: string[]; montadas?: string[]; aberta: ProducaoAberta | null }>('/api/pauta/editada', { method: 'POST', body: JSON.stringify({ producao, dia, claquete, estado, ...(versoes.length ? { versoes } : {}), ...(desfazer ? { desfazer: true } : {}) }) });
/** De quem é a prioridade que muda (#247): o Roteiro (a Fila, a revisão) ou as Produções da claquete (uma por praça
    na Pauta). */
export type AlvoDaPrioridade = { roteiro: string } | { producoes: string[] };
/** Pôr (`com`) ou tirar a prioridade à mão (#247): o PROMeiro grava, e o campo Prioridade do card no Trello recebe a
    ALTA ou vazio (a falha dele vem no `aviso`). */
export const mudarPrioridade = (alvo: AlvoDaPrioridade, com: boolean) =>
  pedir<{ alta: boolean; feito: { producoes: string[]; trello: string[] }; aviso?: string }>('/api/prioridade', { method: 'POST', body: JSON.stringify({ ...alvo, com }) });
/** A atração (#160): o nome no cadastro, '' para desligar, ou null para ficar sem escolha. `antes` é o valor gravado. */
export const mudarAtracaoDaProducao = (producao: string, atracao: string | null) => noCardAberto('atracao', { producao, atracao }) as Promise<RespostaDoCardAberto & { antes: string | null }>;
/** Atribuir (entra) ou tirar um designer (#160): o membro dele entra ou sai do card no Trello. #541: `artes`, no
    desfazer do tirar, as artes a que a pessoa volta. */
export const mudarDesignerDaProducao = (producao: string, designer: string, entra: boolean, artes: readonly string[] = []) => noCardAberto('designer', { producao, designer, entra, ...(artes.length ? { artes } : {}) });
/** Pôr (`entra`) ou tirar uma pessoa de uma arte (#541): quem entra e não estava no card entra nele também. */
export const mudarDesignerDaArte = (producao: string, arte: string, designer: string, entra: boolean) => noCardAberto('designer-da-arte', { producao, arte, designer, entra });
/** Marcar, desmarcar, apagar, voltar (o desfazer do apagar) ou incluir uma arte (#160): o checklist do card espelha. */
export const mudarArteDaProducao = (producao: string, arte: string, acao: 'marcar' | 'desmarcar' | 'apagar' | 'voltar' | 'incluir') => noCardAberto('arte', { producao, arte, acao });
/** Ligar a Produção a uma campanha (`liga`) ou tirar dela (#178): só no PROMeiro, nada vai ao Trello. */
export const mudarCampanhaDaProducao = (producao: string, campanha: string, liga: boolean) => noCardAberto('campanha', { producao, campanha, liga });
/** Criar uma campanha e ligar a Produção a ela (#178); o nome que já existe liga a que existe. */
export const novaCampanhaNaProducao = (producao: string, nome: string) => noCardAberto('campanha', { producao, nova: nome }) as Promise<RespostaDoCardAberto & { feito: { campanha?: CampanhaDoCard; criada?: boolean } }>;
/** Incluir uma alteração (#234): o checklist recebe "ALTERAÇÃO: " na frente; o Trello que falha traz o aviso. */
/** A arte do texto mudada que o card pergunta "qual arte é esta?" (#347): o nome no texto, o de antes e as do card. */
export interface ArteEmDuvida {
  texto: string;
  antes: string;
  opcoes: string[];
}
/** Responde "qual arte é esta?" (#347): a arte do card ganha o nome do texto; `desfazer` devolve o nome e a pergunta. */
export const apontarArteEmDuvida = (producao: string, duvida: ArteEmDuvida, arte: string, desfazer = false) =>
  noCardAberto('arte-em-duvida', { producao, texto: duvida.texto, arte, ...(desfazer ? { desfazer: true, antes: duvida.antes, opcoes: duvida.opcoes } : {}) });
/** A arte renomeada na lista (#339), da revisão ou do card: muda só a cópia das artes do card (#487: o roteiro não é
    reescrito) e vai ao Trello e ao Teable; `desfazer` devolve o nome de antes (marcado como desfeito na linha do tempo).
    É também o "usar a do roteiro" (#487: o nome de origem de volta). */
export const renomearArteDaProducao = (producao: string, arte: string, nome: string, desfazer = false) => noCardAberto('renomear-arte', { producao, arte, nome, ...(desfazer ? { desfazer: true } : {}) });
export const incluirAlteracao = (producao: string, texto: string) => noCardAberto('arte', { producao, arte: texto, acao: 'incluir', alteracao: true });
/** As escolhas das etiquetas da arte (#237): as do quadro do Trello, sem o IGNORAR e sem as automáticas, com o tom. */
export const lerEscolhasDaArte = async () => (await pedir<{ escolhas: { nome: string; tom: number | null }[] }>('/api/etiquetas-da-arte')).escolhas;
/** Pôr (ou tirar) uma etiqueta da arte (#237): o PROMeiro grava e o card do Trello recebe; a recusa traz o aviso. */
/** Apagar a Produção no card aberto (#297): só no PROMeiro, ou também no Trello (depois do desfazer). */
export const apagarProducao = (producao: string, trello: boolean) => pedir<{ feito: true; producao: string; trello: boolean }>('/api/producoes/apagar', { method: 'POST', body: JSON.stringify({ producao, trello }) });
/** Juntar cards (#495): os cards de destino do card `producao`, os sugeridos (a mesma claquete pela key, a mesma atração)
    e os outros da praça; com `busca`, os da praça que batem com ela. */
export const lerDestinosDoJuntar = (producao: string, busca = '', sinal?: AbortSignal) =>
  pedir<{ sugeridos: CardDaProducao[]; outros: CardDaProducao[] }>(`/api/producoes/juntar?${new URLSearchParams({ producao, ...(busca ? { busca } : {}) }).toString()}`, sinal ? { signal: sinal } : undefined);
/** As partes dos dois cards, para a confirmação do juntar (#608); `visto` é a marca do que foi lido. */
export interface PartesDoJuntar {
  sai: CardComPartes;
  fica: CardComPartes;
  visto: string;
  pessoas: { nome: string; email: string; papel: string }[];
  /** pelo id do card: quem lê muda o prazo dele */
  podePrazo: Record<string, boolean>;
}
export const lerPartesDoJuntar = (sai: string, fica: string) => pedir<PartesDoJuntar>(`/api/producoes/juntar/partes?${new URLSearchParams({ producao: sai, destino: fica }).toString()}`);
/** O que a confirmação do juntar decidiu (#608): qual card sai e qual fica, de onde vem cada parte, as artes renomeadas e
    apagadas (pela chave do nome de antes) e a marca do que foi lido. */
export interface PedidoDoJuntar {
  sai: string;
  fica: string;
  escolhas: EscolhasDoJuntar;
  artes: MudancasNasArtes;
  visto: string;
  /** o id desta tentativa: por ele, a tela pergunta se juntou quando a resposta se perde */
  pedido: string;
}
/** Não deu para saber se os cards se juntaram: a resposta se perdeu, e o servidor não respondeu depois. */
export class SemSaberSeJuntou extends Error {}
/** Espera entre as perguntas de como ficou o juntar: uns 40 s, o bastante para a rede voltar e o Trello terminar. */
const ESPERAS_DO_JUNTAR = [500, 1500, 3000, 5000, 10_000, 20_000];
/**
 * Manda o juntar. Sem a resposta do servidor (a rede caiu, o tempo acabou), pergunta a ele como ficou.
 * @returns a resposta, ou null quando juntou e ela se perdeu; lança a recusa, ou `SemSaberSeJuntou`
 */
export async function mandarOJuntar<T>({ sai, pedido }: Pick<PedidoDoJuntar, 'sai' | 'pedido'>, mandar: () => Promise<T>, esperas = ESPERAS_DO_JUNTAR): Promise<T | null> {
  try {
    return await mandar();
  } catch (e) {
    if ((e as { corpo?: { erro?: string } | null }).corpo?.erro) throw e;
  }
  let naos = 0;
  for (const ms of esperas) {
    await new Promise((ok) => setTimeout(ok, ms));
    const r = await pedir<{ estado: 'feita' | 'juntando' | 'nao' }>(`/api/producoes/juntar/pedido?${new URLSearchParams({ producao: sai, pedido }).toString()}`).catch(() => null);
    if (r?.estado === 'feita') return null;
    // o pedido ainda pode estar a caminho: vale o segundo "não"
    if (r?.estado === 'nao' && ++naos > 1) throw new Error('A ligação com o servidor caiu: nada mudou. Tente de novo.');
  }
  throw new SemSaberSeJuntou('O servidor não respondeu, e não deu para saber se os cards se juntaram. Recarregue a página antes de tentar de novo.');
}
/** Juntar cards (#495) com as escolhas. */
export const juntarProducao = ({ sai, fica, ...escolhas }: PedidoDoJuntar) => mandarOJuntar({ sai, pedido: escolhas.pedido }, () => pedir<{ feito: true; producao: string; destino: CardDaProducao | null }>('/api/producoes/juntar', { method: 'POST', body: JSON.stringify({ producao: sai, destino: fica, ...escolhas }) }));
/** O desfazer de juntar cards (#495): o card que saiu volta, e o de destino fica como estava. */
export const desfazerOJuntar = (producao: string) => pedir<{ feito: true; producao: string }>('/api/producoes/juntar/desfazer', { method: 'POST', body: JSON.stringify({ producao }) });
/** O desfazer do apagar (#297): a Produção volta como estava. */
export const devolverProducao = (producao: string) => pedir<{ feito: true; producao: string }>('/api/producoes/devolver', { method: 'POST', body: JSON.stringify({ producao }) });
export const mudarEtiquetaDaArte = (producao: string, etiqueta: string, poe: boolean) => pedir<RespostaDoCardAberto>('/api/producoes/etiqueta', { method: 'POST', body: JSON.stringify({ producao, etiqueta, poe }) });
/** Pôr (ou tirar) uma etiqueta da edição (#237) na claquete daquela posição da Pauta. */
export const mudarEtiquetaDaEdicao = (producao: string, dia: string, claquete: string, etiqueta: string, poe: boolean) =>
  pedir<{ ok: true; aberta: ProducaoAberta | null }>('/api/pauta/etiqueta', { method: 'POST', body: JSON.stringify({ producao, dia, claquete, etiqueta, poe }) });
/** A lista das etiquetas da edição (#237) e o salvar (quem monta a pauta). */
export const lerEtiquetasDaEdicao = async () => (await pedir<{ lista: EtiquetaDaEdicao[] }>('/api/etiquetas-da-edicao')).lista;
export const salvarEtiquetasDaEdicao = async (lista: EtiquetaDaEdicao[]) => (await pedir<{ lista: EtiquetaDaEdicao[] }>('/api/etiquetas-da-edicao', { method: 'PUT', body: JSON.stringify({ lista }) })).lista;
/** Escrever a nota de uma alteração (#234), no fio dela; devolve a Produção aberta de novo. */
export const escreverNotaDaAlteracao = (producao: string, arte: string, texto: string) =>
  pedir<{ ok: true; aberta: ProducaoAberta | null }>('/api/producoes/nota', { method: 'POST', body: JSON.stringify({ producao, arte, texto }) });
/** O fogo de uma arte (#160) no nível pedido: no Roteiro ligado ou, sem ele, na Produção (#174). */
export const mudarFogoDaProducao = (producao: string, arte: string, nivel: number) => noCardAberto('fogo', { producao, arte, nivel });
/** O uso de IA de uma arte (#548) no nível pedido: o mesmo caminho do fogo. */
export const mudarIaDaProducao = (producao: string, arte: string, nivel: number) => noCardAberto('ia', { producao, arte, nivel });
/** O pedido da pauta com o filtro pessoal (#99), quando há. */
const comFiltro = (busca: Record<string, string>, filtro: FiltroDaPauta | null) => {
  const q = new URLSearchParams(Object.entries({ ...busca, ...(filtro ? { filtro } : {}) }).filter(([, v]) => v)).toString();
  return q ? `?${q}` : '';
};
/** A Semana da Pauta (#94): qualquer dia da semana (sem ele, a de hoje). Sem o Postgres do Teable, o erro diz. */
export const lerSemanaDaPauta = (dia = '', filtro: FiltroDaPauta | null = null) => pedir<SemanaDaPauta & LeituraDaPauta>(`/api/pauta/semana${comFiltro({ inicio: dia }, filtro)}`);
/** O Dia da Pauta (#97): um dia (AAAA-MM-DD; sem ele, hoje), com cada editor numa coluna. */
export const lerDiaDaPauta = (dia = '', filtro: FiltroDaPauta | null = null) => pedir<DiaDaPauta & LeituraDaPauta>(`/api/pauta/dia${comFiltro({ dia }, filtro)}`);
/** As pessoas de várias respostas, sem repetir: cada uma traz só as contas que aparecem nela. */
export function juntarPessoas<T extends { nome: string; email: string }>(...listas: (readonly T[] | null | undefined)[]): T[] {
  return [...new Map(listas.flatMap((l) => l ?? []).map((p) => [`${p.nome}|${p.email}`, p])).values()];
}
/** A pauta que as Produções da edição olham (#236): as semanas que cobrem os dias da tela (`semanasDaEdicao`), juntas,
    com quem a pessoa é na pauta e a escala (a ilha dividida do card aberto). */
export async function lerPautaDaEdicao(semanas: readonly string[]) {
  const lidas = await Promise.all(semanas.map((s) => lerSemanaDaPauta(s)));
  const linhas = [...new Map(lidas.flatMap((l) => l.linhas).map((l) => [l.id, l])).values()];
  // #402: as pessoas com o e-mail (a cor da bolinha do editor no card)
  const pessoas = juntarPessoas(...lidas.map((l) => l.pessoas));
  return { linhas, voce: lidas[0]?.voce ?? { editor: null, designer: null }, escala: lidas.flatMap((l) => l.escala ?? []), pessoas };
}
/** O rascunho do dia que a coordenação monta (#123; sem o dia, amanhã), com as abas da semana e a lista dos editores. */
export const lerRascunhoDoDia = (dia = '') => pedir<DiaDaEscala>(`/api/montar-pauta${dia ? `?dia=${dia}` : ''}`);
const LIMITE_DO_KEEPALIVE = 60_000;
/**
 * Grava o rascunho do dia com as posições e o recado do dia (#125); o servidor grava o horário e a claquete no padrão e
 * devolve o dia gravado. Com a `base` (o dia como a tela o leu, #131), o servidor junta o que mudou desde ela com o que
 * outra pessoa gravou nesse meio-tempo; sem ela, troca o dia inteiro.
 */
export const gravarRascunhoDoDia = (dia: string, posicoes: PosicaoDaEscala[], recado: string, base?: { posicoes: PosicaoDaEscala[]; recado: string }) => {
  const body = JSON.stringify({ posicoes, recado, ...(base ? { base } : {}) });
  // a gravação continua com a página fechando; o navegador recusa o keepalive com mais de 64 KB a caminho
  return pedir<DiaDaEscala>(`/api/montar-pauta?dia=${dia}`, { method: 'PUT', body, keepalive: new Blob([body]).size < LIMITE_DO_KEEPALIVE });
};
/** Diz que uma pendência da conferência está certa (ou a reabre), pela chave (#127); devolve o dia. */
export const marcarPendencia = (dia: string, chave: string, certo: boolean) => pedir<DiaDaEscala>(`/api/montar-pauta/conferida?dia=${dia}`, { method: 'POST', body: JSON.stringify({ chave, certo }) });
/** Publica o rascunho gravado do dia, mesmo com pendências (#127); devolve o dia, com a publicação. */
export const publicarODia = (dia: string) => pedir<DiaDaEscala>(`/api/montar-pauta/publicar?dia=${dia}`, { method: 'POST' });
/** A foto mais nova da planilha da edição para o dia, o que o PROMeiro leu dela e as diferenças com o rascunho gravado (#133). */
export const lerAFotoDoDia = (dia: string) => pedir<FotoDoDia>(`/api/montar-pauta/foto?dia=${dia}`);
/** Desfaz a última publicação do dia (vale a anterior, ou nenhuma) (#127); devolve o dia. */
export const desfazerAPublicacao = (dia: string) => pedir<DiaDaEscala>(`/api/montar-pauta/desfazer?dia=${dia}`, { method: 'POST' });
/* A coluna lateral (#126): cada ação devolve o dia, como o GET. */
const naColuna = (dia: string, acao: string, corpo: unknown) => pedir<DiaDaEscala>(`/api/montar-pauta/${acao}?dia=${dia}`, { method: 'POST', body: JSON.stringify(corpo) });
/** Junta a lista escrita ou colada em "Para distribuir" (uma claquete por linha, no padrão). */
export const juntarParaDistribuir = (dia: string, texto: string) => naColuna(dia, 'para-distribuir', { texto });
/** O que a Produção diz da claquete na coluna do Montar a pauta: a etapa e as praças. */
export type DaProducao = Pick<ClaqueteParaEscolher, 'etapa' | 'pracas'>;
/** O que a lista das claquetes do Montar a pauta lê (#199). */
export interface ClaquetesDoMontar {
  dia: string;
  claquetes: ClaqueteParaEscolher[];
  /** o que a Produção diz de cada item de "Para distribuir", pelo id dele */
  paraDistribuir?: Record<string, DaProducao>;
  /** as Produções perto do dia: o Montar cruza com elas o que está escrito, para o código das versões */
  producoesDoDia: ProducaoNaPauta[];
  /** null: o Postgres do Teable não respondeu (o motivo em erroDeFora) */
  deFora: DeForaDaPauta[] | null;
  erroDeFora?: string;
}
/**
 * Escolhe uma claquete das Produções (#199): no fim de "Para distribuir" ou, com `posicao`, nela (antes de `antesDe`, ou
 * no fim), com o `id` que a tela já mostrou. O servidor recusa (422) a que não casa com uma Produção.
 */
export const escolherAClaquete = (dia: string, claquete: string, onde: { posicao?: string; antesDe?: string | null; id?: string } = {}): Promise<DiaDaEscala & { jaNoDia?: JaNoDia }> => naColuna(dia, 'escolher', { claquete, ...onde });
/** A escolhida que já estava no dia: com que editor ('' sem editor). */
export type JaNoDia = { editor: string };
/** As claquetes das Produções perto do dia que ainda não estão nele e o que o Teable tem no dia e não casa (#199). */
export const lerAsClaquetesDoMontar = (dia: string) => pedir<ClaquetesDoMontar>(`/api/montar-pauta/claquetes?dia=${dia}`);
/** "Para escalar" (#424): as Produções sem dia na pauta, para quem monta a pauta. */
export const lerParaEscalar = () => pedir<{ claquetes: ClaqueteParaEscolher[]; comDia: LinhaDaPauta[] }>('/api/pauta/para-escalar');
/** O lugar de uma claquete na pauta: o dia e o editor ('' é sem editor). */
export type LugarNaPauta = { dia: string; editor: string };
/** De onde a claquete saiu, como o servidor devolve; o desfazer manda de volta. */
export type VoltaDaClaquete = Record<string, unknown>;
/** Leva a claquete para o dia e o editor (#424), só no rascunho do dia (publica-se no Montar): a do "para escalar" sem
    dia entra; com `de`, a que já tem dia sai de lá. */
export const escalarNaPauta = (claquete: string, dia: string, editor: string, de?: LugarNaPauta) => pedir<{ ok: true; editor: string; demanda: { id: string; texto: string } | null; jaNoDia?: JaNoDia; daLista?: DaLista; volta?: VoltaDaClaquete }>('/api/pauta/escalar', { method: 'POST', body: JSON.stringify({ claquete, dia, editor, de }) });
/** A levada que veio do "Para distribuir" do dia: de quem era, para o desfazer a devolver para lá. */
export type DaLista = { deQuem: string };
/** O desfazer da levada (#424): a claquete sai do rascunho e volta ao "para escalar"; a que veio da lista, à lista; com
    `volta`, ao lugar em que estava, se ainda está com o `editor`. */
export const desfazerEscalarNaPauta = (dia: string, demanda: string, { daLista, volta, editor }: { daLista?: DaLista; volta?: VoltaDaClaquete; editor?: string } = {}) => pedir<{ ok: true }>('/api/pauta/escalar/desfazer', { method: 'POST', body: JSON.stringify({ dia, demanda, daLista, volta, editor }) });
/** Quais destes textos casam com uma Produção no dia (#199): o colar da planilha só põe no rascunho o que casa. */
export const quaisCasam = (dia: string, textos: readonly string[]) => pedir<{ casam: boolean[] }>(`/api/montar-pauta/casam?dia=${dia}`, { method: 'POST', body: JSON.stringify({ textos }) }).then((r) => r.casam);
/** Leva uma claquete de "Para distribuir" para a posição (antes de `antesDe`, ou no fim). */
export const levarParaAPosicao = (dia: string, id: string, posicao: string, antesDe: string | null = null) => naColuna(dia, 'levar', { id, posicao, antesDe });
/** Move a demanda para a posição (antes de `antesDe`, ou no fim). */
export const moverADemanda = (dia: string, demanda: string, posicao: string, antesDe: string | null = null) => naColuna(dia, 'mover', { demanda, posicao, antesDe });
/** Devolve a demanda para "Para distribuir", com de quem era. */
export const devolverADemanda = (dia: string, demanda: string) => naColuna(dia, 'devolver', { demanda });
/** Escala quem está sem escala numa posição, ou numa posição nova do turno. */
export const escalarNoDia = (dia: string, editor: string, alvo: { posicao: string } | { turno: string; id?: string }) => naColuna(dia, 'escalar', { editor, ...alvo });
/** Distribuir (#151): põe a lista "Para distribuir" inteira nos editores escalados; o dia volta com as `distribuidas`. */
export const distribuirNoDia = (dia: string) => naColuna(dia, 'distribuir', {});
/** Desfaz o Distribuir (#151): as claquetes voltam de uma vez para "Para distribuir", com de quem eram. */
export const desfazerADistribuicao = (dia: string, itens: readonly { id: string; deQuem: string }[]) => naColuna(dia, 'desfazer-distribuicao', { itens: itens.map(({ id, deQuem }) => ({ id, deQuem })) });
/** Repetir (#129): copia para o dia vazio a escala de outro dia (ou, na semana inteira, para cada dia vazio). */
export const repetirAEscala = (dia: string, de: DeOndeRepetir) => pedir<DiaDaEscala>(`/api/montar-pauta/repetir?dia=${dia}`, { method: 'POST', body: JSON.stringify({ de }) });
/** O painel das ausências do dia (#128): as que valem a partir da semana, as do dia, a oferta de tirar e o para distribuir. */
export const lerAusencias = (dia: string) => pedir<PainelDasAusencias>(`/api/montar-pauta/ausencias?dia=${dia}`);
/** Onde a pessoa está escalada no período, antes de marcar a ausência. */
export const ondeEstaEscalada = (editor: string, de: string, ate: string) => pedir<{ escalada: EscaladaNoDia[] }>(`/api/montar-pauta/ausencias/onde?${new URLSearchParams({ editor, de, ate })}`);
/** Marca a ausência; nos rascunhos do período, a posição da pessoa vira vaga. Devolve o painel e onde ela estava. */
export const marcarAusencia = (dia: string, a: Omit<Ausencia, 'id'>) => pedir<PainelDasAusencias & { marcada: Ausencia; escalada: EscaladaNoDia[] }>(`/api/montar-pauta/ausencias?dia=${dia}`, { method: 'POST', body: JSON.stringify(a) });
export const apagarAusencia = (dia: string, id: string) => pedir<PainelDasAusencias>(`/api/montar-pauta/ausencias/apagar?dia=${dia}`, { method: 'POST', body: JSON.stringify({ id }) });
/** Tira a pessoa do dia (publicado): as posições dela ficam vagas e as demandas vão para "para distribuir". */
export const tirarDoDia = (dia: string, editor: string) => pedir<PainelDasAusencias>(`/api/montar-pauta/tirar?dia=${dia}`, { method: 'POST', body: JSON.stringify({ editor }) });
/** "Já distribuí": tira a demanda da lista "para distribuir" do dia. */
export const jaDistribuida = (dia: string, id: string) => pedir<PainelDasAusencias>(`/api/montar-pauta/para-distribuir/tirar?dia=${dia}`, { method: 'POST', body: JSON.stringify({ id }) });
/** Lê o Andamento (guardado alguns minutos no servidor); `deNovo` vai ao GitHub. */
export const lerAndamentoDoProjeto = (deNovo = false) => pedir<AndamentoDoProjeto>(`/api/andamento-do-projeto${deNovo ? '?deNovo=1' : ''}`);
/** A correção de grafia (#114, só administradores): uma página das propostas da pauta de um grupo, e o resumo. */
export const lerCorrecoesDaPauta = (grupo: GrupoDaPauta, pagina = 1, termo = '') => pedir<PaginaDaCorrecao>(`/api/correcoes/pauta?grupo=${grupo}&pagina=${pagina}${termo.trim() ? `&busca=${encodeURIComponent(termo.trim())}` : ''}`);
/** As atrações parecidas (#116, só administradores): uma página dos grupos de fichas que parecem a mesma atração. */
export const lerAtracoesParecidas = (pagina = 1, termo = '') => pedir<PaginaDasAtracoes>(`/api/correcoes/atracoes?pagina=${pagina}${termo.trim() ? `&busca=${encodeURIComponent(termo.trim())}` : ''}`);
/** "Não são a mesma": o grupo destas fichas não aparece de novo. */
export const naoSaoAMesma = (ids: string[]) => pedir<{ ok: true }>('/api/correcoes/atracoes/nao-sao-a-mesma', { method: 'POST', body: JSON.stringify({ ids }) });
/** Juntar atrações (#117): as fichas do grupo, a que fica e o nome final. */
export const juntarAtracoes = (ids: string[], fica: string, nome: string) => pedir<JuncaoDeAtracoes>('/api/correcoes/atracoes/juntar', { method: 'POST', body: JSON.stringify({ ids, fica, nome }) });
/** Aplica as propostas marcadas da pauta (#115): o servidor confere cada linha e grava no Teable. */
export const aplicarCorrecoes = (propostas: { id: string; de: string; mudouEm: string | null }[]) => pedir<AplicacaoDaCorrecao>('/api/correcoes/pauta/aplicar', { method: 'POST', body: JSON.stringify({ propostas }) });
/** Uma página do registro das correções aplicadas (#115); com o termo, só as que casam com a busca (#277). */
export const lerRegistroDeCorrecoes = (pagina = 1, termo = '') => pedir<PaginaDoRegistro>(`/api/correcoes/registro?pagina=${pagina}${termo.trim() ? `&busca=${encodeURIComponent(termo.trim())}` : ''}`);
/** Desfaz as correções do registro (#115), com a conferência de "mudou desde então". */
export const desfazerCorrecoes = (ids: string[]) => pedir<Desfeitas>('/api/correcoes/desfazer', { method: 'POST', body: JSON.stringify({ ids }) });
/** Confere sem salvar nada. */
export const conferirConfiguracao = (m: MudancasDaConfiguracao) => pedir<ConferenciaDasPracas>('/api/configuracao/conferir', { method: 'POST', body: JSON.stringify(m) });
/** Confere de novo e salva (vale na hora). Com erro na conferência, nada é salvo: volta a conferência. */
export async function salvarConfiguracao(m: MudancasDaConfiguracao): Promise<{ secoes: SecoesDaConfiguracao | (SecoesDaPauta & { parcial: true }) } | { conferencia: ConferenciaDasPracas }> {
  const r = await buscar('/api/configuracao/salvar', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json', ...cabecalhos }, body: JSON.stringify(m) });
  const corpo = (await r.json().catch(() => null)) as (Partial<SecoesDaConfiguracao> & { parcial?: true; conferencia?: ConferenciaDasPracas; erro?: string }) | null;
  // quem tem só a pauta (#218) recebe de volta só a Pauta e escala
  if (r.ok && corpo?.parcial && corpo.turnos && corpo.turnosDaArte && corpo.turnosDePlantao && corpo.teams && corpo.versoes) return { secoes: { turnos: corpo.turnos, turnosDaArte: corpo.turnosDaArte, turnosDePlantao: corpo.turnosDePlantao, teams: corpo.teams, versoes: corpo.versoes, parcial: true } };
  if (r.ok && corpo?.pracas && corpo.card && corpo.filmes && corpo.conexoes && corpo.turnos && corpo.turnosDaArte && corpo.turnosDePlantao && corpo.teams && corpo.versoes) {
    // as regras novas valem na hora também neste navegador
    registrarPracas(corpo.pracas.salvo.pracas);
    registrarCodigosDeVersao(corpo.versoes.salvo);
    return { secoes: { pracas: corpo.pracas, card: corpo.card, filmes: corpo.filmes, conexoes: corpo.conexoes, turnos: corpo.turnos, turnosDaArte: corpo.turnosDaArte, turnosDePlantao: corpo.turnosDePlantao, teams: corpo.teams, versoes: corpo.versoes, virada: corpo.virada, banco: corpo.banco, plantao: corpo.plantao } };
  }
  if (corpo?.conferencia) return { conferencia: corpo.conferencia };
  throw new Error(corpo?.erro ?? `O servidor não respondeu (${r.status}).`);
}

/** A versão da claquete marcada (ou desmarcada) como montada (#407), por Produção e versão; a editada da posição
    acompanha. `edicao` (o desfazer) devolve o estado de antes da posição. Só no servidor. */
export const marcarVersaoMontada = (p: { producao: string; versao: string; montada: boolean; dia: string; claquete: string; versoes: readonly string[]; edicao?: string }) =>
  pedir<{ ok: true; antes: boolean; edicaoAntes: 'entrada' | 'editando' | 'editada'; edicao: 'entrada' | 'editando' | 'editada'; montadas: string[] }>('/api/pauta/versao', { method: 'POST', body: JSON.stringify(p) });

/* ---------- as ilhas (#124), no SQLite do PROMeiro ---------- */

/** O cadastro das ilhas, com o que quem está logado pode fazer nele. */
export interface CadastroDasIlhas {
  ilhas: Ilha[];
  podeCadastrar: boolean;
  podeRemover: boolean;
  /** quantas posições (de todos os dias) estão em cada ilha, pelo id (#165) */
  usos?: Record<string, number>;
}
export type IlhaNova = Pick<Ilha, 'tipo' | 'numero' | 'nome'>;
export const lerIlhas = () => pedir<CadastroDasIlhas>('/api/cadastros/ilhas');
export const cadastrarIlha = (i: IlhaNova) => pedir<{ ilha: Ilha }>('/api/cadastros/ilhas', { method: 'POST', body: JSON.stringify(i) }).then((r) => r.ilha);
export const mudarIlha = (id: string, i: IlhaNova) => pedir<{ ilha: Ilha }>(`/api/cadastros/ilhas/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(i) }).then((r) => r.ilha);
export const removerIlha = (id: string) => pedir<{ ok: true }>(`/api/cadastros/ilhas/${encodeURIComponent(id)}`, { method: 'DELETE' });
/** Junta a repetida na que fica (#165), só administradores: as posições passam, a que sai sai do cadastro. */
export const juntarIlhas = (fica: string, sai: string) => pedir<{ posicoes: number }>('/api/cadastros/ilhas/juntar', { method: 'POST', body: JSON.stringify({ fica, sai }) });

/* ---------- a escala da arte (#224) ---------- */
/** A semana da escala da arte: as pessoas da arte, os turnos da arte, o padrão de todos, as exceções que tocam a semana
    e se quem vê pode mudar. */
export interface SemanaDaEscalaDaArte extends EscalaDaArte {
  semana: string;
  pessoas: { email: string; nome: string }[];
  turnos: TurnoDaEscala[];
  /** a supervisão do plantão (#384): o rodízio e as trocas à mão da semana; #389: os plantões confirmados */
  supervisao: SupervisaoDoPlantao & { confirmacoes?: ConfirmacaoDoPlantao[] };
  podeMudar: boolean;
}
/** Um plantão confirmado (#389): a chave (o sábado do fim de semana, ou o feriado), quem confirmou (o e-mail, ou "API"),
    o nome de quem e quando. Sem confirmação, o plantão é rascunho e o cartão do Teams não sai. */
export interface ConfirmacaoDoPlantao {
  chave: string;
  por: string | null;
  quem: string | null;
  em: string;
}
export const lerEscalaDaArte = (semana: string) => pedir<SemanaDaEscalaDaArte>(`/api/escala-da-arte?semana=${encodeURIComponent(semana)}`);
export const mudarPadraoDaArte = (email: string, turno: string | null, dias: number[]) => pedir<{ padrao: PadraoDaArte; antes: PadraoDaArte | null }>('/api/escala-da-arte/padrao', { method: 'PUT', body: JSON.stringify({ email, turno, dias }) });
export const marcarExcecaoDaArte = (x: Omit<ExcecaoDaArte, 'id' | 'turno' | 'observacao' | 'ate'> & Partial<Pick<ExcecaoDaArte, 'turno' | 'horario' | 'observacao' | 'ate'>>) => pedir<{ excecao: ExcecaoDaArte; substituidas: string[] }>('/api/escala-da-arte/excecoes', { method: 'POST', body: JSON.stringify(x) });
export const tirarExcecaoDaArte = (id: string) => pedir<{ ok: true }>(`/api/escala-da-arte/excecoes/${encodeURIComponent(id)}`, { method: 'DELETE' });
export const voltarExcecaoDaArte = (id: string) => pedir<{ excecao: ExcecaoDaArte }>(`/api/escala-da-arte/excecoes/${encodeURIComponent(id)}/voltar`, { method: 'POST' });
/** A supervisão do plantão (#384): o rodízio (as pessoas marcadas, na ordem, e o início) e as trocas à mão. */
export const mudarRodizioDaSupervisao = (r: RodizioDaSupervisao) => pedir<{ rodizio: RodizioDaSupervisao; antes: RodizioDaSupervisao }>('/api/escala-da-arte/supervisao', { method: 'PUT', body: JSON.stringify(r) });
export const marcarTrocaDaSupervisao = (dia: string, email: string) => pedir<{ troca: TrocaDaSupervisao; substituidas: string[] }>('/api/escala-da-arte/supervisao/trocas', { method: 'POST', body: JSON.stringify({ dia, email }) });
export const tirarTrocaDaSupervisao = (id: string) => pedir<{ ok: true }>(`/api/escala-da-arte/supervisao/trocas/${encodeURIComponent(id)}`, { method: 'DELETE' });
/** O "Confirmar plantão" (#389): o plantão do dia (o fim de semana ou o feriado) fica confirmado; o desfazer tira. */
export const confirmarPlantaoDaArte = (dia: string) => pedir<{ confirmacao: ConfirmacaoDoPlantao }>('/api/escala-da-arte/supervisao/confirmacoes', { method: 'POST', body: JSON.stringify({ dia }) });
export const desconfirmarPlantaoDaArte = (chave: string) => pedir<{ ok: true }>(`/api/escala-da-arte/supervisao/confirmacoes/${encodeURIComponent(chave)}`, { method: 'DELETE' });
export const voltarTrocaDaSupervisao = (id: string) => pedir<{ troca: TrocaDaSupervisao }>(`/api/escala-da-arte/supervisao/trocas/${encodeURIComponent(id)}/voltar`, { method: 'POST' });

/* ---------- a página da campanha e a lista das campanhas (#180) ---------- */

/** A claquete da Produção na Pauta: o dia e o editor (#180). */
export interface ClaqueteNaPautaDaCampanha {
  producao: string;
  dia: string;
  editor: string;
  claquete: string;
  turno: { inicio: string; fim: string } | null;
}
/** O card da Produção na página da campanha: o da tela, com a arquivada (que fica de fora das contagens). */
/** A Produção na página da campanha: o card da tela, a arquivada e a entrada (o começo da barra do Gantt, #256). */
export type CardDaCampanha = CardDaProducao & { arquivada?: boolean; entradaEm?: string | null };
export interface PaginaDaCampanha {
  /** o pôster (#256): o endereço da imagem; null sem ele (a tela mostra o megafone) */
  campanha: CampanhaDoCard & { criadaEm: string; mexidaEm: string; poster?: string | null };
  contagens: ContagensDaCampanha;
  producoes: CardDaCampanha[];
  sugestoes: CardDaCampanha[];
  pauta: { linhas: ClaqueteNaPautaDaCampanha[]; erro?: string };
  /** quem os cards mostram, com o e-mail (a cor da bolinha, a mesma das outras telas) */
  pessoas: readonly PessoaPeloNome[];
  voce: { podeMudar: boolean; podeApagar: boolean; designer: string | null };
}
const daCampanha = (id: string, acao = '') => `/api/campanhas/${encodeURIComponent(id)}${acao ? `/${acao}` : ''}`;
const postar = <T>(caminho: string, corpo: unknown = {}) => pedir<T>(caminho, { method: 'POST', body: JSON.stringify(corpo) });
/** As campanhas, as mexidas por último primeiro, com as contagens por etapa. */
export const lerListaDasCampanhas = () => pedir<{ campanhas: CampanhaNaLista[]; voce: { podeMudar: boolean } }>('/api/campanhas');
/** Criar uma campanha (sem Produções); o nome que já existe devolve a que existe. */
export const criarCampanha = (nome: string) => postar<{ campanha: CampanhaDoCard; nova: boolean }>('/api/campanhas', { nome });
export const lerPaginaDaCampanha = (id: string) => pedir<PaginaDaCampanha>(daCampanha(id));
export const renomearCampanha = (id: string, nome: string) => postar<{ pagina: PaginaDaCampanha }>(daCampanha(id, 'nome'), { nome }).then((r) => r.pagina);
/** Ligar (`liga`) ou tirar várias Produções de uma vez; devolve as que mudaram e a página nova. */
export const ligarNaCampanha = (id: string, producoes: string[], liga: boolean) => postar<{ feito: { mudadas: string[] }; pagina: PaginaDaCampanha }>(daCampanha(id, 'producoes'), { producoes, liga });
export const apagarCampanha = (id: string) => postar<{ apagada: CampanhaDoCard }>(daCampanha(id, 'apagar'));
export const desfazerApagarCampanha = (id: string) => postar<{ pagina: PaginaDaCampanha }>(daCampanha(id, 'desfazer-apagar')).then((r) => r.pagina);
/** O pôster da campanha (#256): trocar (a imagem em base64), tirar e desfazer a última mudança; devolvem o endereço novo
    (null sem pôster). */
export const trocarPosterDaCampanha = (id: string, poster: { mime: string; dados: string }) => pedir<{ mudanca: string; poster: string | null }>(daCampanha(id, 'poster'), { method: 'PUT', body: JSON.stringify(poster) });
export const tirarPosterDaCampanha = (id: string) => postar<{ mudanca: string; poster: null }>(daCampanha(id, 'poster/tirar'));
export const desfazerPosterDaCampanha = (id: string, mudanca: string) => postar<{ poster: string | null }>(daCampanha(id, 'poster/desfazer'), { mudanca });

/** Os pôsteres das prévias postos à mão no PROMeiro (pela Configuração, a seção Filmes): a prévia (quais já têm cópia)
    e um lote gravado. Só administradores. */
/** A regra dos caminhos dos filmes (#312): o Projeto e o Output, com os tokens; gravar completa os filmes sem pasta. */
export const lerRegraDosCaminhosDosFilmes = () => pedir<{ regra: RegraDosCaminhosDosFilmes }>('/api/filmes/regra-dos-caminhos');
export const gravarRegraDosCaminhosDosFilmes = (regra: RegraDosCaminhosDosFilmes) => pedir<{ regra: RegraDosCaminhosDosFilmes; completados: number }>('/api/filmes/regra-dos-caminhos', { method: 'PUT', body: JSON.stringify(regra) });
/** O espelho do Projeto e do Output dos filmes no Teable (#315): os dois campos, os nomes sugeridos e o espelho inteiro. */
export interface EspelhoDosFilmes {
  campos: LigacaoDoEspelho[];
  sugeridos: Record<CampoDoEspelho, string>;
  inteiro: { filmes: number; em: string } | null;
}
export const lerEspelhoDosFilmes = () => pedir<EspelhoDosFilmes>('/api/filmes/espelho-no-teable');
export const ligarEspelhoDosFilmes = (nomes: Partial<Record<CampoDoEspelho, string>>) => pedir<EspelhoDosFilmes>('/api/filmes/espelho-no-teable', { method: 'PUT', body: JSON.stringify(nomes) });
export const conferirPosteresDoPacote = (recs: string[]) => pedir<{ jaTem: string[]; invalidos: string[] }>('/api/filmes/posteres/conferir', { method: 'POST', body: JSON.stringify({ recs }) });
export const gravarPosteresDoPacote = (posteres: { rec: string; mime: string; dados: string }[]) =>
  pedir<{ gravados: string[]; recusados: { rec: string; motivo: string }[] }>('/api/filmes/posteres', { method: 'POST', body: JSON.stringify({ posteres }) });

/* ---------- a carga das Produções (#86, #375) ---------- */

/** A contagem das Produções, para a carga na Configuração › Sistema: o recarregar só roda com o PROMeiro vazio. */
export interface ContagemDasProducoes {
  /** a produção da arte do Teable está configurada? */
  ligado: boolean;
  carregando: boolean;
  total: number;
  /** o servidor aceita o recarregar agora (o PROMeiro vazio e a produção da arte configurada)? */
  podeRecarregar: boolean;
  ultimaCarga: { linhas: number; novas: number; atualizadas?: number } | null;
}
export const lerContagemDasProducoes = () => pedir<ContagemDasProducoes>('/api/producoes');
/** A carga do Teable (começar do zero). Com Produções guardadas, o servidor recusa (409) e diz por quê. */
export const recarregarAsProducoes = () => pedir<{ linhas: number; novas: number }>('/api/producoes/recarregar', { method: 'POST' });

/** O aviso do Trello no Sistema (#386): ligado sem o webhook, `faltam` diz o que falta (o segredo, o endereço…). */
export interface AvisoDoTrelloNoSistema {
  ligado: boolean;
  faltam: string[];
  /** o nome do quadro achado pela lista de uma praça, quando o que falta é TRELLO_QUADRO */
  quadroAchado?: string;
}
