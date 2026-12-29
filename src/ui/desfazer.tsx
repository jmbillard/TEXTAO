import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icone } from './icones';
import { copiarTexto, semMovimento } from './util';
import { Vagas } from './vagas';

/* A caixinha do desfazer, uma só em todas as telas (#171): a caixinha preta embaixo, no meio da janela, com a frase do
   que acabou de acontecer, o "Desfazer" em texto sublinhado e o × que fecha. Fica 8 s à vista (também onde a ação vai
   ao Trello ou ao Teable), com o trilho do tempo embaixo encolhendo até o fim; no fim do prazo, ou no ×, chama
   `fechar`. Sobe com o `surgir` e desce esmaecendo. Vai para o corpo da página, por cima do card aberto, e fica acima da
   barra fixa do pé da tela, quando há uma (`--lugar-no-pe`, no estilos.css).

   Sem `desfazer`, é só o aviso: a frase, o × e o trilho (o "Já está no dia" de quem escolheu depois).

   A opção `caixinhas` (a pilha, #594) mostra várias de uma vez, uma em cima da outra, cada uma com o seu prazo e o seu
   Desfazer: a que chega abre a vaga dela e a que sai fecha a vaga (as `Vagas`), e as outras deslizam. */

/** Quanto tempo a caixinha fica à vista, esperando o desfazer. */
export const PRAZO_DO_DESFAZER = 8000;
/** A descida da caixinha ao fechar. */
const SAIDA_MS = 180;

/** A caixinha aberta: `id` novo a cada abertura (o prazo e o trilho recomeçam). */
export interface Desfazivel {
  id: string | number;
  /** Na pilha, o que identifica a caixinha de uma abertura para a outra (sem ela, o `id`): o prazo recomeça sem a vaga fechar e abrir. */
  chave?: string;
  texto: ReactNode;
  /** Sem ele, a caixinha é só o aviso. */
  desfazer?: () => void;
  /** O ×, e o fim do prazo. */
  fechar: () => void;
  /** Desfazendo: o botão diz "Desfazendo…" e o prazo para. */
  ocupado?: boolean;
  /** Quanto tempo fica à vista (ms); sem ele, `PRAZO_DO_DESFAZER`. O apagar do card aberto (#297) fica 60 s. Com
      `Infinity`, fica até alguém fechar, sem o trilho (o texto de um roteiro que foi apagado). */
  prazo?: number;
  /** Um texto para levar daqui: o botão "Copiar texto", no lugar do Desfazer. */
  copiar?: string;
  /** Outra ação no lugar do Desfazer (o "Abrir o dia" da pauta que não gravou). */
  acao?: { rotulo: string; fazer: () => void };
}

/** As caixinhas à vista, da mais antiga (embaixo) à mais nova: a da tela e a do App não se cobrem. */
const noPe: HTMLElement[] = [];
/** A folga de uma caixinha para a outra, e da última para o aviso solto. */
const FOLGA = 10;
function empilhar() {
  let altura = 0;
  for (const el of noPe) {
    el.style.setProperty('--sobe-das-outras', `${altura}px`);
    if (el.offsetHeight) altura += el.offsetHeight + FOLGA;
  }
  const raiz = document.documentElement;
  if (altura) raiz.style.setProperty('--sobe-do-desfazer', `${altura}px`);
  else raiz.style.removeProperty('--sobe-do-desfazer');
}

/**
 * A altura do que as caixinhas ocupam no pé (mais 10px) vai em `--sobe-do-desfazer`, na raiz: o aviso solto do App (#489)
 * sobe acima dela, e a tela que guarda o lugar dela no pé (as Pendências) cresce o pé. Medida com a caixinha, que no
 * celular pode quebrar a frase; sem caixinha, a variável some.
 */
function useSobeDoDesfazer(caixa: HTMLElement | null, medir: boolean) {
  useEffect(() => {
    if (!caixa || !medir) return;
    noPe.push(caixa);
    empilhar();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(empilhar);
    ro?.observe(caixa);
    return () => {
      ro?.disconnect();
      noPe.splice(noPe.indexOf(caixa), 1);
      empilhar();
    };
  }, [caixa, medir]);
}

function Copiar({ texto }: { texto: string }) {
  const [estado, setEstado] = useState('Copiar texto');
  const copiar = () => void copiarTexto(texto).then(() => setEstado('Copiado'), () => setEstado('Não consegui copiar'));
  return (
    <button type="button" className="botao-texto desfazer-botao" aria-live="polite" onClick={copiar}>
      {estado}
    </button>
  );
}

/** Uma caixinha: a frase, o Desfazer, o × e o trilho. O prazo corre aqui: recomeça a cada `id` e para enquanto desfaz. */
function Caixinha({ c, saindo = false, className = '', caixaRef }: { c: Desfazivel; saindo?: boolean; className?: string; caixaRef?: (el: HTMLDivElement | null) => void }) {
  const fechar = useRef(c.fechar);
  fechar.current = c.fechar;
  const prazo = c.prazo ?? PRAZO_DO_DESFAZER;
  useEffect(() => {
    if (saindo || c.ocupado || prazo === Infinity) return;
    const t = setTimeout(() => fechar.current(), prazo);
    return () => clearTimeout(t);
  }, [c.id, c.ocupado, prazo, saindo]);
  return (
    <div ref={caixaRef} className={`desfazer${saindo ? ' saindo' : ''} ${className}`.trim()} role="status" inert={saindo || undefined}>
      <span className="desfazer-texto">{c.texto}</span>
      {c.desfazer && (
        <button type="button" className="botao-texto desfazer-botao" disabled={c.ocupado} onClick={c.desfazer}>
          {c.ocupado ? 'Desfazendo…' : 'Desfazer'}
        </button>
      )}
      {c.copiar !== undefined && <Copiar texto={c.copiar} />}
      {c.acao && (
        <button type="button" className="botao-texto desfazer-botao" onClick={c.acao.fazer}>
          {c.acao.rotulo}
        </button>
      )}
      <button type="button" className="desfazer-fechar" aria-label="Fechar" onClick={c.fechar}>
        <Icone nome="fechar" tam={14} traco={2} />
      </button>
      {/* o trilho do tempo: recomeça quando o prazo recomeça (depois de um desfazer que não deu) */}
      {prazo !== Infinity && <i key={`${c.id}-${String(c.ocupado)}`} className={`desfazer-trilho${c.ocupado ? ' parado' : ''}`} style={{ animationDuration: `${prazo}ms` }} aria-hidden="true" />}
    </div>
  );
}

/**
 * A caixinha do desfazer; `caixinha` nula fecha (com a descida). Com `caixinhas`, a pilha: todas à vista, cada uma com o
 * seu prazo.
 * @param onde onde ela se monta (o corpo da página, por padrão; nulo, ainda sem lugar, não desenha); a Vitrine a põe dentro do palco da peça
 */
export function CaixinhaDoDesfazer({ caixinha = null, caixinhas, className = '', onde }: { caixinha?: Desfazivel | null; caixinhas?: readonly Desfazivel[]; className?: string; onde?: Element | null }) {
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
  const [caixa, setCaixa] = useState<HTMLElement | null>(null);
  useSobeDoDesfazer(caixa, onde === undefined);
  if (typeof document === 'undefined' || onde === null) return null;
  if (caixinhas)
    return createPortal(
      <div ref={setCaixa} className={`desfazer-pilha ${className}`.trim()}>
        <Vagas itens={caixinhas} chave={(c) => c.chave ?? String(c.id)}>
          {(c) => <Caixinha c={c} />}
        </Vagas>
      </div>,
      onde ?? document.body,
    );
  const mostrada = ultima.current;
  if (!mostrada) return null;
  return createPortal(<Caixinha key={mostrada.c.id} c={mostrada.c} saindo={saindo} className={mostrada.className} caixaRef={setCaixa} />, onde ?? document.body);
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
