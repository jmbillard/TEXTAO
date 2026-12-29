import type { CSSProperties } from 'react';
import type { TipoEtiqueta } from '../modelo/tipos';

/* Ícones de traço fino, todos no mesmo desenho da tesoura. */

/**
 * As partes do cadeado, para quem anima cada uma (o cadeado da revisão, `CadeadoDoTexto`) sem redesenhar o ícone: o
 * desenho é um só, no centro do quadro 24 (a tinta, com o traço, vai de 4 a 20 na horizontal e de 2 a 22 na vertical).
 * #290: o cadeado da revisão tinha o próprio desenho, 1,5 unidade à esquerda, e no círculo do botão ele ficava 1 px torto.
 */
export const PARTES_DO_CADEADO = {
  caixa: 'M6 11h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1z',
  arco: 'M8 11V7a4 4 0 0 1 8 0v4',
  // o buraco da chave, no meio da caixa (só no cadeado da revisão, que gira a chave)
  buraco: 'M12 15.1v1.8',
} as const;

/** A folha com a ponta dobrada, a mesma do arquivo: a base dos ícones da textura do papel (#329). */
// a folha do papel (a Textura do perfil e os Pontos): a página lisa, sem a ponta dobrada, que é o `arquivo` (19/12/2026)
const FOLHA = 'M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z';

/** O microfone: o do locutor e o de gravar a mensagem de voz (#529). */
const MICROFONE = 'M12 2.5a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V5.5a3 3 0 0 1 3-3z M5 10.5a7 7 0 0 0 14 0 M12 17.5v4';

const D = {
  arte: 'M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z M6 15h8',
  // a edição: a tira de filme vazada em volta da agulha do playhead
  edicao:
    'M8.5 2.5h7v3L12 8.8 8.5 5.5z M12 8.8v12.7 M9.4 12.5H4A1.5 1.5 0 0 0 2.5 14v5A1.5 1.5 0 0 0 4 20.5h5.4 M14.6 12.5H20a1.5 1.5 0 0 1 1.5 1.5v5a1.5 1.5 0 0 1-1.5 1.5h-5.4 M6.2 12.5v8 M17.8 12.5v8',
  locutor: MICROFONE,
  sonoplastia: 'M9 18V5l12-2v13 M3 18a3 3 0 1 0 6 0a3 3 0 1 0 -6 0 M15 16a3 3 0 1 0 6 0a3 3 0 1 0 -6 0',
  cortavel: 'M3.5 6a3 3 0 1 0 6 0a3 3 0 1 0 -6 0 M3.5 18a3 3 0 1 0 6 0a3 3 0 1 0 -6 0 M20.5 4L8.6 15.9 M15 14.5L20.5 20 M8.6 8.1L12.5 12',
  producao: 'M3 7a2 2 0 0 1 2-2h4l2 3h8a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  comentario: 'M20.5 11.25a8 8 0 0 1-11.6 7.1L3.5 19.25l1-4.6A8 8 0 1 1 20.5 11.25z',
  voltar: 'M15 18l-6-6 6-6',
  // enviar (#468): o avião de papel, como nos apps de mensagem
  enviar: 'M21.5 3l-19 7.5 7.5 3 3 7.5z M21.5 3L10 13.5',
  atencao: 'M12 5v9 M12 19v.01',
  lupa: 'M4 11a7 7 0 1 0 14 0a7 7 0 1 0 -14 0 M16 16l4.5 4.5',
  colar: 'M9 3.5h6v3H9z M15 4.5h3a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V5.5a1 1 0 0 1 1-1h3 M9 11.5h6 M9 15.5h4',
  seta: 'M5 12h14 M13 6l6 6-6 6',
  // o "Mover para…" (#625): a demanda que vai para outro lugar (a lista, o editor, o turno), as duas setas opostas
  mover: 'M4 8h15 M15 4l4 4-4 4 M20 16H5 M9 12l-4 4 4 4',
  // abrir o card completo (#241): as duas setas que alargam, para os cantos
  expandir: 'M14 4h6v6 M20 4l-7 7 M10 20H4v-6 M4 20l7-7',
  // voltar ao resumo (#241): as mesmas setas, para dentro
  recolher: 'M20 4l-6 6 M14 5v5h5 M4 20l6-6 M10 19v-5H5',
  baixo: 'M6 9l6 6 6-6',
  direita: 'M9 6l6 6-6 6',
  // #608: as teclas da dica das confirmações, o Shift e o Enter
  'tecla-shift': 'M12 4l7.5 8.2h-4V19.5h-7V12.2h-4z',
  'tecla-enter': 'M19.5 5.5v6.5a2 2 0 0 1-2 2H5 M9.5 9.5L5 14l4.5 4.5',
  certo: 'M20 6.5L9 17.5l-5-5',
  mais: 'M12 5v14 M5 12h14',
  // #441: o menu "…" do card aberto (os três pontos)
  reticencias: 'M5 12h.01 M12 12h.01 M19 12h.01',
  subir: 'M12 19V6 M6 11l6-6 6 6',
  importar: 'M12 15.5V3.5 M7 8.5l5-5 5 5 M4 15.5v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4',
  baixar: 'M12 4v12 M7 11l5 5 5-5 M4 20h16',
  corrido: 'M6 6h12 M6 12h12 M6 18h8',
  colunas: 'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z M10 4v16',
  // a subpasta do output (#254): a pasta, com a aba
  pasta: 'M3.5 7V18a1 1 0 0 0 1 1h15a1 1 0 0 0 1-1V9a1 1 0 0 0-1-1h-8l-2-2.5h-5a1 1 0 0 0-1 1z',
  arquivo: 'M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z M14 3v5h5',
  copiar: 'M9.5 9h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9.5a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1z M5.5 15H4.5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1',
  imprimir: 'M6 9V3h12v6 M6 18H4a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-2 M6 14h12v7H6z',
  // as exibições de "meus roteiros" (#103): por dia, quadro e por estado
  calendario: 'M4.5 6.25h15v14h-15z M4.5 10.75h15 M8.5 3.75v4 M15.5 3.75v4',
  // a escala da semana do Gantt da campanha (#256): o calendário com as linhas da semana
  semana: 'M4.5 6.25h15v14h-15z M4.5 10.75h15 M8.5 3.75v4 M15.5 3.75v4 M8 14.25h8 M8 17.25h5',
  // os tamanhos do card no Kanban (#440): as três linhas (o compacto), os dois cards (o médio) e o card com a lista
  'tamanho-compacto': 'M4 8h16 M4 12h16 M4 16h16',
  'tamanho-medio': 'M4.5 4.5h15v6h-15z M4.5 13.5h15v6h-15z',
  'tamanho-completo': 'M4.5 3.5h15v17h-15z M8 8h8 M8 11.5h8 M8 15h5',
  // a Fila (#538): o primeiro da fila, a linha inteira, e os que esperam a vez, com o ponto; não lembra o Trello nem o
  // Kanban, e o primeiro sem o ponto a separa da `lista` (o layout Lista das Produções)
  fila: 'M4.5 7h15 M9 12h10.5 M9 17h10.5 M4.5 12h.01 M4.5 17h.01',
  lista: 'M9 6h11 M9 12h11 M9 18h11 M4.5 6h.01 M4.5 12h.01 M4.5 18h.01',
  // o quadro de colunas que não é do Trello (o Kanban, #538): duas colunas, a da esquerda mais comprida; o do Trello é o
  // `LogoDoTrello`
  quadro: 'M5 3.5h14a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V5A1.5 1.5 0 0 1 5 3.5z M8.6 7.6v8.4 M15.4 7.6v4.6',
  // a aba Filmes (#156): a tira de filme, com os furos dos dois lados
  filme: 'M5 3.5h14a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V5A1.5 1.5 0 0 1 5 3.5z M7.5 3.5v17 M16.5 3.5v17 M3.5 8h4 M3.5 12h4 M3.5 16h4 M16.5 8h4 M16.5 12h4 M16.5 16h4',
  // #459: o lápis único do app (o da edição dos caminhos dos cards aprovados): um só desenho para editar, sempre no traço 1,8;
  // o desenho dos protótipos, meia unidade para a direita e para cima, no centro do quadro (#298)
  lapis: 'M4.5 19.5h4L19.5 8.5l-4-4L4.5 15.5z M14 6l4 4',
  // a campanha (#254): o megafone, a boca para a direita e o cabo embaixo
  megafone: 'M3.5 9.7v4a1 1 0 0 0 1 1H7l7.6 4.3a.6.6 0 0 0 .9-.5V4.9a.6.6 0 0 0-.9-.5L7 8.7H4.5a1 1 0 0 0-1 1z M7 14.7l1.2 4.4a.8.8 0 0 0 .8.6h1.2a.8.8 0 0 0 .8-1L10.1 16.4 M19 9.2a3.5 3.5 0 0 1 0 5',
  // as etiquetas do card (#237); a campanha é o megafone (#254)
  etiqueta: 'M3.5 12.6V4.5a1 1 0 0 1 1-1h8.1a1 1 0 0 1 .7.3l7.4 7.4a1 1 0 0 1 0 1.4l-8.1 8.1a1 1 0 0 1-1.4 0l-7.4-7.4a1 1 0 0 1-.3-.7z M8 8h.01',
  // a atração (#220): a TV, o mesmo desenho da aba Atrações dos Cadastros de antes
  atracao: 'M4 8h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z M8.5 4l3.5 4 3.5-4',
  lixo: 'M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13',
  duplicar: 'M8 8h11a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z M4 16V4a1 1 0 0 1 1-1h11',
  fechar: 'M6 6l12 12 M18 6L6 18',
  pessoas: 'M3 19.7a6 6 0 0 1 12 0 M5.5 8.2a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0 M16 4.3a3.5 3.5 0 0 1 0 6.8 M18 14.2a6 6 0 0 1 3 5.5',
  desfazer: 'M9 14L4 9l5-5 M4 9h10.5a5.5 5.5 0 0 1 0 11H11',
  refazer: 'M15 14l5-5-5-5 M20 9H9.5a5.5 5.5 0 0 0 0 11H13',
  // o Andamento do projeto: as barras subindo
  andamento: 'M4 19.5h16 M6 15.5v-3 M11 15.5V8.5 M16 15.5V4.5',
  historico: 'M3 12a9 9 0 1 0 3-6.7L3 8 M3 3v5h5 M12 7v5l3 2',
  cadeado: `${PARTES_DO_CADEADO.caixa} ${PARTES_DO_CADEADO.arco}`,
  olho: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z M9 12a3 3 0 1 0 6 0a3 3 0 1 0 -6 0',
  borracha: 'M20 19.55H9 M4.5 14.05l9-9a2 2 0 0 1 2.8 0l3.2 3.2a2 2 0 0 1 0 2.8L11 19.55H8l-3.5-3.5a1.4 1.4 0 0 1 0-2z',
  // a Configuração: os controles, a alça de arrastar, a padrão e o ligado à mão
  ajustes: 'M4 6h9 M17 6h3 M15 4v4 M4 12h3 M11 12h9 M9 10v4 M4 18h11 M19 18h1 M17 16v4',
  alca: 'M9 6h.01 M15 6h.01 M9 12h.01 M15 12h.01 M9 18h.01 M15 18h.01',
  // a sirene (#247): a luz da viatura, com o brilho; a prioridade no menu do título
  sirene: 'M7 18v-5a5 5 0 0 1 10 0v5 M5 18h14v3H5z M12 2.5v2 M4.6 5.6l1.4 1.4 M19.4 5.6L18 7 M2.5 12.5h2 M19.5 12.5h2 M10 12.5a2 2 0 0 1 2-2',
  estrela: 'M12 3.95l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z',
  // a seção Pessoas (#77): a pessoa da novidade e a chave-mestra
  pessoa: 'M5 20a7 7 0 0 1 14 0 M12 4a4 4 0 1 0 0 8a4 4 0 1 0 0-8',
  // a foto da pessoa que ainda não veio (#233: o balão da pessoa no card aberto)
  camera: 'M4 8h3l2-3h6l2 3h3v11H4z M12 9.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7',
  // o clipe da conversa do card (#526): mandar uma imagem junto do comentário
  // pôr no card um arquivo da conversa (#530): o card e o mais
  // o card sem card no Trello (auditoria, 12/12/2026): o card riscado
  semCard: 'M5 6.5h14a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 16V8A1.5 1.5 0 0 1 5 6.5z M4 4l16 16',
  noCard: 'M3.5 9.25h11a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1z M18.5 3.75v6 M15.5 6.75h6',
  clipe: 'M20.5 11.5l-8.2 8.2a5.3 5.3 0 0 1-7.5-7.5l8.2-8.2a3.5 3.5 0 0 1 5 5l-8.2 8.2a1.8 1.8 0 0 1-2.5-2.5l7.5-7.5',
  // a mensagem de voz (#529): gravar, parar a gravação, tocar e pausar
  microfone: MICROFONE,
  parar: 'M8 7h8a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z',
  tocar: 'M7 5.5v13L17 12z',
  pausa: 'M8.5 5.5v13 M15.5 5.5v13',
  chave: 'M14.5 4a5.5 5.5 0 1 0 0 11a5.5 5.5 0 1 0 0-11 M10.6 13.4L4 20 M7 17l2 2 M5 19l1.5 1.5',
  // os tipos do trecho na escrita (#190): a fala da locução, as aspas da sonora, o pino da locação, o relógio do timecode
  // e as linhas do texto sem tipo
  fala: 'M4 10v4 M8 7v10 M12 4v16 M16 7v10 M20 10v4',
  aspas: 'M6 7.2h4v4c0 2.6-1.6 4.6-4 5.6 M14 7.2h4v4c0 2.6-1.6 4.6-4 5.6',
  // citar no texto (19/12/2026): a seta que entra entre as linhas, até o cursor (o item dos Arquivos que vai para o texto)
  citar: 'M4 6h16 M4 18h16 M14 9v6 M5 12h6 M8.5 9.5l2.5 2.5-2.5 2.5',
  // os tipos de ausência: a casa (folga) e a cruz médica no quadrado arredondado (DM)
  casa: 'M3.5 11L12 3.5l8.5 7.5 M6 9.5V19a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V9.5 M10 20v-5.5h4V20',
  cruzMedica: 'M7.5 3.5h9a4 4 0 0 1 4 4v9a4 4 0 0 1-4 4h-9a4 4 0 0 1-4-4v-9a4 4 0 0 1 4-4z M10.25 7.5h3.5v2.75h2.75v3.5h-2.75v2.75h-3.5v-2.75H7.5v-3.5h2.75z',
  pino: 'M12 21s-7-6.1-7-11a7 7 0 0 1 14 0c0 4.9-7 11-7 11z M12 8a2 2 0 1 0 0 4a2 2 0 1 0 0-4',
  relogio: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0 M12 7v5l3 2',
  // os dois anéis da corrente: o vínculo entre o vídeo e o áudio da mesma linha nas colunas (#460)
  elo: 'M9 17H7a5 5 0 0 1 0-10h2 M15 7h2a5 5 0 0 1 0 10h-2 M8.5 12h7',
  texto: 'M5 6h14 M5 12h14 M5 18h9',
  /** o tracejado da seleção: o "Selecionar tudo" do menu da folha (#460) */
  selecionarTudo: 'M4 7V5a1 1 0 0 1 1-1h2 M10 4h4 M17 4h2a1 1 0 0 1 1 1v2 M20 10v4 M20 17v2a1 1 0 0 1-1 1h-2 M14 20h-4 M7 20H5a1 1 0 0 1-1-1v-2 M4 14v-4',
  // a folha do roteiro (#257): a folha única, comprida, e as páginas A4, uma embaixo da outra
  folha: 'M7 2.5h10a1 1 0 0 1 1 1v17a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-17a1 1 0 0 1 1-1z M9 7h6 M9 10.5h6 M9 14h6 M9 17.5h3',
  paginas: 'M7 2.5h10a1 1 0 0 1 1 1V10a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V3.5a1 1 0 0 1 1-1z M7 13h10a1 1 0 0 1 1 1v6.5a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V14a1 1 0 0 1 1-1z M9 6h6 M9 16.5h6',
  // os ícones dos temas visuais (#265), no seletor do perfil: a pena (Clássico), o brilho (Gradientes), a folha lisa
  // (Careta), o controle de videogame (Retrô 8-bit) e o chip (Cyberpunk); o brilho, centrado no quadro, é também o uso de
  // IA das artes (#301)
  pena: 'M5.5 18.5c4-1 9.5-5 13-13-6 .5-11 4.5-12 11z M5.5 18.5l7-7',
  brilho: 'M10.75 3l1.9 5.1 5.1 1.9-5.1 1.9L10.75 17l-1.9-5.1L3.75 10l5.1-1.9z M17.25 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z',
  quadrado: 'M6 4.5h12a1.5 1.5 0 0 1 1.5 1.5v12a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 18V6A1.5 1.5 0 0 1 6 4.5z M8.5 10h7 M8.5 14h5',
  controle: 'M7 7h10a4 4 0 0 1 4 4v3a3 3 0 0 1-5.4 1.8L14.5 14h-5l-1.1 1.8A3 3 0 0 1 3 14v-3a4 4 0 0 1 4-4z M7.5 9.5v3 M6 11h3 M15.5 10.5h.01 M17.5 12h.01',
  chip: 'M8 5h8l3 3v8l-3 3H8l-3-3V8z M10 10h4v4h-4z M9 2v3 M15 2v3 M9 19v3 M15 19v3 M2 9h3 M2 15h3 M19 9h3 M19 15h3',
  // o Tema do perfil (#329): o sol (Claro), a lua (Escuro) e a tela do computador (Sistema, o que o aparelho diz)
  sol: 'M8 12a4 4 0 1 0 8 0a4 4 0 1 0 -8 0 M12 2.5v2 M12 19.5v2 M2.5 12h2 M19.5 12h2 M5.3 5.3l1.4 1.4 M17.3 17.3l1.4 1.4 M5.3 18.7l1.4-1.4 M17.3 6.7l1.4-1.4',
  lua: 'M20.35 14.15A8.5 8.5 0 1 1 9.85 3.65a6.5 6.5 0 0 0 10.5 10.5z',
  // a linha Atalhos do menu do perfil (#645)
  teclado: 'M4 6h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z M7 10h.01 M10.33 10h.01 M13.67 10h.01 M17 10h.01 M8 14h8',
  tela: 'M4 4.5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-10a1 1 0 0 1 1-1z M9 19.5h6 M12 16.5v3',
  // a Textura do papel do perfil (#329): a folha com os pontos (Com, #460) e a mesma folha lisa (Sem)
  // a mesma caixa do minimapa, ao lado dele na Dock (6,5 a 17,5 por 3 a 21): a página estreita com quatro pontos
  papel: 'M7.5 3h9a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z M9.75 9h.01 M14.25 9h.01 M9.75 15h.01 M14.25 15h.01',
  lisa: FOLHA,
  // #403: a automação do Trello na linha do tempo (o raio) e o agrupar por etapa (o tronco com os galhos)
  raio: 'M13.5 3L5.5 13.5h6L10.5 21l8-10.5h-6L13.5 3z',
  etapas: 'M7 4v16 M7 6h4 M7 12h7 M7 18h10',
  mao: 'M10.3 10.5V5a1.5 1.5 0 0 1 3 0V9.5 M13.3 9V7.5a1.5 1.5 0 0 1 3 0v3 M16.3 9.5a1.5 1.5 0 0 1 3 0v4.5a6.5 6.5 0 0 1-6.5 6.5h-.6a6 6 0 0 1-4.7-2.3L4.9 14.5a1.5 1.5 0 0 1 2.3-1.9L10.3 15',
  // 19/12/2026, ícones com um sentido só (pedido do usuário): a folha Contínua (a folha que continua para baixo, no lugar
  // da folha, que é o roteiro), o Recado (o bilhete de canto dobrado, no lugar do balão, que é comentar), a claquete
  // de cinema (no lugar do filme, que é a tela dos Filmes), a Decupagem (as marcas na linha do tempo, no lugar do
  // relógio, que é o Tempo), e os da Dock do editor: o minimapa (as linhas com a janela), a coluna da direita (o painel),
  // subir e descer o trecho (o bloco com a seta) e o cima (o par do baixo, para anterior e próximo)
  continua: 'M6 18V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v14 M9 7.5h6 M9 11h6 M9 14.5h6 M6 21h.01 M12 21h.01 M18 21h.01',
  recado: 'M5 5a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v9l-6 6H6a1 1 0 0 1-1-1z M13 20v-5a1 1 0 0 1 1-1h5 M8.5 8.5h7 M8.5 11.5h4',
  claquete: 'M4 9.5h16V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z M4 9.5V5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v4.5 M8 4l-2 5.5 M13 4l-2 5.5 M18 4l-2 5.5',
  decupagem: 'M3 12h18 M6 9v6 M10 10.5v3 M14 9v6 M18 10.5v3',
  minimapa: 'M8 3h8 M8 6h6 M8 9h8 M8 15h5 M8 18h8 M8 21h6 M6.5 10.5h11v3h-11z',
  lateral: 'M4 4.5h16a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1z M15 4.5v15 M17 8.5h2 M17 11.5h2',
  subirTrecho: 'M5 14h14v6H5z M12 11V4 M9 7l3-3 3 3',
  descerTrecho: 'M5 4h14v6H5z M12 13v7 M9 17l3 3 3-3',
  cima: 'M6 15l6-6 6 6',
  // 19/12/2026 (a análise de UI): o Timecode (o mostrador com os quadros, no lugar do relógio, que é o Tempo), a Nova
  // divisão (o corte entre duas linhas, no lugar das colunas), o Mover para a outra coluna (as duas colunas com a seta)
  // e o complemento da claquete (os parênteses em que ele se escreve, no lugar da etiqueta do card)
  timecode: 'M4 6.5h16a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1z M7 10v4 M10 10v4 M12 11h.01 M12 13h.01 M14 10v4 M17 10v4',
  divisao: 'M4 7h16 M4 17h16 M3 12h3 M9 12h6 M18 12h3',
  moverColuna: 'M3.5 5h5v14h-5z M15.5 5h5v14h-5z M10 12h4 M12.5 10.5L14 12l-1.5 1.5',
  // os workspaces do editor de roteiro (#610): os óculos da Revisão e a régua entre a entrada e a saída da Decupagem
  oculos: 'M3 14a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0 M14 14a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0 M10 13.5a2 2 0 0 1 4 0 M3.3 12.7L5.5 6.5 M20.7 12.7L18.5 6.5',
  reguaEntreEntradaESaida: 'M3.5 6v12 M3.5 6h2 M3.5 18h2 M20.5 6v12 M20.5 6h-2 M20.5 18h-2 M8 12h8 M8 10v4 M12 10.75v2.5 M16 10v4',
  complemento: 'M9 5c-2.5 2-3.5 4.5-3.5 7s1 5 3.5 7 M15 5c2.5 2 3.5 4.5 3.5 7s-1 5-3.5 7',
} as const;

/** Os ícones de traço. */
export type NomeDoTraco = keyof typeof D;
/** Os ícones de traço e o logo do Trello (#538), que o `Icone` desenha pelo nome `trello`. */
export type NomeIcone = NomeDoTraco | 'trello';

/** Todos os ícones de traço da biblioteca, para quem confere a biblioteca inteira (o desenho no centro do quadro, #298). */
export const NOMES_DOS_ICONES = Object.keys(D) as NomeDoTraco[];

/** O traço de um ícone, para quem desenha o próprio <svg> (os Cadastros). */
export const caminhoDoIcone = (nome: NomeDoTraco): string => D[nome];

/** #459: os ícones de traço fixo (o lápis é um só no app inteiro: o mesmo desenho e o mesmo traço em todo lugar). */
const TRACO_FIXO: Partial<Record<NomeIcone, number>> = { lapis: 1.8 };

/**
 * O logo do Trello (#538): o quadrado na cor do Trello (`--trello`) com as duas listas, a da esquerda mais comprida,
 * recortadas: o fundo de quem leva o logo (o botão) aparece nelas. Só no que é do Trello (abrir o card, mandar, a conexão); o quadro de colunas que não
 * é do Trello é o ícone `quadro`. Dentro de um botão desligado, o quadrado fica na cor do texto dele.
 */
export function LogoDoTrello({ tam = 16, style }: { tam?: number; style?: CSSProperties }) {
  return (
    <svg className="logo-do-trello" width={tam} height={tam} viewBox="0 0 24 24" aria-hidden="true" style={style}>
      <path
        className="logo-do-trello-fundo"
        fillRule="evenodd"
        d="M6.5 2.5H17.5A4 4 0 0 1 21.5 6.5V17.5A4 4 0 0 1 17.5 21.5H6.5A4 4 0 0 1 2.5 17.5V6.5A4 4 0 0 1 6.5 2.5ZM7.2 6H9.8A1.2 1.2 0 0 1 11 7.2V16.3A1.2 1.2 0 0 1 9.8 17.5H7.2A1.2 1.2 0 0 1 6 16.3V7.2A1.2 1.2 0 0 1 7.2 6ZM14.2 6H16.8A1.2 1.2 0 0 1 18 7.2V11.8A1.2 1.2 0 0 1 16.8 13H14.2A1.2 1.2 0 0 1 13 11.8V7.2A1.2 1.2 0 0 1 14.2 6Z"
      />
    </svg>
  );
}

export function Icone({ nome, tam = 16, traco = 1.9, style, className }: { nome: NomeIcone; tam?: number; traco?: number; style?: CSSProperties; className?: string }) {
  if (nome === 'trello') return <LogoDoTrello tam={tam} style={style} />;
  return (
    <svg width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={TRACO_FIXO[nome] ?? traco} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={style} className={className}>
      <path d={D[nome]} />
    </svg>
  );
}

/** O brilho (a estrela grande e a pequena): também o uso de IA no nível 2 (`IconeDaIa`, #443). */
export const BRILHO = D.brilho;

/** Ícone dentro do quadradinho neutro, como nos menus. */
export function Selo({ nome }: { nome: NomeIcone }) {
  return (
    <span className="selo">
      <Icone nome={nome} tam={14} traco={2} />
    </span>
  );
}

export const iconeDaEtiqueta = (t: TipoEtiqueta): NomeIcone => t;
