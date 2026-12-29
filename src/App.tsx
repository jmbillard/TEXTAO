import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Atalhos } from './ui/Atalhos';
import type { FiltrosDasProducoes } from './modelo/filmesEVts';
import { ehAbaDasPendencias, veAsPendencias, type IdDaLista } from './modelo/pendencias';
import type { AtracaoNova } from './ui/pecasDosCadastros';
import { avisoDaConfiguracaoFechada, paginaDoEndereco, type IdDaPagina } from './modelo/paginasDaConfiguracao';
import { Pauta } from './ui/Pauta';
import { enderecoDaPauta, entradaDaPauta, hashDaPauta } from './ui/pecasDaPauta';
import { Producoes } from './ui/Producoes';
import { pedeASuaSemana } from './modelo/minhaEscala';
import { HASH_DAS_CAMPANHAS, campanhaDoHash, hashDaCampanha } from './modelo/campanhas';
import { CaminhosDoTopo, SeletorDeArea } from './ui/SeletorDeArea';
import { LupaDoTopo, ProvedorDaBuscaDaTela } from './ui/BuscaDaTela';
import { ehAreaDosRoteiros, type Area, type AreaDosRoteiros } from './modelo/areas';
import { armazenamento, reabrirDoJson, haCorrecaoDeGrafia, leRoteirosDeTodos, marcarTourVisto, atracaoNoServidor, relatarSemAtracao, atualizarVocabulario, temCadastros, consultarAcervo, consultarPauta, palpitesDoRedator, consultarProducao, enviarOEscrito, type EnvioFeito, resumoDaProducao, guardarOriginal, mandarParaTrello, pode, souAdministrador, souAdministradorDeVerdade, papeisParaVerComo, escolherVerComo, vendoComo, minhasAreasDeTrabalho, noMontar, temTrello, temFilmes, haTelaDeFilmes, permissoesDeQuemUsa, type TextoOriginal } from './dados/armazenamento';
import { iniciarSessao, salvarPerfilLocal, type Identidade } from './dados/identidade';
import { TelaDeEspera } from './ui/TelaDeEspera';
import { ehDemonstracao, recomecaDaqui, type EstadoDaDemo } from './dados/demonstracao';
import { fraseDoQueNaoChegou } from './dados/versaoNova';
import { ouvirEmSilencio } from './dados/eventos';
import { AvisoDeQueRecomecou } from './ui/RecomecarADemo';
import { RoteiroDaDemonstracao } from './ui/RoteiroDaDemonstracao';
import type { Importacao } from './importar';
import { exportar, pendencias, roteiroDoJson, travamTrello } from './modelo/exportar';
import { roteiroDoEnvio, type ClaqueteConferida } from './modelo/enviar';
import { textoDoTrecho } from './modelo/trecho';
import { docVazio, metaVazia, novoId, type ArteDoAcervo, type Pessoa, type Roteiro } from './modelo/tipos';
import { AvisoDeSoltar, MarcaDoTopo } from './ui/pecas';
import { Hoje } from './ui/Hoje';
import { areaDoHoje, caminhoNaBarra, type IdDoCaminho } from './modelo/hoje';
import { chaveDeArte } from './modelo/diferencas';
import { Biblioteca } from './ui/Biblioteca';
import { Perfil } from './ui/MenuDoPerfil';
import { useDescarteDosRoteiros } from './ui/descartarRoteiro';
import { ouvirOTextoQueSobrou, type TextoQueSobrou } from './dados/textoQueSobrou';
import { CaixinhaDoDesfazer } from './ui/desfazer';
import { useDesfazerOMandar, type Mandado } from './ui/desfazerOMandar';
import { useAvisosDaPautaPorGravar } from './ui/avisosDaPautaPorGravar';
import { CaixinhaDoApagar } from './ui/apagarDoCard';
import { aplicarCursorNoMouse, DesenhosDeCursor, meuCursor } from './ui/cursores';
import { corDe } from './dados/cores';
import { TourDestaTela, useTourDasTelas } from './tour/useTourDasTelas';
import { ProtecaoDaTela } from './ui/ProtecaoDaTela';
import { TelaDaEtapa } from './ui/TelaDaEtapa';
import { VeuDaTroca, copiaDaEtapa } from './ui/VeuDaTroca';
import { Comparar, Pendencias, Configuracao, Filmes, ListaDasCampanhas, MeusRoteiros, MontarPauta, PaginaDaCampanha, TelaDeEscrita, TelaEditor, TourDaRevisao, Vitrine, adiantarTela, useAdiantarNoOcio, type TelaSobDemanda } from './ui/telasSobDemanda';
import { hashDaVitrine, podeVerAVitrine, vitrineDoHash } from './modelo/vitrine';
import { passoAtual, pular, recomecar, tourNaEntrada, type Tour } from './tour/passos';
import { ehCelular } from './ui/util';
import { colocarExemplo, exemploNoTrello, ID_DO_EXEMPLO, roteiroDeExemplo } from './tour/exemplo';
import { quantasAtracoes, atracaoCadastrada, programasConhecidos, acharPrograma, chaveDoArquivo, claquetePadrao, dataDaClaquete, refazerPelaAtracao } from './modelo/vocabularios';
import { reconhecerPraca } from './modelo/pracas';
import type { RecorteDaFila } from './ui/fila';
import { caminhoDaVolta, origemDaLeitura, rotuloDaVolta, depoisDoEnvio, type OrigemDaLeitura } from './modelo/voltaDoRoteiro';
import { fichaAberta, rolarQuandoCouber, type Volta } from './ui/volta';

/** Envio automático ao Trello do roteiro que chega sem pendência. Desligado durante a conferência do acervo:
    tudo passa pela revisão e vai pelo botão Enviar. */
const ENVIO_AUTOMATICO = false;

/** As páginas da Configuração que não são de assunto, só do administrador e marcadas no Sistema da coluna: o Histórico,
    o Portainer (#330: dentro da Configuração, com o topo do app) e o Andamento. */
const ehPaginaDoAdmin = (p: string | undefined): p is 'historico' | 'portainer' | 'andamento' => p === 'historico' || p === 'portainer' || p === 'andamento';

type Tela = { t: 'hoje' } | { t: 'biblioteca'; /** abre o Banco de atrações na Agenda (com a atração nova pedida pelo "+ Nova atração" do balão da fila) */ banco?: Partial<AtracaoNova> & { claquete?: string } } | { t: 'editor'; id: string } | { t: 'comparar'; id: string } | { t: 'filmes'; id?: string } | { t: 'configuracao'; pagina?: 'historico' | 'portainer' | 'andamento' | 'grafia' | IdDaPagina } | { t: 'pauta'; semana?: string; dia?: string } | { t: 'montar'; dia: string } | { t: 'area'; area: AreaDosRoteiros; roteiro?: string } | { t: 'producoes'; edicao?: true; /** #573: os filtros ligados na chegada (o número do Panorama) */ filtros?: FiltrosDasProducoes } | { t: 'campanhas'; id?: string } | { t: 'roteiros'; id?: string; envio?: boolean } | { t: 'etapa'; /** a etapa da claquete (Jean, 19/12): sem id, a do Novo roteiro; com id, a do roteiro que veio dela */ id?: string; /** no Novo, o texto guardado que ela abre */ texto?: string; /** a vez em que a pessoa pediu um Novo: o roteiro que ficou no meio se completa por trás */ outro?: number } | { t: 'vitrine'; peca?: string } | { t: 'pendencias'; aba?: IdDaLista };

/** Um arquivo solto na fila que não deu para ler. Some ao recarregar. */
export interface Falha {
  nome: string;
  motivo: string;
}
const pausa = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

const lerLocal = (chave: string) => {
  try {
    return localStorage.getItem(chave) ?? '';
  } catch {
    return '';
  }
};

/**
 * Os endereços das telas que saíram e a tela que tomou o lugar de cada um; o app troca o endereço pelo novo. Os
 * Cadastros (#220): as atrações são uma página da Configuração, as ilhas ficam na Edição (#368), as keys e os apelidos
 * das pessoas só no Teable; os Padeiros são uma página da Configuração (#603) e as Duplicadas, uma aba das Pendências
 * (#604).
 */
const ENDERECOS_ANTIGOS: Record<string, Tela> = {
  '#/cadastros': { t: 'configuracao', pagina: 'atracoes' },
  '#/cadastros/atracoes': { t: 'configuracao', pagina: 'atracoes' },
  '#/cadastros/redatores': { t: 'configuracao', pagina: 'atracoes' },
  '#/cadastros/editores': { t: 'configuracao', pagina: 'atracoes' },
  '#/cadastros/ilhas': { t: 'configuracao', pagina: 'edicao' },
  '#/cadastros/padeiros': { t: 'configuracao', pagina: 'padeiros' },
  '#/cadastros/duplicadas': { t: 'pendencias', aba: 'duplicadas' },
};

const telaDoHash = (h: string = location.hash): Tela => {
  // o Hoje (#269): a raiz é a tela inicial de todos; a Fila é #/designer
  // com #/semana (o link do Teams), o Hoje abre a Sua semana
  if (/^#?\/?$/.test(h) || pedeASuaSemana(h)) return { t: 'hoje' };
  // a Vitrine (#445): a tela escondida com as peças do catálogo, uma âncora por peça
  const vi = vitrineDoHash(h);
  if (vi) return { t: 'vitrine', ...vi };
  const m = /^#\/r\/(.+)$/.exec(h);
  if (m) return { t: 'editor', id: decodeURIComponent(m[1]) };
  const k = /^#\/comparar\/(.+)$/.exec(h);
  if (k) return { t: 'comparar', id: decodeURIComponent(k[1]) };
  const f = /^#\/filmes(?:\/(.+))?$/.exec(h);
  if (f) return { t: 'filmes', id: f[1] ? decodeURIComponent(f[1]) : undefined };
  if (/^#\/configuracao\/?$/.test(h)) return { t: 'configuracao' };
  if (/^#\/configuracao\/historico\/?$/.test(h)) return { t: 'configuracao', pagina: 'historico' };
  if (/^#\/configuracao\/portainer\/?$/.test(h)) return { t: 'configuracao', pagina: 'portainer' };
  // o Andamento, o painel da meta (#242): em Configuração › Sistema; o endereço antigo (#/andamento) leva para lá
  if (/^#\/(?:configuracao\/)?andamento\/?$/.test(h)) return { t: 'configuracao', pagina: 'andamento' };
  // as páginas por assunto (#218): #/configuracao/edicao, #/configuracao/sistema…; a antiga Pauta e escala
  // (#/configuracao/pauta) leva à Edição (#368)
  const cfg = /^#\/configuracao\/([a-z]+)\/?$/.exec(h);
  const doEndereco = cfg ? paginaDoEndereco(cfg[1]) : null;
  if (doEndereco) return { t: 'configuracao', pagina: doEndereco };
  // a Correção de grafia (#267): uma página da Configuração, ao lado da Edição (#368); o endereço antigo leva para lá
  if (/^#\/(?:configuracao\/grafia|correcoes)\/?$/.test(h)) return { t: 'configuracao', pagina: 'grafia' };
  // "Roteiros" (#189): a lista dos escritos no PROMeiro (o caminho da Designer e da coordenação) e a folha de escrita
  // e o último envio, em leitura e nas colunas, que a edição abre pela Pauta (#197)
  // a etapa da claquete (Jean, 19/12): a do Novo roteiro e a do roteiro que já veio dela
  const et = /^#\/roteiros\/(?:novo|([^/]+)\/claquete)\/?$/.exec(h);
  if (et) return { t: 'etapa', ...(et[1] ? { id: decodeURIComponent(et[1]) } : {}) };
  const ro = /^#\/roteiros(?:\/([^/]+)(\/envio)?)?\/?$/.exec(h);
  if (ro) return { t: 'roteiros', id: ro[1] ? decodeURIComponent(ro[1]) : undefined, ...(ro[1] && ro[2] ? { envio: true } : {}) };
  // a tela de produções (#109): na área Designer, ao lado da Agenda
  if (/^#\/designer\/producoes\/?$/.test(h)) return { t: 'producoes' };
  // as campanhas (#180): a lista e a página de cada uma, com o endereço próprio
  const camp = campanhaDoHash(h);
  if (camp) return { t: 'campanhas', id: camp.id };
  // as Produções da edição (#236), na área Editor
  if (/^#\/editor\/producoes\/?$/.test(h)) return { t: 'producoes', edicao: true };
  // o roteiro aberto do Redator e do Editor (#104), só para leitura, com o seu endereço
  const ra = /^#\/(redator|editor)\/r\/(.+)$/.exec(h);
  if (ra && ehAreaDosRoteiros(ra[1])) return { t: 'area', area: ra[1], roteiro: decodeURIComponent(ra[2]) };
  // as áreas de trabalho (#101): cada uma com o seu endereço; a Designer é a fila
  const a = /^#\/(designer|redator|editor)\/?$/.exec(h);
  if (a) return ehAreaDosRoteiros(a[1]) ? { t: 'area', area: a[1] } : { t: 'biblioteca' };
  // a Pauta: a Semana (#94) de hoje ou da segunda-feira do endereço; o Dia (#97) de hoje ou da data
  // montar a pauta (#123): amanhã ou o dia do endereço (só a coordenação)
  const mp = /^#\/pauta\/montar(?:\/(\d{4}-\d{2}-\d{2}))?\/?$/.exec(h);
  if (mp) return { t: 'montar', dia: mp[1] ?? '' };
  const p = enderecoDaPauta(h);
  if (p) return { t: 'pauta', ...p };
  // as Pendências (#594): a tela só do Administrador, com o endereço da aba
  const pd = /^#\/pendencias(?:\/([a-z]+))?\/?$/.exec(h);
  if (pd) return { t: 'pendencias', ...(pd[1] && ehAbaDasPendencias(pd[1]) ? { aba: pd[1] } : {}) };
  return ENDERECOS_ANTIGOS[h.replace(/\/$/, '')] ?? { t: 'hoje' };
};
/** A tela sob demanda de cada tela do app (#477): as outras (Hoje, Fila, Produções e Pauta) já estão no pacote. */
const SOB_DEMANDA: Partial<Record<Tela['t'], TelaSobDemanda>> = { configuracao: 'configuracao', vitrine: 'vitrine', montar: 'montar', editor: 'revisao', comparar: 'comparar', campanhas: 'campanhas', pendencias: 'pendencias', filmes: 'filmes' };
const sobDemandaDaTela = (t: Tela): TelaSobDemanda | undefined =>
  t.t === 'etapa' ? 'escrita' : t.t === 'roteiros' ? (t.id ? 'escrita' : 'roteiros') : t.t === 'area' ? (t.roteiro ? 'revisao' : 'roteiros') : SOB_DEMANDA[t.t];
// #477: quem chega direto numa tela sob demanda (o link da folha, da revisão, da Configuração) não espera o app pintar
// para começar a baixá-la: ela desce junto com a sessão, sem a escada de um pedido depois do outro
adiantarTela(sobDemandaDaTela(telaDoHash()));

/** O endereço de cada tela (o caminho inverso de `telaDoHash`). */
const hashDaTela = (nova: Tela) => nova.t === 'vitrine' ? hashDaVitrine(nova.peca) : nova.t === 'editor' ? `#/r/${encodeURIComponent(nova.id)}` : nova.t === 'comparar' ? `#/comparar/${encodeURIComponent(nova.id)}` : nova.t === 'pendencias' ? `#/pendencias${nova.aba ? `/${nova.aba}` : ''}` : nova.t === 'filmes' ? `#/filmes${nova.id ? `/${encodeURIComponent(nova.id)}` : ''}` : nova.t === 'configuracao' ? `#/configuracao${nova.pagina ? `/${nova.pagina}` : ''}` : nova.t === 'pauta' ? hashDaPauta(nova) : nova.t === 'montar' ? `#/pauta/montar${nova.dia ? `/${nova.dia}` : ''}` : nova.t === 'area' ? `#/${nova.area}${nova.roteiro ? `/r/${encodeURIComponent(nova.roteiro)}` : ''}` : nova.t === 'producoes' ? (nova.edicao ? '#/editor/producoes' : '#/designer/producoes') : nova.t === 'campanhas' ? (nova.id ? hashDaCampanha(nova.id) : HASH_DAS_CAMPANHAS) : nova.t === 'etapa' ? (nova.id ? `#/roteiros/${encodeURIComponent(nova.id)}/claquete` : '#/roteiros/novo') : nova.t === 'roteiros' ? `#/roteiros${nova.id ? `/${encodeURIComponent(nova.id)}${nova.envio ? '/envio' : ''}` : ''}` : nova.t === 'hoje' ? '#/' : '#/designer';
/** O endereço aponta para uma tela que o app não conhece (e caiu no Hoje, #269). */
const hashDesconhecido = () => telaDoHash().t === 'hoje' && !/^#?\/?$/.test(location.hash) && !pedeASuaSemana(location.hash);
/** O aviso de quem chega pelo endereço a uma tela que a demonstração não tem (#583). */
const AVISO_DA_TELA_FORA_DA_DEMO = 'Essa tela não está na demonstração. Você está no Hoje.';

/** O aviso de quem pede uma página da Configuração que não vê, ou '' quando pode ver: a Correção de grafia sem o
    servidor, na demonstração ou sem a manutenção; o Histórico, o Portainer e o Andamento a quem não é admin. */
function avisoDaPaginaFechada(pagina: string | undefined): string {
  if (pagina === 'grafia' && !haCorrecaoDeGrafia()) {
    if (ehDemonstracao()) return AVISO_DA_TELA_FORA_DA_DEMO;
    if (armazenamento.tipo !== 'servidor') return 'A correção de grafia precisa do servidor.';
    return 'Quem não tem a manutenção não vê a correção de grafia.';
  }
  if (ehPaginaDoAdmin(pagina) && !souAdministrador()) return avisoDaConfiguracaoFechada(pagina);
  return '';
}
const AVISO_DO_HASH = 'Esse endereço não existe mais. Você está no Hoje.';

/** O texto do arquivo como chegou, parágrafo a parágrafo, com o sublinhado do redator (para o PDF do card). */
const textosOriginais = new Map<string, TextoOriginal>();

/** As fichas de claquete que já estão na fila (dos últimos 3 meses), pela chave: o arquivo novo é uma versão nova dela.
    `menos`: as cópias do envio deste Roteiro escrito no PROMeiro (#194), que o próprio Enviar substitui. */
async function claquetesNaFila(menos?: string): Promise<Map<string, string>> {
  const naFila = new Map<string, string>();
  // só os dos últimos 3 meses: a claquete não tem o ano, e a do ano que vem bateria com a deste ano
  const limite = new Date(Date.now() - 92 * 86_400_000).toISOString();
  for (const r of await armazenamento.listar().catch(() => [])) {
    if (r.atualizadoEm < limite || (menos && r.escritoDe === menos)) continue;
    const k = chaveDoArquivo(r.meta.claquete ?? '');
    if (k) naFila.set(k, r.id);
  }
  return naFila;
}

/**
 * O caminho da fila de um roteiro que chega (#194: o mesmo do arquivo solto na fila e do Enviar da folha de escrita): a
 * atração pelo servidor quando a lista do navegador não reconhece, os palpites de redator, a versão nova de uma claquete
 * que já está na fila, a claquete que já está na produção da arte e as artes que a atração já tem. Muda o roteiro.
 * @param arquivo o nome do arquivo (ou do roteiro), para a atração com número e o diagnóstico
 * @param jaNaProducao o roteiro já foi enviado antes (o reenvio do escrito herda o card): não pergunta da produção
 */
async function noCaminhoDaFila(roteiro: Roteiro, { arquivo, paragrafos, naFila, acervos, jaNaProducao = false }: { arquivo: string; paragrafos: string[]; naFila: Map<string, string>; acervos: Map<string, Promise<ArteDoAcervo[]>>; jaNaProducao?: boolean }) {
  // atração não reconhecida pela lista do navegador: o servidor procura nas keys do Teable
  // (também quando o que achou não é do cadastro: o nome embutido "Eliana" não é a atração "Em Família com Eliana")
  if ((!roteiro.meta.programa || !atracaoCadastrada(roteiro.meta.programa)) && roteiro.meta.claquete) {
    const antes = roteiro.meta.programa;
    const nome = await atracaoNoServidor(roteiro.meta.claquete);
    if (nome) Object.assign(roteiro.meta, { programa: nome, tipoPrograma: programasConhecidos().find((x) => x.nome === nome)?.tipo ?? 'outro' });
    // a atração com número no nome ("Fórmula 1") que o navegador não conhecia: o número dela saiu da data
    const refeita = nome ? refazerPelaAtracao(roteiro.meta, arquivo, nome) : null;
    if (refeita) {
      Object.assign(roteiro.meta, refeita);
      roteiro.meta.revisar = pendencias(exportar(roteiro));
    }
    // ficou sem atração: o servidor fica sabendo o que o navegador tinha, para o diagnóstico
    if (!nome) relatarSemAtracao({ claquete: roteiro.meta.claquete, arquivo, achadoNoNavegador: antes, atracoesNoNavegador: quantasAtracoes(), porLista: acharPrograma(roteiro.meta.claquete)?.nome ?? '' });
  }
  const k = chaveDoArquivo(roteiro.meta.claquete);
  if (k && naFila.has(k)) roteiro.meta.substitui = naFila.get(k);
  if (k) naFila.set(k, roteiro.id);
  const chave = roteiro.meta.programa ? `${roteiro.meta.programa.trim().toLowerCase()}|${roteiro.meta.dataExibicao ?? ''}` : '';
  if (chave && !acervos.has(chave)) acervos.set(chave, consultarAcervo(roteiro.meta.programa, roteiro.meta.dataExibicao ?? '').then((a) => a.artes));
  // com a atração certa, as três perguntas vão juntas ao servidor (uma não depende da outra)
  const [sugestoesRedator, np, doAcervo] = await Promise.all([
    // sem redator: o PROMeiro sugere um nome, pelo texto e pelas últimas claquetes da atração (já com a atração
    // que o servidor achou), sem preencher sozinho
    roteiro.meta.redator ? undefined : palpitesDoRedator(roteiro.meta, paragrafos).catch(() => []),
    // não está na fila, mas já está na produção da arte: a ficha pergunta se é uma v2
    roteiro.meta.substitui || jaNaProducao ? null : consultarProducao(roteiro.meta.claquete),
    chave ? acervos.get(chave) : undefined,
  ]);
  if (sugestoesRedator) roteiro.meta.sugestoesRedator = sugestoesRedator;
  if (np) roteiro.meta.naProducao = resumoDaProducao(np);
  // artes que a atração já tem prontas: ficam marcadas para a conferência e seguram o envio automático
  if (doAcervo) {
    const noRoteiro = new Set(exportar(roteiro).artes.map((a) => chaveDeArte(a.texto)));
    const ja = doAcervo.filter((a) => noRoteiro.has(a.chave));
    if (ja.length) {
      roteiro.meta.jaExistem = ja;
      roteiro.meta.revisar = pendencias(exportar(roteiro));
    }
  }
}

const HOJE: Tela = { t: 'hoje' };
const PAUTA: Tela = { t: 'pauta' };

/** A tela que quem está usando não pode ver (ou que esta instância não tem): quem chega pelo endereço vai para `destino`, com o aviso. */
function useTelaFechada(fechada: boolean, aviso: string, destino: Tela, levar: (aviso: string, destino: Tela) => void) {
  useEffect(() => {
    if (fechada) levar(aviso, destino);
  }, [fechada, aviso, destino, levar]);
}

export function App() {
  const [tela, setTela] = useState<Tela>(telaDoHash);
  // o "ver como" do Administrador (#276; o app inteiro desde o #404): o papel escolhido no seletor ao lado do logo, que
  // armazenamento guarda (e lembra neste navegador). Todas as telas, os caminhos do topo e o card aberto seguem o papel
  // visto, e os pedidos levam o papel (o servidor confere); trocar de papel monta as telas de novo
  const [, redesenharOVerComo] = useState(0);
  const papeisDoSeletor = papeisParaVerComo();
  const vistoNoSeletor = vendoComo();
  const [aviso, setAviso] = useState<{ texto: string; n: number } | null>(null);
  const [soltando, setSoltando] = useState(false);
  const arrasto = useRef(0);
  const [identidade, setIdentidade] = useState<Identidade | null>(null);
  const [pronto, setPronto] = useState(false);
  const [sessao, setSessao] = useState(0);
  // fila: roteiros que acabaram de chegar (ganham a animação) e arquivos que não deu para ler
  const [novos, setNovos] = useState<string[]>([]);
  const [falhas, setFalhas] = useState<Falha[]>([]);
  const [chegou, setChegou] = useState(0);
  // o que está sendo lido agora, quando demora (PDF digitalizado, lido por OCR)
  const [lendo, setLendo] = useState<{ nome: string; detalhe: string } | null>(null);
  // o tour da revisão: o convite aparece na primeira entrada de quem ainda não viu (guardado no servidor, por pessoa)
  const [tour, setTour] = useState<Tour | null>(null);
  // o tour de cada tela (#434): as telas que a pessoa já viu, como o servidor disse na entrada
  const [toursVistos, setToursVistos] = useState<string[] | undefined>(undefined);
  // no celular, o tour da revisão não aparece (o "Tour desta tela" abre o da tela, #436) e não conta como visto. Decidido pela largura da tela na
  // entrada, e não a cada mudança: girar o aparelho no meio do tour não o derruba nem o faz surgir
  const [noCelular] = useState(ehCelular);
  // as áreas de trabalho da pessoa (#101): Designer para todo mundo; Redator e Editor pelo e-mail nos cadastros
  const [areas, setAreas] = useState<Area[]>(['designer']);
  // no "ver como" (#404), as áreas do papel visto
  const areasAgora = vistoNoSeletor ? minhasAreasDeTrabalho() : areas;
  // o Convidado sem o OK (#203): só a tela de espera, até o acesso chegar
  const [espera, setEspera] = useState(false);
  // direto pela rede local, sem login (#213): a tela de entrar (só o Administrador passa)
  const [entrar, setEntrar] = useState(false);
  // a instância de demonstração (#428), sem ninguém escolhido: a senha dela e a escolha da pessoa
  const [demo, setDemo] = useState<EstadoDaDemo | null>(null);
  useEffect(() => {
    // no desenvolvimento, o StrictMode roda isto duas vezes: só a última entrada vale, senão a tela monta de novo
    let vale = true;
    void iniciarSessao().then((s) => {
      if (!vale) return;
      setIdentidade(s.identidade);
      setEspera(!!s.espera);
      setSemLogin(!!s.semLogin);
      setEntrar(!!s.entrar);
      setDemo(s.demo ?? null);
      setAreas(s.areas);
      // #269: o PROMeiro abre no Hoje (a raiz); o "abrir na última área usada" saiu
      setPronto(true);
      setSessao((n) => n + 1);
      // #266: o convite só para quem revisa a arte na Fila (a equipe da arte: revisar e as Produções); a Produtora da
      // edição, o Editor e o Redator não o veem
      setTour(tourNaEntrada(s.tourRevisao, noCelular, pode('revisar') && pode('producoes')));
      setToursVistos(s.toursDasTelas);
    });
    return () => {
      vale = false;
    };
  }, [noCelular]);
  // #586: quem está dentro da demonstração lê que ela recomeçou (quem recomeçou, ou '' sem saber quem) antes de a tela mudar
  const [recomecou, setRecomecou] = useState<string | null>(null);
  useEffect(() => {
    if (!pronto || demo || !ehDemonstracao()) return;
    return ouvirEmSilencio((a) => {
      if (a.tipo === 'demo-recomecou' && !recomecaDaqui()) setRecomecou(a.por ?? '');
    });
  }, [pronto, demo]);
  const mudarTour = useCallback((t: Tour) => {
    setTour(t);
    if (t.fase !== 'fim' && t.fase !== 'fora') return;
    // Terminar (a despedida), pular ou "Agora não": o servidor guarda (a despedida que some sozinha não grava de novo),
    // e o exemplo sai da fila e da agenda (a vaga fecha)
    if (t.fase === 'fim' || t.como === 'pulou') void marcarTourVisto().catch(() => {});
    if (colocarExemplo(null)) setChegou((n) => n + 1);
  }, []);
  /** O exemplo chega à fila como um roteiro de verdade: a vaga abre e a claquete é digitada. Nenhum arquivo é lido. */
  const trazerExemplo = useCallback(() => {
    const r = roteiroDeExemplo();
    colocarExemplo(r);
    setNovos((n) => [...n.filter((id) => id !== r.id), r.id]);
    setChegou((n) => n + 1);
  }, []);
  const pessoa = identidade ? { nome: identidade.nome, email: identidade.email } : undefined;
  const [semLogin, setSemLogin] = useState(false);

  // o meu cursor divertido no meu próprio mouse: refeito quando muda o cursor, a cor ou o tema
  useEffect(() => {
    if (!pronto) return;
    const email = identidade?.email ?? '';
    const aplicar = () => requestAnimationFrame(() => aplicarCursorNoMouse(meuCursor(email), corDe(email)));
    aplicar();
    const tema = window.matchMedia?.('(prefers-color-scheme: dark)');
    const obs = new MutationObserver(aplicar);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    window.addEventListener('promeiro:cursor', aplicar);
    tema?.addEventListener?.('change', aplicar);
    return () => {
      obs.disconnect();
      window.removeEventListener('promeiro:cursor', aplicar);
      tema?.removeEventListener?.('change', aplicar);
    };
  }, [pronto, identidade?.email]);

  const avisar = useCallback((texto: string) => setAviso({ texto, n: Date.now() }), []);
  const [sobraram, setSobraram] = useState<(TextoQueSobrou & { id: number })[] | null>(null);
  useEffect(() => ouvirOTextoQueSobrou((t) => setSobraram((l) => [...(l ?? []), { ...t, id: Date.now() + (l?.length ?? 0) }])), []);
  // a tela fechada para quem chega pelo endereço: o aviso e a tela de destino, sem a fechada no histórico
  const levar = useCallback(
    (aviso: string, destino: Tela) => {
      avisar(aviso);
      try {
        history.replaceState(null, '', hashDaTela(destino));
      } catch {
        /* páginas embutidas podem não permitir mudar o endereço */
      }
      setTela(destino);
    },
    [avisar],
  );
  // o descartar do Roteiro escrito (#231): o desfazer mora aqui, para continuar à vista quando a folha volta à lista
  const descarte = useDescarteDosRoteiros({ avisar });
  const definirPerfil = useCallback((p: Pessoa) => {
    salvarPerfilLocal(p);
    // com o perfil, o servidor (se houver) passa a reconhecer a pessoa
    void iniciarSessao().then((s) => {
      setIdentidade(s.identidade);
      setAreas(s.areas);
      setSessao((n) => n + 1);
    });
  }, []);
  // link para uma tela que não existe: a fila abre, com um aviso curto
  useEffect(() => {
    if (pronto && hashDesconhecido()) avisar(AVISO_DO_HASH);
  }, [pronto, avisar]);
  // a Configuração por assunto (#218): toda pessoa entra (as Preferências são de todo mundo, até sem servidor) e vê só as
  // páginas que pode; o Andamento (#242), o Histórico e o Portainer são só de administradores, e a Correção de grafia, de
  // quem tem a manutenção: quem não é volta para a fila (o servidor também recusa)
  const naConfiguracao = tela.t === 'configuracao';
  const paginaPedida = tela.t === 'configuracao' ? tela.pagina : undefined;
  const configuracaoFechada = pronto ? avisoDaPaginaFechada(paginaPedida) : '';
  // os Filmes (#436, ADR 0013): sem a prévia e sem o Teable (a demonstração), a tela não existe: quem chega pelo endereço
  // vai para o Hoje
  const filmesFechados = pronto && tela.t === 'filmes' && !haTelaDeFilmes();
  useTelaFechada(filmesFechados, 'Os Filmes não estão ligados por aqui.', HOJE, levar);
  // as telas sem dado nem função na demonstração (#583: os Padeiros (#603) e os Roteiros do editor): quem chega pelo
  // endereço vai para o Hoje, como nos Filmes (a Correção de grafia, que mora na Configuração, fecha pelo aviso dela)
  const semTelaNaDemo = pronto && ehDemonstracao() && ((tela.t === 'configuracao' && tela.pagina === 'padeiros') || (tela.t === 'area' && tela.area === 'editor' && !tela.roteiro));
  useTelaFechada(semTelaNaDemo, AVISO_DA_TELA_FORA_DA_DEMO, HOJE, levar);
  // as Pendências (#594) e as portas delas (#595: o item da Configuração), pela mesma regra do servidor: quem não as vê
  // vai para o Hoje
  const vejoAsPendencias = veAsPendencias({ administradorDeVerdade: souAdministradorDeVerdade(), demonstracao: ehDemonstracao() });
  const pendenciasFechadas = pronto && tela.t === 'pendencias' && !vejoAsPendencias;
  useTelaFechada(pendenciasFechadas, ehDemonstracao() ? AVISO_DA_TELA_FORA_DA_DEMO : 'As Pendências são só do Administrador.', HOJE, levar);
  // montar a pauta (#123) é só da coordenação: quem não é vai para a Pauta (o servidor também recusa)
  const montarFechado = pronto && tela.t === 'montar' && !noMontar().entra;
  useTelaFechada(montarFechado, 'Só a coordenação monta a pauta.', PAUTA, levar);
  // a Vitrine (#445) é só do administrador (e do desenvolvimento): quem não é volta para o Hoje, com o aviso
  const vitrineAberta = podeVerAVitrine({ admin: souAdministrador(), dev: import.meta.env.DEV });
  const vitrineFechada = pronto && tela.t === 'vitrine' && !vitrineAberta;
  useTelaFechada(vitrineFechada, 'A Vitrine é só do administrador.', HOJE, levar);
  useTelaFechada(!!configuracaoFechada, configuracaoFechada, HOJE, levar);
  // o endereço antigo de uma página da Configuração (#368: #/configuracao/pauta) e os de ENDERECOS_ANTIGOS viram o da
  // tela que tomou o lugar
  useEffect(() => {
    if (!((tela.t === 'configuracao' && tela.pagina) || tela.t === 'pendencias')) return;
    const novo = hashDaTela(tela);
    const atual = location.hash.replace(/\/$/, '');
    if ((/^#\/configuracao\/[a-z]+$/.test(atual) || atual in ENDERECOS_ANTIGOS) && atual !== novo)
      try {
        history.replaceState(null, '', novo);
      } catch {
        /* páginas embutidas podem não permitir mudar o endereço */
      }
  }, [tela]);
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 4200);
    return () => clearTimeout(t);
  }, [aviso]);

  // de onde o roteiro aberto para ler veio (#228): o voltar leva de volta para lá, com a rolagem e a ficha; sem origem
  // (o link aberto direto), Roteiros
  const origemDoRoteiro = useRef<(OrigemDaLeitura & { recorte?: RecorteDaFila | null }) | null>(null);
  const telaAgora = useRef(tela);
  telaAgora.current = tela;
  const [volta, setVolta] = useState<Volta | null>(null);
  const ir = useCallback((nova: Tela, { substituir = false }: { substituir?: boolean } = {}) => {
    const hash = hashDaTela(nova);
    // o roteiro aberto para ler guarda de onde a pessoa veio (#228): a tela, a rolagem e a ficha aberta
    origemDoRoteiro.current = origemDaLeitura(origemDoRoteiro.current, { hash: location.hash, rolagem: window.scrollY, ficha: fichaAberta() }, hash);
    try {
      // `substituir`: o endereço que só leva a outro (a revisão de um roteiro sendo escrito, #189) não fica no histórico
      if (location.hash !== hash) history[substituir ? 'replaceState' : 'pushState'](null, '', hash);
    } catch {
      /* páginas embutidas podem não permitir mudar o endereço */
    }
    // a comparação abre por cima da fila: a fila fica onde estava, sem voltar ao topo; a Pauta e o Montar também ficam,
    // na troca da semana ou do dia
    setTela((antes) => {
      if (nova.t === antes.t && (nova.t === 'pauta' || nova.t === 'montar')) return nova;
      if (nova.t !== 'comparar' && !(antes.t === 'comparar' && nova.t === 'biblioteca')) window.scrollTo(0, 0);
      return nova;
    });
  }, []);
  // o que o Montar a pauta não gravou antes de a pessoa sair
  const pautaPorGravar = useAvisosDaPautaPorGravar(pronto, identidade?.email ?? '', useCallback((dia: string) => ir({ t: 'montar', dia }), [ir]));
  // #645: o Desfazer do Enviar, do Mandar para aprovar e do Reprovar, que segue à vista na tela seguinte
  const mandados = useDesfazerOMandar({ avisar, voltarAo: useCallback((m: Mandado) => ir(m.pelaFicha ? { t: 'biblioteca' } : m.oque === 'envio' ? { t: 'editor', id: m.id } : { t: 'roteiros', id: m.id }), [ir]) });
  // a pilha continua montada depois da primeira caixinha, para a vaga da última fechar
  const teveCaixinha = useRef(false);
  if (pautaPorGravar.length || mandados.caixinhas.length) teveCaixinha.current = true;
  /** O seletor de área: a Designer tem o endereço próprio (#/designer), que é a fila. */
  const irParaArea = useCallback(
    (area: Area) => {
      if (area === 'editor' && ehDemonstracao()) return ir({ t: 'producoes', edicao: true });
      if (area !== 'designer') return ir({ t: 'area', area });
      try {
        history.pushState(null, '', '#/designer');
      } catch {
        /* páginas embutidas podem não permitir mudar o endereço */
      }
      window.scrollTo(0, 0);
      setTela({ t: 'biblioteca' });
    },
    [ir],
  );
  // "Roteiros" (#189): a lista de onde a folha de escrita abriu (a área Redator ou o caminho da Designer), para voltar a ela
  // e para a folha ter o topo dela; sem lista antes (o link direto), a do Redator para quem a tem
  const listaDosRoteiros = useRef<'redator' | 'roteiros' | null>(null);
  if (tela.t === 'area' && tela.area === 'redator' && !tela.roteiro) listaDosRoteiros.current = 'redator';
  if (tela.t === 'roteiros' && !tela.id) listaDosRoteiros.current = 'roteiros';
  // a folha aberta pelo Hoje (#273: o Continuar, o Novo roteiro, o escrito que voltou) volta para o Hoje; abrir a folha
  // de outra tela esquece
  const folhaDoHoje = useRef(false);
  // a etapa da claquete fica no caminho da folha: não esquece de onde a pessoa veio
  if (tela.t !== 'etapa' && (tela.t !== 'roteiros' || !tela.id || tela.envio)) folhaDoHoje.current = tela.t === 'hoje';
  const listaDaFolha = listaDosRoteiros.current ?? (areasAgora.includes('redator') ? 'redator' : 'roteiros');
  // a barra do topo é a da área do papel (#587), em todas as telas: a Pauta, os Roteiros e as telas de fora dos caminhos
  // não trocam a barra (antes, a Pauta usava a da Designer, #159, #168)
  const areaDoPapel = areaDoHoje(permissoesDeQuemUsa());
  const voltarAosRoteiros = useCallback(() => ir(folhaDoHoje.current ? { t: 'hoje' } : listaDaFolha === 'redator' ? { t: 'area', area: 'redator' } : { t: 'roteiros' }), [ir, listaDaFolha]);
  // o voltar do roteiro aberto para ler (#228): para de onde a pessoa veio (a Pauta refaz a rolagem e a ficha; as
  // outras telas, a rolagem), com o rótulo do destino; sem origem conhecida, `padrao` (a lista de Roteiros)
  // #343: o rótulo e o destino saem da mesma origem, a que a tela mostra agora (a do render): o voltar leva sempre aonde o
  // rótulo diz, mesmo que a origem guardada mude depois, sem a tela desenhar de novo
  const origemNaTela = origemDoRoteiro.current;
  const voltarDaLeitura = useCallback(
    (padrao: Tela) => {
      const o = origemNaTela;
      if (!o) return ir(padrao);
      const destino = telaDoHash(o.hash);
      ir(destino);
      // a Pauta, as Produções (#252) e o Hoje (#269) refazem a rolagem e abrem a ficha (o card) de novo
      if (destino.t === 'pauta' || destino.t === 'producoes' || destino.t === 'hoje') setVolta({ rolagem: o.rolagem, ficha: o.ficha });
      else rolarQuandoCouber(o.rolagem);
    },
    [ir, origemNaTela],
  );
  // #645: a origem guarda o que a pessoa via na Fila quando abriu o roteiro, e o próximo sai dali; quem entra por outra
  // tela ganha outra origem, sem o recorte
  const abrirDaFila = useCallback(
    (id: string, recorte: RecorteDaFila | null) => {
      ir({ t: 'editor', id });
      if (origemDoRoteiro.current) origemDoRoteiro.current = { ...origemDoRoteiro.current, recorte };
    },
    [ir],
  );
  const rotuloDaLeitura = origemNaTela ? rotuloDaVolta(origemNaTela.hash) : 'Roteiros';
  // a volta vale para a Pauta (ou as Produções, ou o Hoje, #269) que monta agora; fora delas, some
  useEffect(() => {
    if (tela.t !== 'pauta' && tela.t !== 'producoes' && tela.t !== 'hoje') setVolta(null);
  }, [tela.t]);
  const abrirNaRevisao = useCallback((id: string) => ir({ t: 'editor', id }, { substituir: true }), [ir]);
  const abrirEscrito = useCallback((id: string) => ir({ t: 'roteiros', id }), [ir]);
  // os caminhos do Redator a partir do Hoje (#273): a folha de escrita e o roteiro aberto para ler
  const pedidosDeNovo = useRef(0);
  const comecarNovo = useCallback(() => ir({ t: 'etapa', outro: ++pedidosDeNovo.current }), [ir]);
  const roteirosDoHoje = useMemo(() => ({ abrirEscrito, comecarNovo, abrirRoteiro: (id: string) => ir({ t: 'area', area: 'redator', roteiro: id }) }), [abrirEscrito, comecarNovo, ir]);
  const levarAEscrita = useCallback((id: string) => ir({ t: 'roteiros', id }, { substituir: true }), [ir]);
  // a etapa da claquete (Jean, 19/12): o Novo roteiro começa por ela; o Seguir abre a folha por baixo do véu, na mesma
  // vez da tecla (o que se digita em seguida já cai nela, e o teclado do celular continua aberto), com a etapa
  // do roteiro no histórico logo antes (o voltar do navegador volta para ela, preenchida), e o voltar da folha também
  const etapaDaFolha = useRef<string | null>(null);
  // fora da etapa e da folha daquele roteiro, a folha volta a voltar para a lista
  if (!(tela.t === 'roteiros' && tela.id && tela.id === etapaDaFolha.current)) etapaDaFolha.current = null;
  const [veu, setVeu] = useState<{ etapa: HTMLElement | null } | null>(null);
  const seguirDaEtapa = useCallback(
    (id: string) =>
      flushSync(() => {
        setVeu({ etapa: copiaDaEtapa() });
        etapaDaFolha.current = id;
        ir({ t: 'etapa', id }, { substituir: true });
        ir({ t: 'roteiros', id });
      }),
    [ir],
  );
  /** O endereço do roteiro que ficou no meio dá lugar ao Novo, que o retoma. */
  const abrirOTexto = useCallback((texto: string) => ir({ t: 'etapa', texto }, { substituir: true }), [ir]);
  const voltarDaEtapa = useCallback(() => {
    etapaDaFolha.current = null;
    voltarAosRoteiros();
  }, [voltarAosRoteiros]);
  // o "Buscar na fila" do link quebrado: a fila abre de novo, já com a busca
  const [buscaNaFila, setBuscaNaFila] = useState<{ termo: string; n: number } | null>(null);
  const buscarNaFila = useCallback(
    (termo: string) => {
      setBuscaNaFila((b) => ({ termo, n: (b?.n ?? 0) + 1 }));
      ir({ t: 'biblioteca' });
    },
    [ir],
  );
  // o tour da revisão anda na fila e no editor do exemplo. Se a pessoa sai do caminho (o voltar do navegador, outra
  // tela), o tour sai, como ao pular; e, com o tour fora, o editor do exemplo (que já sumiu) volta para a fila.
  const noEditorDoExemplo = tela.t === 'editor' && tela.id === ID_DO_EXEMPLO;
  const ondeEsta = noEditorDoExemplo ? 'editor' : tela.t === 'biblioteca' ? 'fila' : null;
  const tourAgora = useRef(tour);
  tourAgora.current = tour;
  useEffect(() => {
    const t = tourAgora.current;
    const p = t && passoAtual(t);
    if (t && p && p.tela !== ondeEsta) mudarTour(pular(t));
  }, [ondeEsta, mudarTour]);
  useEffect(() => {
    if (noEditorDoExemplo && (!tour || tour.fase === 'fora')) ir({ t: 'biblioteca' });
  }, [noEditorDoExemplo, tour, ir]);
  // o tour de cada tela (#434): só o do Hoje começa sozinho, e só na demonstração (#579); o "?" o reabre; nunca por cima do tour da revisão
  const tourDaRevisaoAberto = !!ondeEsta && !!tour && tour.fase !== 'fora';
  const sairDoTourDaRevisao = useCallback(() => {
    const t = tourAgora.current;
    if (t && t.fase !== 'fora') mudarTour(pular(t));
  }, [mudarTour]);
  /** O "Tour desta tela" na Fila e na revisão (#436, o "Fazer o tour" de antes): o tour da revisão recomeça na fila, com
      o exemplo de antes fora. O servidor não muda. */
  const refazerTour = useCallback(() => {
    if (colocarExemplo(null)) setChegou((n) => n + 1);
    ir({ t: 'biblioteca' });
    setTour(recomecar());
  }, [ir]);
  const { tourDaTela, abrir: abrirTourDaTela } = useTourDasTelas({ tela, pronto: pronto && !!identidade && !espera, vistosNaEntrada: toursVistos, ocupado: tourDaRevisaoAberto, desocupar: sairDoTourDaRevisao, papel: vistoNoSeletor?.id ?? '', celular: noCelular, daRevisao: refazerTour });
  /** Revisar no exemplo, durante o tour: o editor do exemplo abre. */
  const abrirExemplo = useCallback(() => ir({ t: 'editor', id: ID_DO_EXEMPLO }), [ir]);
  /** Enviado o exemplo, durante o tour: a fila volta e, com a agenda já na tela, o card dele entra nela (a vaga abre). */
  const levarAoTrello = useCallback(() => {
    ir({ t: 'biblioteca' });
    const desde = performance.now();
    const esperar = () => {
      // a fila montou (a agenda, ou o convite de soltar quando ainda não há card); sem ela, desiste em 3 s
      const naTela = document.querySelector('.secao-trello, .convite-compacto, .fila-vazia');
      if (!naTela && performance.now() - desde < 3000) return void requestAnimationFrame(esperar);
      setTimeout(() => exemploNoTrello() && setChegou((n) => n + 1), 350);
    };
    requestAnimationFrame(esperar);
  }, [ir]);
  useEffect(() => {
    const aoVoltar = () => {
      // o link que abre o roteiro (o "Ver o roteiro" da ficha da Pauta) também guarda de onde a pessoa veio (#228)
      origemDoRoteiro.current = origemDaLeitura(origemDoRoteiro.current, { hash: hashDaTela(telaAgora.current), rolagem: window.scrollY, ficha: fichaAberta() }, location.hash);
      setTela(telaDoHash());
      if (hashDesconhecido()) setAviso({ texto: AVISO_DO_HASH, n: Date.now() });
    };
    window.addEventListener('popstate', aoVoltar);
    return () => window.removeEventListener('popstate', aoVoltar);
  }, []);

  /** Lê um arquivo de roteiro e devolve o roteiro pronto para guardar, com o que já dá para saber sozinho. */
  const lerRoteiro = useCallback(
    async (arquivo: File, aoProgredir?: (texto: string) => void): Promise<Roteiro> => {
      // #477: a leitura do arquivo (o .docx, o editor do texto) desce só quando um arquivo chega, fora do pacote inicial
      const [{ interpretar, lerArquivo }, { docDaImportacao, textoDoOriginal }] = await Promise.all([import('./importar'), import('./importar/paraEscrever')]);
      const imp: Importacao = interpretar(await lerArquivo(await arquivo.arrayBuffer(), arquivo.name, aoProgredir));
      // o editor vem da Pauta, pela claquete
      const pauta = await consultarPauta(imp.meta.claquete);
      if (!imp.meta.editor) imp.meta.editor = pauta.editor;
      // quando a claquete bate com a pauta, vale a grafia de lá: "Flor de Sal(Prologo)26/10 Rede"
      if (pauta.claquete) imp.meta.claquete = claquetePadrao(pauta.claquete);
      // quem sobe o arquivo não é o redator: sem redator, o login não entra no lugar dele (a fila sugere um nome)
      const agora = new Date().toISOString();
      // o roteiro é sempre texto corrido; as cores do Word ficam com o significado que o app deduziu
      const roteiro: Roteiro = {
        id: novoId(), meta: { ...imp.meta, layout: 'coluna_unica' }, doc: docDaImportacao(imp),
        revisao: 1, criadoEm: agora, atualizadoEm: agora, origem: imp.bruto.arquivo, criadoPor: pessoa, alteradoPor: pessoa,
      };
      roteiro.meta.revisar = pendencias(exportar(roteiro));
      textosOriginais.set(roteiro.id, textoDoOriginal(imp.bruto));
      return roteiro;
    },
    [identidade], // eslint-disable-line react-hooks/exhaustive-deps
  );

  /** Vários roteiros de uma vez: cada um é lido aqui mesmo, guardado e aparece na fila. */
  const importarParaFila = useCallback(
    async (arquivos: File[]) => {
      ir({ t: 'biblioteca' });
      // a leitura do arquivo (#477) desce enquanto o servidor responde; se falhar, quem mostra o erro é o `lerRoteiro`
      void Promise.all([import('./importar'), import('./importar/paraEscrever')]).catch(() => {});
      // claquete que já está na fila: o arquivo novo é uma versão nova dela, e a ficha pergunta se substitui
      const [naFila] = await Promise.all([claquetesNaFila(), atualizarVocabulario()]);
      const acervos = new Map<string, Promise<ArteDoAcervo[]>>();
      for (const arquivo of arquivos) {
        try {
          const roteiro = await lerRoteiro(arquivo, (detalhe) => setLendo({ nome: arquivo.name, detalhe }));
          const paragrafos = (textosOriginais.get(roteiro.id) ?? []).map((par) => par.map((r) => r.t).join(''));
          await noCaminhoDaFila(roteiro, { arquivo: arquivo.name, paragrafos, naFila, acervos });
          await armazenamento.salvar(roteiro);
          setNovos((n) => [...n, roteiro.id]);
          // o arquivo como veio fica no servidor: é ele que vira o PDF do card
          const guardado = guardarOriginal(roteiro.id, arquivo, textosOriginais.get(roteiro.id)).catch(() => {});
          textosOriginais.delete(roteiro.id);
          // sem pendência, vai direto para o Trello (quando o envio automático está ligado); os marcados para revisar esperam a revisão
          if (ENVIO_AUTOMATICO && temTrello() && !travamTrello(roteiro.meta.revisar).length && !roteiro.meta.substitui && !roteiro.meta.naProducao)
            void guardado.then(() => mandarParaTrello(roteiro)).catch((e) => avisar(`${roteiro.meta.claquete || arquivo.name} não foi para o Trello: ${e instanceof Error ? e.message : e}`)).finally(() => setChegou((n) => n + 1));
        } catch (e) {
          const motivo = (await fraseDoQueNaoChegou(e)) ?? (await import('./importar/paraEscrever').then((m) => m.motivoDaLeitura(e), () => (e instanceof Error ? e.message : String(e))));
          setFalhas((f) => [...f.filter((x) => x.nome !== arquivo.name), { nome: arquivo.name, motivo }]);
        }
        setLendo(null);
        setChegou((n) => n + 1);
        await pausa(260); // uma ficha de cada vez, para dar para acompanhar
      }
    },
    [lerRoteiro], // eslint-disable-line react-hooks/exhaustive-deps
  );

  /**
   * O Enviar da folha de escrita (#194): o roteiro da fila sai do texto da folha com a claquete conferida e passa pelo
   * mesmo caminho do arquivo solto na fila (o editor da pauta, a atração, o redator, a versão nova de uma claquete que já
   * está nela, a produção e o acervo); o servidor grava a foto e põe a cópia do envio na fila (no reenvio, substituindo
   * a anterior e herdando o card); sem pendência que trave, vai sozinho ao Trello quando o envio automático está ligado.
   */
  const enviarDaEscrita = useCallback(
    async (escrito: Roteiro, conferida: ClaqueteConferida, { motivo, liberada, jaEnviado }: { motivo: string; liberada?: boolean; jaEnviado: boolean }): Promise<EnvioFeito> => {
      const naFila = claquetesNaFila(escrito.id);
      await atualizarVocabulario();
      const copia = roteiroDoEnvio(escrito, conferida, novoId());
      Object.assign(copia, { criadoPor: pessoa, alteradoPor: pessoa });
      // o editor vem da Pauta, pela claquete, como no arquivo que chega
      if (!copia.meta.editor) copia.meta.editor = (await consultarPauta(copia.meta.claquete).catch(() => ({ editor: '' }))).editor;
      copia.meta.revisar = pendencias(exportar(copia));
      const paragrafos = (copia.doc.content ?? []).map((p) => textoDoTrecho(p));
      await noCaminhoDaFila(copia, { arquivo: copia.meta.claquete, paragrafos, naFila: await naFila, acervos: new Map(), jaNaProducao: jaEnviado });
      const feito = await enviarOEscrito(escrito.id, { roteiro: { meta: copia.meta, doc: copia.doc }, copia: copia.id, motivo, ...(jaEnviado ? { liberada: !!liberada } : {}) });
      setNovos((n) => [...n, feito.copia.id]);
      setChegou((n) => n + 1);
      const r = feito.copia;
      if (ENVIO_AUTOMATICO && temTrello() && !travamTrello(r.meta.revisar).length && !r.meta.substitui && !r.meta.naProducao && !feito.cardHerdado)
        void mandarParaTrello(r).catch((e) => avisar(`${r.meta.claquete} não foi para o Trello: ${e instanceof Error ? e.message : e}`)).finally(() => setChegou((n) => n + 1));
      return feito;
    },
    [identidade, avisar], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const abrirArquivo = useCallback(
    async (arquivo: File) => {
      try {
        const dados = await arquivo.arrayBuffer();
        if (/\.json$/i.test(arquivo.name)) {
          const roteiro = roteiroDoJson(JSON.parse(new TextDecoder().decode(dados)));
          const novo = { ...roteiro, origem: arquivo.name, publico: false, meu: true };
          const { id, noHistorico } = await reabrirDoJson(novo, () => ({ ...novo, id: novoId(), criadoPor: pessoa, alteradoPor: pessoa }));
          if (noHistorico) avisar('O roteiro já tem uma versão nova: o texto do arquivo ficou no histórico dele.');
          ir({ t: 'editor', id });
          return;
        }
        await importarParaFila([arquivo]);
      } catch (e) {
        avisar(e instanceof SyntaxError ? 'Não consegui ler esse .json.' : e instanceof Error ? e.message : 'Não consegui ler esse arquivo.');
      }
    },
    [avisar, ir, identidade, importarParaFila], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const criar = useCallback(
    async (base?: Partial<Roteiro>) => {
      const agora = new Date().toISOString();
      const meta = base?.meta ?? { ...metaVazia(), redator: identidade?.nome ?? lerLocal('roteirista.redator') };
      const roteiro: Roteiro = {
        id: novoId(), meta, doc: base?.doc ?? docVazio(meta.layout), revisao: 1, criadoEm: agora, atualizadoEm: agora, origem: base?.origem,
        criadoPor: pessoa, alteradoPor: pessoa,
      };
      await armazenamento.salvar(roteiro);
      ir({ t: 'editor', id: roteiro.id });
    },
    [ir, identidade], // eslint-disable-line react-hooks/exhaustive-deps
  );

  /** Folha para colar do Word: a claquete vem primeiro, porque é dela que saem editor, praça, data e atração. */
  const colarComClaquete = useCallback(
    async (claquete: string) => {
      await atualizarVocabulario();
      const pauta = await consultarPauta(claquete).catch(() => ({ editor: '', claquete: '' }));
      const programa = acharPrograma(claquete);
      const meta = {
        ...metaVazia(),
        claquete: claquetePadrao(pauta.claquete || claquete),
        editor: pauta.editor,
        praca: reconhecerPraca(claquete),
        dataExibicao: dataDaClaquete(claquete),
        programa: programa?.nome ?? '',
        tipoPrograma: programa?.tipo ?? 'outro',
        redator: identidade?.nome ?? lerLocal('roteirista.redator'),
      };
      await criar({ meta });
    },
    [criar, identidade], // eslint-disable-line react-hooks/exhaustive-deps
  );

  /** Arquivos soltos na janela ou escolhidos no seletor: o mesmo caminho. */
  const receberArquivos = useCallback(
    (arquivos: File[]) => {
      // um .json exportado daqui reabre o roteiro; o resto entra na fila, todos de uma vez
      if (arquivos.length === 1 && /\.json$/i.test(arquivos[0].name)) void abrirArquivo(arquivos[0]);
      else if (arquivos.length) void importarParaFila(arquivos.filter((a) => !/\.json$/i.test(a.name)));
    },
    [abrirArquivo, importarParaFila],
  );

  // soltar um arquivo em qualquer lugar da janela
  useEffect(() => {
    const temArquivo = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');
    // a tela com uma área própria de soltar (o CSV na ficha da atração) desliga o soltar da janela: lá, o arquivo é dela
    const zonaPropria = () => !!document.querySelector('[data-soltar-aqui]');
    // quem não revisa roteiros (#203; o Convidado com OK) não sobe nada: o soltar fica com o navegador
    const entrar = (e: DragEvent) => {
      if (!temArquivo(e) || zonaPropria() || !pode('revisar')) return;
      arrasto.current++;
      setSoltando(true);
    };
    const sair = () => {
      arrasto.current = Math.max(0, arrasto.current - 1);
      if (!arrasto.current) setSoltando(false);
    };
    const sobre = (e: DragEvent) => temArquivo(e) && e.preventDefault();
    const soltar = (e: DragEvent) => {
      if (!temArquivo(e) || !pode('revisar')) return;
      arrasto.current = 0;
      setSoltando(false);
      // a folha de quem escreve cuida do arquivo solto nela (e de o navegador não abri-lo): o vídeo vai para os Arquivos
      // do roteiro (19/12/2026); antes, este soltar chegava primeiro e mandava o vídeo para a fila. O começar de fora da
      // lista de Roteiros também: com o preventDefault daqui, ele tomava o .docx solto por já tratado e não começava nada
      if (document.querySelector('main.escrita [data-soltar-aqui], [data-soltar-na-janela]')) return;
      e.preventDefault();
      if (zonaPropria()) return;
      receberArquivos([...(e.dataTransfer?.files ?? [])]);
    };
    window.addEventListener('dragenter', entrar);
    window.addEventListener('dragleave', sair);
    window.addEventListener('dragover', sobre);
    window.addEventListener('drop', soltar);
    return () => {
      window.removeEventListener('dragenter', entrar);
      window.removeEventListener('dragleave', sair);
      window.removeEventListener('dragover', sobre);
      window.removeEventListener('drop', soltar);
    };
  }, [receberArquivos]);

  // #477: com a primeira tela de pé, as telas sob demanda mais abertas descem quando o navegador fica ocioso
  useAdiantarNoOcio(pronto && !demo && !entrar && !espera);

  if (!pronto) return <div className="pagina" />;
  // a senha conferiu: recomeça do zero, já com a sessão (o mais simples e o que garante tudo lido como admin)
  if (demo) return <TelaDeEspera demo={demo} aoLiberar={() => location.reload()} />;
  if (entrar) return <TelaDeEspera entrar aoLiberar={() => location.reload()} />;
  // o Convidado sem o OK (#203) vê só a espera; quando o acesso chega, a sessão recomeça com o papel novo
  if (espera && identidade)
    return (
      <TelaDeEspera
        nome={identidade.nome}
        email={identidade.email}
        aoLiberar={() =>
          void iniciarSessao().then((s) => {
            setIdentidade(s.identidade);
            setAreas(s.areas);
            setEspera(!!s.espera);
            setSessao((n) => n + 1);
          })
        }
      />
    );

  // a entrada "Montar a pauta" (#123), na cabeça da Pauta (#286), só para a coordenação
  const descarteDaLista = { fora: descarte.fora, descartar: descarte.descartar, apaga: pode('apagar') };
  // o Montar a pauta no dia certo: na cabeça da Pauta (#286, o dia do rascunho, #589) e no Hoje do Produtor da edição
  // (#275: o Escalar de hoje, o Montar de amanhã); o dia '' é amanhã
  const montarNoDia = noMontar().entra ? (dia: string) => ir({ t: 'montar', dia }) : undefined;
  // o seletor ao lado do logo, só para o Administrador (#276): escolher um papel leva ao Hoje com a visão dele
  const seletorDeArea = (
    <SeletorDeArea
      papeis={papeisDoSeletor}
      atual={vistoNoSeletor}
      trocar={(p) => {
        escolherVerComo(p?.id ?? null);
        redesenharOVerComo((n) => n + 1);
        window.scrollTo(0, 0);
      }}
    />
  );
  const irParaOHoje = () => ir({ t: 'hoje' });
  /** A linha do logo da Designer (#159): o logo, o seletor de área, os caminhos e o perfil, nos mesmos lugares, para nada
      pular ao trocar de tela; os caminhos todos e sempre no mesmo lugar, com o da tela em que a pessoa está aberto (#168). */
  const topoDaDesigner = (atual?: IdDoCaminho, dentro = false) => (
    <>
    <header className="barra-topo">
      <MarcaDoTopo hoje={irParaOHoje} />
      {seletorDeArea}
      <CaminhosDoTopo
        atual={atual}
        dentro={dentro}
        hoje={irParaOHoje}
        agenda={() => irParaArea('designer')}
        producoes={() => ir({ t: 'producoes' })}
        campanhas={() => ir({ t: 'campanhas' })}
        filmes={temFilmes() ? () => ir({ t: 'filmes' }) : undefined}
        roteiros={() => ir({ t: 'roteiros' })}
        pauta={() => ir({ t: 'pauta', ...entradaDaPauta() })}
      />
      <span className="espaco" />
      <LupaDoTopo />
      <Perfil identidade={identidade} definirPerfil={definirPerfil} configuracao={(pagina) => ir({ t: 'configuracao', pagina })} />
    </header>
    <RoteiroDaDemonstracao />
    </>
  );

  /** A linha do logo do Redator e do Editor: o caminho "Roteiros" (#189) é a própria área; no Editor (#236), antes dela,
      as Produções da edição. */
  const topoDaArea = (area: AreaDosRoteiros, atual?: IdDoCaminho, dentro = false) => (
    <>
    <header className="barra-topo">
      <MarcaDoTopo hoje={irParaOHoje} />
      {seletorDeArea}
      <CaminhosDoTopo atual={atual} dentro={dentro} hoje={irParaOHoje} producoes={area === 'editor' ? () => ir({ t: 'producoes', edicao: true }) : undefined} producoesEm="#/editor/producoes" roteiros={area === 'editor' && ehDemonstracao() ? undefined : () => ir({ t: 'area', area })} roteirosEm={`#/${area}`} pauta={() => ir({ t: 'pauta', ...entradaDaPauta() })} />
      <span className="espaco" />
      <LupaDoTopo />
      <Perfil identidade={identidade} definirPerfil={definirPerfil} filmes={temFilmes() ? () => ir({ t: 'filmes' }) : undefined} configuracao={(pagina) => ir({ t: 'configuracao', pagina })} />
    </header>
    <RoteiroDaDemonstracao />
    </>
  );

  /** A barra do topo da pessoa (#587): a da área do papel, em todas as telas, com o caminho da tela aberto quando ele
      está nela (`caminhoNaBarra`). `daArea`: a área da lista que a tela mostra (os Roteiros e as Produções). */
  const topoDoPapel = (tela?: IdDoCaminho, { dentro = false, daArea }: { dentro?: boolean; daArea?: Area } = {}) => {
    const c = caminhoNaBarra(areaDoPapel, tela, daArea);
    return ehAreaDosRoteiros(areaDoPapel) ? topoDaArea(areaDoPapel, c.atual, dentro || c.dentro) : topoDaDesigner(c.atual, dentro || c.dentro);
  };
  /** A barra do topo das telas fora dos caminhos (a Configuração e as Pendências, #209), com a lupa no lugar de todas. */
  const topoComum = () => topoDoPapel();
  /** A barra do topo da tela em que a pessoa está, com o caminho dela marcado: a que fica quando a tela cai (#266). */
  const topoDoHoje = () => topoDoPapel('hoje');
  /** A barra do topo da revisão do roteiro (#331): a de todas as telas, com o caminho da tela de onde a pessoa abriu o
      roteiro aberto (#345: Produções, Roteiros, Hoje…, a mesma do voltar), com o clique que volta a ela; sem origem, na
      Designer, a Fila (a revisão mora nela, como o Montar na Pauta), e nas outras áreas, Roteiros. */
  const topoDaRevisao = () => {
    const daVolta = origemNaTela ? caminhoDaVolta(origemNaTela.hash) : null;
    if (!ehAreaDosRoteiros(areaDoPapel)) return topoDoPapel(daVolta ?? 'agenda', { dentro: true });
    return topoDoPapel(daVolta === 'hoje' || daVolta === 'producoes' || daVolta === 'pauta' ? daVolta : 'roteiros', { dentro: true });
  };
  const topoDasProducoes = (edicao: boolean) => topoDoPapel('producoes', { daArea: edicao ? 'editor' : 'designer' });
  /** Os Roteiros (#189): a lista da Designer (#/roteiros), a folha de escrita e o envio dela (o caminho de onde a pessoa veio; sem origem,
      a Pauta). */
  const topoDoEnvio = () => {
    const daVolta = origemNaTela ? caminhoDaVolta(origemNaTela.hash) : null;
    // de Campanhas ou da Fila, a regra é a da revisão: fora da área delas, acende Roteiros
    if (daVolta === 'campanhas' || daVolta === 'agenda') return topoDaRevisao();
    return daVolta && daVolta !== 'pauta' ? topoDoPapel(daVolta, { dentro: true }) : topoDoPapel('pauta');
  };
  const topoDosRoteiros = (t: { t: 'roteiros' | 'etapa'; id?: string; envio?: boolean }) => (t.t === 'roteiros' && t.envio ? topoDoEnvio() : t.id || t.t === 'etapa' ? topoDoPapel('roteiros', { dentro: true }) : topoDoPapel('roteiros', { daArea: 'designer' }));
  const topoDaTela = () =>
    tela.t === 'hoje' ? topoDoHoje()
    : tela.t === 'producoes' ? topoDasProducoes(!!tela.edicao)
    : tela.t === 'area' ? (tela.roteiro ? topoDaRevisao() : topoDoPapel('roteiros', { daArea: tela.area }))
    : tela.t === 'roteiros' || tela.t === 'etapa' ? topoDosRoteiros(tela)
    : tela.t === 'campanhas' || tela.t === 'filmes' || tela.t === 'pauta' ? topoDoPapel(tela.t)
    // o Montar mora na Pauta (#286): a Pauta aberta, com o clique que volta a ela
    : tela.t === 'montar' ? topoDoPapel('pauta', { dentro: true })
    : tela.t === 'editor' ? topoDaRevisao()
    : topoComum();

  return (
    <ProvedorDaBuscaDaTela>
      <TourDestaTela.Provider value={abrirTourDaTela}>
      {/* #266: um dado inesperado derruba só a tela, não o app inteiro: a barra do topo e o aviso ficam no lugar */}
      <ProtecaoDaTela key={vistoNoSeletor?.id ?? 'eu'} chave={hashDaTela(tela)} topo={topoDaTela()}>
      {tela.t === 'hoje' && <Hoje topo={topoDoHoje()} volta={volta} roteiros={roteirosDoHoje} montar={montarNoDia} irDoBlocoPendencias={ir} producoes={(filtros) => ir({ t: 'producoes', filtros })} />}
      {(tela.t === 'biblioteca' || tela.t === 'comparar') && <Biblioteca hoje={irParaOHoje} key={`${sessao}-${buscaNaFila?.n ?? 0}${tela.t === 'biblioteca' && tela.banco ? `-${JSON.stringify(tela.banco)}` : ''}`} banco={tela.t === 'biblioteca' ? tela.banco : undefined} buscaInicial={buscaNaFila?.termo} aoFundo={tela.t === 'comparar'} novos={novos} falhas={falhas} chegou={chegou} lendo={lendo} tirarFalha={(nome) => setFalhas((f) => f.filter((x) => x.nome !== nome))} abrir={abrirDaFila} mandou={mandados.oferecer} comparar={(id) => ir({ t: 'comparar', id })} abrirArquivo={abrirArquivo} receberArquivos={receberArquivos} criar={(claquete) => void colarComClaquete(claquete)} cadastrarAtracao={(inicio) => ir({ t: 'biblioteca', banco: inicio })} filmes={() => ir({ t: 'filmes' })} configuracao={(pagina) => ir({ t: 'configuracao', pagina })} pauta={() => ir({ t: 'pauta', ...entradaDaPauta() })} producoes={() => ir({ t: 'producoes' })} campanhas={() => ir({ t: 'campanhas' })} roteiros={() => ir({ t: 'roteiros' })} avisar={avisar} identidade={identidade} definirPerfil={definirPerfil} seletorDeArea={seletorDeArea} />}
      {tela.t === 'area' && (
        <MeusRoteiros
          key={tela.area}
          area={tela.area}
          aberto={tela.roteiro}
          abrir={(roteiro) => ir({ t: 'area', area: tela.area, roteiro })}
          // o roteiro aberto é a mesma tela da revisão (#248), com as permissões de quem olha
          roteiro={(id) => <TelaEditor key={id} topo={topoDaRevisao()} id={id} voltar={() => voltarDaLeitura({ t: 'area', area: tela.area })} rotuloDoVoltar={rotuloDaLeitura} abrir={(r) => ir({ t: 'area', area: tela.area, roteiro: r })} comparar={(r) => ir({ t: 'comparar', id: r })} avisar={avisar} pessoa={pessoa} cadastrarAtracao={temCadastros() ? (claquete, nova) => ir({ t: 'biblioteca', banco: { claquete, ...nova } }) : undefined} buscarNaFila={buscarNaFila} />}
          admin={leRoteirosDeTodos()}
          // o Redator é "Roteiros" (#189): a busca, o Novo roteiro e as abas
          escrita={tela.area === 'redator' ? { abrir: abrirEscrito, comecar: comecarNovo } : undefined}
          descarte={descarteDaLista}
          topo={topoDoPapel('roteiros', { daArea: tela.area })}
        />
      )}
      {tela.t === 'etapa' && (
        <TelaDaEtapa key={tela.id ?? `novo-${tela.outro ?? ''}`} id={tela.id} outro={!!tela.outro} textoDe={tela.texto} abrirOTexto={abrirOTexto} topo={topoDosRoteiros(tela)} pessoa={pessoa} voltar={voltarDaEtapa} rotuloDoVoltar={folhaDoHoje.current ? 'Hoje' : 'Roteiros'} seguiu={seguirDaEtapa} avisar={avisar} />
      )}
      {tela.t === 'roteiros' && !tela.id && (
        <MeusRoteiros
          key="roteiros"
          area="redator"
          abrir={(roteiro) => ir({ t: 'area', area: 'redator', roteiro })}
          admin={leRoteirosDeTodos()}
          escrita={{ abrir: abrirEscrito, comecar: comecarNovo, aba: areasAgora.includes('redator') || pode('escrever') ? 'meus' : 'todos' }}
          descarte={descarteDaLista}
          topo={topoDosRoteiros(tela)}
        />
      )}
      {tela.t === 'roteiros' && tela.id && tela.envio && (
        <TelaDeEscrita key={`${tela.id}-envio`} id={tela.id} envio voltar={() => voltarDaLeitura(listaDaFolha === 'redator' ? { t: 'area', area: 'redator' } : { t: 'roteiros' })} rotuloDoVoltar={rotuloDaLeitura} abrirOEscrito={abrirEscrito} abrirNaRevisao={abrirNaRevisao} avisar={avisar} pessoa={pessoa} topo={topoDosRoteiros(tela)} />
      )}
      {tela.t === 'roteiros' && tela.id && !tela.envio && (
        <TelaDeEscrita key={tela.id} id={tela.id} abrirOTexto={abrirOTexto} voltar={etapaDaFolha.current === tela.id ? () => ir({ t: 'etapa', id: tela.id }) : voltarAosRoteiros} rotuloDoVoltar={etapaDaFolha.current === tela.id ? 'Claquete' : folhaDoHoje.current ? 'Hoje' : undefined} mandou={mandados.oferecer} decidiu={folhaDoHoje.current || listaDosRoteiros.current ? voltarAosRoteiros : undefined} descartar={{ pedir: descarte.descartar, apaga: pode('apagar') }} enviar={enviarDaEscrita} abrirNaRevisao={abrirNaRevisao} avisar={avisar} pessoa={pessoa} topo={topoDosRoteiros(tela)} />
      )}
      {tela.t === 'producoes' && (
        <Producoes key={tela.edicao ? 'edicao' : 'arte'} edicao={!!tela.edicao} volta={volta} filtros={tela.filtros} topo={topoDasProducoes(!!tela.edicao)} />
      )}
      {tela.t === 'campanhas' && !tela.id && <ListaDasCampanhas topo={topoDoPapel('campanhas')} abrir={(id) => ir({ t: 'campanhas', id })} />}
      {tela.t === 'campanhas' && tela.id && <PaginaDaCampanha key={tela.id} id={tela.id} topo={topoDoPapel('campanhas')} voltar={() => ir({ t: 'campanhas' })} />}
      {semLogin && (
        <div className="faixa-sem-login" role="alert">
          O servidor não reconheceu o seu login: os roteiros estão ficando só neste navegador. Veja <a href="/api/diagnostico" target="_blank" rel="noreferrer">o diagnóstico</a>.
        </div>
      )}
      {tela.t === 'editor' && <TelaEditor key={tela.id} topo={topoDaRevisao()} id={tela.id} voltar={() => voltarDaLeitura({ t: 'biblioteca' })} rotuloDoVoltar={origemNaTela ? rotuloDaLeitura : 'Fila'} depoisDoEnvio={depoisDoEnvio(origemNaTela)} recorte={origemNaTela?.recorte ?? null} mandou={mandados.oferecer} abrir={(id) => ir({ t: 'editor', id })} comparar={(id) => ir({ t: 'comparar', id })} avisar={avisar} pessoa={pessoa} cadastrarAtracao={temCadastros() ? (claquete, nova) => ir({ t: 'biblioteca', banco: { claquete, ...nova } }) : undefined} buscarNaFila={buscarNaFila} abrirNaEscrita={levarAEscrita} />}
      {/* #477: as telas sob demanda trazem a espera delas (telasSobDemanda.tsx); o Comparar abre por cima da Fila, que
          fica no fundo enquanto ele chega */}
      {tela.t === 'comparar' && (
        <Comparar key={tela.id} id={tela.id} voltar={() => ir({ t: 'biblioteca' })} revisar={(id) => ir({ t: 'editor', id })} avisar={avisar} buscar={buscarNaFila} />
      )}
      {ondeEsta && tour && tour.fase !== 'fora' && <TourDaRevisao tour={tour} mudar={mudarTour} trazerExemplo={trazerExemplo} abrirExemplo={abrirExemplo} levarAoTrello={levarAoTrello} />}
      {tourDaTela}
      {tela.t === 'filmes' && !filmesFechados && <Filmes key={tela.id ?? 'lista'} aberta={tela.id} abrir={(id) => ir({ t: 'filmes', id })} voltar={() => ir({ t: 'biblioteca' })} avisar={avisar} topo={topoDoPapel('filmes')} />}
      {/* as Pendências moram na casca da Configuração: a mesma peça nas duas, e a coluna não remonta */}
      {(naConfiguracao || (tela.t === 'pendencias' && !pendenciasFechadas)) && <Configuracao email={identidade?.email ?? ''} topo={topoComum()} abrirOBanco={() => ir({ t: 'biblioteca', banco: {} })} pagina={naConfiguracao ? tela.pagina as IdDaPagina | 'historico' | 'portainer' | 'andamento' | 'grafia' | undefined : undefined} irPara={(pagina) => ir({ t: 'configuracao', pagina })} historico={() => ir({ t: 'configuracao', pagina: 'historico' })} portainer={() => ir({ t: 'configuracao', pagina: 'portainer' })} andamento={() => ir({ t: 'configuracao', pagina: 'andamento' })} grafia={() => ir({ t: 'configuracao', pagina: 'grafia' })} pendencias={vejoAsPendencias ? () => ir({ t: 'pendencias' }) : undefined} avisar={avisar} nasPendencias={tela.t === 'pendencias' ? (contou) => <Pendencias aba={tela.aba} mudarAba={(aba) => ir({ t: 'pendencias', aba })} contou={contou} /> : undefined} />}
      {tela.t === 'montar' && noMontar().entra && <MontarPauta topo={topoDoPapel('pauta', { dentro: true })} dia={tela.dia} pessoa={pessoa} irPara={(dia) => ir({ t: 'montar', dia })} voltar={() => ir({ t: 'pauta', ...entradaDaPauta() })} />}
      {tela.t === 'pauta' && <Pauta semana={tela.semana} dia={tela.dia} volta={volta ?? undefined} irPara={(e) => ir({ t: 'pauta', ...e })} voltar={() => ir({ t: 'biblioteca' })} montar={montarNoDia} topo={topoDoPapel('pauta')} />}
      {tela.t === 'vitrine' && pronto && vitrineAberta && <Vitrine topo={topoComum()} peca={tela.peca} />}
      {/* #628: os atalhos por último, para o "?" do canto ser o último do Tab */}
      {/* #434: o Hoje e a lista dos Roteiros têm o "?" para reabrir o tour da tela */}
      {tela.t === 'hoje' && <Atalhos tela="hoje" />}
      {((tela.t === 'roteiros' && !tela.id) || (tela.t === 'area' && tela.area === 'redator' && !tela.roteiro)) && <Atalhos tela="roteiros" />}
      {/* #266: as Produções têm o painel de atalhos delas; o Comparar põe o dele dentro do diálogo (#638) */}
      {tela.t === 'producoes' && <Atalhos tela="producoes" />}
      {tela.t === 'campanhas' && <Atalhos tela="campanhas" />}
      {tela.t === 'pendencias' && !pendenciasFechadas && <Atalhos tela="pendencias" />}
      {tela.t !== 'hoje' && tela.t !== 'vitrine' && tela.t !== 'area' && tela.t !== 'producoes' && tela.t !== 'campanhas' && tela.t !== 'roteiros' && tela.t !== 'etapa' && tela.t !== 'pendencias' && tela.t !== 'comparar' && <Atalhos tela={tela.t === 'biblioteca' ? 'fila' : tela.t === 'editor' ? 'revisao' : tela.t} />}
      </ProtecaoDaTela>
      </TourDestaTela.Provider>

      <DesenhosDeCursor />
      {recomecou !== null && <AvisoDeQueRecomecou por={recomecou} />}
      {soltando && <AvisoDeSoltar texto="Quantos roteiros quiser: .docx, .rtf ou .pdf" />}
      {/* a passagem da etapa da claquete para a folha (rodada 8): a folha já está aberta por baixo */}
      {veu && <VeuDaTroca key="veu" etapa={veu.etapa} fim={() => setVeu(null)} />}
      <div className="avisos" role="status" aria-live="polite">
        <CaixinhaDoDesfazer caixinha={descarte.caixinha} />
        {/* #297: o apagar do card aberto, que continua depois que o card fecha */}
        <CaixinhaDoApagar />
        {(sobraram || teveCaixinha.current) && (
          <CaixinhaDoDesfazer
            caixinhas={[
              ...(sobraram ?? []).map(({ id, claquete, texto }) => ({
                id,
                texto: <>{claquete || 'O roteiro'} foi apagado antes de receber o que você escreveu sem conexão.</>,
                copiar: texto,
                prazo: Infinity,
                fechar: () => setSobraram((l) => l!.filter((x) => x.id !== id)),
              })),
              ...pautaPorGravar,
              ...mandados.caixinhas,
            ]}
          />
        )}
        {aviso && (
          <div className="aviso" key={aviso.n}>
            {aviso.texto}
          </div>
        )}
      </div>
    </ProvedorDaBuscaDaTela>
  );
}
