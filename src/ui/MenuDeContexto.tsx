import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Icone, type NomeIcone } from "./icones";
import { engolirOClique, useFecharNoTab, useFocoDeQuemAbriu, useQueSai } from "./porCima";
import { focaveis } from "./prenderOTab";
import { usePeDaTela } from "./tecladoNaTela";

/** Um item do menu de contexto: o nome, o ícone e o que ele faz. */
export interface ItemDoMenu {
  nome: string;
  icone: NomeIcone;
  fazer: () => void;
  /** o que o item mostra, quando não é só o nome (a opção grifada da prioridade, #247); o nome continua sendo o rótulo */
  texto?: ReactNode;
  /** a opção que já vale, entre alternativas (a prioridade, #247): o item marcado */
  marcado?: boolean;
  /** #441: o item que está à vista mas não se usa agora (o "Fora do Trello" do menu do card) */
  desligado?: boolean;
  /** #441: o item que leva a outro lugar (o "Abrir no Trello"): o link, numa aba nova */
  href?: string;
  /** #459: o link do app (o "Abrir na Pauta"), na mesma aba */
  mesmaAba?: boolean;
  /** #459: o fio (`.menu-sep`) antes do item, separando os grupos */
  separar?: boolean;
  /** #460: o título do grupo que começa neste item (depois do fio, quando há) */
  grupo?: string;
  /** #460: o atalho na ponta do item (o texto vai em `code`; outra coisa, como a seta, vai como está) */
  atalho?: ReactNode;
  /** #460: o tipo do trecho do item: o ícone na cor do tipo, no ladrilho tingido */
  tipo?: string;
  /** #460: a dica do item (o `title`) */
  dica?: string;
  /** #460: a linha que diz o que a opção faz, embaixo do grupo: a do mouse ou do foco e, sem eles, a marcada */
  explica?: ReactNode;
  /** #460: a opção marcada é só um palpite (o "?" depois do nome, como na margem) */
  palpite?: boolean;
  /** #460: atributos `data-*` do item, para quem o procura (o `data-comando` do menu do "/") */
  dados?: Record<`data-${string}`, string>;
  /** #460: os itens seguidos com `grade` vão em duas colunas, com o ícone solto na cor do tipo e o nome `curto` (o
      tipo do trecho, a variante B do protótipo) */
  grade?: boolean;
  curto?: string;
  /** #460: os itens seguidos com `basico` (Recortar, Copiar, Colar…) viram os botões grandes na folha de baixo */
  basico?: boolean;
}

/** A folga do menu até a borda da janela. */
const FOLGA = 8;

/** A linha da explicação quando nenhuma opção do grupo está apontada nem marcada. */
const SEM_EXPLICACAO = "Passe o mouse numa opção para ver o que ela faz.";

/** Onde o menu solto abre (19/12/2026): do lado preferido quando cabe (embaixo do `y`, ou em cima dele com
    `prefere: 'cima'`), senão do outro lado quando ali cabe; sem caber em nenhum, do lado com mais espaço, na altura
    desse lado (o menu rola por dentro). Embaixo começa em `yEmbaixo` (o pé do que não pode ser coberto, como a barra
    da seleção). Nunca passa da janela. */
export function ladoDoMenu({ y, natural, pe, folga, prefere = 'baixo', yEmbaixo = y }: { y: number; natural: number; pe: number; folga: number; prefere?: 'baixo' | 'cima'; yEmbaixo?: number }): { top: number; height: number } {
  const embaixo = pe - folga - yEmbaixo;
  const emCima = y - folga;
  const baixo = (h: number) => ({ top: yEmbaixo, height: Math.max(0, h) });
  const cima = (h: number) => ({ top: y - h, height: h });
  if (prefere === 'cima' && natural <= emCima) return cima(natural);
  if (natural <= embaixo) return baixo(natural);
  if (natural <= emCima) return cima(natural);
  return embaixo >= emCima ? baixo(embaixo) : cima(emCima);
}

/**
 * O menu de contexto (o clique direito) no ponto do clique, por cima de tudo (no corpo da página, fora do card que pode
 * estar se mexendo), e sempre dentro da janela: sem lugar embaixo, abre para cima; mais alto que a janela, rola por
 * dentro. O primeiro item recebe o foco e as setas andam pelos itens; fecha no clique fora, no Esc, quando a janela
 * muda de largura e ao escolher um item.
 *
 * #460: com `ativo`, é a lista do menu do "/" (`listbox`): quem abre cuida das teclas, do fechar e do lugar; o menu só
 * marca o item ativo, o mantém à vista e avisa o mouse (`apontar`). `topo` e `pe` vão fora da parte que rola; `noLugar`
 * põe o menu onde ele está na página (no `x` e `y` do pai), sem o portal.
 */
export function MenuDeContexto({
  x,
  y,
  rotulo,
  itens,
  fechar,
  alinhar = "esquerda",
  ladrilho = false,
  topo,
  pe,
  ativo,
  apontar,
  noLugar = false,
  classe = "",
  alturaMaxima,
  paraCima = false,
  yEmbaixo,
  folhaDeBaixo = false,
}: {
  x: number;
  y: number;
  rotulo: string;
  itens: ItemDoMenu[];
  fechar?: () => void;
  /** #441: 'direita' põe a borda direita do menu no x (o menu "…" do card, embaixo do botão) */ alinhar?:
    | "esquerda"
    | "direita";
  /** #460: todo ícone no ladrilho de 24 px (os nomes alinhados), tingido quando o item tem `tipo` */
  ladrilho?: boolean;
  topo?: ReactNode;
  pe?: ReactNode;
  ativo?: number;
  apontar?: (i: number) => void;
  noLugar?: boolean;
  classe?: string;
  alturaMaxima?: number;
  /** #460: o menu sobe do ponto (a borda de baixo no `y`), no lugar que há acima dele (o "mais" da barra do celular) */
  paraCima?: boolean;
  /** sem lugar em cima, o menu que sobe desce a partir daqui (o pé da barra da seleção), sem cobri-la */
  yEmbaixo?: number;
  /** #460: no toque, o menu é a folha de baixo, de lado a lado, acima da barra do polegar (o `x` e o `y` não contam) */
  folhaDeBaixo?: boolean;
}) {
  const lista = ativo !== undefined;
  const solto = !lista && !noLugar;
  const caixa = useRef<HTMLDivElement>(null);
  const rola = useRef<HTMLDivElement>(null);
  const [lugar, setLugar] = useState<CSSProperties>({ left: x, top: y });
  const [sobre, setSobre] = useState<number | null>(null);
  const peDaJanela = usePeDaTela();
  const abriuEm = useFocoDeQuemAbriu(solto && !!fechar);
  const queSai = useQueSai(caixa);
  useFecharNoTab(solto && !!fechar, (alvo) => !!caixa.current?.contains(alvo) || alvo === abriuEm.current, () => fechar?.());
  useLayoutEffect(() => {
    const e = caixa.current;
    if (!e) return;
    if (!solto) return setLugar({ left: x, top: y });
    if (folhaDeBaixo) {
      // acima da barra do polegar (ou do teclado, ou do pé da janela), com os quatro cantos iguais
      const bottom = innerHeight - peDaJanela + 2 * FOLGA;
      setLugar({ bottom, maxHeight: Math.min(innerHeight * 0.7, innerHeight - bottom - 6 * FOLGA) });
      return e.querySelector<HTMLElement>('[role^="menuitem"]:not(:disabled)')?.focus({ preventScroll: true });
    }
    const r = rola.current;
    const natural = e.offsetHeight + (r ? r.scrollHeight - r.clientHeight : 0);
    // as medidas do leiaute (o offset), sem a escala da entrada (o `abrir` começa em 96%)
    const width = e.offsetWidth;
    const esquerda = alinhar === "direita" ? x - width : x;
    // 19/12/2026 (Jean: "deveria abrir embaixo, que é onde tem mais espaço"): cabe embaixo, abre embaixo; senão, cabe
    // em cima, abre em cima; senão, abre do lado que tem mais espaço e rola por dentro, sem cobrir o ponto do clique
    const { top, height } = ladoDoMenu({ y, natural, pe: peDaJanela, folga: FOLGA, prefere: paraCima ? 'cima' : 'baixo', yEmbaixo });
    const left = Math.max(FOLGA, Math.min(esquerda, innerWidth - width - FOLGA));
    setLugar({ left, top, maxHeight: height, transformOrigin: `${x - left}px ${y - top}px` });
    e.querySelector<HTMLElement>('[role^="menuitem"]:not(:disabled)')?.focus({ preventScroll: true });
  }, [x, y, yEmbaixo, alinhar, solto, paraCima, folhaDeBaixo, peDaJanela]);
  useEffect(() => {
    if (lista || !fechar) return;
    const fora = (e: PointerEvent) => {
      const alvo = e.target as Element;
      if (caixa.current?.contains(alvo)) return;
      if (alvo.closest('[aria-haspopup="menu"][aria-expanded="true"]')) engolirOClique();
      fechar();
    };
    // o Tab sai do menu pela ponta e segue a partir de quem abriu, como se o menu não estivesse no caminho; o Shift+Tab volta
    // a quem abriu
    const sairNoTab = (e: KeyboardEvent) => {
      const foco = document.activeElement;
      const lista = caixa.current?.contains(foco) ? focaveis(caixa.current!) : [];
      if (!lista.length || foco !== (e.shiftKey ? lista[0] : lista.at(-1))) return;
      if (e.shiftKey) e.preventDefault();
      if (abriuEm.current instanceof HTMLElement) abriuEm.current.focus({ preventScroll: true });
      fechar();
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        e.preventDefault();
        return fechar();
      }
      if (e.key === "Tab") return sairNoTab(e);
      // na grade, os lados também andam
      if (!["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight"].includes(e.key)) return;
      const itens = [
        ...(caixa.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]:not(:disabled)') ?? []),
      ];
      if (!itens.length) return;
      e.preventDefault();
      e.stopPropagation();
      const i = itens.indexOf(document.activeElement as HTMLElement);
      const passo = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : -1;
      itens[(i + passo + itens.length) % itens.length].focus();
    };
    // fecha quando a janela muda de largura (a altura muda com o teclado do celular e não conta)
    const largura = innerWidth;
    const mudou = () => innerWidth !== largura && fechar();
    window.addEventListener("pointerdown", fora, true);
    window.addEventListener("keydown", tecla, true);
    window.addEventListener("resize", mudou);
    return () => {
      window.removeEventListener("pointerdown", fora, true);
      window.removeEventListener("keydown", tecla, true);
      window.removeEventListener("resize", mudou);
    };
  }, [fechar, lista, abriuEm]);
  useEffect(() => {
    const r = rola.current;
    const el = lista ? r?.querySelector<HTMLElement>(".menu-item.ativo") : null;
    if (!r || !el) return;
    // rola só a lista do menu, nunca a página por trás
    if (el.offsetTop < r.scrollTop) r.scrollTop = el.offsetTop;
    else if (el.offsetTop + el.offsetHeight > r.scrollTop + r.clientHeight) r.scrollTop = el.offsetTop + el.offsetHeight - r.clientHeight;
  }, [lista, ativo]);

  const escolher = (it: ItemDoMenu) => {
    if (!lista) fechar?.();
    it.fazer();
  };
  /** A linha da explicação depois do último item seguido que explica: a do item apontado, ou a do marcado. */
  const explicacao = (i: number) => {
    if (!itens[i].explica || itens[i + 1]?.explica) return null;
    let ini = i;
    while (ini > 0 && itens[ini - 1].explica && !itens[ini].grupo && !itens[ini].separar) ini--;
    const doGrupo = itens.slice(ini, i + 1);
    const it = sobre !== null && sobre >= ini && sobre <= i ? itens[sobre] : doGrupo.find((o) => o.marcado);
    return (
      <p className="menu-explica" key={it?.nome ?? "-"}>
        {it ? (
          <>
            <strong>{it.nome}</strong>
            {it.palpite ? " (palpite)" : ""}: {it.explica}
          </>
        ) : (
          SEM_EXPLICACAO
        )}
      </p>
    );
  };
  const icone = (it: ItemDoMenu) =>
    ladrilho && !it.grade ? (
      <span className={`menu-ico${it.tipo ? " cor" : ""}`} data-tipo={it.tipo}>
        <Icone nome={it.icone} tam={15} traco={1.9} />
      </span>
    ) : (
      <Icone nome={it.icone} tam={15} traco={1.9} />
    );
  // o atalho de teclado na letra do texto; o "/id" do menu do "/" vem pronto, em `code`
  const ponta = (it: ItemDoMenu) =>
    it.atalho === undefined ? null : typeof it.atalho === "string" ? (
      <kbd className="menu-atalho">{it.atalho}</kbd>
    ) : (
      <span className="menu-atalho">{it.atalho}</span>
    );
  const papel = (it: ItemDoMenu) => (lista ? "option" : it.marcado === undefined ? "menuitem" : "menuitemradio");
  const nomeDoItem = (it: ItemDoMenu) => {
    const nome = it.grade ? (it.curto ?? it.nome) : (it.texto ?? it.nome);
    return it.palpite && !it.grade ? (
      <span>
        {nome}
        <i aria-hidden="true"> ?</i>
      </span>
    ) : (
      nome
    );
  };
  const item = (it: ItemDoMenu, i: number) =>
    it.href && !it.desligado ? (
      <a
        key={`${i}-${it.nome}`}
        role="menuitem"
        className="menu-item"
        href={it.href}
        title={it.dica}
        {...(it.mesmaAba ? {} : { target: "_blank", rel: "noopener noreferrer" })}
        onClick={() => escolher(it)}
      >
        {icone(it)}
        <span className="menu-texto">{it.texto ?? it.nome}</span>
        {ponta(it)}
      </a>
    ) : (
      <button
        key={`${i}-${it.nome}`}
        type="button"
        role={papel(it)}
        aria-checked={lista ? undefined : it.marcado}
        aria-selected={lista ? i === ativo : undefined}
        aria-label={it.grade && it.curto ? it.nome : undefined}
        className={`menu-item${it.marcado ? " marcado" : ""}${it.palpite ? " palpite" : ""}${lista && i === ativo ? " ativo" : ""}`}
        data-tipo={it.tipo}
        {...it.dados}
        disabled={it.desligado}
        title={it.dica}
        onMouseEnter={() => (lista ? apontar?.(i) : setSobre(i))}
        onFocus={() => setSobre(i)}
        onBlur={() => setSobre(null)}
        onClick={() => escolher(it)}
      >
        {icone(it)}
        <span className="menu-texto">{nomeDoItem(it)}</span>
        {ponta(it)}
      </button>
    );
  /** Os itens em linhas; os seguidos com `grade` ou `basico` vão juntos numa caixa só (o grupo começa no primeiro). */
  const linhas: ReactNode[] = [];
  for (let i = 0; i < itens.length; ) {
    const it = itens[i];
    const bloco = it.grade ? "grade" : it.basico ? "basico" : null;
    let j = i + 1;
    if (bloco) while (j < itens.length && (itens[j].grade ? "grade" : itens[j].basico ? "basico" : null) === bloco && !itens[j].separar && !itens[j].grupo) j++;
    linhas.push(
      <Fragment key={`${i}-${it.nome}`}>
        {it.separar && <div className="menu-sep" role="separator" />}
        {it.grupo && (
          <div className="menu-titulo" aria-hidden="true">
            {it.grupo}
          </div>
        )}
        {bloco ? (
          <div className={`menu-${bloco}`} role="group" aria-label={it.grupo}>
            {itens.slice(i, j).map((x, n) => item(x, i + n))}
          </div>
        ) : (
          item(it, i)
        )}
        {explicacao(j - 1)}
      </Fragment>,
    );
    i = j;
  }

  const menu = (
    <div
      ref={queSai}
      className={`menu menu-de-contexto${ladrilho ? " com-ladrilho" : ""}${noLugar || lista ? " no-lugar" : ""}${folhaDeBaixo ? " folha-de-baixo" : ""}${classe ? ` ${classe}` : ""}`}
      role={lista ? "listbox" : "menu"}
      aria-label={rotulo}
      style={{ ...lugar, ...(alturaMaxima ? { maxHeight: alturaMaxima } : {}) }}
      onContextMenu={(e) => e.preventDefault()}
      // a lista do "/" não tira o foco do texto
      onMouseDown={lista ? (e) => e.preventDefault() : undefined}
      onMouseLeave={() => setSobre(null)}
    >
      {topo}
      <div className="menu-rola" ref={rola}>
        {linhas}
      </div>
      {pe}
    </div>
  );
  return solto ? createPortal(menu, document.body) : menu;
}
