/* Protótipo (#608), rascunho com dados fictícios. Pergunta: "como arrastar um card sobre outro nas Produções abre o
   Juntar, sem atrapalhar o arrasto entre as colunas, e como se escolhe o que junta e o que fica?".
   O quadro é o `QuadroDasProducoes` de verdade; o meio que junta (`JuntarNoArrasto`) e a confirmação com as escolhas
   (`ConfirmarJuntar`) são as peças novas. Arraste o card "Domingo de Estrelas Final" (Entrada de SP) e pare no meio de
   "Domingo de Estrelas" (Produzindo): nada se move e, em 2 s, o Juntar abre. Nas bordas de cima e de baixo do card, a
   vaga abre para mudar a ordem, como sempre. Parado 2 s sobre um card do RJ, o aviso; ao soltar, nada muda.
   A confirmação é a tabela (a alternativa A, a escolhida): clicar no valor que fica.
   Rodada de 22/12: a dica curta vale em todas as confirmações. No protótipo, a dica de toda confirmação perde o
   "No teclado," (o padrão novo da `ConfirmacaoNoLugar`); a tela "duplicadas" mostra o apagar das Duplicadas com ela.
   Montar: npm run prototipo -- arrastar-para-juntar */
import { useEffect, useLayoutEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { CardDaProducao, ColunaDoBloco } from '../../src/modelo/producoesPorPraca';
import type { ColunasRecolhidas, EscolhaDoQuadro, OrdemDosCards } from '../../src/modelo/quadroDasProducoes';
import { LupaDoTopo, ProvedorDaBuscaDaTela } from '../../src/ui/BuscaDaTela';
import { JanelaDoDialogo } from '../../src/ui/JanelaDoDialogo';
import { MarcaDoTopo } from '../../src/ui/pecas';
import { CardDaTela } from '../../src/ui/Producoes';
import { ComparacaoDosCards } from '../../src/ui/ComparacaoDosCards';
import { SeloDaPraca } from '../../src/ui/SeloDaPraca';
import { TituloDaPagina } from '../../src/ui/TituloDaPagina';
import { QuadroDasProducoes } from '../../src/ui/QuadroDasProducoes';
import { useMoldura } from '../base/moldura';
import { ARRASTADO, CARDS, DUPLICADAS, FICA_DE_INICIO, HOJE, blocosDe } from './dados';
import { cardQueResulta, type Escolhas } from './escolhas';
import { ConfirmarJuntar } from './novas/ConfirmarJuntar';
import { JuntarNoArrasto } from './novas/JuntarNoArrasto';

const ESCOLHA: EscolhaDoQuadro = { subgrupo: null, subgrupos: {}, ordem: {}, semSeparar: [] };
const nada = () => {};

/** As cenas do arrasto: a conta parada neste ponto (ms); a borda não conta. */
const CONTA_DA_CENA: Record<string, number> = { meio: 1200, 'outra-praca': 2000 };
/** Onde o ponteiro para em cada cena: o card e a altura nele (fração). */
const PARADA: Record<string, { de: string; fy: number }> = { meio: { de: FICA_DE_INICIO, fy: 0.5 }, borda: { de: FICA_DE_INICIO, fy: 0.1 }, 'outra-praca': { de: 'rio', fy: 0.5 } };
/** As cenas da confirmação: como ela começa. */
const INICIO_DA_CENA: Record<string, { invertido?: boolean; escolhas?: Escolhas }> = {
  confirmacao: {},
  escolhas: { escolhas: { artes: ARRASTADO, designers: FICA_DE_INICIO } },
  invertido: { invertido: true },
};

const centro = (el: Element, fy = 0.5) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height * fy };
};
const ponteiro = (tipo: string, alvo: EventTarget, x: number, y: number) => alvo.dispatchEvent(new PointerEvent(tipo, { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: tipo === 'pointerup' ? 0 : 1, clientX: x, clientY: y }));

/** As cenas do arrasto: o card arrastado sobe, passa pelo vão entre as colunas e entra de lado no outro card, no meio
 *  ou na borda (como a mão faz), ou fica passando por cima de um card (passando). */
function simularOArrasto(cena: string) {
  const parada = PARADA[cena] ?? { de: 'cozinha', fy: 0.3 };
  const de = document.querySelector(`.quadro-lugar[data-de="${ARRASTADO}"] .prod-card`);
  const alvo = document.querySelector(`.quadro-lugar[data-de="${parada.de}"] .prod-card`);
  const coluna = alvo?.closest('[data-alvo]');
  if (!de || !alvo || !coluna) return undefined;
  const a = centro(de, 0.35);
  const b = centro(alvo, parada.fy);
  const vao = { x: coluna.getBoundingClientRect().left - 6, y: b.y };
  // um passo a cada 40 ms, como a mão: o quadro desenha entre um e outro
  const passos = [...Array.from({ length: 12 }, (_, i) => ({ x: a.x + ((vao.x - a.x) * (i + 1)) / 12, y: a.y + ((vao.y - a.y) * (i + 1)) / 12 })), ...Array.from({ length: 6 }, (_, i) => ({ x: vao.x + ((b.x - vao.x) * (i + 1)) / 6, y: b.y }))];
  ponteiro('pointerdown', de, a.x, a.y);
  const timers: ReturnType<typeof setTimeout>[] = passos.map((p, i) => setTimeout(() => ponteiro('pointermove', document.body, p.x, p.y), 40 * (i + 1)));
  if (cena === 'passando') {
    // passando: o ponteiro não para (anda mais que a folga a cada passo), e o sinal não aparece
    let lado = 1;
    timers.push(setTimeout(() => timers.push(setInterval(() => ponteiro('pointermove', document.body, b.x + (lado *= -1) * 16, b.y), 120)), 40 * passos.length));
  }
  return () => timers.forEach((t) => (clearTimeout(t), clearInterval(t)));
}

/** A dica curta em todas as confirmações (decisão de 22/12): no app, a `ConfirmacaoNoLugar` perde a opção `dicaCurta`
 *  e a dica curta vira o padrão. No protótipo, a dica de toda confirmação na tela perde o "No teclado,". */
function useDicaCurtaEmTodas() {
  useLayoutEffect(() => {
    const encurtar = () =>
      document.querySelectorAll('.confirmacao-dica').forEach((dica) => {
        const t = dica.firstChild;
        if (t?.nodeType === Node.TEXT_NODE && t.textContent?.startsWith('No teclado, ')) t.remove();
      });
    encurtar();
    const vigia = new MutationObserver(encurtar);
    vigia.observe(document.body, { childList: true, subtree: true });
    return () => vigia.disconnect();
  }, []);
}

/** Outra tela com confirmação: as Duplicadas (nas Pendências), com o apagar do card mais velho aberto (a cena "apagar"). */
function Duplicadas() {
  const { cena } = useMoldura();
  const [restam, setRestam] = useState(DUPLICADAS);
  useEffect(() => {
    if (cena === 'apagar') document.querySelector<HTMLButtonElement>('.cc-lixeira[data-card$="b71c"]')?.click();
  }, [cena]);
  return (
    <div className="pagina pendencias">
      <header className="barra-topo">
        <MarcaDoTopo />
        <span className="espaco" />
        <LupaDoTopo />
      </header>
      <main className="pd-tela" data-corpo>
        <div className="pd-titulo">
          <TituloDaPagina>Pendências</TituloDaPagina>
        </div>
        <div className="pd-corpo" data-painel>
          <div className="pd-lista">
            <div className="pd-linha" data-ativa>
              <button type="button" className="pd-linha-nome" aria-current="true">
                <b>Domingo de Estrelas 20/12 SP</b>
                <SeloDaPraca praca="SP" />
              </button>
            </div>
          </div>
          <aside className="pd-painel" aria-label="Domingo de Estrelas 20/12 SP">
            <div className="pd-painel-rolo">
              <h2 className="pd-caso-titulo">Domingo de Estrelas 20/12 SP</h2>
              <ComparacaoDosCards titulo="Domingo de Estrelas 20/12 SP" cards={restam} apagar={(c) => setRestam((l) => l.filter((x) => x !== c))} />
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}

function App() {
  const { tela } = useMoldura();
  useDicaCurtaEmTodas();
  return tela === 'duplicadas' ? <Duplicadas /> : <Producoes />;
}

function Producoes() {
  const { cena } = useMoldura();
  const [cards, setCards] = useState(CARDS);
  const [ordem, setOrdem] = useState<OrdemDosCards>({});
  const [colunas, setColunas] = useState<ColunasRecolhidas>({});
  const [juntando, setJuntando] = useState<{ sai: string; fica: string } | null>(cena && cena in INICIO_DA_CENA ? { sai: ARRASTADO, fica: FICA_DE_INICIO } : null);
  const achar = (id: string) => cards.find((c) => c.id === id)!;
  const juntar = (sai: CardDaProducao, fica: CardDaProducao, resultado: CardDaProducao) => {
    setJuntando(null);
    setCards((l) => l.filter((c) => c.id !== sai.id).map((c) => (c.id === fica.id ? resultado : c)));
  };

  useEffect(() => {
    if (cena === 'juntou') {
      const resultado = cardQueResulta(achar(FICA_DE_INICIO), achar(ARRASTADO), {});
      setCards((l) => l.filter((c) => c.id !== ARRASTADO).map((c) => (c.id === FICA_DE_INICIO ? resultado : c)));
    }
    if (!cena || !(cena in PARADA || cena === 'passando')) return;
    let parar: (() => void) | undefined;
    const t = setTimeout(() => (parar = simularOArrasto(cena)), 500);
    return () => (clearTimeout(t), parar?.());
  }, [cena]);

  return (
    <div className="pagina producoes">
      <header className="barra-topo">
        <MarcaDoTopo />
        <span className="espaco" />
        <LupaDoTopo />
      </header>
      <main className="prod-pagina" data-corpo>
        <div className="prod-cabeca so-leitor">
          <div className="prod-titulo">
            <h1 className="prod-titulo-leitor">Produções</h1>
          </div>
        </div>
        <JuntarNoArrasto cards={cards} juntar={(sai, fica) => setJuntando({ sai, fica })} congelar={cena ? CONTA_DA_CENA[cena] : undefined}>
          <QuadroDasProducoes
            blocos={blocosDe(cards)}
            filmes={null}
            hoje={HOJE}
            escolha={ESCOLHA}
            mudarEscolha={nada}
            ordem={ordem}
            mudarOrdem={setOrdem}
            colunas={colunas}
            mudarColunas={setColunas}
            card={(c, o) => <CardDaTela c={c} hoje={HOJE} acoes={null} abrir={nada} como="div" forma={{ forma: 'leve', ...o }} />}
            recusaDeMudar={() => null}
            mudar={(c: CardDaProducao, etapa: ColunaDoBloco) => setCards((l) => l.map((x) => (x.id === c.id ? { ...x, etapa } : x)))}
            naEtapa={(c, etapa) => ({ ...c, etapa })}
            abrir={nada}
          />
        </JuntarNoArrasto>
      </main>
      {juntando && (
        <JanelaDoDialogo titulo="titulo-juntar" largura={880} fechar={() => setJuntando(null)} className="entre-dialogo">
          <h2 id="titulo-juntar">Juntar dois cards</h2>
          <ConfirmarJuntar arrastado={achar(juntando.sai)} deBaixo={achar(juntando.fica)} inicio={cena ? INICIO_DA_CENA[cena] : undefined} confirmar={juntar} cancelar={() => setJuntando(null)} />
        </JanelaDoDialogo>
      )}
    </div>
  );
}

createRoot(document.getElementById('raiz')!).render(
  <ProvedorDaBuscaDaTela>
    <App />
  </ProvedorDaBuscaDaTela>,
);
