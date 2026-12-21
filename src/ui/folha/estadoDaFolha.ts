/* O estado da folha de escrita que as peças dividem (#612): o workspace, as listas da lateral que a Dock mostra e
   esconde, o buscar, o pino do comentário, o minimapa, a Dock e a grade. Mora na `TelaDeEscrita` (o `useEstadoDaFolha`), que passa
   tudo às peças pelo `ContextoDaFolha`. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Editor } from '@tiptap/core';
import { escolhaDaFolha, lembrarFolha } from '../../dados/armazenamento';
import type { FolhaDoRoteiro } from '../../modelo/folhaDoRoteiro';
import type { Visao } from '../../editor/colunas';
import { trocarAFolha } from '../trocaDaFolha';
import { useMedia } from '../useMedia';
import type { BuscaDaFolha, IdDaLista, ListasDaFolha, LugarDoMenu, MenuDaFolha } from './folhaAberta';
import { guardarWorkspace, workspaceGuardado, type Workspace } from './workspaceGuardado';
import { useDock } from '../Dock';
import { cabeADock, comMapa, gradeDaFolha } from './gradeDaFolha';

/** As listas da lateral, na ordem dela. */
export const IDS_DAS_LISTAS: readonly IdDaLista[] = ['claquete', 'arquivos', 'tempo', 'artes', 'decupagem'];
/** As listas escondidas em cada workspace (as outras à vista). */
export const ESCONDIDAS_NO: Record<Workspace, readonly IdDaLista[]> = { decupagem: ['claquete', 'tempo', 'artes'], escrita: [], revisao: ['arquivos', 'decupagem'] };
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

interface Entrada {
  editor: Editor | null;
  roteiro: string;
  artigo: HTMLElement | null;
  visao: Visao;
  trocarVisao: (v: Visao) => void;
  naFolha: boolean;
  celular: boolean;
  /** a lateral tem a Decupagem (de 1000 px para cima, ou a edição) */
  comDecupagem: boolean;
  /** a lateral tem a claquete (a escrita; a edição só lê a dela) */
  comClaquete: boolean;
}

/** As listas: as que a Dock escondeu, o pedido de abrir uma e as recolhidas, que a lateral conta. */
function useListas(gaveta: boolean, presentes: readonly IdDaLista[]) {
  const [escondidas, setEscondidas] = useState<ReadonlySet<IdDaLista>>(() => new Set(gaveta ? IDS_DAS_LISTAS : []));
  const [recolhidas, setRecolhidas] = useState<ReadonlySet<IdDaLista>>(() => new Set());
  const [pedido, setPedido] = useState<{ id: IdDaLista; vez: number } | null>(null);
  // a gaveta (P25): ao entrar nela, todas fechadas; ao sair, todas à vista
  const gavetaAntes = useRef(gaveta);
  useEffect(() => {
    if (gavetaAntes.current === gaveta) return;
    gavetaAntes.current = gaveta;
    setEscondidas(new Set(gaveta ? IDS_DAS_LISTAS : []));
  }, [gaveta]);
  const abrir = useCallback((id: IdDaLista) => {
    setEscondidas((a) => {
      if (!a.has(id)) return a;
      const n = new Set(a);
      n.delete(id);
      return n;
    });
    setPedido((p) => ({ id, vez: (p?.vez ?? 0) + 1 }));
  }, []);
  const alternar = useCallback(
    (id: IdDaLista) => {
      if (!escondidas.has(id) && recolhidas.has(id)) return abrir(id);
      setEscondidas((a) => {
        const n = new Set(a);
        if (n.has(id)) n.delete(id);
        else n.add(id);
        return n;
      });
    },
    [escondidas, recolhidas, abrir],
  );
  const esconderTodas = useCallback(() => setEscondidas(new Set(IDS_DAS_LISTAS)), []);
  const listas: ListasDaFolha = { presentes, escondidas, recolhidas, alternar, abrir, esconderTodas, gaveta, pedido, contarRecolhidas: setRecolhidas };
  return { listas, setEscondidas };
}

/** A busca da folha: aberta ou não, e onde a caixa mora (na Dock aberta ou solta no alto da folha). */
function useBusca(): BuscaDaFolha {
  const [estado, setEstado] = useState({ aberta: false, comTroca: false, vez: 0 });
  const [lugar, setLugar] = useState<HTMLElement | null>(null);
  const abrir = useCallback((comTroca = false) => setEstado((e) => ({ aberta: true, comTroca: e.aberta ? e.comTroca || comTroca : comTroca, vez: e.vez + 1 })), []);
  const fechar = useCallback(() => setEstado((e) => (e.aberta ? { ...e, aberta: false } : e)), []);
  return { ...estado, abrir, fechar, lugar, guardarLugar: setLugar };
}

/** O menu da folha (o clique direito, o "···" da barra da seleção e o "mais" da barra do polegar): onde ele abre. */
function useMenu(): MenuDaFolha {
  const [lugar, setLugar] = useState<LugarDoMenu | null>(null);
  // no toque (ou na janela estreita), o menu é a folha de baixo
  const abrir = useCallback((l: Omit<LugarDoMenu, 'toque'>) => setLugar({ ...l, toque: matchMedia('(pointer: coarse)').matches || innerWidth <= 600 }), []);
  const fechar = useCallback(() => setLugar(null), []);
  return { lugar, abrir, fechar };
}

export function useEstadoDaFolha({ editor, roteiro, artigo, visao, trocarVisao, naFolha, celular, comDecupagem, comClaquete }: Entrada) {
  const comPaginas = !useMedia(SEM_PAGINAS);
  const media = useMedia(GRADE_MEDIA);
  const gaveta = !celular && !naFolha && media;
  const presentes = useMemo(() => IDS_DAS_LISTAS.filter((id) => (id === 'decupagem' ? comDecupagem : id === 'claquete' ? comClaquete : true)), [comDecupagem, comClaquete]);
  const { listas, setEscondidas } = useListas(gaveta, presentes);
  const busca = useBusca();
  const menu = useMenu();
  const [pinando, setPinando] = useState(false);
  const alternarPino = useCallback(() => setPinando((v) => !v), []);
  const pararPino = useCallback(() => setPinando(false), []);
  const [mapa, setMapa] = useState(true);
  const alternarMapa = useCallback(() => setMapa((v) => !v), []);
  // a Dock e a grade da folha: a Dock abre ao lado da folha só quando cabe (sem espaço, abre por cima)
  const vw = useLarguraDaJanela();
  const semLado = !presentes.some((id) => !listas.escondidas.has(id));
  const dock = useDock({ chave: CHAVE_DA_DOCK, faixa: celular, cabe: cabeADock({ vw, naFolha, semLado, mapa }) });
  const grade = gradeDaFolha({ vw, naFolha, semLado, mapa, forma: dock.forma, celular, gaveta });

  // o workspace (Jean, 19/12): arruma o jeito de ver, a folha e as listas
  const [workspace, setWorkspace] = useState<Workspace>(() => workspaceGuardado(roteiro));
  const agora = useRef({ visao, trocarVisao, artigo, gaveta, comPaginas, workspace, abrir: listas.abrir });
  agora.current = { visao, trocarVisao, artigo, gaveta, comPaginas, workspace, abrir: listas.abrir };
  const escolherWorkspace = useCallback(
    (w: Workspace) => {
      const a = agora.current;
      if (w === a.workspace) return;
      setWorkspace(w);
      guardarWorkspace(w, roteiro);
      if (a.visao !== VER_NO[w]) a.trocarVisao(VER_NO[w]);
      const f = folhaNo(w, a.comPaginas);
      if (escolhaDaFolha() !== f) setTimeout(() => escolherAFolha(agora.current.artigo, f), 60);
      // P25: na tela pequena, a gaveta das listas continua fechada (abre pelos ícones)
      setEscondidas(new Set(a.gaveta ? IDS_DAS_LISTAS : ESCONDIDAS_NO[w]));
      if (w === 'decupagem' && !a.gaveta) setTimeout(() => (agora.current.abrir('arquivos'), agora.current.abrir('decupagem')), 400);
    },
    [roteiro, setEscondidas],
  );
  // o roteiro que abre já no workspace Decupagem (o "Seguir para a decupagem" da etapa, ou o guardado) fica nas Colunas,
  // com os Arquivos e a Decupagem abertos, como quem escolhe a Decupagem na Dock; espera o texto chegar na folha
  const pronto = !!editor && !!artigo;
  useEffect(() => {
    if (!pronto) return;
    const t = setTimeout(() => {
      const a = agora.current;
      // quem já trocou de workspace nesse meio-tempo não volta para as Colunas
      if (a.workspace !== 'decupagem') return;
      if (a.visao !== 'colunas') a.trocarVisao('colunas');
      if (!a.gaveta) {
        a.abrir('arquivos');
        a.abrir('decupagem');
      }
    }, 700);
    return () => clearTimeout(t);
  }, [pronto]);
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
  useEffect(() => {
    if (!comPaginas && escolhaDaFolha() === 'a4') escolherAFolha(agora.current.artigo, 'unica');
  }, [comPaginas]);
  // no celular de pé (a faixa da Dock), o roteiro fica no Texto (Jean, 19/12)
  useEffect(() => {
    if (celular && visao === 'colunas' && editor) trocarVisao('texto');
  }, [celular, visao, editor, trocarVisao]);

  return { workspace, escolherWorkspace, listas, busca, menu, pinando, alternarPino, pararPino, mapa, alternarMapa, comPaginas, dock, grade, cabeOMapa: comMapa(vw) };
}
