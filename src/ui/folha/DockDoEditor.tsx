/* Peça nova: a Dock do editor de roteiro (o pedido de 19/12). Por dentro, é a Dock das Produções (as mesmas classes, o
   `SeletorComIcones`, a `PilulaDeFiltro`, o recolher e a faixa do celular), com outras seções:
   - LAYOUT: Texto · Colunas · Folha (o seletor que hoje fica embaixo do título sai de lá e vem para cá);
   - FOLHA: Páginas · Contínua (hoje no "···"), o minimapa e os pontos da folha (a "Textura do papel" das
     Preferências: a mesma escolha);
   - COMENTAR: com um trecho selecionado, comenta o trecho; sem seleção, prende o comentário na folha (fora do texto ou
     numa imagem colada);
   - LISTAS: mostrar ou esconder as listas da direita (a claquete, os arquivos, o tempo, as artes e a decupagem).
   No app, seria a `DockDasProducoes` com as seções como opção (a mesma peça, não uma cópia). Aqui ela mexe na folha
   real pelos controles que a folha já tem (o seletor do Ver e o "···"), para o protótipo não precisar de outro editor. */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent as EventoDoMouse, type RefObject } from 'react';
import { SeletorComIcones } from '../IconeDoSeletor';
import { Icone, type NomeIcone } from '../icones';
import { PilulaDeFiltro } from '../pecas';
import { pecaNova } from './pecaNova';
import { atalho } from '../util';
import { aplicarTexturaDoPapel } from '../TexturaDoPapel';
import { useMidia } from './pagina';
import './dockDoEditor.css';

type Ver = 'texto' | 'colunas';
type Folha = 'a4' | 'unica';
/** A: cada lista liga e desliga; B: a coluna inteira; C: as listas embaixo da Dock. */
export type Arranjo = 'cada' | 'coluna' | 'na-dock';

const VER: { id: Ver; nome: string; icone: NomeIcone; dica: string }[] = [
  { id: 'texto', nome: 'Texto', icone: 'corrido', dica: 'O texto corrido' },
  { id: 'colunas', nome: 'Colunas', icone: 'colunas', dica: 'Vídeo | áudio, como roteiro de TV' },
];
const FOLHA: { id: Folha; nome: string; icone: NomeIcone; dica: string }[] = [
  { id: 'a4', nome: 'Páginas', icone: 'paginas', dica: 'Páginas A4, como sai na impressão' },
  { id: 'unica', nome: 'Contínua', icone: 'continua', dica: 'Uma folha só, comprida' },
];
/* Os workspaces do editor (Jean, 19/12: "um para a decupagem, um para escrita e marcação dos metadados e um para a
   revisão geral (incluindo gramática)"; o seletor na Dock, que fica à vista também no modo Folha). Cada um arruma a
   folha e a lateral com o que já existe; o que for de cada um continua livre para mudar depois. */
type Workspace = 'decupagem' | 'escrita' | 'revisao';
const WORKSPACES: { id: Workspace; nome: string; icone: NomeIcone; dica: string }[] = [
  { id: 'decupagem', nome: 'Decupagem', icone: 'decupagem', dica: 'Decupagem: as Colunas, com os Arquivos e a Decupagem abertos; a barra da seleção só com o timecode (TC) e o arquivo (Alt+1)' },
  { id: 'escrita', nome: 'Escrita', icone: 'pena', dica: 'Escrita e metadados: o texto, a claquete, o tempo e as artes (Alt+2)' },
  { id: 'revisao', nome: 'Revisão', icone: 'certo', dica: 'Revisão geral: a folha em páginas e os comentários (Alt+3)' },
];
const lerWorkspace = (): Workspace => {
  try {
    const w = localStorage.getItem('pr-workspace');
    return w === 'decupagem' || w === 'revisao' ? w : 'escrita';
  } catch {
    return 'escrita';
  }
};
/** As listas escondidas em cada workspace (as outras à vista). */
const ESCONDIDAS_NO: Record<Workspace, string[]> = { decupagem: ['claquete', 'tempo', 'artes'], escrita: [], revisao: ['arquivos', 'decupagem'] };
/** Abre um cartão da lateral recolhido (a seta dele). */
const abrirCartao = (nome: string) => document.querySelector<HTMLButtonElement>(`.prod-grupo-chev[aria-label="Mostrar ${nome}"]`)?.click();

const tem = (el: Element, s: string) => el.matches(s) || !!el.querySelector(s);
const LISTAS: { id: string; nome: string; icone: NomeIcone; acha: (el: Element) => boolean }[] = [
  { id: 'claquete', nome: 'Claquete', icone: 'claquete', acha: (el) => tem(el, '.claquete-da-escrita') },
  { id: 'arquivos', nome: 'Arquivos', icone: 'pasta', acha: (el) => tem(el, '.material-do-roteiro') },
  { id: 'tempo', nome: 'Tempo', icone: 'relogio', acha: (el) => tem(el, '.cartao-do-tempo') },
  { id: 'artes', nome: 'Artes', icone: 'arte', acha: (el) => tem(el, '.artes-da-escrita') },
  { id: 'decupagem', nome: 'Decupagem', icone: 'decupagem', acha: (el) => tem(el, '.decupagem-na-lateral') },
];
const listaDe = (el: Element) => LISTAS.find((l) => l.acha(el))?.id;

/* ---------- a folha real: ler e mexer pelos controles que ela já tem ---------- */

/* O modo Folha saiu do seletor (pedido de 19/12): ele é o botão de expandir no canto da folha (a peça nova
   `ExpandirAFolha`), e a Dock continua à vista nele. No modo Folha, o Texto · Colunas da Dock troca a visão da Folha (o
   seletor do Sair da Folha do app, que a Dock substitui). */
function lerAFolha(main: HTMLElement) {
  const artigo = main.querySelector('.folha-escrita');
  const naFolha = !!main.closest('.modo-folha') || !!artigo?.classList.contains('modo-folha');
  const ver = (naFolha
    ? document.querySelector<HTMLElement>('.sair-da-folha-escrita [aria-checked="true"]')?.dataset.escrita
    : document.querySelector<HTMLElement>('.escrita-ver-seletor [aria-checked="true"]')?.dataset.ver) ?? 'texto';
  return { ver: (ver === 'colunas' ? 'colunas' : 'texto') as Ver, folha: (artigo?.classList.contains('em-a4') ? 'a4' : 'unica') as Folha, naFolha };
}
function verComo(v: Ver, naFolha: boolean) {
  document.querySelector<HTMLButtonElement>(naFolha ? `.sair-da-folha-escrita [data-escrita="${v}"]` : `.escrita-ver-seletor [data-ver="${v}"]`)?.click();
}
/** Páginas ou Contínua: a escolha mora no "···" da folha; o menu abre e fecha escondido. */
function folhaEm(f: Folha) {
  const mais = document.getElementById('escrita-mais');
  if (!mais) return;
  document.body.dataset.prMenuEscondido = '';
  if (mais.getAttribute('aria-expanded') !== 'true') mais.click();
  requestAnimationFrame(() => {
    document.querySelector<HTMLButtonElement>(`.folha-do-texto.no-menu [data-folha="${f}"]`)?.click();
    requestAnimationFrame(() => {
      if (mais.getAttribute('aria-expanded') === 'true') mais.click();
      delete document.body.dataset.prMenuEscondido;
    });
  });
}

/** Esconder ou mostrar um cartão da lateral abrindo e fechando a vaga dele, como as vagas do app: a altura e o vão
    deslizam, e os outros cartões andam para o lugar (sem animação, direto). */
function mostrar(el: HTMLElement, visivel: boolean) {
  const escondido = el.hasAttribute('data-pr-escondida');
  const indo = el.dataset.prLista;
  if (!indo && visivel === !escondido) return;
  if (indo === (visivel ? 'entrando' : 'saindo')) return;
  const limpar = () => {
    for (const k of ['height', 'marginBottom', 'opacity', 'overflow', 'transition'] as const) el.style[k] = '';
    delete el.dataset.prLista;
  };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    limpar();
    if (visivel) el.removeAttribute('data-pr-escondida');
    else el.setAttribute('data-pr-escondida', '');
    return;
  }
  const pai = el.parentElement && getComputedStyle(el.parentElement).display === 'contents' ? el.parentElement.parentElement : el.parentElement;
  const vao = pai ? parseFloat(getComputedStyle(pai).rowGap) || 0 : 0;
  const andar = 'height var(--medio) var(--suave), margin-bottom var(--medio) var(--suave), opacity var(--rapido) var(--suave)';
  const fim = (depois: () => void) => {
    const marca = (el.dataset.prVez = String(Date.now() + Math.random()));
    let feito = false;
    const acabar = (e?: TransitionEvent) => {
      if (feito || (e && (e.target !== el || e.propertyName !== 'height')) || el.dataset.prVez !== marca) return;
      feito = true;
      el.removeEventListener('transitionend', acabar);
      depois();
    };
    el.addEventListener('transitionend', acabar);
    setTimeout(() => acabar(), 700);
  };
  if (!visivel) {
    el.style.transition = 'none';
    el.style.overflow = 'hidden';
    el.style.height = `${el.offsetHeight}px`;
    void el.offsetHeight;
    el.dataset.prLista = 'saindo';
    el.style.transition = andar;
    el.style.height = '0px';
    el.style.marginBottom = `${-vao}px`;
    el.style.opacity = '0';
    fim(() => {
      el.setAttribute('data-pr-escondida', '');
      limpar();
    });
    return;
  }
  el.removeAttribute('data-pr-escondida');
  el.style.transition = 'none';
  el.style.height = '';
  const altura = el.offsetHeight;
  el.style.overflow = 'hidden';
  el.style.height = '0px';
  el.style.marginBottom = `${-vao}px`;
  el.style.opacity = '0';
  void el.offsetHeight;
  el.dataset.prLista = 'entrando';
  el.style.transition = andar;
  el.style.height = `${altura}px`;
  el.style.marginBottom = '0px';
  el.style.opacity = '1';
  fim(limpar);
}

/* ---------- o lugar da Dock na grade da folha ---------- */

/** As medidas da escrita de hoje (escrita.css e minimapa.css): a folha fica com a mesma largura de hoje, e a Dock abre
    só quando cabe ao lado dela, sem nunca cobrir o texto. */
const LARGURA = 1320;
const RECUO = 32;
const VAO = 24;
const MAPA = 80;
const DOCK = { aberta: 248, naDock: 300, recolhida: 52 };
/** A página do modo Folha: uma A4 na tela (escrita.css). */
const FOLHA_FOCADA = 794;
const larguraDoLado = (vw: number) => Math.min(340, Math.max(280, 280 + (vw - 1280) * 0.375));
const comMapa = (vw: number) => vw >= 1360;
/** A largura da folha hoje, sem a Dock. */
const folhaDeHoje = (vw: number) => LARGURA - 2 * RECUO - (comMapa(vw) ? MAPA + VAO : 0) - larguraDoLado(vw) - VAO;
/** As colunas da grade: a Dock, o mapa (com espaço), a folha e, fora do C, as listas. */
/* O minimapa fica colado na folha, como no app (Jean, 19/12): ele e o vão de 24 px entram na coluna da folha, e só os
   vãos entre as colunas e as bordas crescem com a sobra da janela. */
const recuoDoMapa = (vw: number, comOMapa: boolean) => (comMapa(vw) && comOMapa ? MAPA + VAO : 0);
/** A folha mais larga que o app (Jean, 19/12: "a folha está me parecendo muito estreita"): ela fica com a sobra da
    janela, da largura de hoje até este máximo. A Dock e as listas não mudam; só a folha cresce. */
const FOLHA_MAXIMA = 960;
function colunas(vw: number, arranjo: Arranjo, dock: number, semLado: boolean, comOMapa: boolean): number[] {
  const lado = arranjo === 'na-dock' || semLado ? 0 : larguraDoLado(vw) + VAO;
  const sobra = vw - 2 * RECUO - dock - VAO - lado - recuoDoMapa(vw, comOMapa);
  const folha = recuoDoMapa(vw, comOMapa) + Math.max(folhaDeHoje(vw), Math.min(FOLHA_MAXIMA, sobra));
  if (arranjo === 'na-dock') return [dock, folha];
  return [dock, folha, semLado ? 0 : larguraDoLado(vw)];
}
const precisa = (cols: number[]) => cols.reduce((a, b) => a + b, 0) + VAO * (cols.length - 1) + 2 * RECUO;
function useLarguraDaJanela() {
  const [vw, setVw] = useState(() => innerWidth);
  useEffect(() => {
    const mudou = () => setVw(innerWidth);
    addEventListener('resize', mudou);
    return () => removeEventListener('resize', mudou);
  }, []);
  return vw;
}

interface Props {
  /** o `main.escrita` da folha, onde a Dock entra como a primeira coluna */
  main: HTMLElement;
  arranjo: Arranjo;
  /** o pino do comentário na folha: ligado, o próximo clique na folha prende um comentário ali */
  pinando: boolean;
  alternarPino: () => void;
  /** a cena "sem-listas": começa com as listas escondidas */
  semListas?: boolean;
}

function Dock({ main, arranjo, pinando, alternarPino, semListas = false }: Props) {
  const celular = useMidia('(max-width: 600px)');
  const vw = useLarguraDaJanela();
  const [aberta, setAberta] = useState(arranjo !== 'coluna');
  useEffect(() => setAberta(arranjo !== 'coluna'), [arranjo]);

  // o que a folha mostra agora (o seletor do Ver, as páginas, a vista Folha) e as listas que a lateral tem
  const [folha, setFolha] = useState(() => lerAFolha(main));
  const [presentes, setPresentes] = useState<string[]>([]);
  const [recolhidas, setRecolhidas] = useState<string[]>([]);
  useEffect(() => {
    let quadro = 0;
    const ler = () => {
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(() => {
        const f = lerAFolha(main);
        setFolha((a) => (a.ver === f.ver && a.folha === f.folha && a.naFolha === f.naFolha ? a : f));
        setNaFolhaAgora(f.naFolha);
        const lado = main.querySelector(':scope > aside');
        const ids = lado ? [...lado.children].map(listaDe).filter((x): x is string => !!x) : [];
        setPresentes((a) => (a.join() === ids.join() ? a : ids));
        // P19: as listas à vista, mas recolhidas (só a cabeça)
        const rec = lado ? [...lado.children].filter((el) => el.querySelector('.prod-grupo-chev')?.getAttribute('aria-expanded') === 'false').map(listaDe).filter((x): x is string => !!x) : [];
        setRecolhidas((a) => (a.join() === rec.join() ? a : rec));
      });
    };
    ler();
    const o = new MutationObserver(ler);
    o.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'aria-checked', 'aria-expanded'] });
    return () => {
      o.disconnect();
      cancelAnimationFrame(quadro);
    };
  }, [main]);

  // as listas à vista (A e C) e a coluna inteira (B)
  const [escondidas, setEscondidas] = useState<ReadonlySet<string>>(() => new Set(semListas ? LISTAS.map((l) => l.id) : []));
  const [coluna, setColuna] = useState(!semListas);
  useEffect(() => {
    setEscondidas(new Set(semListas ? LISTAS.map((l) => l.id) : []));
    setColuna(!semListas);
  }, [semListas, arranjo]);
  // o workspace: arruma o jeito de ver, a folha e as listas; o da barra da seleção e o da gramática leem o atributo
  const [workspace, setWorkspace] = useState<Workspace>(lerWorkspace);
  useEffect(() => {
    document.documentElement.dataset.prWorkspace = workspace;
    return () => void delete document.documentElement.dataset.prWorkspace;
  }, [workspace]);
  // o roteiro que abre já no workspace Decupagem (o "Seguir para a decupagem" da etapa, ou o guardado) fica nas Colunas,
  // com os Arquivos e a Decupagem abertos, como quem escolhe a Decupagem na Dock
  useEffect(() => {
    const t = setTimeout(() => {
      if (workspace !== 'decupagem') return;
      const agora = lerAFolha(main);
      if (agora.ver !== 'colunas') verComo('colunas', agora.naFolha);
      abrirCartao('Arquivos');
      abrirCartao('Decupagem');
    }, 700);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const escolherWorkspace = (w: Workspace) => {
    setWorkspace(w);
    try {
      localStorage.setItem('pr-workspace', w);
    } catch {
      // sem armazenamento, vale até recarregar
    }
    const agora = lerAFolha(main);
    const ver: Ver = w === 'decupagem' ? 'colunas' : 'texto';
    if (agora.ver !== ver) verComo(ver, agora.naFolha);
    const folhaDoWs: Folha = w === 'revisao' && !semPaginas ? 'a4' : 'unica';
    if (agora.folha !== folhaDoWs) setTimeout(() => folhaEm(folhaDoWs), 60);
    // P25: na tela pequena, a gaveta das listas continua fechada (abre pelos ícones)
    setEscondidas(new Set(gaveta ? LISTAS.map((l) => l.id) : ESCONDIDAS_NO[w]));
    if (w === 'decupagem' && !gaveta) setTimeout(() => (abrirCartao('Arquivos'), abrirCartao('Decupagem')), 400);
    // P41: sem o aviso "Workspace: Escrita" (a Dock já mostra qual está escolhido)
  };
  // P29 (teste de uso, 19/12/2026): Alt+1, Alt+2 e Alt+3 trocam o workspace, pela tecla (no Mac, o Option+1 escreve "¡")
  const escolherRef = useRef(escolherWorkspace);
  escolherRef.current = escolherWorkspace;
  const workspaceRef = useRef(workspace);
  workspaceRef.current = workspace;
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const w = WORKSPACES[['Digit1', 'Digit2', 'Digit3'].indexOf(e.code)]?.id;
      if (!w) return;
      e.preventDefault();
      if (w !== workspaceRef.current) escolherRef.current(w);
    };
    addEventListener('keydown', tecla);
    return () => removeEventListener('keydown', tecla);
  }, []);
  /** P19 (teste de uso, 19/12/2026): mostra a lista, a desdobra (se está recolhida) e rola até ela. */
  const abrirLista = useCallback(
    (id: string) => {
      setEscondidas((a) => {
        if (!a.has(id)) return a;
        const n = new Set(a);
        n.delete(id);
        return n;
      });
      // depois que a vaga abre: a seta do cartão recolhido e a rolagem até ele
      setTimeout(() => {
        const el = [...(main.querySelector(':scope > aside')?.children ?? [])].find((x) => listaDe(x) === id) as HTMLElement | undefined;
        if (!el) return;
        const seta = el.querySelector<HTMLButtonElement>('.prod-grupo-chev');
        if (seta?.getAttribute('aria-expanded') === 'false') seta.click();
        requestAnimationFrame(() => el.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
      }, 60);
    },
    [main],
  );
  useEffect(() => {
    const pedido = (e: Event) => abrirLista(String((e as CustomEvent<string>).detail));
    addEventListener('pr-abrir-lista', pedido);
    return () => removeEventListener('pr-abrir-lista', pedido);
  }, [abrirLista]);
  // o clique no ícone da lista: escondida, mostra; à vista mas recolhida, abre (P19: antes, escondia); aberta, esconde
  const alternarLista = (id: string) => {
    if (!escondidas.has(id) && recolhidas.includes(id)) return abrirLista(id);
    setEscondidas((a) => {
      const n = new Set(a);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  };
  const rotuloDaLista = (l: { id: string; nome: string }, curto: boolean) =>
    escondidas.has(l.id) ? `Mostrar ${curto ? '' : 'a lista '}${l.nome}` : recolhidas.includes(l.id) ? `Abrir ${l.nome}` : `Esconder ${curto ? '' : 'a lista '}${l.nome}`;
  const algumaAVista = presentes.some((id) => !escondidas.has(id));
  const semLado = arranjo === 'coluna' ? !coluna : !algumaAVista;
  // a Dock só abre com espaço ao lado da folha (na largura de hoje); sem espaço, fica recolhida, sem cobrir o texto
  const larguraAberta = arranjo === 'na-dock' ? DOCK.naDock : DOCK.aberta;
  // o minimapa e os pontos da folha ficam na Dock, no fim (Jean, 19/12: "pedi para manter o controle de visibilidade
  // deles e da textura nessa tela"); os pontos são a mesma escolha da Textura do papel do perfil
  const [mapa, setMapa] = useState(true);
  const [pontos, setPontos] = useState(() => document.documentElement.getAttribute('data-textura') !== 'sem');
  const alternarPontos = () => {
    const agora = !pontos;
    setPontos(agora);
    try {
      aplicarTexturaDoPapel(agora ? 'com' : 'sem');
    } catch {
      if (agora) document.documentElement.removeAttribute('data-textura');
      else document.documentElement.setAttribute('data-textura', 'sem');
    }
  };
  // a folha em páginas só existe no computador, sem toque e no Texto (o ForaDaFolha do app): fora disso, o seletor
  // da folha sai da Dock (a análise de UI, 19/12)
  const semPaginas = useMidia('(max-width: 1279px), (pointer: coarse)');
  // no modo Folha (focado): a Dock, a folha no meio e o mesmo espaço do outro lado; sem o mapa e sem as listas
  const [naFolhaAgora, setNaFolhaAgora] = useState(false);
  const colunasDaFolha = (dock: number) => [dock, FOLHA_FOCADA, dock];
  const cabe = naFolhaAgora ? vw > 600 && precisa(colunasDaFolha(DOCK.aberta)) <= vw : vw > 1180 && precisa(colunas(vw, arranjo, larguraAberta, semLado, mapa)) <= vw;
  // P25 (teste de uso, 19/12/2026): sem espaço ao lado da folha, a seta abre a Dock por cima dela (antes, a seta ficava
  // sempre apagada); fecha com o Esc, o clique fora ou o recolher
  const [sobreposta, setSobreposta] = useState(false);
  useEffect(() => {
    if (cabe || celular) setSobreposta(false);
  }, [cabe, celular]);
  const forma = celular ? 'faixa' : (aberta && cabe) || sobreposta ? 'aberta' : 'recolhida';
  // P25 (teste de uso, 19/12/2026): sem espaço ao lado da folha (a grade média), as listas não descem para depois da
  // folha: abrem por cima dela, numa gaveta na direita, pelos ícones da Dock; o Esc e o clique fora fecham a gaveta
  const gaveta = !celular && !folha.naFolha && vw <= 1180 && arranjo !== 'coluna';
  const gavetaAntes = useRef(gaveta);
  useEffect(() => {
    if (gavetaAntes.current === gaveta) return;
    gavetaAntes.current = gaveta;
    if (!semListas) setEscondidas(new Set(gaveta ? LISTAS.map((l) => l.id) : []));
  }, [gaveta, semListas]);
  useEffect(() => {
    // a primeira vez, já na tela pequena: a gaveta começa fechada
    if (gaveta && !semListas) setEscondidas(new Set(LISTAS.map((l) => l.id)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const gavetaAberta = gaveta && presentes.some((id) => !escondidas.has(id));
  useEffect(() => {
    main.toggleAttribute('data-pr-gaveta', gaveta);
    return () => main.removeAttribute('data-pr-gaveta');
  }, [main, gaveta]);
  useEffect(() => {
    if (!gavetaAberta) return;
    const fechar = () => setEscondidas(new Set(LISTAS.map((l) => l.id)));
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('[role="menu"], [role="listbox"], [role="dialog"], .balao-comentario.ativo')) fechar();
    };
    const fora = (e: PointerEvent) => {
      const alvo = e.target as Element;
      if (!alvo.closest?.('main > aside, [data-peca-nova="DockDoEditor"], [role="menu"], [role="listbox"], [role="dialog"], .escolha-no-balao-menu, [data-balao]')) fechar();
    };
    addEventListener('keydown', tecla);
    document.addEventListener('pointerdown', fora, true);
    return () => {
      removeEventListener('keydown', tecla);
      document.removeEventListener('pointerdown', fora, true);
    };
  }, [gavetaAberta]);
  useEffect(() => {
    if (!sobreposta) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('[role="menu"], [role="listbox"], [role="dialog"]')) setSobreposta(false);
    };
    const fora = (e: PointerEvent) => {
      if (!eu.current?.contains(e.target as Node) && !(e.target as Element).closest?.('[role="menu"], [role="listbox"]')) setSobreposta(false);
    };
    addEventListener('keydown', tecla);
    document.addEventListener('pointerdown', fora, true);
    return () => {
      removeEventListener('keydown', tecla);
      document.removeEventListener('pointerdown', fora, true);
    };
  }, [sobreposta]);
  const larga = forma === 'aberta';

  // a folha com a Dock: as marcas no main (o CSS da peça nova arruma a grade) e cada cartão da lateral
  useLayoutEffect(() => {
    main.dataset.prDock = forma;
    main.dataset.prArranjo = arranjo;
    if (folha.naFolha) main.dataset.prNaFolha = '';
    else delete main.dataset.prNaFolha;
    if (semLado && arranjo !== 'na-dock') main.dataset.prSemLado = '';
    else delete main.dataset.prSemLado;
    if (mapa) delete main.dataset.prSemMapa;
    else main.dataset.prSemMapa = '';
    const grade = celular ? 'faixa' : folha.naFolha ? 'folha' : vw > 1180 ? 'larga' : 'media';
    main.dataset.prGrade = grade;
    const v = (k: string, x: string) => main.style.setProperty(k, x);
    if (grade === 'folha') {
      const cols = colunasDaFolha(forma === 'aberta' ? DOCK.aberta : DOCK.recolhida);
      v('--pr-colunas', `${cols[0]}px minmax(0, ${FOLHA_FOCADA}px) ${cols[2]}px`);
      v('--pr-maximo', `${precisa(cols)}px`);
      return;
    }
    if (grade !== 'larga') return;
    const dock = forma === 'aberta' ? larguraAberta : DOCK.recolhida;
    const cols = colunas(vw, arranjo, dock, semLado, mapa);
    const folhaCol = 2;
    v('--pr-recuo-mapa', `${recuoDoMapa(vw, mapa)}px`);
    v('--pr-colunas', cols.map((c, i) => (i === folhaCol - 1 ? `minmax(0, ${c}px)` : `${c}px`)).join(' '));
    // os vãos de sempre (24 px) e as bordas de 32 px: as listas coladas na folha (Jean, 19/12: a crítica da margem
    // era a sombra das listas, não os vãos da página)
    v('--pr-maximo', `${precisa(cols)}px`);
    v('--pr-col-folha', String(folhaCol));
    v('--pr-col-lado', arranjo === 'na-dock' ? '1' : String(folhaCol + 1));
    v('--pr-linha-lado', arranjo === 'na-dock' ? '2' : '1');
    v('--pr-linhas-dock', arranjo === 'na-dock' ? '1' : '1 / span 2');
  }, [main, forma, arranjo, semLado, folha.naFolha, celular, vw, larguraAberta, mapa]);
  useEffect(
    () => () => {
      for (const k of ['prDock', 'prArranjo', 'prNaFolha', 'prSemLado', 'prGrade', 'prSemMapa']) delete main.dataset[k];
      for (const k of ['--pr-colunas', '--pr-recuo-mapa', '--pr-maximo', '--pr-col-folha', '--pr-col-lado', '--pr-linha-lado', '--pr-linhas-dock', '--pr-altura-da-dock']) main.style.removeProperty(k);
    },
    [main],
  );
  useEffect(() => {
    const lado = main.querySelector(':scope > aside');
    if (!lado) return;
    for (const el of lado.children) {
      const id = listaDe(el);
      if (id) mostrar(el as HTMLElement, arranjo === 'coluna' || !escondidas.has(id));
    }
  }, [main, escondidas, arranjo, presentes]);

  // C: a altura da Dock, para as listas pararem logo embaixo dela ao rolar
  const eu = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = eu.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => main.style.setProperty('--pr-altura-da-dock', `${el.offsetHeight}px`));
    ro.observe(el);
    return () => ro.disconnect();
  }, [main, forma]);
  // P25 (teste de uso, 19/12/2026): a Dock cabe entre onde ela está e o rodapé, e rola por dentro; antes, na janela
  // baixa, o último botão ficava escondido embaixo do rodapé
  useLayoutEffect(() => {
    const el = eu.current;
    if (!el || forma === 'faixa') return;
    let quadro = 0;
    const medir = () => {
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(() => {
        const rodape = document.querySelector('.rodape-da-escrita')?.getBoundingClientRect().height ?? 0;
        const topo = Math.max(el.getBoundingClientRect().top, 16);
        el.style.maxHeight = `${Math.max(160, innerHeight - topo - rodape - 12)}px`;
      });
    };
    medir();
    addEventListener('scroll', medir, true);
    addEventListener('resize', medir);
    return () => {
      cancelAnimationFrame(quadro);
      removeEventListener('scroll', medir, true);
      removeEventListener('resize', medir);
      el.style.maxHeight = '';
    };
  }, [forma]);

  const seletorDoWorkspace = (
    <SeletorComIcones
      rotulo="Workspace"
      dado="dock-workspace"
      opcoes={WORKSPACES.map((o) => ({ id: o.id, nome: o.nome, dica: o.dica, icone: <Icone nome={o.icone} tam={14} traco={2} /> }))}
      escolhida={workspace}
      escolher={(w) => w !== workspace && escolherWorkspace(w)}
      soIcone={!larga}
      dePe={forma === 'recolhida'}
    />
  );
  const seletorDoVer = (
    <SeletorComIcones
      rotulo="Ver o roteiro como"
      dado="dock-ver"
      opcoes={VER.map((o) => ({ id: o.id, nome: o.nome, dica: o.dica, icone: <Icone nome={o.icone} tam={14} traco={2} /> }))}
      escolhida={folha.ver}
      escolher={(v) => v !== folha.ver && verComo(v, folha.naFolha)}
      soIcone={!larga}
      dePe={forma === 'recolhida'}
    />
  );
  const seletorDaFolha = (
    <SeletorComIcones
      rotulo="A folha em páginas ou contínua"
      dado="dock-folha"
      opcoes={FOLHA.map((o) => ({ id: o.id, nome: o.nome, dica: o.dica, icone: <Icone nome={o.icone} tam={14} traco={2} /> }))}
      escolhida={folha.folha}
      escolher={(f) => f !== folha.folha && folhaEm(f)}
      soIcone={!larga}
      dePe={forma === 'recolhida'}
    />
  );
  // as páginas valem nos dois jeitos de ver (Jean, 19/12: "não faz sentido ter a opção de imprimir e não ver como fica")
  const mostraFolha = !semPaginas;
  // sem espaço para páginas, a folha fica contínua; no celular de pé, o roteiro fica no Texto (Jean, 19/12)
  useEffect(() => {
    if (semPaginas && folha.folha === 'a4') folhaEm('unica');
  }, [semPaginas, folha.folha]);
  useEffect(() => {
    if (forma === 'faixa' && folha.ver === 'colunas') verComo('texto', folha.naFolha);
  }, [forma, folha.ver, folha.naFolha]);
  const listas = LISTAS.filter((l) => presentes.includes(l.id));
  /** O Comentar na folha da Dock (a análise de UI, 19/12): o clique comenta o trecho inteiro (P20, teste de uso) ou
      prende o comentário num ponto de uma imagem colada; comentar o selecionado fica na barra, no menu e no Ctrl+Alt+M. */
  const comentar = () => {
    if (!pinando) dispatchEvent(new CustomEvent('pr-avisar', { detail: 'Clique num trecho do texto ou numa imagem. Enter: no trecho do cursor. Esc cancela.' }));
    alternarPino();
  };
  const dicaDoComentar = pinando ? 'Comentar na folha: clique num trecho do texto ou numa imagem colada (Esc cancela)' : 'Comentar na folha: um comentário preso a um trecho do texto ou a um ponto de uma imagem colada';
  // o Buscar (a peça nova BuscarNaFolha): abre a caixa no alto da folha; acende enquanto ela está aberta
  const [buscando, setBuscando] = useState(false);
  useEffect(() => {
    const ouvir = (e: Event) => setBuscando(!!(e as CustomEvent<boolean>).detail);
    addEventListener('pr-busca', ouvir);
    return () => removeEventListener('pr-busca', ouvir);
  }, []);
  // o tempo não vem para a Dock (Jean, 19/12: "a Dock é lugar de controles e não infos"): ele fica no rodapé, que voltou
  // com os atalhos mais usados do workspace (a peça AtalhosDoRodape)
  const buscar = () => dispatchEvent(new CustomEvent('pr-buscar', { detail: !buscando }));
  const dicaDoBuscar = `Buscar e substituir (${atalho('Mod-f')})`;
  // o clique na Dock não tira a seleção do texto
  const guardarSelecao = (e: EventoDoMouse) => e.preventDefault();

  const secoes = larga ? (
    <>
      <div className="dock-secao">
        <span className="dock-rotulo">
          Workspace
          <button type="button" className="botao-icone pequeno dock-recolher" aria-label="Recolher a Dock" title="Recolher a Dock" data-dica-lado="cima" onClick={() => (setSobreposta(false), setAberta(false))}>
            <Icone nome="voltar" tam={16} traco={2} />
          </button>
        </span>
        {seletorDoWorkspace}
      </div>
      <div className="dock-secao">
        <span className="dock-rotulo">Layout</span>
        {seletorDoVer}
      </div>
      {/* a folha em páginas só faz sentido no Texto e com espaço para as páginas (a análise de UI, 19/12) */}
      {mostraFolha && (
        <div className="dock-secao">
          <span className="dock-rotulo">Folha</span>
          {seletorDaFolha}
        </div>
      )}
      {/* sem o título da seção: ele só repetiria o nome do botão (19/12) */}
      <div className="dock-secao">
        <span className="dock-pilulas" onMouseDown={guardarSelecao}>
          <PilulaDeFiltro ligado={pinando} alternar={comentar} rotulo={dicaDoComentar}>
            <Icone nome="comentario" tam={14} traco={2} />
            Comentar na folha
          </PilulaDeFiltro>
          <PilulaDeFiltro ligado={buscando} alternar={buscar} rotulo={dicaDoBuscar}>
            <Icone nome="lupa" tam={14} traco={2} />
            Buscar
          </PilulaDeFiltro>
        </span>
        {/* o lugar da busca (a peça BuscarNaFolha abre aqui, sem cobrir a folha) */}
        <div className="pr-busca-lugar" data-pr-busca-lugar="" />
      </div>
      {!folha.naFolha && (
      <div className="dock-secao">
        <span className="dock-rotulo">Listas</span>
        <span className="dock-pilulas" role="group" aria-label="As listas ao lado da folha">
          {arranjo === 'coluna' ? (
            <PilulaDeFiltro ligado={coluna} alternar={() => setColuna((v) => !v)} rotulo={coluna ? 'Esconder a coluna da direita' : 'Mostrar a coluna da direita'}>
              <Icone nome="lateral" tam={14} traco={2} />
              Coluna da direita
            </PilulaDeFiltro>
          ) : (
            listas.map((l) => (
              <PilulaDeFiltro key={l.id} ligado={!escondidas.has(l.id)} alternar={() => alternarLista(l.id)} rotulo={rotuloDaLista(l, false)}>
                <Icone nome={l.icone} tam={14} traco={2} />
                {l.nome}
              </PilulaDeFiltro>
            ))
          )}
        </span>
      </div>
      )}
      {!folha.naFolha && (
        <div className="dock-secao">
          <span className="dock-rotulo">Mostrar</span>
          <span className="dock-pilulas" role="group" aria-label="O que aparece com a folha">
            {comMapa(vw) && (
              <PilulaDeFiltro ligado={mapa} alternar={() => setMapa((v) => !v)} rotulo={mapa ? 'Esconder o minimapa' : 'Mostrar o minimapa'}>
                <Icone nome="minimapa" tam={14} traco={2} />
                Minimapa
              </PilulaDeFiltro>
            )}
            <PilulaDeFiltro ligado={pontos} alternar={alternarPontos} rotulo={pontos ? 'Tirar os pontos da folha' : 'Pôr os pontos na folha'}>
              <Icone nome="papel" tam={14} traco={2} />
              Pontos
            </PilulaDeFiltro>
          </span>
        </div>
      )}
    </>
  ) : (
    <>
      {forma === 'recolhida' && (
        <>
          <button type="button" className="botao-icone dock-abrir" aria-label="Abrir a Dock" title={cabe ? 'Abrir a Dock' : 'Abrir a Dock por cima da folha (Esc fecha)'} onClick={() => (cabe ? setAberta(true) : setSobreposta(true))}>
            <Icone nome="direita" tam={17} traco={1.9} />
          </button>
          <span className="dock-fio" />
        </>
      )}
      {/* no celular de pé (a faixa) não há folhas nem colunas: só o que se usa escrevendo (Jean, 19/12) */}
      {forma !== 'faixa' && seletorDoWorkspace}
      {forma !== 'faixa' && <span className="dock-fio" />}
      {forma !== 'faixa' && seletorDoVer}
      {mostraFolha && forma !== 'faixa' && (
        <>
          <span className="dock-fio" />
          {seletorDaFolha}
        </>
      )}
      <span className="dock-fio" />
      <span className="dock-quadrados" onMouseDown={guardarSelecao}>
        <PilulaDeFiltro ligado={pinando} alternar={comentar} quadrado={dicaDoComentar}>
          <Icone nome="comentario" tam={17} traco={1.9} />
        </PilulaDeFiltro>
        <PilulaDeFiltro ligado={buscando} alternar={buscar} quadrado={dicaDoBuscar}>
          <Icone nome="lupa" tam={17} traco={1.9} />
        </PilulaDeFiltro>
      </span>
      {forma !== 'faixa' && <span className="dock-fio dock-fio-curto" />}
      {forma !== 'faixa' && (
      <span className="dock-quadrados" role="group" aria-label="As listas ao lado da folha">
        {arranjo === 'coluna' ? (
          <PilulaDeFiltro ligado={coluna} alternar={() => setColuna((v) => !v)} quadrado={coluna ? 'Esconder a coluna da direita' : 'Mostrar a coluna da direita'}>
            <Icone nome="lateral" tam={17} traco={1.9} />
          </PilulaDeFiltro>
        ) : (
          listas.map((l) => (
            <PilulaDeFiltro key={l.id} ligado={!escondidas.has(l.id)} alternar={() => alternarLista(l.id)} quadrado={rotuloDaLista(l, true)}>
              <Icone nome={l.icone} tam={17} traco={1.9} />
            </PilulaDeFiltro>
          ))
        )}
      </span>
      )}
      {forma !== 'faixa' && !folha.naFolha && (
        <>
          <span className="dock-fio dock-fio-curto" />
          <span className="dock-quadrados" role="group" aria-label="O que aparece com a folha">
            {comMapa(vw) && (
              <PilulaDeFiltro ligado={mapa} alternar={() => setMapa((v) => !v)} quadrado={mapa ? 'Esconder o minimapa' : 'Mostrar o minimapa'}>
                <Icone nome="minimapa" tam={17} traco={1.9} />
              </PilulaDeFiltro>
            )}
            <PilulaDeFiltro ligado={pontos} alternar={alternarPontos} quadrado={pontos ? 'Tirar os pontos da folha' : 'Pôr os pontos na folha'}>
              <Icone nome="papel" tam={17} traco={1.9} />
            </PilulaDeFiltro>
          </span>
        </>
      )}
    </>
  );

  if (forma === 'faixa')
    return (
      <div ref={eu as unknown as RefObject<HTMLDivElement>} className="dock-faixa-caixa">
        <div className="dock-faixa" role="toolbar" aria-label="Ver e mostrar">
          {secoes}
        </div>
      </div>
    );
  return (
    <aside ref={eu} className="dock-das-producoes" data-forma={forma} data-pr-sobreposta={sobreposta || undefined} aria-label="Ver e mostrar">
      <div key={forma} className="dock-conteudo">
        {secoes}
      </div>
    </aside>
  );
}

export const DockDoEditor = pecaNova('DockDoEditor', Dock);
