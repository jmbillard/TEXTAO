/* A folha de escrita aberta, para as peças que moram nela (a Dock, a barra da seleção, o buscar, os pinos, a decupagem,
   o expandir, os atalhos do rodapé): o estado é da `TelaDeEscrita`, e as peças recebem dela o editor, a folha, a meta do
   roteiro, os comentários e o que cada uma muda. Nenhuma peça acha a folha pela página, lê ou grava a sala por fora nem
   conversa por evento da janela (#612, #617). */
import { createContext, useContext, type RefObject } from 'react';
import type { Editor } from '@tiptap/core';
import type { Visao } from '../../editor/colunas';
import type { Quem } from '../../modelo/comentarios';
import type { Meta } from '../../modelo/tipos';
import type { MudancaNosTrechos } from '../../modelo/trechosDaDecupagem';
import type { ComentariosDoRoteiro } from '../comentariosDoRoteiro';
import type { Workspace } from './workspaceGuardado';
import type { EstadoDaDock } from '../Dock';

/** Os cartões da lateral que a Dock mostra e esconde, na ordem da lateral. */
export type IdDaLista = 'claquete' | 'arquivos' | 'tempo' | 'artes' | 'decupagem';

export interface ListasDaFolha {
  /** as que a lateral tem agora (a edição não tem a claquete escrita; a Decupagem só de 1000 px para cima) */
  presentes: readonly IdDaLista[];
  /** as que a Dock escondeu */
  escondidas: ReadonlySet<IdDaLista>;
  /** recolhidas (só a cabeça), à vista ou não */
  recolhidas: ReadonlySet<IdDaLista>;
  /** as que a lateral desenha, na ordem dela */
  aVista: readonly IdDaLista[];
  /** a lateral numa gaveta por cima da folha (a grade média): sem espaço ao lado da folha */
  gaveta: boolean;
  /** a folha da edição (o envio aberto pela Pauta): o Material no lugar dos Arquivos */
  edicao: boolean;
  /** o clique no ícone da Dock: escondida, mostra; recolhida, desdobra; aberta, esconde */
  alternar: (id: IdDaLista) => void;
  /** a cabeça do cartão: recolhe ou desdobra */
  dobrar: (id: IdDaLista) => void;
  /** mostra, desdobra e rola até ela (o tempo do rodapé, a praça que falta) */
  abrir: (id: IdDaLista) => void;
  /** fecha a gaveta: esconde todas */
  esconderTodas: () => void;
  /** o elemento de cada lista à vista, guardado pela lateral (para rolar até a que abre) */
  guardar: (id: IdDaLista, el: HTMLElement | null) => void;
  /** a lateral das listas, que se apresenta pelo `guardarLateral`: a busca solta não abre por cima dela, e o clique nela
      não fecha a gaveta */
  lateral: HTMLElement | null;
  guardarLateral: (el: HTMLElement | null) => void;
}

/** O pino do comentário na folha: ligado, o próximo clique na folha prende um comentário ali. */
export interface PinoDaFolha {
  ligado: boolean;
  alternar: () => void;
  parar: () => void;
  /** comentar o trecho inteiro que tem esta posição (o clique do pino num trecho) */
  noTrecho: (pos: number) => void;
}

/** O minimapa ao lado da folha: a Dock liga e desliga. */
export interface MapaDaFolha {
  ligado: boolean;
  /** a janela tem espaço para ele */
  cabe: boolean;
  alternar: () => void;
}

/** A barra da seleção à vista: o Esc fecha ela antes de sair do modo Folha. */
export interface BarraDaFolha {
  aVista: boolean;
  mostrou: (aVista: boolean) => void;
}

export interface BuscaDaFolha {
  aberta: boolean;
  /** abrir já no Substituir (o Ctrl+Shift+H) */
  comTroca: boolean;
  /** cresce a cada pedido de abrir: a caixa pega a seleção e o foco de novo */
  vez: number;
  abrir: (comTroca?: boolean) => void;
  fechar: () => void;
  /** onde a caixa mora: na Dock aberta, embaixo do Buscar; sem ela, presa no alto da folha */
  lugar: HTMLElement | null;
  guardarLugar: (el: HTMLElement | null) => void;
}

/** Onde o menu da folha abre: o ponto, a linha de baixo da seleção (sem lugar em cima, ele desce dali) e se é a folha
    de baixo do toque. */
export interface LugarDoMenu {
  x: number;
  y: number;
  embaixo?: number;
  paraCima?: boolean;
  toque: boolean;
}

export interface MenuDaFolha {
  /** aberto, onde; fechado, null */
  lugar: LugarDoMenu | null;
  abrir: (lugar: Omit<LugarDoMenu, 'toque'>) => void;
  fechar: () => void;
}

/** A folha aberta: o editor e a folha, mais os grupos de estado que as peças dividem. */
export interface FolhaAberta {
  editor: Editor;
  roteiro: string;
  /** a meta do roteiro agora (a da sala, quando há) */
  meta: Meta;
  /** muda a meta (na sala e na gravação); sem ele, ainda não se grava: quem só lê, ou a sala que não chegou */
  mudarMeta?: (parte: Partial<Meta>) => void;
  /** grava uma mudança nos trechos da Decupagem: com a sala liberada, na meta dela; na edição pela Pauta, pelo servidor,
      para quem escreve no roteiro e para a edição dele (#621). Sem ele, ainda não se grava */
  mudarTrechos?: (m: MudancaNosTrechos) => void;
  /** os comentários do roteiro, lidos uma vez para a folha inteira */
  comentarios: ComentariosDoRoteiro;
  /** o `article` da folha: onde as peças medem e prendem os ouvintes */
  artigo: HTMLElement | null;
  avisar: (texto: string) => void;
  eu?: Quem;
  /** o título da folha (a claquete): o pino solto não fica em cima dele */
  campoDoTitulo: RefObject<HTMLTextAreaElement | null>;
  escreve: boolean;
  celular: boolean;
  /** Texto ou Colunas */
  visao: Visao;
  trocarVisao: (v: Visao) => void;
  /** o modo Folha: só a folha, focada */
  naFolha: boolean;
  alternarFolha: () => void;
  workspace: Workspace;
  escolherWorkspace: (w: Workspace) => void;
  listas: ListasDaFolha;
  busca: BuscaDaFolha;
  menu: MenuDaFolha;
  pino: PinoDaFolha;
  mapa: MapaDaFolha;
  barra: BarraDaFolha;
  /** a Dock: aberta, recolhida ou a faixa, e o abrir e recolher (a forma decide a grade) */
  dock: EstadoDaDock;
  /** a barra do polegar está montada (o celular, fora do modo Folha, para quem escreve ou comenta) */
  polegar: boolean;
  /** comentar o selecionado (ou o trecho do cursor): o mesmo do menu e do Ctrl+Alt+M */
  comentarOTexto: () => void;
  /** o que o Ctrl+Enter faz agora (o atalho do rodapé diz) */
  enviarPelaTecla: 'mandar' | 'enviar' | null;
}

export const ContextoDaFolha = createContext<FolhaAberta | null>(null);

/** A folha aberta; fora dela (a vitrine sem o provedor, a revisão), null. */
export const useFolhaAberta = () => useContext(ContextoDaFolha);

/** A folha aberta, para a peça que só existe dentro dela. */
export function useFolha(): FolhaAberta {
  const f = useContext(ContextoDaFolha);
  if (!f) throw new Error('A peça da folha mora dentro da TelaDeEscrita (o ContextoDaFolha).');
  return f;
}
