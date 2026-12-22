/* O estado da folha de escrita que as peças dividem (#612): o workspace, as listas da lateral que a Dock mostra e
   esconde, o buscar, o pino do comentário, o minimapa, a Dock e a grade. Mora na `TelaDeEscrita` (o `useEstadoDaFolha`), que passa
   tudo às peças pelo `ContextoDaFolha`. */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import type { Editor } from '@tiptap/core';
import { escolhaDaFolha, lembrarArtesRecolhidas, lembrarFolha } from '../../dados/armazenamento';
import type { FolhaDoRoteiro } from '../../modelo/folhaDoRoteiro';
import type { Visao } from '../../editor/colunas';
import { trocarAFolha } from '../trocaDaFolha';
import { useMedia } from '../useMedia';
import { useRecolhidoNoNavegador } from '../guardadoNoNavegador';
import { useArtesRecolhidas } from '../ArtesQueRecolhem';
import { semMovimento } from '../util';
import type { BuscaDaFolha, FolhaAberta, IdDaLista, ListasDaFolha, LugarDoMenu, MenuDaFolha } from './folhaAberta';
import type { Quem } from '../../modelo/comentarios';
import { guardarWorkspace, workspaceGuardado, type Workspace } from './workspaceGuardado';
import { useDock } from '../Dock';
import { cabeADock, comMapa as cabeMapa, gradeDaFolha } from './gradeDaFolha';

/** As listas da lateral, na ordem dela. */
export const IDS_DAS_LISTAS: readonly IdDaLista[] = ['claquete', 'arquivos', 'tempo', 'artes', 'decupagem'];
/** As listas escondidas em cada workspace (as outras à vista). */
export const ESCONDIDAS_NO: Record<Workspace, readonly IdDaLista[]> = { decupagem: ['claquete', 'tempo', 'artes'], escrita: [], revisao: ['arquivos', 'decupagem'] };
/** As listas que o workspace Decupagem desdobra. */
const DESDOBRADAS_NA_DECUPAGEM: readonly IdDaLista[] = ['arquivos', 'decupagem'];
/** O jeito de ver e a folha de cada workspace: a Decupagem nas Colunas; a Revisão nas páginas, quando cabem. */
export const VER_NO: Record<Workspace, Visao> = { decupagem: 'colunas', escrita: 'texto', revisao: 'texto' };
const folhaNo = (w: Workspace, comPaginas: boolean): FolhaDoRoteiro => (w === 'revisao' && comPaginas ? 'a4' : 'unica');

/** Abaixo do computador (a A4 encolhida dava páginas de poucas linhas) e no toque: a folha é sempre contínua. */
export const SEM_PAGINAS = '(max-width: 1279px), (pointer: coarse)';
/** Sem espaço ao lado da folha (a grade média): as listas numa gaveta por cima dela, abertas pelos ícones da Dock. */
const GRADE_MEDIA = '(max-width: 1180px)';

/** A Dock do editor aberta ou recolhida, lembrada neste aparelho. */
const CHAVE_DA_DOCK = 'promeiro:escrita.dock';

function useLarguraDaJanela() {
  const [vw, setVw] = useState(() => innerWidth);
  useEffect(() => {
    const mudou = () => setVw(innerWidth);
    addEventListener('resize', mudou);
    return () => removeEventListener('resize', mudou);
  }, []);
  return vw;
}

/** Páginas ou Contínua: a mesma escolha da revisão (`roteiro.folha`), lembrada por pessoa. A troca anima como na
    revisão: a folha se corta nas páginas, ou elas se juntam. */
export function escolherAFolha(artigo: HTMLElement | null, f: FolhaDoRoteiro) {
  if (f === escolhaDaFolha()) return;
  trocarAFolha(artigo, f === 'a4' ? 'separar' : 'juntar', () => flushSync(() => void lembrarFolha(f)));
}

/** O que a tela passa: o que é dela (a folha, o jeito de ver, o modo Folha, quem escreve) e o que as peças pedem a ela. */
interface Entrada {
  editor: Editor | null;
  roteiro: string;
  artigo: HTMLElement | null;
  visao: Visao;
  trocarVisao: (v: Visao) => void;
  naFolha: boolean;
  alternarFolha: () => void;
  celular: boolean;
  escreve: boolean;
  avisar: (texto: string) => void;
  eu?: Quem;
  campoDoTitulo: RefObject<HTMLTextAreaElement | null>;
  polegar: boolean;
  comentarOTexto: () => void;
  /** comentar o trecho inteiro que tem esta posição (o pino num trecho) */
  comentarNoTrecho: (pos: number) => void;
  enviarPelaTecla: 'mandar' | 'enviar' | null;
  /** a lateral tem a Decupagem (de 1000 px para cima, ou a edição) */
  comDecupagem: boolean;
  /** a lateral tem a claquete (a escrita; a edição só lê a dela) */
  comClaquete: boolean;
  /** a edição, que lê o último aprovado (o Material no lugar dos Arquivos) */
  edicao: boolean;
  /** a Decupagem é o cartão da lateral (de 1000 px para cima); sem ele, a do aprovado */
  decupagemNaLateral: boolean;
}

/** A função que não muda de identidade e chama sempre a versão de agora: o valor da folha só muda quando muda um dado,
    e as peças que dependem de uma ação não refazem os ouvintes a cada render da tela. */
function useSempreAMesma<A extends unknown[], R>(f: (...a: A) => R): (...a: A) => R {
  const agora = useRef(f);
  useLayoutEffect(() => {
    agora.current = f;
  });
  return useCallback((...a: A) => agora.current(...a), []);
}

/** O recolhido de cada lista, lembrado neste navegador (as Artes, na preferência da pessoa, como na revisão). A edição
    tem o Material no lugar dos Arquivos, aberto de começo; a Decupagem da lateral (de 1000 px para cima) e a do aprovado
    lembram cada uma o seu. */
function useRecolhidas(edicao: boolean, decupagemNaLateral: boolean) {
  const claquete = useRecolhidoNoNavegador('promeiro:escrita.claquete');
  const arquivos = useRecolhidoNoNavegador(edicao ? 'promeiro:escrita.material' : 'promeiro:escrita.arquivos', edicao);
  const tempo = useRecolhidoNoNavegador('promeiro:escrita.tempo');
  const naLateral = useRecolhidoNoNavegador('promeiro:escrita.decupagem-na-lateral', true, 'promeiro:escrita.decupagem-ao-lado');
  const doAprovado = useRecolhidoNoNavegador('promeiro:escrita.decupagem', true);
  const artes = useArtesRecolhidas(true);
  const cada: Record<IdDaLista, [boolean, () => void]> = {
    claquete,
    arquivos,
    tempo,
    artes: [artes, () => void lembrarArtesRecolhidas(!artes, true)],
    decupagem: decupagemNaLateral ? naLateral : doAprovado,
  };
  return cada;
}

interface OpcoesDasListas {
  gaveta: boolean;
  presentes: readonly IdDaLista[];
  edicao: boolean;
  decupagemNaLateral: boolean;
  /** o workspace em que a folha abre: na Decupagem, os Arquivos e a Decupagem abrem desdobrados */
  workspace: Workspace;
}

/** As listas da lateral: a Dock esconde e mostra, a cabeça de cada uma recolhe e desdobra, e a lateral desenha só as
    que estão à vista. */
function useListas({ gaveta, presentes, edicao, decupagemNaLateral, workspace }: OpcoesDasListas) {
  const [escondidas, setEscondidas] = useState<ReadonlySet<IdDaLista>>(() => new Set(gaveta ? IDS_DAS_LISTAS : []));
  const cada = useRecolhidas(edicao, decupagemNaLateral);
  const recolhidas: ReadonlySet<IdDaLista> = new Set(IDS_DAS_LISTAS.filter((id) => cada[id][0]));
  const desdobrar = (id: IdDaLista) => cada[id][0] && cada[id][1]();
  // a folha que abre no workspace Decupagem: os Arquivos e a Decupagem desdobrados, como quem escolhe a Decupagem
  useEffect(() => {
    if (workspace === 'decupagem' && !gaveta) for (const id of DESDOBRADAS_NA_DECUPAGEM) desdobrar(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // a gaveta (P25): ao entrar nela, todas fechadas; ao sair, todas à vista
  const gavetaAntes = useRef(gaveta);
  useEffect(() => {
    if (gavetaAntes.current === gaveta) return;
    gavetaAntes.current = gaveta;
    setEscondidas(new Set(gaveta ? IDS_DAS_LISTAS : []));
  }, [gaveta]);
  const mostrar = (id: IdDaLista) =>
    setEscondidas((a) => {
      if (!a.has(id)) return a;
      const n = new Set(a);
      n.delete(id);
      return n;
    });
  // o elemento de cada lista à vista (a vaga dela), para rolar até a que abre
  const elementos = useRef(new Map<IdDaLista, HTMLElement>());
  const [rolarAte, setRolarAte] = useState<IdDaLista | null>(null);
  useLayoutEffect(() => {
    if (!rolarAte) return;
    setRolarAte(null);
    const vaga = elementos.current.get(rolarAte);
    // o cartão dentro da vaga já tem a altura dele enquanto a vaga abre
    const cartao = vaga?.firstElementChild?.firstElementChild ?? vaga;
    cartao?.scrollIntoView({ block: 'nearest', behavior: semMovimento() ? 'auto' : 'smooth' });
  }, [rolarAte]);
  const [lateral, guardarLateral] = useState<HTMLElement | null>(null);
  const alternar = useSempreAMesma((id: IdDaLista) => {
    if (escondidas.has(id)) return mostrar(id);
    if (recolhidas.has(id)) return desdobrar(id);
    setEscondidas((a) => new Set(a).add(id));
  });
  const dobrar = useSempreAMesma((id: IdDaLista) => cada[id][1]());
  const abrir = useSempreAMesma((id: IdDaLista) => {
    mostrar(id);
    desdobrar(id);
    setRolarAte(id);
  });
  const esconderTodas = useCallback(() => setEscondidas(new Set(IDS_DAS_LISTAS)), []);
  const guardar = useCallback((id: IdDaLista, el: HTMLElement | null) => {
    if (el) elementos.current.set(id, el);
    else elementos.current.delete(id);
  }, []);
  const chaveDasRecolhidas = [...recolhidas].join();
  const listas = useMemo<ListasDaFolha>(
    () => ({ presentes, escondidas, recolhidas, aVista: presentes.filter((id) => !escondidas.has(id)), gaveta, edicao, alternar, dobrar, abrir, esconderTodas, guardar, lateral, guardarLateral }),
    // as recolhidas são um Set novo a cada render: o valor muda quando muda quem está nelas
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [presentes, escondidas, chaveDasRecolhidas, gaveta, edicao, lateral, alternar, dobrar, abrir, esconderTodas, guardar],
  );
  /** o workspace escolhido: as listas dele à vista; na Decupagem, os Arquivos e a Decupagem desdobrados (sem rolar) */
  const arrumar = (w: Workspace) => {
    // P25: na tela pequena, a gaveta das listas continua fechada (abre pelos ícones)
    setEscondidas(new Set(gaveta ? IDS_DAS_LISTAS : ESCONDIDAS_NO[w]));
    if (w === 'decupagem' && !gaveta) for (const id of DESDOBRADAS_NA_DECUPAGEM) desdobrar(id);
  };
  return { listas, arrumar };
}

/** A busca da folha: aberta ou não, e onde a caixa mora (na Dock aberta ou solta no alto da folha). */
function useBusca(): BuscaDaFolha {
  const [estado, setEstado] = useState({ aberta: false, comTroca: false, vez: 0 });
  const [lugar, setLugar] = useState<HTMLElement | null>(null);
  const abrir = useCallback((comTroca = false) => setEstado((e) => ({ aberta: true, comTroca: e.aberta ? e.comTroca || comTroca : comTroca, vez: e.vez + 1 })), []);
  const fechar = useCallback(() => setEstado((e) => (e.aberta ? { ...e, aberta: false } : e)), []);
  return useMemo(() => ({ ...estado, abrir, fechar, lugar, guardarLugar: setLugar }), [estado, abrir, fechar, lugar]);
}

/** O menu da folha (o clique direito, o "···" da barra da seleção e o "mais" da barra do polegar): onde ele abre. */
function useMenu(): MenuDaFolha {
  const [lugar, setLugar] = useState<LugarDoMenu | null>(null);
  // no toque (ou na janela estreita), o menu é a folha de baixo
  const abrir = useCallback((l: Omit<LugarDoMenu, 'toque'>) => setLugar({ ...l, toque: matchMedia('(pointer: coarse)').matches || innerWidth <= 600 }), []);
  const fechar = useCallback(() => setLugar(null), []);
  return useMemo(() => ({ lugar, abrir, fechar }), [lugar, abrir, fechar]);
}

/** O jeito de ver em que a folha abre: o do workspace guardado (a Decupagem abre nas Colunas); no celular, o Texto. */
export const visaoInicial = (roteiro: string, celular: boolean): Visao => (celular ? 'texto' : VER_NO[workspaceGuardado(roteiro)]);

/** O estado da folha que as peças dividem, já no formato do `ContextoDaFolha` (sem o editor, a meta e os comentários,
    que a tela põe), e a grade do `main`. O valor só muda quando muda um dado: as ações não mudam de identidade. */
export function useEstadoDaFolha(entrada: Entrada) {
  const { editor, roteiro, artigo, visao, naFolha, celular, escreve, eu, campoDoTitulo, polegar, enviarPelaTecla, comDecupagem, comClaquete, edicao, decupagemNaLateral } = entrada;
  const trocarVisao = useSempreAMesma(entrada.trocarVisao);
  const alternarFolha = useSempreAMesma(entrada.alternarFolha);
  const avisar = useSempreAMesma(entrada.avisar);
  const comentarOTexto = useSempreAMesma(entrada.comentarOTexto);
  const noTrecho = useSempreAMesma(entrada.comentarNoTrecho);
  const comPaginas = !useMedia(SEM_PAGINAS);
  const media = useMedia(GRADE_MEDIA);
  const gaveta = !celular && !naFolha && media;
  const presentes = useMemo(() => IDS_DAS_LISTAS.filter((id) => (id === 'decupagem' ? comDecupagem : id === 'claquete' ? comClaquete : true)), [comDecupagem, comClaquete]);
  const [workspace, setWorkspace] = useState<Workspace>(() => workspaceGuardado(roteiro));
  const { listas, arrumar } = useListas({ gaveta, presentes, edicao, decupagemNaLateral, workspace });
  const busca = useBusca();
  const menu = useMenu();
  const [pinando, setPinando] = useState(false);
  const alternarPino = useCallback(() => setPinando((v) => !v), []);
  const pararPino = useCallback(() => setPinando(false), []);
  const pino = useMemo(() => ({ ligado: pinando, alternar: alternarPino, parar: pararPino, noTrecho }), [pinando, alternarPino, pararPino, noTrecho]);
  const [comMapa, setMapa] = useState(true);
  const alternarMapa = useCallback(() => setMapa((v) => !v), []);
  // a Dock e a grade da folha: a Dock abre ao lado da folha só quando cabe (sem espaço, abre por cima)
  const vw = useLarguraDaJanela();
  const cabeOMapa = cabeMapa(vw);
  const mapa = useMemo(() => ({ ligado: comMapa, cabe: cabeOMapa, alternar: alternarMapa }), [comMapa, cabeOMapa, alternarMapa]);
  const [barraAVista, setBarraAVista] = useState(false);
  const barra = useMemo(() => ({ aVista: barraAVista, mostrou: setBarraAVista }), [barraAVista]);
  const semLado = !presentes.some((id) => !listas.escondidas.has(id));
  const dock = useDock({ chave: CHAVE_DA_DOCK, faixa: celular, cabe: cabeADock({ vw, naFolha, semLado, mapa: comMapa }) });
  const grade = gradeDaFolha({ vw, naFolha, semLado, mapa: comMapa, forma: dock.forma, celular, gaveta });

  // o workspace (Jean, 19/12): arruma o jeito de ver, a folha e as listas
  const escolherWorkspace = useSempreAMesma((w: Workspace) => {
    if (w === workspace) return;
    setWorkspace(w);
    guardarWorkspace(w, roteiro);
    // a troca do jeito de ver termina na tela (flushSync) antes de a folha se cortar ou se juntar
    if (visao !== VER_NO[w]) trocarVisao(VER_NO[w]);
    const f = folhaNo(w, comPaginas);
    if (escolhaDaFolha() !== f) escolherAFolha(artigo, f);
    arrumar(w);
  });
  // P29 (teste de uso, 19/12/2026): Alt+1, Alt+2 e Alt+3 trocam o workspace, pela tecla (no Mac, o Option+1 escreve "¡")
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const w = (['decupagem', 'escrita', 'revisao'] as const)[['Digit1', 'Digit2', 'Digit3'].indexOf(e.code)];
      if (!w) return;
      e.preventDefault();
      escolherWorkspace(w);
    };
    addEventListener('keydown', tecla);
    return () => removeEventListener('keydown', tecla);
  }, [escolherWorkspace]);
  // sem espaço para páginas, a folha fica contínua
  const artigoAgora = useRef(artigo);
  artigoAgora.current = artigo;
  useEffect(() => {
    if (!comPaginas && escolhaDaFolha() === 'a4') escolherAFolha(artigoAgora.current, 'unica');
  }, [comPaginas]);
  // no celular de pé (a faixa da Dock), o roteiro fica no Texto (Jean, 19/12)
  useEffect(() => {
    if (celular && visao === 'colunas' && editor) trocarVisao('texto');
  }, [celular, visao, editor, trocarVisao]);

  const folha = useMemo<Omit<FolhaAberta, 'editor' | 'meta' | 'mudarMeta' | 'mudarTrechos' | 'comentarios'>>(
    () => ({ roteiro, artigo, avisar, eu, campoDoTitulo, escreve, celular, visao, trocarVisao, naFolha, alternarFolha, workspace, escolherWorkspace, listas, busca, menu, pino, mapa, barra, dock, polegar, comentarOTexto, enviarPelaTecla }),
    [roteiro, artigo, avisar, eu, campoDoTitulo, escreve, celular, visao, trocarVisao, naFolha, alternarFolha, workspace, escolherWorkspace, listas, busca, menu, pino, mapa, barra, dock, polegar, comentarOTexto, enviarPelaTecla],
  );
  return { folha, grade };
}
