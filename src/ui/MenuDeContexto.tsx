import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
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
}

/** A folga do menu até a borda da janela. */
const FOLGA = 8;

/**
 * O menu de contexto (o clique direito) no ponto do clique, por cima de tudo (no corpo da página, fora do card que pode
 * estar se mexendo), e sempre dentro da janela. O primeiro item recebe o foco; fecha no clique fora, no Esc, quando a
 * janela muda de tamanho e ao escolher um item.
 */
export function MenuDeContexto({
  x,
  y,
  rotulo,
  itens,
  fechar,
  alinhar = "esquerda",
}: {
  x: number;
  y: number;
  rotulo: string;
  itens: ItemDoMenu[];
  fechar: () => void;
  /** #441: 'direita' põe a borda direita do menu no x (o menu "…" do card, embaixo do botão) */ alinhar?:
    | "esquerda"
    | "direita";
}) {
  const caixa = useRef<HTMLDivElement>(null);
  const [lugar, setLugar] = useState({ left: x, top: y });
  useLayoutEffect(() => {
    const e = caixa.current;
    if (!e) return;
    const { width, height } = e.getBoundingClientRect();
    const esquerda = alinhar === "direita" ? x - width : x;
    setLugar({
      left: Math.max(FOLGA, Math.min(esquerda, innerWidth - width - FOLGA)),
      top: Math.max(FOLGA, Math.min(y, innerHeight - height - FOLGA)),
    });
    e.querySelector<HTMLElement>('[role^="menuitem"]:not(:disabled)')?.focus();
  }, [x, y, alinhar]);
  useEffect(() => {
    const fora = (e: PointerEvent) =>
      !caixa.current?.contains(e.target as Node) && fechar();
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      fechar();
    };
    window.addEventListener("pointerdown", fora, true);
    window.addEventListener("keydown", tecla, true);
    window.addEventListener("resize", fechar);
    return () => {
      window.removeEventListener("pointerdown", fora, true);
      window.removeEventListener("keydown", tecla, true);
      window.removeEventListener("resize", fechar);
    };
  }, [fechar]);
  return createPortal(
    <div
      ref={caixa}
      className="menu menu-de-contexto"
      role="menu"
      aria-label={rotulo}
      style={lugar}
      onContextMenu={(e) => e.preventDefault()}
    >
      {itens.map((it) => (
        <Fragment key={it.nome}>
          {it.separar && <div className="menu-sep" role="separator" />}
          {it.href && !it.desligado ? (
            <a
              role="menuitem"
              className="menu-item"
              href={it.href}
              {...(it.mesmaAba
                ? {}
                : { target: "_blank", rel: "noopener noreferrer" })}
              onClick={() => (fechar(), it.fazer())}
            >
              <Icone nome={it.icone} tam={15} traco={1.9} />
              <span className="menu-texto">{it.texto ?? it.nome}</span>
            </a>
          ) : (
            <button
              type="button"
              role={it.marcado === undefined ? "menuitem" : "menuitemradio"}
              aria-checked={it.marcado}
              className={`menu-item${it.marcado ? " marcado" : ""}`}
              disabled={it.desligado}
              onClick={() => {
                fechar();
                it.fazer();
              }}
            >
              <Icone nome={it.icone} tam={15} traco={1.9} />
              <span className="menu-texto">{it.texto ?? it.nome}</span>
            </button>
          )}
        </Fragment>
      ))}
    </div>,
    document.body,
  );
}
