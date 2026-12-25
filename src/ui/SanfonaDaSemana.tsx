import { Fragment, useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { colunasDaSanfona, diaMarcadoNaSanfona, faixaDaSanfona, roladaComFolga, rotuloDoDiaNaSanfona, textoDoDiaVazio, type FaixaDaSanfona } from '../modelo/sanfona';
import { Conta, Vazio } from './pecas';
import { TextoDaBolinha } from './TextoDaBolinha';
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
   #455, a forma em `colunas` (a Agenda; desfaz a forma empilhada do #413): no tablet e no computador, cada dia do
   seletor com a sua coluna logo abaixo, as 7 da mesma largura e todas abertas (sem peso e sem espiada: nada muda de
   largura); a célula do seletor é o cabeçalho da coluna e hoje fica marcado nela; cada coluna cabe na tela e rola
   sozinha, com a sombra da fenda no alto. No celular, o seletor e só o dia escolhido. */

/* A troca de semana: os sete lugares ficam (a chave deles é a posição na semana, não a data) e só o miolo de cada um
   troca (a chave dele é o dia): os cabeçalhos, as caixas e a largura das colunas não andam. */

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
  /** #455: a forma em colunas (a Agenda): no tablet e no computador, cada dia do seletor com a sua coluna logo abaixo,
      as 7 da mesma largura, todas abertas, cada uma rolando sozinha; hoje marcado no seletor. No celular, o seletor e
      só o dia escolhido, como na forma lado a lado. Sem ela, lado a lado */
  colunas?: boolean;
  /** nas colunas, nenhuma rola sozinha: a página rola, também com o mouse dentro do bloco do dia */
  semRolagemPropria?: boolean;
  /** o nome da sanfona, para o leitor de tela ("Dias da pauta") */
  rotulo: string;
  className?: string;
}

function ContaDoDia({ n, rotulo }: { n: number; rotulo: string }) {
  // no seletor, a Conta em zero fica no lugar, invisível (as células não pulam)
  return n ? <Conta n={n} rotulo={rotulo} /> : <span className="prod-conta sanfona-zero" aria-hidden="true"><TextoDaBolinha contagem texto="0" /></span>;
}

/** O cabeçalho de um dia, a pastilha (#455: o da Agenda em colunas): o dia da semana, o número e a `Conta` (com
    `conta`; invisível em zero); hoje com o dia na cor de destaque, e a `marcada` no fundo tingido com o fio fino. Com
    `empilhada`, a célula do seletor do celular (o número embaixo do dia da semana), para a coluna estreita. */
export function CabecaDoDia({ dia, hoje, marcada = false, conta, empilhada = false }: { dia: string; hoje: string; marcada?: boolean; conta?: { n: number; rotulo: string }; empilhada?: boolean }) {
  const [sem, num] = rotuloDoDiaNaSanfona(dia, hoje, false).split(' ');
  return (
    <div className={`sanfona-celula${empilhada ? '' : ' cabeca'}${dia === hoje ? ' hoje' : ''}${marcada ? ' marcada' : ''}`} data-dia={dia} data-seletor-dia={dia} title={conta ? `${rotuloDoDiaNaSanfona(dia, hoje, true)}, ${conta.rotulo}` : undefined}>
      <span className="sanfona-sem">{sem}</span>
      <span className="sanfona-num">{num.split('/')[0]}</span>
      {conta && <ContaDoDia {...conta} />}
    </div>
  );
}

/** Uma célula do seletor (o tablet e o celular): o dia da semana, o número e a `Conta`. Marcada: o dia escolhido (ou,
    nas colunas, hoje). Com `cabeca` (#455, as colunas), a célula é o cabeçalho da coluna embaixo dela, a `CabecaDoDia`:
    não escolhe nada (todos os dias estão à vista). */
function CelulaDoSeletor({ dia, i, p, estilo, marcado = p.aberto, cabeca = false }: { dia: string; i: number; p: PropsDaSanfona; estilo?: CSSProperties; marcado?: string | null; cabeca?: boolean }) {
  const escolhido = dia === p.aberto;
  const c = p.conta(dia);
  if (cabeca) return <CabecaDoDia dia={dia} hoje={p.hoje} marcada={dia === marcado} conta={c} />;
  const [sem, num] = rotuloDoDiaNaSanfona(dia, p.hoje, false).split(' ');
  const classe = `sanfona-celula${dia === p.hoje ? ' hoje' : ''}${dia === marcado ? ' marcada' : ''}`;
  const miolo = (
    <>
      <span className="sanfona-sem">{sem}</span>
      <span className="sanfona-num">{num.split('/')[0]}</span>
      <ContaDoDia {...c} />
    </>
  );
  return (
    <button
      type="button"
      role="tab"
      className={classe}
      data-dia={dia}
      data-seletor-dia={dia}
      aria-selected={escolhido}
      aria-label={`${rotuloDoDiaNaSanfona(dia, p.hoje, true)}, ${c.rotulo}`}
      style={{ gridColumn: i + 1, ...estilo }}
      onClick={() => !escolhido && p.escolher(dia)}
    >
      {miolo}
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
const corpoAberto = (p: PropsDaSanfona, dia: string) => <Rolo key={dia} p={p}>{p.corpoAberto(dia, { passou: dia < p.hoje })}</Rolo>;

/** O corpo do dia fechado (o computador e o tablet): o clique ou o Enter abre o dia. */
function DiaFechado({ dia, p, abrir }: { dia: string; p: PropsDaSanfona; abrir: () => void }) {
  return (
    <div className={`sanfona-fechado${dia === p.hoje ? ' hoje' : ''}`} role="button" tabIndex={0} aria-label={`Abrir ${rotuloDoDiaNaSanfona(dia, p.hoje, true)}, ${p.conta(dia).rotulo}`} onClick={abrir} onKeyDown={(e) => teclaQueAbre(e, abrir)}>
      <Rolo key={dia} p={p}>{p.conta(dia).n && p.corpoFechado ? p.corpoFechado(dia) : <VazioDoDia dia={dia} p={p} />}</Rolo>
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
      {p.dias.map((dia, i) => {
        const aberto = dia === p.aberto;
        const espiando = dia === espiado;
        const largo = aberto || espiando;
        const c = p.conta(dia);
        const rotulo = rotuloDoDiaNaSanfona(dia, p.hoje, largo);
        const abrir = () => fixar(dia);
        const cabeca = (
          <>
            <span className={`sanfona-rotulo${dia === p.hoje ? ' hoje' : ''}${largo ? '' : ' lugar-do-maior a-esquerda'}`} data-maior={largo ? undefined : 'QUA 30/12'}>
              {rotulo}
            </span>
            {c.n > 0 && <Conta n={c.n} rotulo={c.rotulo} />}
          </>
        );
        return (
          <section key={i} className={`sanfona-dia${aberto ? ' aberto' : ''}${espiando ? ' espiando' : ''}`} data-dia={dia} data-coluna-dia={dia} aria-label={rotuloDoDiaNaSanfona(dia, p.hoje, true)} onMouseMove={() => sobre(dia)}>
            {aberto ? (
              <div className="sanfona-cab largo">{cabeca}</div>
            ) : (
              <div className={`sanfona-cab${largo ? ' largo' : ''} clicavel`} role="button" tabIndex={0} onClick={abrir} onKeyDown={(e) => teclaQueAbre(e, abrir)}>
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
        <CelulaDoSeletor key={`s-${i}`} dia={dia} i={i} p={p} estilo={{ gridRow: 1 }} />
      ))}
      {p.dias.map((dia, i) => {
        const aberto = dia === p.aberto;
        return (
          <section key={i} className={`sanfona-dia${aberto ? ' aberto' : ''}`} data-dia={dia} data-coluna-dia={dia} aria-label={rotuloDoDiaNaSanfona(dia, p.hoje, true)} style={{ gridRow: 2, gridColumn: i + 1 }}>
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
          <CelulaDoSeletor key={i} dia={dia} i={i} p={p} />
        ))}
      </div>
      <section className={`sanfona-aberto sanfona-so-o-dia${p.aberto === p.hoje ? ' hoje' : ''}`} data-dia={p.aberto} data-coluna-dia={p.aberto} aria-label={rotuloDoDiaNaSanfona(p.aberto, p.hoje, true)}>
        <Fragment key={p.aberto}>{p.corpoAberto(p.aberto, { passou: p.aberto < p.hoje })}</Fragment>
      </section>
    </div>
  );
}

/** A coluna rolada ganha `data-rolada` (a sombra da fenda no alto dela), com a folga das Produções (#452); na rolagem
    (o evento não sobe: a raiz escuta na captura) e quando a tela muda de tamanho, sem renderizar de novo. */
function useColunasRoladas(raiz: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    let quadro = 0;
    const medir = () => {
      quadro = 0;
      for (const rolo of el.querySelectorAll<HTMLElement>('.sanfona-rolo')) {
        const caixa = rolo.parentElement;
        if (!caixa) continue;
        if (roladaComFolga(caixa.hasAttribute('data-rolada'), rolo.scrollTop)) caixa.dataset.rolada = '';
        else delete caixa.dataset.rolada;
      }
    };
    const pedir = () => {
      if (!quadro) quadro = requestAnimationFrame(medir);
    };
    el.addEventListener('scroll', pedir, { passive: true, capture: true });
    window.addEventListener('resize', pedir);
    medir();
    return () => {
      cancelAnimationFrame(quadro);
      el.removeEventListener('scroll', pedir, { capture: true });
      window.removeEventListener('resize', pedir);
    };
  });
}

/** #455, a forma em colunas (a Agenda, no tablet e no computador): cada dia do seletor com a sua coluna logo abaixo, na
    mesma largura; as 7 iguais, e nada muda de largura. A célula é o cabeçalho da coluna (a data e a Conta num lugar
    só; hoje marcado). Cada coluna cabe na tela e rola sozinha (o `.sanfona-rolo`, recuado do raio), com a sombra da
    fenda no alto quando rolada; com `semRolagemPropria`, ela cresce e quem rola é a página. */
function EmColunas(p: PropsDaSanfona) {
  const raiz = useRef<HTMLDivElement>(null);
  useColunasRoladas(raiz);
  const marcado = diaMarcadoNaSanfona(p.dias, { emColunas: true, escolhido: p.aberto, hoje: p.hoje });
  return (
    <div className={`sanfona sanfona-colunas ${p.className ?? ''}`} ref={raiz} role="group" aria-label={p.rotulo}>
      {p.dias.map((dia, i) => {
        const hoje = dia === p.hoje;
        return (
          <section key={i} className={`sanfona-dia em-coluna${hoje ? ' hoje' : ''}`} data-dia={dia} data-coluna-dia={dia} aria-label={rotuloDoDiaNaSanfona(dia, p.hoje, true)}>
            <CelulaDoSeletor dia={dia} i={i} p={p} marcado={marcado} cabeca />
            <div className={`sanfona-aberto${hoje ? ' hoje' : ''}`}>
              <div key={dia} className={p.semRolagemPropria ? undefined : 'sanfona-rolo'}>{p.corpoAberto(dia, { passou: dia < p.hoje })}</div>
            </div>
          </section>
        );
      })}
    </div>
  );
}

/** A sanfona da semana, na faixa da largura da janela (ou, com `colunas`, a forma em colunas no tablet e no computador). */
export function SanfonaDaSemana(p: PropsDaSanfona) {
  const faixa = useFaixaDaSanfona();
  if (p.colunas && faixa !== 'celular') return <EmColunas {...p} />;
  if (faixa === 'computador') return <NoComputador {...p} />;
  return faixa === 'tablet' ? <NoTablet {...p} /> : <NoCelular {...p} />;
}
