/* Protótipo (#608), rascunho com dados fictícios. Pergunta: "como arrastar um card sobre outro nas Produções abre o
   Juntar, sem atrapalhar o arrasto entre as colunas, e como se escolhe o que junta e o que fica?".
   O quadro é o `QuadroDasProducoes` de verdade, no Kanban e na Lista; o meio que junta (`JuntarNoArrasto`) e a
   confirmação com as escolhas (`ConfirmarJuntar`) são as peças novas. Arraste o card "Domingo de Estrelas Final" (Entrada)
   e pare no meio de "Domingo de Estrelas" (Produzindo): em 2 s, o Juntar abre; solto antes, ele cai embaixo do outro. Nas
   bordas de cima e de baixo do card, a vaga abre para mudar a ordem. Parado 2 s sobre um card do RJ, o aviso; ao soltar,
   nada muda.
   A confirmação é a tabela (a alternativa A, a escolhida): clicar no valor que fica.
   As confirmações como vão ficar no app, aqui por fora da peça (`useConfirmacoesNovas`): a dica curta em todas (22/12) e
   o Shift + Enter valendo na janela toda (23/12). A tela "duplicadas" mostra o apagar das Duplicadas com as duas.
   Montar: npm run prototipo -- arrastar-para-juntar */
import { useEffect, useLayoutEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { CardDaProducao, ColunaDoBloco } from '../../src/modelo/producoesPorPraca';
import type { ColunasRecolhidas, EscolhaDoQuadro, OrdemDosCards } from '../../src/modelo/quadroDasProducoes';
import { LupaDoTopo, ProvedorDaBuscaDaTela } from '../../src/ui/BuscaDaTela';
import { JanelaDoDialogo } from '../../src/ui/JanelaDoDialogo';
import { MarcaDoTopo } from '../../src/ui/pecas';
import { CardDaTela, PessoasNasProducoes } from '../../src/ui/Producoes';
import { ComparacaoDosCards } from '../../src/ui/ComparacaoDosCards';
import { SeloDaPraca } from '../../src/ui/SeloDaPraca';
import { TituloDaPagina } from '../../src/ui/TituloDaPagina';
import { QuadroDasProducoes } from '../../src/ui/QuadroDasProducoes';
import { useMoldura } from '../base/moldura';
import { ARRASTADO, CARDS, DUPLICADAS, FICA_DE_INICIO, HOJE, PESSOAS, blocosDe } from './dados';
import { cardQueResulta, type Escolhas } from './escolhas';
import { ConfirmarJuntar } from './novas/ConfirmarJuntar';
import { JuntarNoArrasto } from './novas/JuntarNoArrasto';

const ESCOLHA: EscolhaDoQuadro = { subgrupo: null, subgrupos: {}, ordem: {}, semSeparar: [] };
const nada = () => {};

/** As cenas da confirmação: como ela começa. */
const INICIO_DA_CENA: Record<string, { invertido?: boolean; escolhas?: Escolhas }> = {
  confirmacao: {},
  escolhas: { escolhas: { artes: ARRASTADO, designers: FICA_DE_INICIO } },
  invertido: { invertido: true },
};

/** As confirmações como a `ConfirmacaoNoLugar` vai ficar no app. A dica perde o "No teclado," em todas (22/12). O
 *  Shift + Enter confirma com o foco em qualquer lugar da janela, ou da confirmação que abre no lugar; com o botão
 *  desligado, não faz nada, nem cancela (23/12). */
function useConfirmacoesNovas() {
  useLayoutEffect(() => {
    const encurtar = () =>
      document.querySelectorAll('.confirmacao-dica').forEach((dica) => {
        const t = dica.firstChild;
        if (t?.nodeType === Node.TEXT_NODE && t.textContent?.startsWith('No teclado, ')) t.remove();
      });
    encurtar();
    const vigia = new MutationObserver(encurtar);
    vigia.observe(document.body, { childList: true, subtree: true });
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || !e.shiftKey) return;
      const foco = document.activeElement;
      // o clique num texto tira o foco de tudo: aí vale a confirmação aberta
      const confirmacao = document.querySelector('.janela-dialogo .confirmacao-no-lugar') ?? (foco === document.body ? foco.querySelector('.confirmacao-no-lugar') : foco?.closest('.confirmacao-no-lugar'));
      const botao = confirmacao?.querySelector<HTMLButtonElement>('.confirmacao-acoes .botao:is(.primario, .perigo)');
      if (!botao) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat || botao.disabled) return;
      // o nome da arte que está sendo escrito grava ao perder o foco; o botão confirma depois disso
      if (foco instanceof HTMLInputElement) foco.blur();
      setTimeout(() => botao.click(), 0);
    };
    addEventListener('keydown', tecla, true);
    return () => {
      vigia.disconnect();
      removeEventListener('keydown', tecla, true);
    };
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
  useConfirmacoesNovas();
  return tela === 'duplicadas' ? <Duplicadas /> : <Producoes linhas={tela === 'lista'} />;
}

function Producoes({ linhas }: { linhas: boolean }) {
  const { cena } = useMoldura();
  const [cards, setCards] = useState(CARDS);
  const [ordem, setOrdem] = useState<OrdemDosCards>({});
  const [colunas, setColunas] = useState<ColunasRecolhidas>({});
  const [juntando, setJuntando] = useState<{ sai: string; fica: string } | null>(null);
  const achar = (id: string) => cards.find((c) => c.id === id)!;
  const juntar = (sai: CardDaProducao, fica: CardDaProducao, resultado: CardDaProducao) => {
    setJuntando(null);
    setCards((l) => l.filter((c) => c.id !== sai.id).map((c) => (c.id === fica.id ? resultado : c)));
  };

  useEffect(() => {
    if (cena && cena in INICIO_DA_CENA) setJuntando({ sai: ARRASTADO, fica: FICA_DE_INICIO });
    if (cena === 'juntou') juntar(achar(ARRASTADO), achar(FICA_DE_INICIO), cardQueResulta(achar(FICA_DE_INICIO), achar(ARRASTADO), {}));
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
        <JuntarNoArrasto cards={cards} juntar={(sai, fica) => setJuntando({ sai, fica })}>
          <QuadroDasProducoes
            blocos={blocosDe(cards)}
            filmes={null}
            linhas={linhas}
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
    <PessoasNasProducoes.Provider value={PESSOAS}>
      <App />
    </PessoasNasProducoes.Provider>
  </ProvedorDaBuscaDaTela>,
);
