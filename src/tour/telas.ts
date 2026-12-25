/* O tour de cada tela (#434): o catálogo dos passos, sem tela. Cada tela tem o seu tour curto, e cada passo aponta para
   um elemento de verdade (a `ancora`, um seletor) com uma frase curta, na voz do PROMeiro. O desenho é o do tour da
   revisão (o `QuadroDoTour`), e quem anda pelos passos é o mesmo `Tour` (passos.ts).

   O tour segue o que a pessoa pode fazer na tela (#591):
   - `pode`: o passo é de uma ação que pede a permissão (aprovar, pegar o card, montar a pauta); `semPoder`, o passo é
     de quem não a tem (o designer lê na Pauta que não escala);
   - a âncora: o bloco que o papel não tem na tela (ou que não cabe no celular) não está lá, e o passo sai
     (`passosNaTela`);
   - `tira`: o passo na tela tira outros (quem veio aprovar não recebe o escrever). Quem aprova vê o Aprovar primeiro.
   No PROMeiro de verdade, o tour só abre pelo "?"; na demonstração, o do Hoje começa sozinho uma vez por visitante
   (`comecaSozinho`, #579), e os outros abrem pelo "?". */
import type { Permissao } from '../modelo/papeis';
import { ehDoTour } from './exemplo';

export const TELAS_DO_TOUR = ['hoje', 'roteiros', 'escrita', 'fila', 'revisao', 'producoes', 'card', 'pauta', 'montar', 'filmes', 'configuracao'] as const;
export type TelaDoTour = (typeof TELAS_DO_TOUR)[number];

export interface PassoDaTela {
  id: string;
  /** A anotação à mão no alto do balão. */
  etapa: string;
  /** A frase curta do balão. */
  texto: string;
  /** O seletor do elemento da tela que o passo circula. Sem ele na tela, o passo sai. */
  ancora: string;
  /** A permissão que a ação do passo pede: sem ela, a pessoa não recebe o passo. */
  pode?: Permissao;
  /** O passo é de quem não tem esta permissão. */
  semPoder?: Permissao;
  /** Os passos que saem quando este está na tela. */
  tira?: readonly string[];
  /** O passo só existe na instância de demonstração (o recomeçar). */
  soNaDemo?: boolean;
  /** O passo só existe fora da demonstração: nela, quem diz o caminho é o roteiro da demonstração (#578). */
  foraDaDemo?: boolean;
  /** A frase no celular, quando ela muda (o toque no lugar do clique). Sem ela, vale a `texto`. */
  textoNoCelular?: string;
}

export interface TourDaTela {
  /** O nome da tela, para o leitor de tela ("Tour: Produções"). */
  nome: string;
  passos: readonly PassoDaTela[];
  /** O seletor de onde o cursor volta quando o tour sai (terminado ou pulado): o tour leva o foco para os botões dele. */
  focoAoSair?: string;
}

/** Um tour tem no máximo este tanto de passos na tela (os primeiros que cabem e o último). */
export const MAXIMO_DE_PASSOS = 6;

export const TOURS_DAS_TELAS: Record<TelaDoTour, TourDaTela> = {
  hoje: {
    nome: 'Hoje',
    passos: [
      { id: 'dia', etapa: 'o seu dia', texto: 'Este é o seu Hoje: o que espera por você, do jeito do seu papel.', ancora: '.hoje-cabeca h1' },
      { id: 'aprovar', etapa: 'para aprovar', texto: 'Estes roteiros esperam a sua aprovação. Clique em um para ler e decidir.', ancora: '.hoje-grupo[data-bloco="aprovar"]', pode: 'aprovar-roteiro' },
      { id: 'montar', etapa: 'amanhã', texto: 'A pauta de amanhã, que você monta. O Montar abre o dia para distribuir as claquetes aos editores.', ancora: '.hoje-grupo[data-bloco="amanha"]', pode: 'pauta' },
      { id: 'edicao', etapa: 'a edição hoje', texto: 'A edição de hoje: as artes atrasadas e o que sobrou sem editor, para distribuir.', ancora: '.hoje-grupo[data-bloco="edicao"]', pode: 'pauta' },
      { id: 'escrevendo', etapa: 'escrevendo', texto: 'O que você está escrevendo fica aqui. O Novo roteiro abre uma folha em branco.', ancora: '.hoje-grupo[data-bloco="escrevendo"]' },
      { id: 'voltou', etapa: 'voltou', texto: 'O que voltou para você, com o recado de quem leu. Clique para abrir.', ancora: '.hoje-grupo[data-bloco="voltou"]' },
      { id: 'meus', etapa: 'os seus cards', texto: 'Os cards que estão com você, com as artes de cada um.', ancora: '.hoje-grupo[data-bloco="meus"]', pode: 'producoes' },
      { id: 'chegou', etapa: 'chegou', texto: 'O que chegou na Entrada e ainda não tem designer. Clique em Produzir para pegar.', ancora: '.hoje-grupo[data-bloco="chegou"]', pode: 'producoes' },
      { id: 'panorama', etapa: 'a equipe', texto: 'O panorama da arte: o que atrasou, o que está sem designer e o que anda.', ancora: '.hoje-grupo[data-bloco="panorama"]' },
      { id: 'pauta', etapa: 'a sua pauta', texto: 'A sua pauta de hoje: o que você edita, com o estado da arte de cada chamada.', ancora: '.hoje-grupo[data-bloco="pauta"]', pode: 'editar', semPoder: 'pauta' },
      { id: 'caminhos', etapa: 'os caminhos', texto: 'Os caminhos do topo levam às outras telas. Cada uma tem o seu tour.', ancora: '.barra-topo .caminhos-do-topo', foraDaDemo: true },
      { id: 'roteiro-da-demonstracao', etapa: 'quem vem depois', texto: 'O roteiro da demonstração diz a ordem: cada passo troca para a pessoa e abre a tela dela.', ancora: '.roteiro-da-demonstracao:not([data-fechado]) .roteiro-da-demonstracao-passos, .barra-topo .abrir-o-roteiro', soNaDemo: true },
    ],
  },
  roteiros: {
    nome: 'Roteiros',
    passos: [
      { id: 'lista', etapa: 'os roteiros', texto: 'Os roteiros escritos no PROMeiro ficam aqui.', ancora: '.meus-roteiros .fila-titulo' },
      { id: 'novo', etapa: 'começar', texto: 'Clique em Novo roteiro para começar um, numa folha em branco.', ancora: '.meus-roteiros .novo-roteiro', pode: 'escrever' },
      { id: 'exibir', etapa: 'ver', texto: 'Troque a exibição: por dia, em quadro ou por estado.', ancora: '.meus-roteiros .exibir' },
      { id: 'roteiro', etapa: 'o caminho', texto: 'Cada roteiro mostra em que ponto do caminho está. Clique para abrir.', ancora: '.exibicao-dos-meus .fichas > li' },
    ],
  },
  escrita: {
    nome: 'Folha de escrita',
    // #590: a folha abre com o cursor no texto; depois do tour, ele volta para lá
    focoAoSair: '.texto-escrita[contenteditable="true"]',
    passos: [
      { id: 'aprovar', etapa: 'aprovar', texto: 'Este roteiro espera a sua aprovação. Leia e aprove ou reprove aqui: aprovado, ele vai para a arte.', ancora: '.escrita-aprovacao-acoes', pode: 'aprovar-roteiro', tira: ['texto', 'tipo', 'mandar'] },
      { id: 'folha', etapa: 'a folha', texto: 'A folha do roteiro: em cima, o título e a praça; o texto vem logo abaixo.', ancora: '.folha-escrita-cabeca' },
      { id: 'texto', etapa: 'escrever', texto: 'Escreva uma linha aqui. O Enter abre um trecho novo.', ancora: '.texto-escrita[contenteditable="true"]' },
      { id: 'tipo', etapa: 'o tipo', texto: 'Cada trecho tem um tipo, na margem. Clique no rótulo para trocar.', ancora: '.margem-dos-tipos .tipo-na-margem:not([disabled])' },
      { id: 'artes', etapa: 'as artes', texto: 'As artes saem do texto: o trecho de arte e o que você marcar entram nesta lista.', ancora: '.artes-da-escrita' },
      { id: 'mandar', etapa: 'mandar', texto: 'Terminou? Mande para aprovar por aqui.', ancora: '.escrita-barra .escrita-mandar, .barra-do-polegar .polegar-mandar' },
      {
        id: 'comentar',
        etapa: 'comentar',
        texto: 'Selecione um trecho e use o Comentar do clique direito (quem só lê tem o Comentar no topo) para deixar um comentário.',
        // #616: no celular, não há clique direito: o toque no Comentar da barra de baixo
        textoNoCelular: 'Selecione um trecho e toque no balão da barra de baixo (quem só lê tem o Comentar no topo) para deixar um comentário.',
        ancora: '.texto-escrita',
        pode: 'comentar',
      },
    ],
  },
  fila: {
    nome: 'Fila',
    passos: [
      { id: 'chegar', etapa: 'chegar', texto: 'Os roteiros de fora chegam por aqui: escolha os arquivos ou cole do Word.', ancora: '.biblioteca.fila .convite-compacto, .biblioteca.fila .fila-vazia', pode: 'revisar' },
      { id: 'conta', etapa: 'a fila', texto: 'Quantos roteiros estão na fila e quantos faltam revisar.', ancora: '.biblioteca.fila .fila-conta' },
      { id: 'dia', etapa: 'o dia', texto: 'A fila se arruma pelo dia da exibição.', ancora: '.biblioteca.fila .dias .dia-topo' },
      { id: 'ficha', etapa: 'a ficha', texto: 'Cada ficha diz o que falta conferir. Clique em Revisar para abrir o roteiro.', ancora: '.biblioteca.fila .dias .ficha' },
    ],
  },
  revisao: {
    nome: 'Revisão',
    passos: [
      { id: 'claquete', etapa: 'a claquete', texto: 'A claquete já vem preenchida. Confira a data, a atração, a praça e o redator.', ancora: '.lado .claquete' },
      { id: 'artes', etapa: 'as artes', texto: 'As artes do roteiro, uma por linha. O fogo é a complexidade de cada uma.', ancora: '.lado .artes-que-recolhem[aria-label="Artes"]' },
      { id: 'proximo', etapa: 'o próximo', texto: 'Quantos ainda faltam revisar. A seta pula para o próximo.', ancora: '.folha .nav-folha' },
      { id: 'salvo', etapa: 'salvo', texto: 'Nada se perde: o que você muda é salvo sozinho.', ancora: '.topo .marca-de-salvo' },
    ],
  },
  producoes: {
    nome: 'Produções',
    passos: [
      { id: 'visoes', etapa: 'ver', texto: 'Veja em lista ou em kanban, e agrupe do jeito que ajudar.', ancora: '.com-dock [role="radiogroup"][aria-label="Layout"], .prod-cabeca .prod-visoes' },
      { id: 'bloco', etapa: 'o bloco', texto: 'Cada bloco junta as Produções de um grupo, etapa por etapa.', ancora: '.quadro-conjunto, .prod-bloco:not(.recolhido) .prod-bloco-topo' },
      { id: 'pegar', etapa: 'pegar', texto: 'Pegue este card: clique no + e ele vai para o Produzindo, no seu nome.', ancora: '.quadro-coluna[data-coluna="entrada"] .prod-card .prod-pegar, .prod-coluna[data-coluna="entrada"] .prod-card .prod-pegar', pode: 'producoes' },
      { id: 'abrir', etapa: 'o card', texto: 'Clique no card para abrir: o texto, as artes e a conversa estão lá dentro.', ancora: '.quadro-coluna:not([data-recolhida]) .prod-card, .prod-bloco:not(.recolhido) .prod-card' },
      { id: 'filtros', etapa: 'filtrar', texto: 'Os filtros de um clique, com a conta de cada um.', ancora: '.com-dock [role="group"][aria-label="Filtrar as produções"], .prod-cabeca .prod-filtros' },
    ],
  },
  card: {
    nome: 'Card aberto',
    passos: [
      { id: 'cabeca', etapa: 'o card', texto: 'O card aberto: em cima, a etapa e a claquete.', ancora: '.card-aberto .cu-cabeca .cu-titulo' },
      { id: 'texto', etapa: 'o texto', texto: 'O texto do roteiro, com as artes sublinhadas.', ancora: '.card-aberto .cu-texto-caixa' },
      { id: 'artes', etapa: 'as artes', texto: 'As artes do pedido, com a complexidade de cada uma.', ancora: '.card-aberto .cu-secao[data-secao="artes"]' },
      { id: 'conversa', etapa: 'a conversa', texto: 'A conversa do card: clique para ler e deixar um recado.', ancora: '.card-aberto .cu-conversa' },
      { id: 'etapa', etapa: 'seguir', texto: 'Este botão leva o card para a próxima etapa.', ancora: '.card-aberto .pa-acoes .prod-mudar', pode: 'producoes' },
    ],
  },
  pauta: {
    nome: 'Pauta da edição',
    passos: [
      { id: 'semana', etapa: 'a semana', texto: 'A Pauta da edição, semana a semana. As setas mudam a semana.', ancora: '.pauta-cabeca .pauta-nav' },
      { id: 'ver', etapa: 'para ler', texto: 'Aqui você lê a pauta: quem edita o quê, dia a dia. Quem escala as chamadas é o Produtor da edição.', ancora: '.pauta-cabeca h1', semPoder: 'pauta' },
      { id: 'minha', etapa: 'a sua', texto: 'A sua pauta do dia fica em cima, para quem edita.', ancora: '.pauta-minha' },
      { id: 'escalar', etapa: 'para escalar', texto: 'Estas chamadas ainda não têm editor. Arraste uma para um editor do dia.', ancora: '.pauta-para-escalar .coluna-itens', pode: 'pauta' },
      { id: 'dia', etapa: 'o dia', texto: 'O dia aberto mostra cada editor com as chamadas dele. Clique em outro dia para abrir.', ancora: '.pauta-sanfona .sanfona-dia.aberto .sanfona-cab' },
      { id: 'montar', etapa: 'montar', texto: 'O Montar a pauta abre o dia inteiro para distribuir.', ancora: '.pauta-cabeca .pauta-ir-montar', pode: 'pauta' },
    ],
  },
  montar: {
    nome: 'Montar a pauta',
    passos: [
      { id: 'dias', etapa: 'o dia', texto: 'Escolha o dia que você vai montar.', ancora: '.seletor-de-dias' },
      { id: 'claquetes', etapa: 'as claquetes', texto: 'As claquetes que vêm das Produções. Arraste uma para um editor.', ancora: '.montar-coluna .coluna-producoes' },
      { id: 'posicao', etapa: 'a posição', texto: 'Cada posição é um editor no turno, com a ilha e o horário. Solte a claquete aqui.', ancora: '.montar-grade .montar-celula' },
      { id: 'recado', etapa: 'o recado', texto: 'O recado do dia aparece para todos na Pauta, como aviso.', ancora: '.montar-recado, .montar-mais-recado' },
      { id: 'publicar', etapa: 'publicar', texto: 'Enquanto é rascunho, só quem monta a pauta vê. Conferir e publicar leva para a equipe.', ancora: '.montar-acoes .botao.primario' },
    ],
  },
  filmes: {
    nome: 'Filmes',
    passos: [
      { id: 'previa', etapa: 'a prévia', texto: 'A prévia dos filmes chega por aqui: solte o arquivo ou escolha.', ancora: '.filmes-inicio .convite-compacto' },
      { id: 'agenda', etapa: 'a agenda', texto: 'A agenda dos filmes, semana a semana.', ancora: '.agenda-filmes .agenda-filmes-topo' },
      { id: 'forma', etapa: 'ver', texto: 'Veja a agenda por data ou por sessão.', ancora: '.agenda-filmes .abas-criterio' },
    ],
  },
  configuracao: {
    nome: 'Configuração',
    passos: [
      { id: 'paginas', etapa: 'as páginas', texto: 'As páginas da Configuração. Você vê as que o seu papel alcança.', ancora: '.cfg-coluna .cfg-pags' },
      { id: 'pessoas', etapa: 'as pessoas', texto: 'Em Pessoas e papéis, você diz o que cada um pode fazer.', ancora: '.cfg-pag[data-pagina="pessoas"]', pode: 'configuracao' },
      { id: 'atracoes', etapa: 'as atrações', texto: 'Em Atrações ficam as atrações, com as keys e as pastas de cada uma.', ancora: '.cfg-pag[data-pagina="atracoes"]', pode: 'cadastrar' },
      { id: 'pagina', etapa: 'a página', texto: 'A página escolhida abre aqui, com o resumo dela em cima.', ancora: '.cfg .cfg-cabeca h1' },
      { id: 'recomecar', etapa: 'recomeçar', texto: 'No Sistema fica o recomeçar: ele devolve os dados de partida e zera os tours.', ancora: '.cfg-pag[data-pagina="sistema"]', pode: 'configuracao', soNaDemo: true },
    ],
  },
};

/** Os passos do tour da tela que a pessoa recebe: os do papel dela, e os da demonstração só nela (os de fora, só fora). */
export const passosDaTela = (tela: TelaDoTour, { pode, demo, celular = false }: { pode: (p: Permissao) => boolean; demo: boolean; celular?: boolean }): PassoDaTela[] =>
  TOURS_DAS_TELAS[tela].passos
    .filter((p) => (!p.pode || pode(p.pode)) && (!p.semPoder || !pode(p.semPoder)) && (!p.soNaDemo || demo) && (!p.foraDaDemo || !demo))
    .map((p) => (celular && p.textoNoCelular ? { ...p, texto: p.textoNoCelular } : p));

/** O passo que outro, na mesma lista, tira? */
export const tirado = (passo: PassoDaTela, lista: readonly PassoDaTela[]) => lista.some((p) => p.tira?.includes(passo.id));

/** Os passos que cabem: os que têm a âncora na tela (`existe`) e que nenhum outro tira, no máximo `MAXIMO_DE_PASSOS` (os primeiros e o último). */
export function passosNaTela(passos: readonly PassoDaTela[], existe: (p: PassoDaTela) => boolean): PassoDaTela[] {
  const presentes = passos.filter(existe);
  const naTela = presentes.filter((p) => !tirado(p, presentes));
  return naTela.length > MAXIMO_DE_PASSOS ? [...naTela.slice(0, MAXIMO_DE_PASSOS - 1), naTela[naTela.length - 1]] : naTela;
}

/** A tela do app, como o endereço diz (o `Tela` do App, só com o que o tour olha). */
interface TelaDoApp {
  t: string;
  id?: string;
  envio?: boolean;
  area?: string;
  roteiro?: string;
  [resto: string]: unknown;
}

/** O tour da tela em que a pessoa está, ou null (a tela não tem tour). Nas Produções, o card aberto tem o dele. */
export function telaDoTourDe(tela: TelaDoApp, { cardAberto = false }: { cardAberto?: boolean } = {}): TelaDoTour | null {
  switch (tela.t) {
    case 'hoje':
      return 'hoje';
    case 'biblioteca':
      return 'fila';
    case 'editor':
      // o editor do exemplo é do tour da revisão
      return tela.id && ehDoTour(tela.id) ? null : 'revisao';
    case 'roteiros':
      return !tela.id ? 'roteiros' : tela.envio ? null : 'escrita';
    // a etapa da claquete: a do Novo roteiro tem o tour dos Roteiros; a do roteiro que veio dela, o da escrita
    case 'etapa':
      return tela.id ? 'escrita' : 'roteiros';
    case 'area':
      // a lista do Redator é a dos Roteiros; a do Editor ("Meus roteiros") e o roteiro aberto para ler não têm tour
      return tela.area === 'redator' && !tela.roteiro ? 'roteiros' : null;
    case 'producoes':
      return cardAberto ? 'card' : 'producoes';
    case 'pauta':
    case 'montar':
    case 'filmes':
    case 'configuracao':
      return tela.t;
    default:
      return null;
  }
}

/**
 * O tour da tela começa sozinho? Só na demonstração, só o do Hoje (#579) e só na primeira visita do visitante
 * (`vistos`: as telas que ele já viu, guardadas no navegador dele, que o recomeçar zera); nunca por cima do tour da
 * revisão (`ocupado`). As outras telas abrem o tour pelo "?".
 */
export const comecaSozinho = (tela: TelaDoTour | null, { demo, vistos, ocupado = false }: { demo: boolean; vistos: readonly string[]; ocupado?: boolean }): boolean =>
  tela === 'hoje' && demo && !ocupado && !vistos.includes(tela);

/**
 * O que o "Tour desta tela" abre (#436: um botão só, no "?" e no menu do perfil). Na Fila e na revisão, o tour da
 * revisão de sempre (com o roteiro de exemplo); nas outras telas, o tour da tela. No celular, o tour da revisão não
 * existe: a Fila e a revisão abrem o tour da tela, como as outras. Sem tour na tela, nada.
 */
export const tourQueReabre = (tela: TelaDoTour | null, { celular }: { celular: boolean }): 'revisao' | 'tela' | null =>
  !tela ? null : !celular && (tela === 'fila' || tela === 'revisao') ? 'revisao' : 'tela';
