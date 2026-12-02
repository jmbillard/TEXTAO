import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { colunasDaSanfona, faixaDaSanfona, rotuloDoDiaNaSanfona, textoDoDiaVazio, type FaixaDaSanfona } from '../modelo/sanfona';
import { Dobra } from './ArtesQueRecolhem';
import { Conta, DivisoriaRecolhivel, Vazio } from './pecas';
import './producoes.css';
import './sanfona.css';

/* A sanfona da semana (#378, o protótipo aprovado da rodada 7 do #353): os 7 dias lado a lado, com o dia escolhido
   largo. A peça é genérica: quem usa dá o corpo do dia aberto, o do dia fechado e a contagem de cada dia (a Pauta
   agora; a Agenda no #379). Em cada largura, a data e a contagem de cada dia aparecem num lugar só, e o rabisco nunca
   marca dia:
   - computador (a partir de 1240 px): o cabeçalho de cada coluna ("QUA 2/12" pequeno no fechado; "Hoje · TER 1/12" no
     aberto) com a `Conta`; o clique no cabeçalho ou no corpo de um dia fechado fixa o dia; a espiada (o mouse parado
     ~0,25 s sobre um dia fechado abre ele do mesmo tamanho, tracejado, com "espiando · clique para fixar"; fecha ao
     sair, ao ir ao dia fixo ou com Esc);
   - tablet (701 a 1239 px): a sanfona deitada, com o seletor do celular no alto, preso ao rolar: cada célula na mesma
     coluna da grade do seu dia (a mesma largura e a mesma borda); sem cabeçalho e sem espiada;
   - celular (até 700 px): o seletor preso no alto e só o dia escolhido embaixo.
   Hoje tem o fundo tingido e o fio fino.
   #413, a forma `empilhada` (a Agenda): em todas as larguras, o seletor preso no alto e os 7 dias um embaixo do outro,
   cada um na largura toda; nada muda de largura. Cada dia abre e fecha no lugar (a `DivisoriaRecolhivel` com o nome e,
   fechado, a `Conta`; o corpo na `Dobra`), e abrir ou fechar só empurra o que está embaixo. Escolher um dia no seletor
   (o clique, ou as setas do teclado) rola até ele e o abre. Quem usa diz quais dias estão abertos e guarda a escolha. */

/** A largura da janela, que acompanha o redimensionamento. */
const assinar = (f: () => void) => (window.addEventListener('resize', f), () => window.removeEventListener('resize', f));
const largura = () => window.innerWidth;
export const useFaixaDaSanfona = (): FaixaDaSanfona => faixaDaSanfona(useSyncExternalStore(assinar, largura, () => 1440));

/** Quanto o mouse fica parado sobre um dia fechado antes da espiada, em ms. */
const ESPERA_DA_ESPIADA_MS = 250;

export interface PropsDaSanfona {
  /** os 7 dias (AAAA-MM-DD), de segunda a domingo */
  dias: readonly string[];
  /** o dia aberto (um dos `dias`) */
  aberto: string;
  hoje: string;
  escolher: (dia: string) => void;
  /** a contagem do dia: o número e o que ele conta, para o leitor de tela ("3 claquetes") */
  conta: (dia: string) => { n: number; rotulo: string };
  /** o corpo do dia aberto (e do espiado); `passou`: o dia é antes de hoje (o vazio fica sem texto) */
  corpoAberto: (dia: string, o: { passou: boolean }) => ReactNode;
  /** o corpo do dia fechado com algo a contar (no computador e no tablet, na forma lado a lado); o vazio é da sanfona
      (`vazio`) */
  corpoFechado?: (dia: string) => ReactNode;
  /** o texto do dia fechado vazio ("nada ainda"), só em hoje e nos dias que vêm: o dia que passou fica sem texto */
  vazio?: string;
  /** cada coluna com a altura limitada à tela, rolando sozinha por dentro (no computador e no tablet; no celular, a
      página rola), com o cabeçalho ou o seletor à vista: a rolagem num filho de dentro, recuada do raio */
  alturaNaTela?: boolean;
  /** quantas partes o dia aberto ocupa (os fechados ocupam uma cada); só na forma lado a lado */
  peso?: number;
  /** #413: a forma empilhada (a Agenda): os dias um embaixo do outro, cada um abrindo e fechando no lugar. Quem usa diz
      se o dia está aberto e guarda a mudança; o dia escolhido (`aberto`) é o marcado no seletor. Sem ela, lado a lado */
  empilhada?: { estaAberto: (dia: string) => boolean; mudar: (dia: string, aberto: boolean) => void };
  /** o nome da sanfona, para o leitor de tela ("Dias da pauta") */
  rotulo: string;
  className?: string;
}

function ContaDoDia({ n, rotulo }: { n: number; rotulo: string }) {
  // no seletor, a Conta em zero fica no lugar, invisível (as células não pulam)
  return n ? <Conta n={n} rotulo={rotulo} /> : <span className="prod-conta sanfona-zero" aria-hidden="true">0</span>;
}

/** Uma célula do seletor (o tablet e o celular): o dia da semana, o número e a `Conta`. */
function CelulaDoSeletor({ dia, i, p, estilo, ir }: { dia: string; i: number; p: PropsDaSanfona; estilo?: CSSProperties; /** na forma empilhada: levar até o dia (também o já escolhido) */ ir?: (dia: string) => void }) {
  const escolhido = dia === p.aberto;
  const c = p.conta(dia);
  const [sem, num] = rotuloDoDiaNaSanfona(dia, p.hoje, false).split(' ');
  return (
    <button
      type="button"
      role="tab"
      className={`sanfona-celula${dia === p.hoje ? ' hoje' : ''}`}
      data-dia={dia}
      data-seletor-dia={dia}
      aria-selected={escolhido}
      aria-label={`${rotuloDoDiaNaSanfona(dia, p.hoje, true)}, ${c.rotulo}`}
      style={{ gridColumn: i + 1, ...estilo }}
      onClick={() => (ir ? ir(dia) : !escolhido && p.escolher(dia))}
    >
      <span className="sanfona-sem">{sem}</span>
      <span className="sanfona-num">{num.split('/')[0]}</span>
      <ContaDoDia {...c} />
    </button>
  );
}

const teclaQueAbre = (e: KeyboardEvent, abrir: () => void) => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  e.preventDefault();
  abrir();
};

/** O dia fechado vazio: o texto do vazio em hoje e nos dias que vêm; o dia que passou, em branco. */
function VazioDoDia({ dia, p }: { dia: string; p: PropsDaSanfona }) {
  const texto = textoDoDiaVazio(dia, p.hoje, p.vazio ?? '');
  return texto ? (
    <Vazio pequeno como="span" className="sanfona-vazio">
      {texto}
    </Vazio>
  ) : null;
}

/** Com `alturaNaTela`, o que rola por dentro da coluna (um filho de dentro, para a barra ficar longe do raio). */
function Rolo({ p, children }: { p: PropsDaSanfona; children: ReactNode }) {
  return p.alturaNaTela ? <div className="sanfona-rolo">{children}</div> : <>{children}</>;
}
const corpoAberto = (p: PropsDaSanfona, dia: string) => <Rolo p={p}>{p.corpoAberto(dia, { passou: dia < p.hoje })}</Rolo>;

/** O corpo do dia fechado (o computador e o tablet): o clique ou o Enter abre o dia. */
function DiaFechado({ dia, p, abrir }: { dia: string; p: PropsDaSanfona; abrir: () => void }) {
  return (
    <div className={`sanfona-fechado${dia === p.hoje ? ' hoje' : ''}`} role="button" tabIndex={0} aria-label={`Abrir ${rotuloDoDiaNaSanfona(dia, p.hoje, true)}, ${p.conta(dia).rotulo}`} onClick={abrir} onKeyDown={(e) => teclaQueAbre(e, abrir)}>
      <Rolo p={p}>{p.conta(dia).n && p.corpoFechado ? p.corpoFechado(dia) : <VazioDoDia dia={dia} p={p} />}</Rolo>
    </div>
  );
}

/** O computador: o cabeçalho de cada coluna e a espiada. */
function NoComputador(p: PropsDaSanfona) {
  const [espiado, setEspiado] = useState<string | null>(null);
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null);
  const raiz = useRef<HTMLDivElement>(null);
  const parar = () => {
    if (espera.current) clearTimeout(espera.current);
    espera.current = null;
  };
  useEffect(() => parar, []);
  // a troca do dia fixo (ou da semana) fecha a espiada
  useEffect(() => (parar(), setEspiado(null)), [p.aberto, p.dias[0]]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!espiado) return;
    const tecla = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && setEspiado(null);
    // o mouse fora da sanfona fecha, mesmo quando ele saiu sem o mouseleave (a grade mudou de largura embaixo dele)
    const fora = (e: MouseEvent) => !raiz.current?.contains(e.target as Node) && setEspiado(null);
    window.addEventListener('keydown', tecla);
    window.addEventListener('mousemove', fora);
    return () => (window.removeEventListener('keydown', tecla), window.removeEventListener('mousemove', fora));
  }, [espiado]);
  // o mouse parado sobre um dia fechado: a cada movimento, a espera recomeça
  const sobre = useCallback(
    (dia: string) => {
      parar();
      if (dia === p.aberto) return setEspiado(null);
      if (dia === espiado) return;
      espera.current = setTimeout(() => setEspiado(dia), ESPERA_DA_ESPIADA_MS);
    },
    [p.aberto, espiado],
  );
  const fixar = (dia: string) => (parar(), setEspiado(null), p.escolher(dia));
  return (
    <div
      className={`sanfona sanfona-computador${p.alturaNaTela ? ' altura-na-tela' : ''} ${p.className ?? ''}`}
      ref={raiz}
      role="group"
      aria-label={p.rotulo}
      style={{ gridTemplateColumns: colunasDaSanfona(p.dias, p.aberto, { peso: p.peso ?? 3, espiado }) }}
      onMouseLeave={() => (parar(), setEspiado(null))}
    >
      {p.dias.map((dia) => {
        const aberto = dia === p.aberto;
        const espiando = dia === espiado;
        const largo = aberto || espiando;
        const c = p.conta(dia);
        const rotulo = rotuloDoDiaNaSanfona(dia, p.hoje, largo);
        const abrir = () => fixar(dia);
        const cabeca = (
          <>
            <span className={`sanfona-rotulo${dia === p.hoje ? ' hoje' : ''}`}>{rotulo}</span>
            {c.n > 0 && <Conta n={c.n} rotulo={c.rotulo} />}
          </>
        );
        return (
          <section key={dia} className={`sanfona-dia${aberto ? ' aberto' : ''}${espiando ? ' espiando' : ''}`} data-dia={dia} data-coluna-dia={dia} aria-label={rotuloDoDiaNaSanfona(dia, p.hoje, true)} onMouseMove={() => sobre(dia)}>
            {aberto ? (
              <div className="sanfona-cab largo">{cabeca}</div>
            ) : (
              <div className={`sanfona-cab${largo ? ' largo' : ''} clicavel`} role="button" tabIndex={0} title={`Abrir ${rotuloDoDiaNaSanfona(dia, p.hoje, true)}`} onClick={abrir} onKeyDown={(e) => teclaQueAbre(e, abrir)}>
                {cabeca}
              </div>
            )}
            {aberto ? (
              <div className={`sanfona-aberto${dia === p.hoje ? ' hoje' : ''}`}>{corpoAberto(p, dia)}</div>
            ) : espiando ? (
              <div className="sanfona-aberto sanfona-espiada" onClick={abrir}>
                <span className="sanfona-espiada-nota">espiando · clique para fixar</span>
                {corpoAberto(p, dia)}
              </div>
            ) : (
              <DiaFechado dia={dia} p={p} abrir={abrir} />
            )}
          </section>
        );
      })}
    </div>
  );
}

/** O tablet: as células do seletor na linha 1 da grade, em cima das colunas dos dias, na linha 2. */
function NoTablet(p: PropsDaSanfona) {
  return (
    <div className={`sanfona sanfona-tablet${p.alturaNaTela ? ' altura-na-tela' : ''} ${p.className ?? ''}`} role="tablist" aria-label={p.rotulo} style={{ gridTemplateColumns: colunasDaSanfona(p.dias, p.aberto, { peso: p.peso ?? 3 }) }}>
      {p.dias.map((dia, i) => (
        <CelulaDoSeletor key={`s-${dia}`} dia={dia} i={i} p={p} estilo={{ gridRow: 1 }} />
      ))}
      {p.dias.map((dia, i) => {
        const aberto = dia === p.aberto;
        return (
          <section key={dia} className={`sanfona-dia${aberto ? ' aberto' : ''}`} data-dia={dia} data-coluna-dia={dia} aria-label={rotuloDoDiaNaSanfona(dia, p.hoje, true)} style={{ gridRow: 2, gridColumn: i + 1 }}>
            {aberto ? <div className={`sanfona-aberto${dia === p.hoje ? ' hoje' : ''}`}>{corpoAberto(p, dia)}</div> : <DiaFechado dia={dia} p={p} abrir={() => p.escolher(dia)} />}
          </section>
        );
      })}
    </div>
  );
}

/** O celular: o seletor preso no alto e só o dia escolhido. */
function NoCelular(p: PropsDaSanfona) {
  return (
    <div className={`sanfona sanfona-celular ${p.className ?? ''}`}>
      <div className="sanfona-seletor" role="tablist" aria-label={p.rotulo}>
        {p.dias.map((dia, i) => (
          <CelulaDoSeletor key={dia} dia={dia} i={i} p={p} />
        ))}
      </div>
      <section className={`sanfona-aberto sanfona-so-o-dia${p.aberto === p.hoje ? ' hoje' : ''}`} data-dia={p.aberto} data-coluna-dia={p.aberto} aria-label={rotuloDoDiaNaSanfona(p.aberto, p.hoje, true)}>
        {p.corpoAberto(p.aberto, { passou: p.aberto < p.hoje })}
      </section>
    </div>
  );
}

/** A forma empilhada (#413): o seletor preso no alto e os dias um embaixo do outro, cada um abrindo e fechando no lugar. */
function Empilhada({ e, ...p }: PropsDaSanfona & { e: NonNullable<PropsDaSanfona['empilhada']> }) {
  const raiz = useRef<HTMLDivElement>(null);
  const seletor = useRef<HTMLDivElement>(null);
  // escolher um dia: abre, marca no seletor e rola até ele (abaixo do seletor preso), sem mexer na forma de nada
  const ir = (dia: string) => {
    if (!e.estaAberto(dia)) e.mudar(dia, true);
    if (dia !== p.aberto) p.escolher(dia);
    requestAnimationFrame(() => {
      const alvo = raiz.current?.querySelector<HTMLElement>(`[data-coluna-dia="${dia}"]`);
      if (!alvo) return;
      alvo.style.scrollMarginTop = `${(seletor.current?.offsetHeight ?? 0) + 8}px`;
      const reduzido = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      alvo.scrollIntoView({ block: 'start', behavior: reduzido ? 'auto' : 'smooth' });
    });
  };
  // as setas do teclado no seletor levam ao dia do lado (e o foco vai junto)
  const tecla = (ev: KeyboardEvent) => {
    const passo = ev.key === 'ArrowRight' ? 1 : ev.key === 'ArrowLeft' ? -1 : 0;
    if (!passo) return;
    const i = p.dias.indexOf((ev.target as HTMLElement).closest<HTMLElement>('[data-seletor-dia]')?.dataset.seletorDia ?? p.aberto);
    const dia = p.dias[i + passo];
    if (!dia) return;
    ev.preventDefault();
    ir(dia);
    seletor.current?.querySelector<HTMLElement>(`[data-seletor-dia="${dia}"]`)?.focus();
  };
  return (
    <div className={`sanfona sanfona-empilhada ${p.className ?? ''}`} ref={raiz}>
      <div className="sanfona-seletor" role="tablist" aria-label={p.rotulo} ref={seletor} onKeyDown={tecla}>
        {p.dias.map((dia, i) => (
          <CelulaDoSeletor key={dia} dia={dia} i={i} p={p} ir={ir} />
        ))}
      </div>
      {p.dias.map((dia) => {
        const aberto = e.estaAberto(dia);
        const c = p.conta(dia);
        return (
          <section key={dia} className={`sanfona-dia empilhado${aberto ? ' aberto' : ''}${dia === p.hoje ? ' hoje' : ''}`} data-dia={dia} data-coluna-dia={dia} aria-label={rotuloDoDiaNaSanfona(dia, p.hoje, true)}>
            <DivisoriaRecolhivel nome={rotuloDoDiaNaSanfona(dia, p.hoje, true)} mao={dia === p.hoje ? 'mao hoje' : ''} n={c.n} conta={c.rotulo} recolhida={!aberto} alternar={() => e.mudar(dia, !aberto)} className="sanfona-divisoria" />
            <Dobra dobrada={!aberto} className="sanfona-dobra">
              {p.corpoAberto(dia, { passou: dia < p.hoje })}
            </Dobra>
          </section>
        );
      })}
    </div>
  );
}

/** A sanfona da semana, na faixa da largura da janela (ou, com `empilhada`, a forma empilhada em todas as larguras). */
export function SanfonaDaSemana(p: PropsDaSanfona) {
  const faixa = useFaixaDaSanfona();
  if (p.empilhada) return <Empilhada {...p} e={p.empilhada} />;
  if (faixa === 'computador') return <NoComputador {...p} />;
  return faixa === 'tablet' ? <NoTablet {...p} /> : <NoCelular {...p} />;
}
