import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { armazenamento, listarPrevias, permissoesDeQuemUsa } from '../dados/armazenamento';
import { caminhosDoPapel, type IdDoCaminho } from '../modelo/hoje';
import { TODAS, type Permissao } from '../modelo/papeis';
import type { PapelParaVer } from '../modelo/verComo';
import { lerAvisos, ouvirComentarios } from '../dados/comentarios';
import { ouvirMudancas } from '../dados/eventos';
import { EVENTO_DOS_AVISOS, pedirConversa } from '../dados/conversaDoCard';
import { haFilmeParaRevisar } from '../filmes/andamento';
import { nomesDoTopo, type NomesDoTopo } from '../modelo/nomesDoTopo';
import { Conta, Rabisco } from './pecas';
import { relerComAAbaAVista } from './aoVivo';
import { LER_ANDAMENTO_MS, pendentes } from './fila';
import { haQuantoTempo } from './util';
import { Icone, type NomeIcone } from './icones';
import type { LugarDasBolinhas } from './Presentes';
import { IconeDoSeletor } from './IconeDoSeletor';
import { adiantarTela, telaDoCaminho } from './telasSobDemanda';
import './areas.css';

/** O ícone de um papel no seletor do "ver como" (#276), pelo que ele pode (nunca pelo nome: o papel novo ganha o
    certo sozinho): a chave da Configuração, a semana de quem monta a pauta, as pessoas de quem cuida da escala da arte, a
    arte, a edição, o lápis de quem escreve e o olho de quem só vê. */
export function iconeDoPapel(permissoes: readonly Permissao[]): NomeIcone {
  const tem = (p: Permissao) => permissoes.includes(p);
  if (tem('configuracao')) return 'chave';
  if (tem('pauta')) return 'semana';
  if (tem('escala-arte')) return 'pessoas';
  if (tem('producoes')) return 'arte';
  if (tem('editar')) return 'edicao';
  return tem('escrever') ? 'lapis' : 'olho';
}

/** O Administrador na lista do seletor: a visão de sempre, com tudo o que ele pode. */
const EU = { id: 'admin', nome: 'Administrador' };

/**
 * O seletor ao lado do logo (#101), "PROMeiro / designer ▾", agora o "ver como" do Administrador (#276, a spec #268): só
 * para ele (quem não recebe os papéis do servidor não vê nada). O clique abre a lista dos papéis, cada um só com o ícone e
 * o nome (#326: sem a linha do que o Hoje mostra nem a nota do pé); escolher um troca o app inteiro para a visão daquele
 * papel (#404), sem trocar o perfil nem as permissões de verdade (só a visão; o servidor confere). Com um papel escolhido,
 * o seletor mostra o nome dele e fica marcado (o fundo tingido), para ninguém esquecer. "Administrador" volta à visão de
 * sempre. No tablet, só o ícone do papel; no
 * celular, só a setinha (#311).
 */
export function SeletorDeArea({ papeis, atual, trocar }: { papeis: readonly PapelParaVer[]; atual: PapelParaVer | null; trocar: (papel: PapelParaVer | null) => void }) {
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => !caixa.current?.contains(e.target as Node) && setAberto(false);
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && setAberto(false);
    window.addEventListener('pointerdown', fora, true);
    window.addEventListener('keydown', tecla);
    return () => {
      window.removeEventListener('pointerdown', fora, true);
      window.removeEventListener('keydown', tecla);
    };
  }, [aberto]);
  if (!papeis.length) return null;
  const nome = (atual ?? EU).nome;
  const icone = iconeDoPapel(atual?.permissoes ?? TODAS);
  const opcoes: { papel: PapelParaVer | null; id: string; nome: string; permissoes: readonly Permissao[] }[] = [{ papel: null, ...EU, permissoes: TODAS }, ...papeis.map((p) => ({ papel: p, ...p }))];
  return (
    <span className="caminho-area" ref={caixa}>
      <span className="caminho-area-barra" aria-hidden="true">/</span>
      <button type="button" className={`seletor-area${atual ? ' vendo-como' : ''}`} aria-haspopup="menu" aria-expanded={aberto} aria-label={`Ver o PROMeiro como: ${nome}. Trocar`} title={`Ver o PROMeiro como: ${nome}`} onClick={() => setAberto((v) => !v)}>
        {/* no tablet, o ícone do papel no lugar do nome (#168); no celular, só a setinha (#311) */}
        <span className="seletor-area-icone" aria-hidden="true"><Icone nome={icone} tam={20} /></span>
        <span className="seletor-area-nome">{nome.toLowerCase()}</span>
        <Icone nome="baixo" tam={14} traco={2.2} />
      </button>
      {aberto && (
        <div className="areas-menu" role="menu" aria-label="Ver o PROMeiro como">
          {opcoes.map((o) => {
            const escolhido = o.id === (atual?.id ?? EU.id);
            return (
              <button
                key={o.id}
                type="button"
                className="area-item"
                role="menuitemradio"
                aria-checked={escolhido}
                data-papel={o.id}
                onClick={() => {
                  setAberto(false);
                  trocar(o.papel);
                }}
              >
                <span className="area-bolha"><Icone nome={iconeDoPapel(o.permissoes)} tam={17} /></span>
                <b>{o.nome}</b>
                {escolhido && <span className="area-certo"><Icone nome="certo" tam={16} traco={2.4} /></span>}
              </button>
            );
          })}
        </div>
      )}
    </span>
  );
}

/** De quanto em quanto tempo o topo pergunta se há filme esperando revisão na aba Filmes. */
const FILMES_MS = 30_000;

/** Há filme esperando revisão na aba Filmes (#156), pela lista das prévias: pergunta de tempos em tempos enquanto o
    topo mostra o caminho dos Filmes. Sem resposta, fica como estava. */
function useFilmesParaRevisar(ligado: boolean) {
  const [revisar, setRevisar] = useState(false);
  useEffect(() => {
    if (!ligado) return;
    let vivo = true;
    const perguntar = () => void listarPrevias().then((l) => vivo && setRevisar(haFilmeParaRevisar(l)), () => {});
    perguntar();
    const parar = relerComAAbaAVista(perguntar, FILMES_MS);
    return () => {
      vivo = false;
      parar();
    };
  }, [ligado]);
  return ligado && revisar;
}

/** A Fila no topo (hoje-colunas): quantos roteiros esperam a revisão e a frase da dica ("3 roteiros para revisar · o
    mais antigo chegou há 2 h"), lidos ao abrir, a cada minuto com a aba à vista e quando ela volta. Desligada, ou com a fila vazia, null.
    A tela nova começa com a da anterior (cada tela monta o próprio topo), para o número não piscar nem empurrar os
    caminhos na troca. */
let filaAntes: { n: number; frase: string } | null = null;
function useFilaParaRevisar(ligado: boolean) {
  const [fila, setFila] = useState(filaAntes);
  useEffect(() => {
    if (!ligado) return;
    let vivo = true;
    const ler = () =>
      void armazenamento.listar({ soSemCard: true }).then(
        (l) => {
          if (!vivo) return;
          const p = pendentes(l);
          const maisAntigo = p.map((r) => r.criadoEm ?? r.atualizadoEm).sort()[0];
          const frase = `${p.length} ${p.length === 1 ? 'roteiro para revisar' : 'roteiros para revisar'}${maisAntigo ? ` · o mais antigo chegou ${haQuantoTempo(maisAntigo)}` : ''}`;
          setFila((filaAntes = p.length ? { n: p.length, frase } : null));
        },
        () => {},
      );
    ler();
    const parar = relerComAAbaAVista(ler, LER_ANDAMENTO_MS);
    return () => {
      vivo = false;
      parar();
    };
  }, [ligado]);
  return ligado ? fila : null;
}

/** Os avisos do topo: o comentário novo (#192), a menção na conversa do card (#246) e a aprovação (#425: quantos
    esperam a pessoa aprovar e quantos voltaram para ela corrigir). */
interface AvisosDoTopo {
  roteiros: boolean;
  card: { id: string; claquete: string } | null;
  aprovar: number;
  corrigir: number;
}
const SEM_AVISOS: AvisosDoTopo = { roteiros: false, card: null, aprovar: 0, corrigir: 0 };

/** De quanto em quanto tempo o topo pergunta pelos avisos de comentário, além do aviso ao vivo. */
const AVISOS_MS = 60_000;

/** Os avisos de comentário não vistos (#192): alguém citou a pessoa, ou comentaram num roteiro dela; e os da conversa do
    card (#246): citaram a pessoa num card (o mais recente vem primeiro). Pergunta ao abrir, a cada aviso ao vivo dos
    comentários e de tempos em tempos, enquanto o topo mostra o caminho dos Roteiros ou das Produções. */
function useAvisosDoTopo(ligado: boolean) {
  const [avisos, setAvisos] = useState<AvisosDoTopo>(SEM_AVISOS);
  useEffect(() => {
    if (!ligado) return;
    let vivo = true;
    const perguntar = () =>
      void lerAvisos().then(
        (a) => {
          if (!vivo) return;
          const [id, card] = Object.entries(a.cards)[0] ?? [];
          setAvisos({ roteiros: Object.keys(a.roteiros).length > 0, card: id && card ? { id, claquete: card.claquete } : null, aprovar: a.aprovacao?.aprovar ?? 0, corrigir: a.aprovacao?.corrigir ?? 0 });
        },
        () => {},
      );
    perguntar();
    const parar = ouvirComentarios(perguntar);
    // a aprovação (#425): o roteiro mandado, aprovado ou reprovado acende e apaga a bolinha na hora
    const pararMudancas = ouvirMudancas({ roteiros: true }, perguntar);
    const pararRelogio = relerComAAbaAVista(perguntar, AVISOS_MS);
    // a conversa vista aqui mesmo (#246): o aviso ao vivo não volta para quem viu
    window.addEventListener(EVENTO_DOS_AVISOS, perguntar);
    return () => {
      vivo = false;
      parar();
      pararMudancas();
      pararRelogio();
      window.removeEventListener(EVENTO_DOS_AVISOS, perguntar);
    };
  }, [ligado]);
  return ligado ? avisos : SEM_AVISOS;
}

/** Os caminhos do topo, pela ordem fixa (#168); o Hoje (#269) primeiro. */
export type { IdDoCaminho };

interface Caminho {
  id: IdDoCaminho;
  href: string;
  nome: string;
  icone: NomeIcone;
  ir: () => void;
}

/** O caminho aberto na última linha do logo montada: a tela nova abre com ele e anima a troca (#168). Cada tela monta o
    próprio topo, então a memória fica fora do componente. */
let abertoAntes: IdDoCaminho | undefined;
/** O que o topo de antes mostrava (#305): todos os nomes ou só o do aberto. A tela nova começa igual, sem piscar. */
let nomesAntes: NomesDoTopo = 'ativo';

/** A largura de uma caixa com as margens. */
function comMargens(e: Element) {
  const c = getComputedStyle(e);
  return e.getBoundingClientRect().width + (parseFloat(c.marginLeft) || 0) + (parseFloat(c.marginRight) || 0);
}

/** O espaço que a barra do topo deixa para os caminhos: ela menos o recuo, os vãos e os outros filhos à vista, cada um
    pela `larguraDe`. O espaço (`.espaco`, flex: 1) é a sobra: não conta. */
function espacoDosCaminhos(barra: Element, nav: Element, larguraDe: (e: Element) => number) {
  const cb = getComputedStyle(barra);
  const filhos = [...barra.children].filter((e) => {
    const c = getComputedStyle(e);
    return c.display !== 'none' && c.position !== 'absolute' && c.position !== 'fixed';
  });
  const vaos = (parseFloat(cb.columnGap) || 0) * Math.max(0, filhos.length - 1);
  const outros = filhos.reduce((soma, e) => (e === nav || e.classList.contains('espaco') ? soma : soma + larguraDe(e)), 0);
  return barra.clientWidth - (parseFloat(cb.paddingLeft) || 0) - (parseFloat(cb.paddingRight) || 0) - outros - vaos - (comMargens(nav) - nav.getBoundingClientRect().width);
}

/** A menor largura dos caminhos: o aberto com o nome inteiro e os fechados no `min-width` do CSS (ou no recuo deles). */
function menorLarguraDosCaminhos(nav: Element) {
  const cn = getComputedStyle(nav);
  const caminhos = [...nav.children].filter((a) => getComputedStyle(a).display !== 'none');
  const px = (v: string) => parseFloat(v) || 0;
  const cada = caminhos.map((a) => {
    const c = getComputedStyle(a);
    const largura = (s: string) => a.querySelector(s)?.getBoundingClientRect().width ?? 0;
    if (a.classList.contains('aberto')) return a.getBoundingClientRect().width - largura('.caminho-nome') + largura('.caminho-texto');
    return Math.max(MENOR_CAMINHO, px(c.paddingLeft) + px(c.paddingRight) + px(c.borderLeftWidth) + px(c.borderRightWidth));
  });
  return cada.reduce((s, l) => s + l, 0) + px(cn.columnGap) * Math.max(0, caminhos.length - 1) + px(cn.paddingLeft) + px(cn.paddingRight);
}
/** O `min-width` do caminho fechado (estilos.css, a barra do topo). */
const MENOR_CAMINHO = 24;

/**
 * O lugar das bolinhas de quem está com a fila aberta: o que sobra na barra do topo com os caminhos fechados já na menor
 * largura. A conta não olha se os nomes dos caminhos estão à vista. No celular, o lugar é fixo (`--lugar-das-bolinhas`),
 * porque os caminhos rolam.
 */
export const LUGAR_NA_BARRA_DO_TOPO: LugarDasBolinhas = {
  espaco: (bolinhas) => {
    const fila = bolinhas.parentElement!;
    const barra = fila.parentElement!;
    const nav = barra.querySelector('.caminhos-do-topo')!;
    const fixo = parseFloat(getComputedStyle(fila).getPropertyValue('--lugar-das-bolinhas'));
    return fixo || espacoDosCaminhos(barra, nav, (e) => comMargens(e) - (e === fila ? e.getBoundingClientRect().width : 0)) - menorLarguraDosCaminhos(nav);
  },
  observar: (bolinhas, medir) => {
    const barra = bolinhas.parentElement!.parentElement!;
    const nav = barra.querySelector('.caminhos-do-topo')!;
    const ro = new ResizeObserver(medir);
    const observar = () => {
      ro.disconnect();
      for (const e of [barra, ...barra.children, ...nav.querySelectorAll('.caminho-texto')]) ro.observe(e);
    };
    observar();
    // os caminhos de outro papel e o nome que entra ou troca depois: com os caminhos já na menor largura, o nome cresce
    // sem mudar o tamanho de mais ninguém
    const mo = new MutationObserver(() => {
      observar();
      medir();
    });
    mo.observe(nav, { childList: true, subtree: true });
    // o fim do movimento da barra: o recuo dos caminhos anda, e com o movimento reduzido o vão da barra também muda um
    // quadro depois, sem mudar o tamanho de ninguém
    barra.addEventListener('transitionend', medir);
    return () => {
      ro.disconnect();
      mo.disconnect();
      barra.removeEventListener('transitionend', medir);
    };
  },
};

/**
 * Todos os nomes ou só o do aberto (#305), pela medida real da barra do topo (o ResizeObserver; a regra em
 * `nomesDoTopo`): o espaço que sobra para os caminhos é a barra menos o logo, o seletor de área, quem está na fila, a
 * lupa, o perfil e os vãos; a largura com todos os nomes é a dos caminhos sem os nomes, mais o texto de cada um. Mede
 * de novo quando a barra, um vizinho ou os caminhos mudam (o papel trocado muda quantos são) e quando a letra carrega.
 * No celular, só os ícones: fica só com o do aberto (que lá também esconde o nome).
 * Quando o espaço acaba, os nomes somem na hora: animando a saída, o menu passava da barra, e a lupa e o perfil saíam
 * do lugar (#209). E a troca vale no mesmo quadro da medida (`flushSync`), senão um quadro era pintado com todos os nomes
 * na barra já estreita.
 */
function useNomesDoTopo() {
  const [nomes, setNomes] = useState<NomesDoTopo>(nomesAntes);
  const [nav, setNav] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const barra = nav?.parentElement;
    if (!nav || !barra || typeof ResizeObserver === 'undefined') return;
    // o movimento dos nomes e dos caminhos desligado por dois quadros: o primeiro pinta já no lugar, o segundo devolve
    let q = 0;
    const deUmaVez = () => {
      cancelAnimationFrame(q);
      nav.setAttribute('data-sem-transicao', '');
      q = requestAnimationFrame(() => (q = requestAnimationFrame(() => nav.removeAttribute('data-sem-transicao'))));
    };
    const trocar = (novos: NomesDoTopo) => {
      if (nomesAntes === 'todos' && novos === 'ativo') deUmaVez();
      setNomes((nomesAntes = novos));
    };
    const medir = () => {
      // no celular, só os ícones: nenhum nome à vista, e a dica no foco
      if (!window.matchMedia('(min-width: 601px)').matches) return trocar('ativo');
      const disponivel = espacoDosCaminhos(barra, nav, comMargens);
      const soma = (sel: string) => [...nav.querySelectorAll(sel)].reduce((s, e) => s + e.getBoundingClientRect().width, 0);
      // arredondada para cima, +1 pelo arredondamento das caixas
      const comTodos = Math.ceil(nav.getBoundingClientRect().width - soma('.caminho-nome') + soma('.caminho-texto')) + 1;
      trocar(nomesDoTopo({ disponivel, comTodos, atual: nomesAntes }));
    };
    // a tela nova (#307) começa com os nomes da de antes e mede antes de pintar: se ela troca de todos para só o do
    // aberto, a troca é de uma vez, sem os nomes fechando à vista (nesse meio segundo o menu passava da barra e a página
    // rolava de lado)
    deUmaVez();
    medir();
    const medirJa = () => flushSync(medir);
    const ro = new ResizeObserver(medirJa);
    const observar = () => {
      ro.disconnect();
      ro.observe(barra);
      for (const e of barra.children) ro.observe(e);
      for (const e of nav.querySelectorAll('.caminho-texto')) ro.observe(e);
    };
    observar();
    // quem está com a fila aberta e os caminhos de outro papel entram e saem da barra
    const mo = new MutationObserver(() => {
      observar();
      medirJa();
    });
    mo.observe(barra, { childList: true });
    mo.observe(nav, { childList: true });
    // a letra pode chegar com a tela já trocada: a barra que saiu mede 0 px e não pode gravar em `nomesAntes`
    let vivo = true;
    void document.fonts?.ready.then(() => vivo && medirJa());
    window.addEventListener('resize', medirJa);
    return () => {
      vivo = false;
      cancelAnimationFrame(q);
      nav.removeAttribute('data-sem-transicao');
      ro.disconnect();
      mo.disconnect();
      window.removeEventListener('resize', medirJa);
    };
  }, [nav]);
  return [nomes, setNav] as const;
}

/** O tanto que cada ponta da rolagem esmaece (`--esmaecer` em areas.css), se o CSS não disser. */
const ESMAECER = 20;

/**
 * A rolagem do menu do topo no celular (#209, #313). As pontas: a que tem mais para rolar esmaece (`data-mais-antes`
 * e `data-mais-depois` no nav, que ligam a máscara em areas.css), para nenhum ícone aparecer cortado em seco na borda.
 * A tela aberta fica à vista, fora do esmaecido (rola até ela ficar no meio do menu): ao montar, ao trocar de tela e
 * sempre que a largura do menu muda (a letra do estilo que carrega depois e alarga o logo, o aparelho que gira). A
 * rolagem da pessoa fica como ela deixou enquanto a largura não muda.
 */
function useRolagemDoTopo(nav: HTMLElement | null, atual: IdDoCaminho | undefined) {
  useLayoutEffect(() => {
    if (!nav) return;
    const marcar = () => {
      const max = nav.scrollWidth - nav.clientWidth;
      nav.toggleAttribute('data-mais-antes', max > 1 && nav.scrollLeft > 1);
      nav.toggleAttribute('data-mais-depois', max > 1 && nav.scrollLeft < max - 1);
    };
    const mostrar = () => {
      const fundo = nav.querySelector('a[aria-current] .caminho-icone');
      if (fundo && nav.scrollWidth > nav.clientWidth + 1) {
        const folga = parseFloat(getComputedStyle(nav).getPropertyValue('--esmaecer')) || ESMAECER;
        const n = nav.getBoundingClientRect();
        const f = fundo.getBoundingClientRect();
        // fora da vista (ou dentro do esmaecido de uma ponta): rola até ela ficar no meio do menu
        if (f.left < n.left + folga - 0.5 || f.right > n.right - folga + 0.5) nav.scrollLeft += Math.round(f.left + f.width / 2 - (n.left + n.width / 2));
      }
      marcar();
    };
    mostrar();
    let largura = nav.clientWidth;
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => {
      if (nav.clientWidth === largura) return marcar();
      largura = nav.clientWidth;
      mostrar();
    });
    ro?.observe(nav);
    nav.addEventListener('scroll', marcar, { passive: true });
    window.addEventListener('resize', mostrar);
    let vivo = true;
    void document.fonts?.ready.then(() => vivo && mostrar());
    return () => {
      vivo = false;
      ro?.disconnect();
      nav.removeEventListener('scroll', marcar);
      window.removeEventListener('resize', mostrar);
    };
  }, [nav, atual]);
}

/**
 * Os caminhos da linha do logo (#105, #156, #168), o menu do topo: todos com o nome quando cabem, senão só o da tela
 * atual (#305, pela medida da barra: `useNomesDoTopo`); sempre na mesma ordem e no mesmo lugar — na Designer,
 * "No Trello · Produções · Campanhas (#180) · Filmes · Pauta"; no Redator e no Editor, só a Pauta. O da tela atual não some: se
 * abre com o texto, como as abas dos Cadastros, e a largura anima (a tela nova começa com o caminho da anterior aberto e
 * troca no quadro seguinte). O Montar a pauta (#123) não é caminho (#286): entra pela cabeça da Pauta, e na tela dele
 * a Pauta fica aberta (`dentro`), com o clique que volta a ela. As telas de todo mundo (#238), Roteiros e Pauta,
 * vêm por último, nesta ordem, sem separador (#335: a bolinha saiu, o espaço é dos caminhos). O aviso de filme para
 * revisar é uma bolinha laranja no ícone dos Filmes. O nome
 * de cada um vai na dica (hover e foco) e no `aria-label`. No celular, só os ícones. Os Roteiros (#189), os escritos no
 * PROMeiro: na Designer (a equipe toda e a coordenação) em #/roteiros e, no Redator, a própria área (`roteirosEm`
 * "#/redator"). No Editor (#236), as Produções da edição (`producoesEm` "#/editor/producoes") e os Roteiros da área
 * ("#/editor"): "Produções · Roteiros, Pauta".
 */
export function CaminhosDoTopo({ hoje, agenda, producoes, producoesEm = '#/designer/producoes', campanhas, filmes, roteiros, roteirosEm = '#/roteiros', pauta, atual, dentro = false }: { hoje?: () => void; agenda?: () => void; producoes?: () => void; producoesEm?: string; campanhas?: () => void; filmes?: () => void; roteiros?: () => void; roteirosEm?: string; pauta?: () => void; atual?: IdDoCaminho; /** a tela é uma de dentro do caminho `atual` (o Montar, na Pauta, #286): ele fica aberto, e o clique volta a ele */ dentro?: boolean }) {
  const revisar = useFilmesParaRevisar(!!filmes);
  const avisos = useAvisosDoTopo(!!roteiros || !!producoes);
  const comentado = !!roteiros && avisos.roteiros;
  // a mesma bolinha nos Roteiros (#425): há roteiro para a pessoa aprovar ou para ela corrigir
  const daAprovacao = roteiros ? (avisos.aprovar > 0 ? 'aprovar' : avisos.corrigir > 0 ? 'corrigir' : null) : null;
  // a menção na conversa de um card (#246): a bolinha nas Produções, e o clique leva ao card com a conversa aberta
  const chamado = producoes ? avisos.card : null;
  // a Fila (hoje-colunas): o número na aba, só para quem revisa; com a fila vazia, some
  const fila = useFilaParaRevisar(!!agenda && permissoesDeQuemUsa().includes('revisar'));
  const [aberto, setAberto] = useState(() => abertoAntes ?? atual);
  const [nomes, medirNomes] = useNomesDoTopo();
  // no celular, com muitos caminhos, eles rolam de lado na barra (#209): pontas esmaecidas e o da tela à vista (#313)
  const [nav, setNav] = useState<HTMLElement | null>(null);
  const pegarONav = useCallback((n: HTMLElement | null) => {
    medirNomes(n);
    setNav(n);
  }, [medirNomes]);
  useRolagemDoTopo(nav, atual);
  useEffect(() => {
    abertoAntes = atual;
    if (aberto === atual) return;
    // dois quadros: o primeiro pinta o caminho de antes aberto, o segundo troca e a transição corre
    let q = requestAnimationFrame(() => (q = requestAnimationFrame(() => setAberto(atual))));
    return () => cancelAnimationFrame(q);
  }, [atual]);
  // no celular (#269), só os caminhos que o papel usa, para o topo caber sem rolar de lado; o da tela fica sempre
  const doPapel = caminhosDoPapel(permissoesDeQuemUsa());
  const caminhos: Caminho[] = [
    // o Hoje (#269), a tela inicial: o primeiro, com o calendário
    ...(hoje ? [{ id: 'hoje' as const, href: '#/', nome: 'Hoje', icone: 'calendario' as const, ir: hoje }] : []),
    ...(agenda ? [{ id: 'agenda' as const, href: '#/designer', nome: 'Fila', icone: 'fila' as const, ir: agenda }] : []),
    ...(producoes ? [{ id: 'producoes' as const, href: producoesEm, nome: 'Produções', icone: 'colunas' as const, ir: producoes }] : []),
    // a ordem (#238), uma regra só para todas as áreas: Fila, Produções, Filmes, Campanhas, Roteiros e Pauta
    ...(filmes ? [{ id: 'filmes' as const, href: '#/filmes', nome: 'Filmes', icone: 'filme' as const, ir: filmes }] : []),
    // as campanhas (#180)
    ...(campanhas ? [{ id: 'campanhas' as const, href: '#/campanhas', nome: 'Campanhas', icone: 'megafone' as const, ir: campanhas }] : []),
    // por último, as telas de todo mundo: os Roteiros escritos no PROMeiro (#189) e a Pauta (o Montar mora nela, #286)
    ...(roteiros ? [{ id: 'roteiros' as const, href: roteirosEm, nome: 'Roteiros', icone: 'lapis' as const, ir: roteiros }] : []),
    ...(pauta ? [{ id: 'pauta' as const, href: '#/pauta', nome: 'Pauta', icone: 'edicao' as const, ir: pauta }] : []),
  ];
  if (!caminhos.length) return null;
  // a mesma bolinha: o filme para revisar (#156), o comentário novo para a pessoa (#192) e a menção na conversa (#246)
  const temAviso = (c: Caminho) => (c.id === 'filmes' && revisar) || (c.id === 'roteiros' && (comentado || !!daAprovacao)) || (c.id === 'producoes' && !!chamado);
  // no celular, o caminho fica à vista quando é do papel, quando é o da tela ou quando tem aviso (o aviso não se esconde)
  const noCelular = (c: Caminho) => c.id === atual || doPapel.includes(c.id) || temAviso(c) || (c.id === 'agenda' && !!fila);
  return (
    <nav className="caminhos-do-topo" aria-label="Caminhos" data-nomes={nomes} ref={pegarONav}>
      {caminhos.map((c) => {
        const aviso = temAviso(c);
        const textoDoAviso =
          c.id === 'filmes'
            ? ['Filmes, com filme para revisar', 'Filmes: há filme esperando revisão']
            : c.id === 'producoes'
              ? [`Produções, chamaram você na conversa de ${chamado?.claquete || 'um card'}`, `Chamaram você na conversa de ${chamado?.claquete || 'um card'}`]
              : daAprovacao && !comentado
                ? daAprovacao === 'aprovar'
                  ? ['Roteiros, com roteiro para você aprovar', 'Roteiros: há roteiro esperando a sua aprovação']
                  : ['Roteiros, com roteiro para você corrigir', 'Roteiros: um roteiro seu voltou para corrigir']
                : ['Roteiros, com comentário novo para você', 'Roteiros: há comentário novo para você'];
        const agora = c.id === atual;
        const daFila = c.id === 'agenda' ? fila : null;
        const classe = `topo-${c.id}`;
        return (
          <a
            key={c.id}
            className={`${classe}${c.id === aberto ? ' aberto' : ''}${noCelular(c) ? '' : ' fora-do-celular'}`}
            href={c.href}
            aria-label={aviso ? textoDoAviso[0] : c.nome}
            aria-description={daFila?.frase}
            aria-current={agora ? (dentro ? 'location' : 'page') : undefined}
            data-nome-do-caminho={aviso ? textoDoAviso[1] : daFila ? daFila.frase : c.nome}
            // #477: a tela sob demanda começa a descer quando o mouse, o foco ou o dedo chegam ao caminho
            onPointerEnter={() => adiantarTela(telaDoCaminho(c.id))}
            onFocus={() => adiantarTela(telaDoCaminho(c.id))}
            onTouchStart={() => adiantarTela(telaDoCaminho(c.id))}
            onClick={(e) => {
              e.preventDefault();
              // o aviso da conversa (#246) leva ao card com o painel aberto; nas Produções de outra área (#587: o caminho
              // aberto com o clique que leva às do papel), o card abre ali mesmo, sem trocar de lista
              const conversa = c.id === 'producoes' && !!chamado;
              if (conversa) pedirConversa(chamado.id);
              if (!agora || (dentro && !conversa)) c.ir();
            }}
          >
            <span className="caminho-icone">
              <IconeDoSeletor escolhido={c.id === aberto}>
                <Icone nome={c.icone} tam={17} traco={1.7} />
              </IconeDoSeletor>
              {aviso && <i className="caminho-aviso" aria-hidden="true" />}
              {/* só com os ícones, o número da Fila no canto do ícone; com o nome à vista, logo depois do nome */}
              {daFila && (
                <span className="caminho-conta no-icone" aria-hidden="true">
                  <Conta n={daFila.n} rotulo={daFila.frase} escolhida={c.id === aberto} />
                </span>
              )}
            </span>
            <span className="caminho-nome" aria-hidden="true">
              <span>
                <span className="caminho-texto">
                  {c.nome}
                  {daFila && (
                    <span className="caminho-conta no-nome">
                      <Conta n={daFila.n} rotulo={daFila.frase} escolhida={c.id === aberto} />
                    </span>
                  )}
                  {c.id === aberto && (
                    <Rabisco />
                  )}
                </span>
              </span>
            </span>
          </a>
        );
      })}
    </nav>
  );
}
