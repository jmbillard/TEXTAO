/* Protótipo (#608), rascunho com dados fictícios. Pergunta: "como arrastar um card sobre outro nas Produções abre o
   Juntar, sem atrapalhar o arrasto entre as colunas, e como se escolhe o que junta e o que fica?".
   O quadro é o `QuadroDasProducoes` de verdade; o sinal dos 2 s (`JuntarNoArrasto`) e a confirmação com as escolhas
   (`ConfirmarJuntar`) são as peças novas. Arraste o card "Domingo de Estrelas Final" (Entrada de SP) e pare sobre
   "Domingo de Estrelas" (Produzindo): em 2 s, solte. Soltar antes, ou passar por cima sem parar, é o arrasto de sempre.
   As alternativas trocam só o jeito de escolher: A, a tabela; B, a comparação com seletores; C, o card como vai ficar.
   Montar: npm run prototipo -- arrastar-para-juntar */
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { CardDaProducao, ColunaDoBloco } from '../../src/modelo/producoesPorPraca';
import type { ColunasRecolhidas, EscolhaDoQuadro, OrdemDosCards } from '../../src/modelo/quadroDasProducoes';
import { LupaDoTopo, ProvedorDaBuscaDaTela } from '../../src/ui/BuscaDaTela';
import { JanelaDoDialogo } from '../../src/ui/JanelaDoDialogo';
import { MarcaDoTopo } from '../../src/ui/pecas';
import { CardDaTela } from '../../src/ui/Producoes';
import { QuadroDasProducoes } from '../../src/ui/QuadroDasProducoes';
import { useMoldura } from '../base/moldura';
import { ARRASTADO, CARDS, FICA_DE_INICIO, HOJE, blocosDe } from './dados';
import { cardQueResulta, type Escolhas } from './escolhas';
import { ConfirmarJuntar } from './novas/ConfirmarJuntar';
import { JuntarNoArrasto } from './novas/JuntarNoArrasto';

const ESCOLHA: EscolhaDoQuadro = { subgrupo: null, subgrupos: {}, ordem: {}, semSeparar: [] };
const nada = () => {};

/** As cenas do arrasto: a conta parada neste ponto (ms). */
const CONTA_DA_CENA: Record<string, number> = { parado: 300, contando: 1200, pronto: 2000 };
/** As cenas da confirmação: como ela começa. */
const INICIO_DA_CENA: Record<string, { invertido?: boolean; escolhas?: Escolhas }> = {
  confirmacao: {},
  escolhas: { escolhas: { nome: ARRASTADO, designers: FICA_DE_INICIO, anexos: FICA_DE_INICIO } },
  invertido: { invertido: true },
};

const centro = (el: Element, fy = 0.5) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height * fy };
};
const ponteiro = (tipo: string, alvo: EventTarget, x: number, y: number) => alvo.dispatchEvent(new PointerEvent(tipo, { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: tipo === 'pointerup' ? 0 : 1, clientX: x, clientY: y }));

/** As cenas do arrasto: o card arrastado sobe e vai até o outro card (parado) ou fica passando por cima (passando). */
function simularOArrasto(cena: string) {
  const de = document.querySelector(`.quadro-lugar[data-de="${ARRASTADO}"] .prod-card`);
  const alvo = document.querySelector(cena === 'passando' ? '.quadro-lugar[data-de="cozinha"] .prod-card' : `.quadro-lugar[data-de="${FICA_DE_INICIO}"] .prod-card`);
  if (!de || !alvo) return undefined;
  const a = centro(de, 0.35);
  const b = centro(alvo, cena === 'passando' ? 0.3 : 0.62);
  ponteiro('pointerdown', de, a.x, a.y);
  for (let i = 1; i <= 12; i++) ponteiro('pointermove', document.body, a.x + ((b.x - a.x) * i) / 12, a.y + ((b.y - a.y) * i) / 12);
  if (cena !== 'passando') return undefined;
  // passando: o ponteiro não para (anda mais que a folga a cada passo), e o sinal não aparece
  let lado = 1;
  const t = setInterval(() => ponteiro('pointermove', document.body, b.x + (lado *= -1) * 16, b.y), 120);
  return () => clearInterval(t);
}

function Producoes() {
  const { alt, cena } = useMoldura();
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
    if (!cena || !(cena in CONTA_DA_CENA || cena === 'passando')) return;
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
          <p className="entre-dica">
            Você soltou <b className="entre-claquete">{achar(juntando.sai).claquete}</b> sobre <b className="entre-claquete">{achar(juntando.fica).claquete}</b>. Fica um card só: escolha o que vem de cada um.
          </p>
          <ConfirmarJuntar alt={alt === 'B' || alt === 'C' ? alt : 'A'} arrastado={achar(juntando.sai)} deBaixo={achar(juntando.fica)} hoje={HOJE} inicio={cena ? INICIO_DA_CENA[cena] : undefined} confirmar={juntar} cancelar={() => setJuntando(null)} />
        </JanelaDoDialogo>
      )}
    </div>
  );
}

createRoot(document.getElementById('raiz')!).render(
  <ProvedorDaBuscaDaTela>
    <Producoes />
  </ProvedorDaBuscaDaTela>,
);
