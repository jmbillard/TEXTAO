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
}

/** A folga do menu até a borda da janela. */
const FOLGA = 8;

/** A linha da explicação quando nenhuma opção do grupo está apontada nem marcada. */
const SEM_EXPLICACAO = "Passe o mouse numa opção para ver o que ela faz.";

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
}) {
  const lista = ativo !== undefined;
  const solto = !lista && !noLugar;
  const caixa = useRef<HTMLDivElement>(null);
  const rola = useRef<HTMLDivElement>(null);
  const [lugar, setLugar] = useState<CSSProperties>({ left: x, top: y });
  const [sobre, setSobre] = useState<number | null>(null);
  useLayoutEffect(() => {
    const e = caixa.current;
    if (!e) return;
    if (!solto) return setLugar({ left: x, top: y });
    const r = rola.current;
    const natural = e.offsetHeight + (r ? r.scrollHeight - r.clientHeight : 0);
    // as medidas do leiaute (o offset), sem a escala da entrada (o `abrir` começa em 96%)
    const width = e.offsetWidth;
    const height = Math.min(natural, (paraCima ? y : innerHeight) - 2 * FOLGA);
    const esquerda = alinhar === "direita" ? x - width : x;
    const top = paraCima
      ? y - height
      : y + height <= innerHeight - FOLGA
        ? y
        : y - height >= FOLGA
          ? y - height
          : Math.max(FOLGA, innerHeight - height - FOLGA);
    const left = Math.max(FOLGA, Math.min(esquerda, innerWidth - width - FOLGA));
    setLugar({ left, top, maxHeight: height, transformOrigin: `${x - left}px ${y - top}px` });
    e.querySelector<HTMLElement>('[role^="menuitem"]:not(:disabled)')?.focus({ preventScroll: true });
  }, [x, y, alinhar, solto, paraCima]);
  useEffect(() => {
    if (lista || !fechar) return;
    const fora = (e: PointerEvent) =>
      !caixa.current?.contains(e.target as Node) && fechar();
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        e.preventDefault();
        return fechar();
      }
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      const itens = [
        ...(caixa.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]:not(:disabled)') ?? []),
      ];
      if (!itens.length) return;
      e.preventDefault();
      e.stopPropagation();
      const i = itens.indexOf(document.activeElement as HTMLElement);
      const passo = e.key === "ArrowDown" ? 1 : -1;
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
  }, [fechar, lista]);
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
    ladrilho ? (
      <span className={`menu-ico${it.tipo ? " cor" : ""}`} data-tipo={it.tipo}>
        <Icone nome={it.icone} tam={15} traco={1.9} />
      </span>
    ) : (
      <Icone nome={it.icone} tam={15} traco={1.9} />
    );
  const ponta = (it: ItemDoMenu) =>
    it.atalho === undefined ? null : typeof it.atalho === "string" ? (
      <code className="menu-atalho">{it.atalho}</code>
    ) : (
      <span className="menu-atalho">{it.atalho}</span>
    );
  const papel = (it: ItemDoMenu) => (lista ? "option" : it.marcado === undefined ? "menuitem" : "menuitemradio");

  const menu = (
    <div
      ref={caixa}
      className={`menu menu-de-contexto${ladrilho ? " com-ladrilho" : ""}${noLugar || lista ? " no-lugar" : ""}${classe ? ` ${classe}` : ""}`}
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
        {itens.map((it, i) => (
          <Fragment key={`${i}-${it.nome}`}>
            {it.separar && <div className="menu-sep" role="separator" />}
            {it.grupo && (
              <div className="menu-titulo" aria-hidden="true">
                {it.grupo}
              </div>
            )}
            {it.href && !it.desligado ? (
              <a
                role="menuitem"
                className="menu-item"
                href={it.href}
                title={it.dica}
                {...(it.mesmaAba
                  ? {}
                  : { target: "_blank", rel: "noopener noreferrer" })}
                onClick={() => escolher(it)}
              >
                {icone(it)}
                <span className="menu-texto">{it.texto ?? it.nome}</span>
                {ponta(it)}
              </a>
            ) : (
              <button
                type="button"
                role={papel(it)}
                aria-checked={lista ? undefined : it.marcado}
                aria-selected={lista ? i === ativo : undefined}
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
                <span className="menu-texto">
                  {it.palpite ? (
                    <span>
                      {it.texto ?? it.nome}
                      <i aria-hidden="true"> ?</i>
                    </span>
                  ) : (
                    (it.texto ?? it.nome)
                  )}
                </span>
                {ponta(it)}
              </button>
            )}
            {explicacao(i)}
          </Fragment>
        ))}
      </div>
      {pe}
    </div>
  );
  return solto ? createPortal(menu, document.body) : menu;
}
