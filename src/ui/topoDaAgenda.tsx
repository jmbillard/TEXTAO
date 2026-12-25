import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { duracaoDoPeriodo, NOME_DO_CRITERIO, valorNaContagem, type CriterioDaAgenda, type DiaDaSemana, type EixoDoPeriodo, type PartesDoPeriodo } from './fila';
import { SEM_ESTALO, SUAVE } from './cena';
import { Icone, type NomeIcone } from './icones';
import { semMovimento } from './util';

/* O topo da Agenda, no celular (#41) e no computador: o período do seletor, o resumo dos dias à vista, o
   "voltar para hoje" e, no computador, o cabeçalho de cada dia. Quando os dias à vista mudam, os números contam do
   valor antigo até o novo, a prioridade e as marcas do dia ("ontem", "hoje" com o círculo, "amanhã") se escrevem à mão
   e o "voltar para hoje" desliza no sentido em que a agenda andou. Quem decide quando o topo muda é a troca de semana
   (useTrocaDeSemana). Com o movimento reduzido, tudo é só a troca.

   Todo o movimento roda no relógio das animações da página (Web Animations), nunca em temporizadores nem no horário do
   quadro: assim nada salta quando a página desacelera as animações (o CDP, nos quadros em câmera lenta). */

/** A curva --suave dos estilos, para as animações feitas daqui. */
export { SUAVE };
/** A troca de semana ou de dia, a mesma na agenda e na Pauta (#171): o que sai esmaece em ease-out; o que entra anda
    em --suave. */
export const TROCA_SAI_MS = 140;
export const TROCA_ENTRA_MS = 220;
export const TROCA_SAI = 'ease-out';
const CONTA_RESUMO_MS = 360;

/** Uma contagem em andamento: de onde, para onde e em que instante (de 0 a 1). Parada, `de` e `para` são o alvo. */
export interface Contagem {
  de: number;
  para: number;
  p: number;
}

/** Conta até `alvo` sempre que ele muda, partindo do valor que estava à vista (uma contagem interrompida continua de
    onde estava), em `duracao(de, para)` ms. Na primeira vez, e com o movimento reduzido, só troca. */
export function useContagem(alvo: number, duracao: (de: number, para: number) => number): Contagem {
  const [c, setC] = useState<Contagem>({ de: alvo, para: alvo, p: 1 });
  const agora = useRef(c);
  agora.current = c;
  useEffect(() => {
    const atual = agora.current;
    if (atual.para === alvo && atual.p >= 1) return;
    const de = valorNaContagem(atual.de, atual.para, atual.p);
    if (de === alvo || semMovimento() || typeof Animation === 'undefined') {
      setC({ de: alvo, para: alvo, p: 1 });
      return;
    }
    const ms = duracao(de, alvo);
    // o relógio: uma animação sem efeito visível, que anda (e desacelera) com as outras da página
    const relogio = new Animation(new KeyframeEffect(null, [], { duration: ms }), document.timeline);
    relogio.play();
    let quadro = 0;
    const passo = () => {
      const p = relogio.playState === 'finished' ? 1 : Math.min(1, Number(relogio.currentTime ?? 0) / ms);
      setC({ de, para: alvo, p });
      if (p < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => {
      cancelAnimationFrame(quadro);
      relogio.cancel();
    };
    // a duração é lida na troca do alvo: só ela começa uma contagem
  }, [alvo]); // eslint-disable-line react-hooks/exhaustive-deps
  return c;
}

const ESMAECE_MS = 140;

/** Com o movimento reduzido, o que conta só troca; com este gancho, `el` esmaece de volta quando `chave` muda (fora da
    primeira vez). Com o movimento, nada: quem anima é a contagem. A Pauta usa no período e no resumo (#170). */
export function useEsmaeceAoMudar(el: RefObject<HTMLElement | null>, chave: unknown) {
  const antes = useRef(chave);
  useLayoutEffect(() => {
    if (antes.current === chave) return;
    antes.current = chave;
    if (!semMovimento() || !el.current || typeof el.current.animate !== 'function') return;
    const a = el.current.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ESMAECE_MS, easing: 'ease-out' });
    return () => a.cancel();
  }, [chave]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Um item que abre a vaga de lado ao aparecer e a fecha ao sair, com opacidade, sem a linha pular. Enquanto fecha,
    continua mostrando o que tinha; fechado, sai da página. Na primeira vez, e com o movimento reduzido, só troca. A
    `curva` da largura: a SUAVE; a vaga larga que empurra o vizinho (o mês do período) vai na SEM_ESTALO. */
export function ItemQueAbre({ ver, classe, ms = 300, opacidadeMs = 200, curva = SUAVE, children }: { ver: boolean; classe: string; ms?: number; opacidadeMs?: number; curva?: string; children: ReactNode }) {
  const [montado, setMontado] = useState(ver);
  const ultimo = useRef(children);
  if (ver) ultimo.current = children;
  const el = useRef<HTMLSpanElement>(null);
  const animacoes = useRef<Animation[]>([]);
  // o elemento que já estava na tela: o que acabou de entrar abre do zero
  const naTela = useRef<HTMLSpanElement | null>(null);
  const primeira = useRef(true);
  // o `ver` que o elemento na tela já mostra: o efeito que roda de novo sem mudança (o StrictMode monta duas vezes na
  // primeira carga) não anima nada
  const mostrado = useRef(ver);
  if (ver && !montado) setMontado(true);
  useLayoutEffect(() => {
    const e = el.current;
    const novo = naTela.current !== e;
    naTela.current = e;
    if (primeira.current) {
      primeira.current = false;
      return;
    }
    if (!e || (!novo && mostrado.current === ver)) return;
    mostrado.current = ver;
    const largura = novo ? 0 : e.getBoundingClientRect().width;
    const opacidade = novo ? '0' : getComputedStyle(e).opacity;
    animacoes.current.forEach((a) => a.cancel());
    animacoes.current = [];
    if (semMovimento()) {
      if (!ver) setMontado(false);
      return;
    }
    // a largura na `curva`; a opacidade sempre na SUAVE (o mês que abre fica à vista logo)
    const tempo = { easing: SUAVE };
    if (ver) {
      // abre do tamanho em que estava (zero, ou o meio de um fechamento) até o inteiro
      const inteiro = e.scrollWidth;
      animacoes.current = [
        e.animate([{ maxWidth: `${largura}px` }, { maxWidth: `${inteiro}px` }], { easing: curva, duration: ms }),
        e.animate([{ opacity: opacidade }, { opacity: 1 }], { ...tempo, duration: opacidadeMs }),
      ];
    } else {
      animacoes.current = [
        e.animate([{ maxWidth: `${largura}px` }, { maxWidth: '0px' }], { easing: curva, duration: ms, fill: 'forwards' }),
        e.animate([{ opacity: opacidade }, { opacity: 0 }], { duration: opacidadeMs, easing: 'ease-out', fill: 'forwards' }),
      ];
      const estas = animacoes.current;
      void Promise.all(estas.map((a) => a.finished)).then(
        () => {
          if (animacoes.current === estas) setMontado(false);
        },
        () => undefined,
      );
    }
  }, [ver, ms, opacidadeMs, curva]);
  useEffect(() => () => animacoes.current.forEach((a) => a.cancel()), []);
  if (!montado) return null;
  return (
    <span ref={el} className={`ct-item ${classe}`} aria-hidden={!ver || undefined}>
      {ver ? children : ultimo.current}
    </span>
  );
}

/** O número que conta, com algarismos de largura fixa, e a palavra que acompanha o número à vista ("1 card", "2 cards").
    A Pauta conta o resumo por ele também ("1 linha sem editor", #170). */
export function NumeroQueConta({ valor, um, varios }: { valor: number; um: string; varios: string }) {
  const c = useContagem(valor, () => CONTA_RESUMO_MS);
  // com o movimento reduzido, o número novo já sai junto com a palavra nova (a contagem só troca um quadro depois)
  const v = semMovimento() ? valor : valorNaContagem(c.de, c.para, c.p);
  return (
    <>
      <span className="ct-num">{v}</span> {v === 1 ? um : varios}
    </>
  );
}

/** A escrita à mão: o tempo e a curva da caneta. */
const ESCREVER_MS = 360;
const CANETA = 'cubic-bezier(0.45, 0, 0.3, 1)';

/** A escrita à mão: o traço aparece da esquerda para a direita, como a caneta (depois de `atraso` ms). A Pauta escreve o
    "hoje" da grade por ela (#170). */
export const escrever = (e: HTMLElement, atraso = 0) =>
  e.animate([{ clipPath: 'inset(-40% 100% -40% -8%)' }, { clipPath: 'inset(-40% -8% -40% -8%)' }], { duration: ESCREVER_MS, delay: atraso, easing: CANETA, fill: 'backwards' });

/** As palavras do resumo: o primeiro número e o segundo (que só aparece quando não é zero), no singular e no plural. */
export type PalavrasDoResumo = [[string, string], [string, string]];
/** As palavras do resumo em cada critério da Agenda. */
const PALAVRAS: Record<CriterioDaAgenda, PalavrasDoResumo> = {
  exibicao: [['card', 'cards'], ['entregue', 'entregues']],
  entrada: [['entrou', 'entraram'], ['já saiu', 'já saíram']],
  entrega: [['entregue', 'entregues'], ['a entregar', 'a entregar']],
};

/** O estado do filtro das prioridades: ligado ou não, e o alternar. */
export interface EstadoDoFiltroDasPrioridades {
  ligado: boolean;
  alternar: () => void;
  /** desliga (o "desligar o filtro" do aviso, #317) */
  desligar: () => void;
}

/** O filtro das prioridades (#285), o mesmo na Agenda da fila e nas Produções: a `PilulaDeFiltro` "prioridades N",
    como "sem designer" e "meus cards", sem animação (ligado, só os cards de prioridade, de estalo). Não fica guardado
    (recarregar volta a mostrar tudo). #317: sem prioridade à vista, continua ligado, e a tela mostra o aviso
    "nenhuma prioridade" com o desligar (a `NadaNoFiltro`); antes, desligava sozinho. */
export function useFiltroDasPrioridades(): EstadoDoFiltroDasPrioridades {
  const [ligado, setLigado] = useState(false);
  return { ligado, alternar: () => setLigado((x) => !x), desligar: () => setLigado(false) };
}

/** O resumo dos dias à vista, no critério da agenda: "17 cards · 9 entregues" (por exibição), "22 entraram · 12 já
    saíram" (por entrada), "10 entregues · 7 a entregar" (por entrega). Os números contam; o segundo item, quando
    aparece ou some, abre ou fecha a vaga. As prioridades são o filtro ao lado (#285, a `PilulaDeFiltro`). Outra agenda
    (a de filmes, #182) dá as `palavras` dela: "12 exibições · 3 inéditas"; com `semCard`, a falta no fim, na cor dela e
    só quando há: "12 exibições · 3 inéditas · 2 sem card". */
export function ResumoQueConta({ total, entregues, aEntregar = 0, criterio = 'exibicao', palavras, semCard = 0 }: { total: number; entregues: number; aEntregar?: number; criterio?: CriterioDaAgenda; palavras?: PalavrasDoResumo; semCard?: number }) {
  const [[um1, varios1], [um2, varios2]] = palavras ?? PALAVRAS[criterio];
  const [primeiro, segundo] = criterio === 'entrega' ? [entregues, aEntregar] : [total, entregues];
  return (
    <span>
      <span className="ct-item">
        <NumeroQueConta valor={primeiro} um={um1} varios={varios1} />
      </span>
      <ItemQueAbre ver={segundo > 0} classe="ct-entregues">
        {' · '}
        <NumeroQueConta valor={segundo} um={um2} varios={varios2} />
      </ItemQueAbre>
      <ItemQueAbre ver={semCard > 0} classe="ct-sem-card">
        {' · '}
        <span className="ct-falta">
          <NumeroQueConta valor={semCard} um="sem card" varios="sem card" />
        </span>
      </ItemQueAbre>
    </span>
  );
}

/** As abas de texto de uma tela (#510: a peça única do "exibição · entrada · entrega" da Agenda (com o "banco" na da
    Fila) e do "por data · por sessão · banco" dos Filmes): o nome de cada opção em texto, a escolhida na cor do texto e
    no peso, sem rabisco e sem laranja (abas sem número; a `AbaDaLista` leva o laranja na escolhida). As setas do teclado trocam de aba (a da esquerda volta), o Home vai à
    primeira e o End à última. Cada botão leva o `data-<dado>` com a opção. */
export function AbasDeTexto<T extends string>({ opcoes, nomes, atual, mudar, rotulo, dado }: { opcoes: readonly T[]; nomes: Record<T, string>; atual: T; mudar: (o: T) => void; rotulo: string; dado: string }) {
  const abas = useRef<HTMLSpanElement>(null);
  const tecla = (e: KeyboardEvent) => {
    const i = opcoes.indexOf(atual);
    const passo = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : e.key === 'Home' ? -i : e.key === 'End' ? opcoes.length - 1 - i : null;
    if (passo === null) return;
    e.preventDefault();
    const nova = opcoes[(i + passo + opcoes.length) % opcoes.length];
    mudar(nova);
    abas.current?.querySelector<HTMLElement>(`[data-${dado}="${nova}"]`)?.focus();
  };
  return (
    <span ref={abas} className="abas-criterio" role="tablist" aria-label={rotulo} onKeyDown={tecla}>
      {opcoes.map((k) => (
        <button key={k} type="button" role="tab" {...{ [`data-${dado}`]: k }} aria-selected={k === atual} tabIndex={k === atual ? 0 : -1} onClick={() => mudar(k)}>
          {nomes[k]}
        </button>
      ))}
    </span>
  );
}

/** As abas da Agenda da Fila: o critério ou, para quem vê o banco de atrações (#510), o banco. */
export type AbaDaAgenda = CriterioDaAgenda | 'banco';
const NOME_DA_ABA: Record<AbaDaAgenda, string> = { ...NOME_DO_CRITERIO, banco: 'banco' };

/** As abas do critério da agenda: "exibição · entrada · entrega" (as `AbasDeTexto`). Nas `opcoes` da Agenda da Fila, para
    quem vê o banco de atrações (#510), o "banco" é mais uma aba, como o banco na agenda de filmes. */
export function AbasDoCriterio({ atual, opcoes, mudar }: { atual: AbaDaAgenda; opcoes: readonly AbaDaAgenda[]; mudar: (a: AbaDaAgenda) => void }) {
  return <AbasDeTexto opcoes={opcoes} nomes={NOME_DA_ABA} atual={atual} mudar={mudar} rotulo="Organizar a agenda por" dado="criterio" />;
}

/** O título da Agenda: o ícone e o nome em serifa ("Agenda"). O do `TopoDaAgenda` e o dos grupos do Hoje (hoje-colunas:
    Demandas, Chegou e Avisos, também na `CabecaQueRecolhe`). */
export function TituloDaAgenda({ icone = 'fila', id, className = '', children }: { icone?: NomeIcone; id?: string; className?: string; children: ReactNode }) {
  return (
    <h2 id={id} className={`titulo-da-agenda${className ? ` ${className}` : ''}`}>
      <Icone nome={icone} tam={22} traco={1.7} />
      {children}
    </h2>
  );
}

/** O topo da seção da Agenda da Fila (`secao-trello-topo`): o título com o ícone da Fila (#538), as abas e a conta; com o
    `nav` (a semana: as setas, o "voltar para hoje"), no alto no celular e na ponta no computador. A Agenda e o banco de
    atrações (#510) usam o mesmo, e cada um dá a sua conta. A Sua semana do Hoje (hoje-colunas) também, com o ícone do
    calendário, sem as abas, com o filtro na conta e as `SetasDoPeriodo` no nav. `navNaConta`: no celular, o nav vem
    depois da conta, na linha dela (a troca Grade · Tabela do banco), e a ordem do foco segue a da tela. */
export function TopoDaAgenda({ titulo, icone = 'fila', abas, conta, nav, navNaConta = false, celular }: { titulo: string; icone?: NomeIcone; abas?: ReactNode; conta: ReactNode; nav?: ReactNode; navNaConta?: boolean; celular: boolean }) {
  const cabeca = <TituloDaAgenda icone={icone}>{titulo}</TituloDaAgenda>;
  const naConta = conta && <span className="secao-trello-conta">{conta}</span>;
  const aNav = nav && <span className="semana-nav">{nav}</span>;
  if (celular)
    return (
      <div className="secao-trello-topo">
        {cabeca}
        {!navNaConta && aNav}
        {abas && <span className="linha-criterio">{abas}</span>}
        {naConta}
        {navNaConta && aNav}
      </div>
    );
  return (
    <div className="secao-trello-topo">
      {cabeca}
      <span className="linha-criterio">
        {abas}
        {naConta}
      </span>
      {aNav}
    </div>
  );
}

/** As setas e o período da Agenda ("‹ 6 – 12 de dezembro ›"), andando juntos: na agenda estreita, a linha quebra
    entre os links, nunca entre eles. `anterior` ou `proxima` null apaga a seta; sem as duas, só o período. */
export function SetasDoPeriodo({ periodo, anterior, proxima, nomes = ['Semana anterior', 'Próxima semana'] }: { periodo: ReactNode; anterior?: (() => void) | null; proxima?: (() => void) | null; nomes?: [string, string] }) {
  const setas = anterior !== undefined || proxima !== undefined;
  return (
    <span className="semana-setas nav-do-tempo">
      {setas && (
        <button type="button" className="botao-icone" aria-label={nomes[0]} title={nomes[0]} disabled={!anterior} onClick={() => anterior?.()}>
          <Icone nome="voltar" tam={16} traco={2.2} />
        </button>
      )}
      {periodo}
      {setas && (
        <button type="button" className="botao-icone" aria-label={nomes[1]} title={nomes[1]} disabled={!proxima} onClick={() => proxima?.()}>
          <Icone nome="direita" tam={16} traco={2.2} />
        </button>
      )}
    </span>
  );
}

/** O maior período que o seletor escreve: a largura dele, fixa, para as setas nunca se mexerem. */
const MAIOR_PERIODO = '<span class="p-dia p-d1">30</span><span class="p-mes">/12</span> – <span class="p-dia p-d2">31</span><span class="p-mes">/12</span>';

/** A contagem do período até a posição `k` do eixo (os dias à vista). Na renderização em que a posição muda, a
    contagem já começa (parada no instante zero): os meses começam a apagar antes de o relógio andar, e os dias só
    contam depois que eles somem. No computador, os números dos dias contam por ela também, junto com o período. */
export function useContagemDoPeriodo(eixo: EixoDoPeriodo | string[], k: number): Contagem {
  const contagem = useContagem(k, (de, para) => duracaoDoPeriodo(eixo, de, para));
  return contagem.para === k ? contagem : { de: valorNaContagem(contagem.de, contagem.para, contagem.p), para: k, p: 0 };
}

/** O período em partes, enquanto conta (ou parado): os dias com algarismos de largura fixa, os meses apagados durante
    a virada e o mês da esquerda, que abre ou fecha a vaga. A largura: "fixa" é a do maior período do celular, para as
    setas nunca se mexerem; "suave" (o computador, onde o período é por extenso e varia muito) acompanha o texto, e o
    que muda de uma vez (um algarismo a mais, o nome do mês) não empurra as setas de estalo: elas andam até o lugar.
    O período é um só em todas as telas ("16 – 22 de novembro", fila.ts: periodoPorExtenso, #171); a Pauta (#170), no
    Dia, escreve um dia só, com o dia da semana (`semana`: "sexta,
    27 de novembro"; os dois lados do período são o mesmo dia). */
export function Periodo({ dia1, mes1, dia2, mes2, mesesApagados, largura, semana }: PartesDoPeriodo & { mesesApagados: boolean; largura: 'fixa' | 'suave'; semana?: string }) {
  const el = useRef<HTMLElement>(null);
  const [fixa, setFixa] = useState<number>();
  useLayoutEffect(() => {
    if (largura !== 'fixa') return;
    const medir = () => {
      const b = el.current;
      if (!b?.parentElement) return;
      const copia = b.cloneNode(false) as HTMLElement;
      copia.removeAttribute('style');
      Object.assign(copia.style, { position: 'absolute', visibility: 'hidden', width: 'auto', minWidth: '0' });
      copia.innerHTML = MAIOR_PERIODO;
      b.parentElement.appendChild(copia);
      setFixa(Math.ceil(copia.getBoundingClientRect().width) + 2);
      copia.remove();
    };
    medir();
    // a letra pode chegar depois: mede de novo
    let vivo = true;
    void document.fonts?.ready.then(() => vivo && medir());
    return () => {
      vivo = false;
    };
  }, [largura]);
  // "suave": a largura de antes desta renderização (a que está na tela) e a margem que compensa o salto
  const antes = useRef<number | undefined>(undefined);
  const margem = useRef<Animation | undefined>(undefined);
  if (largura === 'suave') antes.current = el.current?.getBoundingClientRect().width;
  useLayoutEffect(() => {
    const b = el.current;
    const de = antes.current;
    if (largura !== 'suave' || !b || de === undefined) return;
    const salto = b.getBoundingClientRect().width - de;
    if (Math.abs(salto) < 0.5 || semMovimento()) return;
    // o período cresceu (ou encolheu) de uma vez: a margem devolve o que mudou e vai a zero, e o que está à esquerda
    // (a seta, o "voltar para hoje") anda até o lugar novo
    const atual = parseFloat(getComputedStyle(b).marginLeft) || 0;
    margem.current?.cancel();
    margem.current = b.animate([{ marginLeft: `${atual - salto}px` }, { marginLeft: '0px' }], { duration: 220, easing: SEM_ESTALO });
  });
  useEffect(() => () => margem.current?.cancel(), []);
  const apagado = mesesApagados ? ' apagado' : '';
  return (
    <b ref={el} style={fixa ? { width: fixa } : undefined}>
      {semana !== undefined ? (
        <span className="p-sem">{`${semana}, `}</span>
      ) : (
        <>
          <span className="p-dia p-d1">{dia1}</span>
          {/* a vaga do mês é larga (" de dezembro", ~90 px) e empurra a seta: sai do lugar sem estalo (#251) */}
          <ItemQueAbre ver={!!mes1} classe="p-m1" curva={SEM_ESTALO}>
            <span className={`p-mes${apagado}`}>{mes1}</span>
          </ItemQueAbre>
          {' – '}
        </>
      )}
      <span className="p-dia p-d2">{dia2}</span>
      <span className={`p-mes${apagado}`}>{mes2}</span>
    </b>
  );
}

/** O cabeçalho de um dia da agenda: "QUA 25 hoje", com o hoje na cor de destaque (#264: sem o círculo à caneta, que
    fica para um número por tela, o `NumeroCirculado`). No computador, o número é o da contagem (conta junto com o
    período) e as marcas ("ontem", "hoje", "amanhã") só aparecem quando a contagem termina (`marcas`); então se escrevem
    (`escrever`). */
export function TopoDoDia({ d, numero = d.numero, marcas = true, escrever: escreve = false }: { d: DiaDaSemana; numero?: number; marcas?: boolean; escrever?: boolean }) {
  const marca = marcas ? d.marca : '';
  const rel = useRef<HTMLSpanElement>(null);
  const antes = useRef(marca);
  useLayoutEffect(() => {
    const era = antes.current;
    antes.current = marca;
    if (!escreve || !marca || marca === era || semMovimento()) return;
    const tracos: Animation[] = [];
    if (rel.current) tracos.push(escrever(rel.current, 0));
    return () => tracos.forEach((a) => a.cancel());
  }, [marca]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="coluna-topo">
      {/* por dentro, para a coluna estreita (estilos.css: @container dia) levar o "hoje" para baixo do número */}
      <div className="coluna-topo-dentro">
        <span className="dia-sem">{d.diaDaSemana}</span>
        <span className="dia-num">{numero}</span>
        {marca && (
          <span ref={rel} className="dia-rel">
            {marca}
          </span>
        )}
      </div>
    </div>
  );
}

/** Para que lado o tempo andou na última troca (1 para a frente, -1 para trás): o `sentido` do VoltarParaHoje nas telas
    que andam por um valor que se compara (o dia ou a segunda-feira em ISO, a Pauta e o Montar a pauta). */
export function useSentidoDaTroca(valor: string): 1 | -1 {
  const antes = useRef(valor);
  const sentido = useRef<1 | -1>(1);
  if (valor !== antes.current) {
    sentido.current = valor > antes.current ? 1 : -1;
    antes.current = valor;
  }
  return sentido.current;
}

/** O "voltar para hoje", com o lugar guardado: entra e sai deslizando 10px no sentido em que a agenda andou
    (`sentido`: 1 para a frente, -1 para trás), com opacidade. Com `abreVaga` (o computador, onde ele fica entre os
    outros links), o lugar não fica guardado: ele abre e fecha a vaga de lado enquanto desliza. */
export function VoltarParaHoje({ ver, sentido, voltar, abreVaga = false }: { ver: boolean; sentido: number; voltar: () => void; abreVaga?: boolean }) {
  const el = useRef<HTMLButtonElement>(null);
  const primeira = useRef(true);
  useLayoutEffect(() => {
    if (primeira.current) {
      primeira.current = false;
      return;
    }
    const e = el.current;
    if (!e || semMovimento()) return;
    // o conteúdo andou para o lado contrário do sentido; o botão anda junto com ele
    const d = 10 * sentido;
    const a = e.animate(
      ver
        ? [{ opacity: 0, transform: `translateX(${d}px)` }, { opacity: 1, transform: 'none' }]
        : [{ opacity: 1, transform: 'none', visibility: 'visible' }, { opacity: 0, transform: `translateX(${-d}px)`, visibility: 'visible' }],
      { duration: 220, easing: SUAVE },
    );
    return () => a.cancel();
    // o sentido vem junto com a troca: só ela anima
  }, [ver]); // eslint-disable-line react-hooks/exhaustive-deps
  const botao = (
    <button ref={el} type="button" className={`botao-texto voltar-hoje ${ver ? '' : 'fora'}`} onClick={voltar}>
      voltar para hoje
    </button>
  );
  return abreVaga ? (
    <ItemQueAbre ver={ver} classe="ct-voltar">
      {botao}
    </ItemQueAbre>
  ) : (
    botao
  );
}
