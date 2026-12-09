import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icone } from './icones';
import { semMovimento } from './util';

/* A caixinha do desfazer, uma só em todas as telas (#171): a caixinha preta embaixo, no meio da janela, com a frase do
   que acabou de acontecer, o "Desfazer" em texto sublinhado e o × que fecha. Fica 8 s à vista (também onde a ação vai
   ao Trello ou ao Teable), com o trilho do tempo embaixo encolhendo até o fim; no fim do prazo, ou no ×, chama
   `fechar`. Sobe com o `surgir` e desce esmaecendo. Vai para o corpo da página, por cima do card aberto. */

/** Quanto tempo a caixinha fica à vista, esperando o desfazer. */
export const PRAZO_DO_DESFAZER = 8000;
/** A descida da caixinha ao fechar. */
const SAIDA_MS = 180;

/** A caixinha aberta: `id` novo a cada abertura (o prazo e o trilho recomeçam). */
export interface Desfazivel {
  id: string | number;
  texto: ReactNode;
  desfazer: () => void;
  /** O ×, e o fim do prazo. */
  fechar: () => void;
  /** Desfazendo: o botão diz "Desfazendo…" e o prazo para. */
  ocupado?: boolean;
  /** Quanto tempo fica à vista (ms); sem ele, `PRAZO_DO_DESFAZER`. O apagar do card aberto (#297) fica 60 s. */
  prazo?: number;
}

/** A caixinha do desfazer; `caixinha` nula fecha (com a descida). */
/** @param onde onde ela se monta (o corpo da página, por padrão; nulo, ainda sem lugar, não desenha); a Vitrine a põe dentro do palco da peça */
export function CaixinhaDoDesfazer({ caixinha, className = '', onde }: { caixinha: Desfazivel | null; className?: string; onde?: Element | null }) {
  // a última aberta continua à vista enquanto desce
  const ultima = useRef<{ c: Desfazivel; className: string } | null>(null);
  if (caixinha) ultima.current = { c: caixinha, className };
  const saindo = !caixinha && !!ultima.current;
  const [, redesenhar] = useState(0);
  useEffect(() => {
    if (!saindo) return;
    const t = setTimeout(() => ((ultima.current = null), redesenhar((n) => n + 1)), semMovimento() ? 0 : SAIDA_MS);
    return () => clearTimeout(t);
  }, [saindo]);
  // o prazo: recomeça a cada abertura e para enquanto desfaz
  const fechar = useRef(caixinha?.fechar);
  fechar.current = caixinha?.fechar;
  const id = caixinha?.id;
  const ocupado = !!caixinha?.ocupado;
  const prazo = caixinha?.prazo ?? PRAZO_DO_DESFAZER;
  useEffect(() => {
    if (id === undefined || ocupado) return;
    const t = setTimeout(() => fechar.current?.(), prazo);
    return () => clearTimeout(t);
  }, [id, ocupado, prazo]);
  const mostrada = ultima.current;
  // #489: o aviso solto do App (a dica) sobe acima da caixinha enquanto ela está na tela: a altura (medida com a caixinha, que no celular
  // pode quebrar a frase) vai na variável `--sobe-do-desfazer` da própria `.avisos`, não da raiz: assim só ela recalcula
  const [caixa, setCaixa] = useState<HTMLElement | null>(null);
  useEffect(() => {
    if (!caixa || onde !== undefined) return;
    const avisos = document.querySelector<HTMLElement>('.avisos');
    if (!avisos) return;
    const medir = () => avisos.style.setProperty('--sobe-do-desfazer', `${caixa.offsetHeight + 10}px`);
    medir();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(medir);
    ro?.observe(caixa);
    return () => {
      ro?.disconnect();
      avisos.style.removeProperty('--sobe-do-desfazer');
    };
  }, [caixa, onde]);
  if (!mostrada || typeof document === 'undefined' || onde === null) return null;
  const { c } = mostrada;
  return createPortal(
    <div key={c.id} ref={setCaixa} className={`desfazer${saindo ? ' saindo' : ''} ${mostrada.className}`.trim()} role="status" inert={saindo || undefined}>
      <span className="desfazer-texto">{c.texto}</span>
      <button type="button" className="botao-texto desfazer-botao" disabled={c.ocupado} onClick={c.desfazer}>
        {c.ocupado ? 'Desfazendo…' : 'Desfazer'}
      </button>
      <button type="button" className="desfazer-fechar" aria-label="Fechar" onClick={c.fechar}>
        <Icone nome="fechar" tam={14} traco={2} />
      </button>
      {/* o trilho do tempo: recomeça quando o prazo recomeça (depois de um desfazer que não deu) */}
      <i key={String(c.ocupado)} className={`desfazer-trilho${c.ocupado ? ' parado' : ''}`} style={{ animationDuration: `${c.prazo ?? PRAZO_DO_DESFAZER}ms` }} aria-hidden="true" />
    </div>,
    onde ?? document.body,
  );
}

type Pendente = { id: string; executar: () => Promise<void> };

/* O desfazer adiado dos Cadastros e das Pessoas (#176): o que se apaga, remove ou ignora some na hora (a vaga fecha), a
   caixinha oferece desfazer e só no fim do prazo (ou no ×) vai para o servidor. Outra ação no meio executa a anterior
   na hora; sair da tela não cancela (o que foi apagado é apagado). */
export function useDesfazerAdiado() {
  // o que sumiu da lista e ainda não foi para o servidor (ou está indo)
  const [escondidos, setEscondidos] = useState<string[]>([]);
  const [aberto, setAberto] = useState<{ texto: ReactNode; id: string } | null>(null);
  const pendente = useRef<Pendente | null>(null);
  /** Executa já o que estava esperando o desfazer (o fim do prazo, o ×, outra ação, ou a tela vai fechar). */
  const concluir = () => {
    const p = pendente.current;
    if (!p) return;
    pendente.current = null;
    setAberto(null);
    void p.executar().finally(() => setEscondidos((l) => l.filter((x) => x !== p.id)));
  };
  /** Some com `id` na hora e oferece desfazer; sem desfazer, `executar` vai para o servidor no fim do prazo. */
  const comDesfazer = (id: string, texto: ReactNode, executar: () => Promise<void>) => {
    concluir();
    setEscondidos((l) => [...l, id]);
    setAberto({ texto, id });
    pendente.current = { id, executar };
  };
  /** O Desfazer da caixinha: nada vai para o servidor e a vaga abre de novo. */
  const desfazerAgora = () => {
    const p = pendente.current;
    if (!p) return;
    pendente.current = null;
    setAberto(null);
    setEscondidos((l) => l.filter((x) => x !== p.id));
  };
  // sair da tela não cancela: o que foi apagado é apagado
  useEffect(
    () => () => {
      const p = pendente.current;
      if (p) void p.executar();
    },
    [],
  );
  const desfazer: Desfazivel | null = aberto && { id: aberto.id, texto: aberto.texto, desfazer: desfazerAgora, fechar: concluir };
  return { escondidos, desfazer, comDesfazer, desfazerAgora, concluir };
}
