/* Modelo de dados do roteiro. O corpo é um documento ProseMirror (JSON);
   tudo o que sai para outros departamentos é derivado dele em `exportar.ts`. */

import type { AprovacaoDoRoteiro } from './aprovacao.ts';

export const SCHEMA_VERSION = '1.0';

export type Layout = 'coluna_unica' | 'ilustracao_audio' | 'instrucoes_texto';
export type TipoPrograma = 'novela' | 'ao_vivo' | 'esporte' | 'auditorio' | 'outro';
export type Status = 'rascunho' | 'revisao' | 'aprovado' | 'em_producao' | 'finalizado';

/** '' = ainda sem tipo: o app nunca sugere, quem escolhe é a pessoa. */
export type SubtipoArte = '' | 'rodape' | 'cartao' | 'lettering' | 'vinheta' | 'assinatura' | 'logo' | 'passagem' | 'foto' | 'moldura' | 'chroma' | 'confronto';
export type TipoEtiqueta = 'edicao' | 'locutor' | 'sonoplastia' | 'cortavel' | 'producao' | 'comentario';

/** Os tipos de arte: o nome que aparece no app e a sigla do acervo (campo tipo da ARTES_acervo). A nomenclatura
    vai ser padronizada na empresa: quando vier, muda aqui (e nas opções do campo no Teable).
    `dica`: o que é o tipo, numa frase, na dica da escolha (P33 do teste de uso, 20/12/2026). Fica vazia até a equipe de
    arte escrever: o app não inventa (Jean, 20/12). */
export const SUBTIPOS_ARTE: { id: Exclude<SubtipoArte, ''>; nome: string; curto: string; sigla: string; dica?: string }[] = [
  { id: 'rodape', nome: 'Rodapé', curto: 'Rodapé', sigla: 'RDP' },
  { id: 'cartao', nome: 'Cartão', curto: 'Cartão', sigla: 'CRT' },
  { id: 'lettering', nome: 'Lettering com alpha', curto: 'Lettering alpha', sigla: 'LETT' },
  { id: 'vinheta', nome: 'Vinheta', curto: 'Vinheta', sigla: 'VNH' },
  { id: 'assinatura', nome: 'Assinatura', curto: 'Assinatura', sigla: 'ASSINA' },
  { id: 'logo', nome: 'Logo Globo', curto: 'Logo Globo', sigla: 'LOGO GLOBO' },
  { id: 'passagem', nome: 'Passagem', curto: 'Passagem', sigla: 'PASSAGEM' },
  { id: 'foto', nome: 'Foto', curto: 'Foto', sigla: 'FOTO' },
  { id: 'moldura', nome: 'Moldura', curto: 'Moldura', sigla: 'MOLDURA' },
  { id: 'chroma', nome: 'Chroma', curto: 'Chroma', sigla: 'CHROMA' },
  { id: 'confronto', nome: 'Confronto', curto: 'Confronto', sigla: 'CONFRONTO' },
];

/** Os tipos que trazem nome real, com o nome neutro que vale só na instância de demonstração (#436). */
const NEUTROS: Partial<Record<Exclude<SubtipoArte, ''>, { nome: string; curto: string; sigla: string }>> = {
  logo: { nome: 'Logo da emissora', curto: 'Logo da emissora', sigla: 'LOGO' },
};
const SUBTIPOS_NEUTROS = SUBTIPOS_ARTE.map((s) => ({ ...s, ...NEUTROS[s.id] }));
let neutros = false;
/** Liga (ou desliga) os nomes neutros dos tipos de arte: só a instância de demonstração liga (#436, ADR 0013). */
export const usarNomesNeutros = (ligado: boolean) => void (neutros = ligado);
/** Os tipos de arte como aparecem nesta instância: os de sempre ou, na demonstração, sem nenhum nome real. É por aqui
    que toda tela lê o nome, o nome curto e a sigla. */
export const subtiposDeArte = (): typeof SUBTIPOS_ARTE => (neutros ? SUBTIPOS_NEUTROS : SUBTIPOS_ARTE);

/** A sigla do acervo de um tipo (vazia sem tipo). */
export const siglaDoTipo = (s: unknown) => subtiposDeArte().find((x) => x.id === s)?.sigla ?? '';
/** O nome no app de uma sigla do acervo (ou a própria sigla, se não for nenhuma das conhecidas). */
export const nomeDaSigla = (sigla: string) => subtiposDeArte().find((x) => x.sigla === sigla)?.nome ?? sigla;

/** Um tipo só, como os roteiros antigos guardavam; o que não existe mais volta a ficar sem tipo. */
const umTipo = (s: unknown): SubtipoArte => (s === 'tela_cheia' ? 'cartao' : SUBTIPOS_ARTE.some((x) => x.id === s) ? (s as SubtipoArte) : '');

/** Os tipos de uma arte: uma arte pode ter mais de um (foto com lettering, serviço em rodapé e cartão).
    Guardados juntos no atributo da marca, separados por vírgula; na ordem da lista de tipos. */
export const tiposDaArte = (s: unknown): Exclude<SubtipoArte, ''>[] => {
  const lista = (Array.isArray(s) ? s : String(s ?? '').split(',')).map((x) => umTipo(String(x).trim())).filter(Boolean) as Exclude<SubtipoArte, ''>[];
  return SUBTIPOS_ARTE.map((x) => x.id).filter((id) => lista.includes(id));
};
/** Para guardar na marca: os tipos separados por vírgula ('' sem tipo). */
export const juntarTipos = (tipos: string[]) => tiposDaArte(tipos).join(',');
/** O primeiro tipo (para o que só mostra um: miniatura, ordem). */
export const normalizarSubtipo = (s: unknown): SubtipoArte => tiposDaArte(s)[0] ?? '';
/** Os nomes dos tipos juntos ("Foto + Lettering com alpha"); sem tipo, "Sem tipo". */
export const nomesDosTipos = (s: unknown) => tiposDaArte(s).map((t) => nomeSubtipo(t)).join(' + ') || 'Sem tipo';

export const ETIQUETAS: { id: TipoEtiqueta; nome: string; rotulo: string; atalho: string }[] = [
  { id: 'edicao', nome: 'Orientação para a edição', rotulo: 'edição', atalho: 'Mod-Shift-1' },
  { id: 'locutor', nome: 'Orientação para o locutor', rotulo: 'locutor', atalho: 'Mod-Shift-2' },
  { id: 'sonoplastia', nome: 'Sonoplastia', rotulo: 'sonoplastia', atalho: 'Mod-Shift-3' },
  { id: 'cortavel', nome: 'Pode cortar', rotulo: 'cortável', atalho: 'Mod-Shift-4' },
  { id: 'producao', nome: 'Nota de produção', rotulo: 'produção', atalho: 'Mod-Shift-5' },
  { id: 'comentario', nome: 'Transformar em recado', rotulo: 'recado', atalho: 'Mod-Shift-m' },
];

export const nomeSubtipo = (s: string) => subtiposDeArte().find((x) => x.id === s)?.nome ?? 'Sem tipo';
export const nomeEtiqueta = (t: string) => ETIQUETAS.find((x) => x.id === t)?.rotulo ?? t;

/** O que o navegador leu de um arquivo adicionado aos Arquivos da escrita (19/12/2026). */
export interface DadosDoArquivo {
  nome: string;
  /** em bytes */
  tamanho: number;
  /** o tipo MIME que o navegador deu (vazio no .mxf) */
  tipo?: string;
  /** a data da última mudança, em ms */
  modificado?: number;
  /** em segundos (o vídeo e o som que o navegador abre) */
  duracao?: number;
  largura?: number;
  altura?: number;
  /** a miniatura (um quadro do vídeo ou a imagem, um JPEG pequeno): a referência do anexo no banco do PROMeiro
      (`/api/anexos/<id>/miniatura.jpg`, 21/12/2026). A antiga, em data URL, ainda abre até o servidor trocá-la */
  miniatura?: string;
  /** o arquivo registrado na lista (19/12/2026, Jean: o redator arrasta os arquivos para a tela): o caminho na rede que
      a pessoa disse, e ele fica na lista mesmo sem estar citado no texto. Sem ele, são só os dados de um caminho do
      texto (os adicionados antes, que entravam no texto) */
  caminho?: string;
  /** quando entrou na lista, em ms (a ordem da lista) */
  registradoEm?: number;
}

export interface Meta {
  /** Nome da chamada como vai na claquete: vem do nome do arquivo, com a data em dd/mm. */
  claquete: string;
  titulo: string;
  programa: string;
  /** "Deixar em branco" na atração da claquete da escrita (19/12/2026): a atração fica vazia, sem a lida do título. */
  semAtracao?: boolean;
  tipoPrograma: TipoPrograma;
  /** ISO 8601 (AAAA-MM-DD) ou vazio. No período de duas datas da claquete ("26/12 A 10/1", #342), o começo. */
  dataExibicao: string;
  /** #342: o nome do arquivo tinha números de data, mas nenhuma leitura caiu perto de hoje: a data ficou vazia, para
      quem revisa confirmar. */
  dataAConfirmar?: boolean;
  capitulo: number | null;
  /** Edição do programa quando não é capítulo (ex.: "PGM 23"). */
  edicao: string;
  praca: string;
  redator: string;
  editor: string;
  locutor: string;
  selo: string;
  duracaoAlvoSeg: number | null;
  /** "fechar" = fechar com N''; "max" = no máximo N''. */
  duracaoModo: 'fechar' | 'max';
  layout: Layout;
  status: Status;
  /** Motivos para alguém conferir o roteiro antes de enviar. Vazio = pronto. Recalculado a cada mudança. */
  revisar?: string[];
  /** Veio de PDF digitalizado, lido por OCR: pede conferência até alguém marcar como conferido. */
  lidoPorOcr?: boolean;
  /** Páginas do arquivo que subiu, quando o formato diz. */
  paginasOriginal?: number;
  /** Pendências que alguém conferiu e disse "está certo" (ids de pendência). */
  conferidos?: string[];
  /** Este roteiro é a versão nova de outro que já estava na fila (id do anterior), até alguém decidir. */
  substitui?: string;
  /** A claquete já estava na produção da arte (Teable) quando o roteiro chegou: a fila pergunta se é uma v2. */
  naProducao?: NaProducao;
  /** Respondido "é v2": o envio atualiza este card em vez de criar outro. */
  v2De?: { card: string; url: string; registro?: string | null };
  /** A versão do roteiro (#156), da V2 em diante: a versão nova que substituiu a anterior na fila fica com a dela mais
      um. Ausente, vale a resposta "é v2" (a V2) ou a V1 (versaoDoRoteiro). */
  versao?: number;
  /** A letra da chamada (#166), da B em diante: a chamada já liberada para exibição que volta para ajuste vira a letra
      seguinte. Ausente, é a A (letraDoRoteiro), também nos roteiros de antes. */
  letra?: string;
  /** O roteiro que este substituiu na fila (#166): a letra e a versão dele e a resposta de "Essa chamada já foi
      liberada para exibição?", para corrigir no detalhe do card (corrigirLiberacao). */
  substituiu?: { letra: string; versao: number; liberada: boolean };
  /** Respondido "é outro roteiro": vai como card novo, mesmo com a claquete parecida. */
  outroRoteiro?: boolean;
  /** Artes do roteiro que a atração já tem prontas (acervo do Teable): aviso para quem revisa decidir. */
  jaExistem?: ArteDoAcervo[];
  /** Artes que quem revisa marcou como "já existe" (pela chave): ficam no texto, saem do checklist e não entram no acervo. */
  jaExiste?: string[];
  /** Os arquivos registrados pelos Arquivos da escrita (19/12/2026), pela chave do caminho (`chaveDoTamanho`): o
      caminho na rede e o que o navegador leu do arquivo (o tamanho, o tipo, a data, a duração, a resolução e a
      miniatura). A lista de Arquivos é a soma destes com os caminhos citados no texto (`listaDosArquivos`). */
  arquivos?: Record<string, DadosDoArquivo>;
  /** os trechos marcados na Decupagem (o app de mesa, 19/12): o arquivo, a entrada e a saída em segundos, usar ou não e a
      nota. Vão com o roteiro, para qualquer computador */
  decupagem?: TrechoDaDecupagem[];
  /** Os TCs que tinham como origem um arquivo tirado da lista (19/12/2026): ficam marcados no texto até o arquivo voltar. */
  tcsSemArquivo?: { tc: string; arquivo: string }[];
  /** a origem escolhida para o TC que perdeu o arquivo (19/12/2026): o TC e o nome do arquivo da lista */
  origensDosTcs?: Record<string, string>;
  /** Artes que quem revisa decidiu não produzir (pela chave): ficam no texto, saem do checklist, sem dizer que existem. */
  naoProduzir?: string[];
  /** #372: as artes fora do texto que quem revisa incluiu pelo "+ arte" antes de o card existir (um QR Code, a proposta
      da arte), pelo nome: vão junto quando o card for criado. A que o texto marcar depois vale como a do texto. */
  artesForaDoTexto?: string[];
  /** Artes do acervo (que já viriam riscadas) que quem revisa mandou produzir de novo (↺), pela chave. */
  produzir?: string[];
  /** Complexidade de cada arte a produzir (pela chave): só MÉDIA (2) e ALTA (3) ficam guardadas; a ausência é BAIXA. */
  complexidade?: Record<string, 2 | 3>;
  /** #548: o uso de IA de cada arte (pela chave), de 1 a 4; a ausência é sem IA. */
  usoDeIa?: Record<string, 1 | 2 | 3 | 4>;
  /** Sem redator: os palpites do PROMeiro, do texto do roteiro e das últimas claquetes da atração. O primeiro é o
      que aparece à mão no lugar do "???"; nada é preenchido sem um toque de quem revisa. */
  sugestoesRedator?: SugestaoRedator[];
  /** Os palpites de redator que quem revisa recusou (×): não voltam para este roteiro. */
  redatorRecusado?: string[];
}

/** Um palpite de redator: o nome do cadastro e o motivo curto que aparece embaixo ("assinado no fim"). */
export interface SugestaoRedator {
  nome: string;
  motivo: string;
  fonte: 'texto' | 'historico';
}

export const metaVazia = (): Meta => ({
  claquete: '',
  titulo: '',
  programa: '',
  tipoPrograma: 'outro',
  dataExibicao: '',
  capitulo: null,
  edicao: '',
  praca: '',
  redator: '',
  editor: '',
  locutor: '',
  selo: '',
  duracaoAlvoSeg: null,
  duracaoModo: 'fechar',
  layout: 'coluna_unica',
  status: 'rascunho',
});

/* ---------- Documento (JSON do ProseMirror) ---------- */

export interface MarcaJSON {
  type: string;
  attrs?: Record<string, unknown>;
}
export interface NoJSON {
  type: string;
  attrs?: Record<string, unknown>;
  content?: NoJSON[];
  text?: string;
  marks?: MarcaJSON[];
}

export interface Pessoa {
  nome: string;
  /** Identificador estável de quem escreve; é o que o login da empresa vai fornecer. */
  email: string;
}

export interface Roteiro {
  id: string;
  meta: Meta;
  /** A claquete como a planilha da edição a escreve (#334), quando o servidor acha a linha da pauta pela chave. */
  planilha?: string;
  doc: NoJSON;
  revisao: number;
  criadoEm: string;
  atualizadoEm: string;
  criadoPor?: Pessoa;
  alteradoPor?: Pessoa;
  /** Visível (só leitura) para as outras pessoas. Só existe com servidor. */
  publico?: boolean;
  /** E-mails de quem pode ler, além do dono. Só o dono recebe esta lista. */
  compartilhadoCom?: { email: string; editar: boolean }[];
  /** O servidor está em modo aberto: todos veem e editam todos os roteiros. */
  aberto?: boolean;
  /** O arquivo que subiu, guardado no servidor para baixar de novo. */
  original?: { nome: string; tipo: string; tamanho: number; em: string };
  /** Qual texto o servidor guardava ao abrir (muda quando uma versão nova toma o lugar dele): volta no salvar e na sala. */
  troca?: number;
  /** Outra pessoa é a dona, mas autorizou esta a editar. */
  podeEditar?: boolean;
  /** O documento compartilhado ainda está vazio e cabe a esta sessão preenchê-lo. */
  semear?: boolean;
  /** false quando o roteiro é de outra pessoa (aberto por ser público ou compartilhado). */
  meu?: boolean;
  /** Nome do arquivo de origem, quando importado. */
  origem?: string;
  /** O Roteiro escrito no PROMeiro (#189): o estado dele, guardado pelo servidor ('sendo-escrito' antes do Enviar).
      Ausente no roteiro que chegou de fora. */
  escrito?: 'sendo-escrito' | 'enviado';
  /** O roteiro da fila que saiu do Enviar (#194): o id do Roteiro escrito no PROMeiro de onde veio. */
  escritoDe?: string;
  /** Quem só lê o Roteiro escrito no PROMeiro que nunca teve sala (#194): lê o texto guardado, sem a sala. */
  semSala?: boolean;
  /** A aprovação do Roteiro escrito no PROMeiro (#425); null sendo escrito e nunca mandado. */
  aprovacao?: AprovacaoDoRoteiro | null;
  /** Quem abriu tem a permissão de aprovar roteiro (#425): a faixa da página oferece o Aprovar e o Reprovar. */
  podeAprovar?: boolean;
}

export const novoId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36);

export const docVazio = (layout: Layout): NoJSON =>
  layout === 'coluna_unica'
    ? { type: 'doc', content: [{ type: 'paragraph' }] }
    : {
        type: 'doc',
        content: [
          {
            type: 'linha',
            content: [
              { type: 'celula', content: [{ type: 'paragraph' }] },
              { type: 'celula', content: [{ type: 'paragraph' }] },
            ],
          },
        ],
      };

export const NOMES_COLUNAS: Record<Layout, [string, string] | null> = {
  coluna_unica: null,
  ilustracao_audio: ['Ilustração', 'Áudio'],
  instrucoes_texto: ['Instruções', 'Texto'],
};

export interface ArteDoAcervo {
  arte: string;
  chave: string;
  /** Preenchido no Teable (à mão ou por script); o PROMeiro só mostra. */
  tipo: string;
  /** A claquete em que foi pedida. */
  claquete: string;
  /** #401: quando a produção da claquete foi entregue (ISO), se o Teable sabe. */
  entregue?: string;
  /** #401: desde quando a arte está no acervo (a criação da linha, ISO). */
  noAcervo?: string;
}

export interface NaProducao {
  card: string;
  url: string;
  registro?: string | null;
  claquete: string;
  entrada: string | null;
  status: string[];
  artes: number;
}

/** O que já está na produção da arte, completo, para comparar (não fica guardado no roteiro). */
export interface ProducaoCompleta extends NaProducao {
  listaDeArtes: string[];
  texto: string;
  redator?: string;
  editor?: string;
}

/** Um trecho da Decupagem: de que arquivo (o nome e o caminho), de onde a onde (em segundos), se entra e a nota. */
export interface TrechoDaDecupagem {
  id: string;
  arquivo: string;
  caminho: string;
  ini: number;
  fim: number;
  usar: boolean;
  nota: string;
}
