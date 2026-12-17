import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { lerPendencias } from '../dados/armazenamento';
import { pracasRegistradas } from '../modelo/pracas';
import { abaInicial, pendencias, type CardDoCaso, type CasoDasPendencias, type EntradaDasPendencias, type IdDaLista } from '../modelo/pendencias';
import { apagarOCard, useApagadas, useCaixinhaDoApagar, useRelerQuandoMudar } from './apagarDoCard';
import { Dobra } from './ArtesQueRecolhem';
import { EscolhaNoBalao } from './BalaoDeEscolha';
import { BuscaDaTela, useBuscaDaTela } from './BuscaDaTela';
import { ComparacaoDosCards } from './ComparacaoDosCards';
import { Icone } from './icones';
import { AbaDaLista, Vazio } from './pecas';
import { SeloDaPraca } from './SeloDaPraca';
import { Vagas } from './vagas';
import './pendencias.css';

/* As Pendências (#593, #594): a tela só do Administrador que junta o que está errado nos dados, uma aba por lista (por
   enquanto, só as Duplicadas). O título e, ao lado, a praça, que vale para todas as abas e para as contagens; as abas
   (a `AbaDaLista` sóbria, a vazia sem o zero); a lupa do topo; e o fim de lista que leva adiante. Cada item é um
   cartão próprio, com espaço entre eles. Nas Duplicadas, o caso só abre ao clicar: no computador, ao lado da lista, só
   com o título; no celular, dentro do próprio cartão. A lixeira de cada card apaga pela rota que já existe, e a
   caixinha do desfazer (a do apagar, 60 s) guarda o lugar dela no pé. As regras moram no modelo puro
   (`modelo/pendencias.ts`). */

const TODAS_AS_PRACAS = 'todas';
/** Um Enter vale por uma decisão: o Enter que acabou de apagar não abre a confirmação do card seguinte. */
const TRAVA_DO_ENTER = 350;

function useLargo() {
  const consulta = '(min-width: 1100px)';
  const [largo, setLargo] = useState(() => window.matchMedia(consulta).matches);
  useEffect(() => {
    const m = window.matchMedia(consulta);
    const ouvir = () => setLargo(m.matches);
    m.addEventListener('change', ouvir);
    return () => m.removeEventListener('change', ouvir);
  }, []);
  return largo;
}

/** A caixinha do desfazer guarda o lugar dela no pé: ela não cobre o último item nem um botão. */
function usePeDaCaixinha(raiz: React.RefObject<HTMLDivElement | null>) {
  const caixinha = useCaixinhaDoApagar();
  useLayoutEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const caixa = caixinha === null ? null : document.querySelector<HTMLElement>('.desfazer:not(.saindo)');
    el.style.setProperty('--pd-pe', caixa ? `${Math.ceil(innerHeight - caixa.getBoundingClientRect().top + 12)}px` : '0px');
  }, [caixinha, raiz]);
}

export function Pendencias({ topo, aba: pedida, mudarAba }: { topo: ReactNode; aba?: IdDaLista; mudarAba: (aba: IdDaLista) => void }) {
  const [entrada, setEntrada] = useState<EntradaDasPendencias | null>(null);
  const [falha, setFalha] = useState('');
  const [busca, setBusca] = useBuscaDaTela();
  const [praca, setPraca] = useState<string | null>(null);
  const [ativo, setAtivo] = useState<string | null>(null);
  const apagadas = useApagadas();
  const largo = useLargo();
  const raiz = useRef<HTMLDivElement>(null);
  const gravouEm = useRef(0);
  /** a pessoa está no teclado: só para ela o foco anda sozinho depois de apagar (no toque, nada abre o teclado da tela) */
  const noTeclado = useRef(false);
  usePeDaCaixinha(raiz);

  const ler = useCallback(() => {
    lerPendencias().then(
      (e) => (setEntrada(e), setFalha('')),
      (e: Error) => setFalha(e.message),
    );
  }, []);
  useEffect(ler, [ler]);
  useRelerQuandoMudar(ler);

  const p = pendencias(entrada ?? { duplicadas: [] }, { pessoa: { administrador: true }, praca, busca, apagadas });
  const aba = abaInicial(p.listas, pedida);
  const lista = p.listas.find((l) => l.id === aba)!;
  const casoAtivo = p.duplicadas.find((c) => c.id === ativo) ?? null;
  const comPainel = largo && !!casoAtivo;

  /** Depois de apagar, o foco fica no caso; se o caso fechou, passa ao caso seguinte (ou ao fim da lista), sem abrir nada. */
  const seguir = (id: string) => {
    const el = raiz.current;
    if (!el || !noTeclado.current) return;
    const nomes = () => [...el.querySelectorAll<HTMLElement>('.pd-linha')].filter((l) => !l.closest('.saindo'));
    const depois = nomes().map((l) => l.dataset.linha);
    const seguintes = depois.slice(depois.indexOf(id) + 1);
    setTimeout(() => {
      const vivas = nomes();
      if (vivas.some((l) => l.dataset.linha === id)) return;
      const proxima = seguintes.map((d) => vivas.find((l) => l.dataset.linha === d)).find(Boolean);
      const alvo = proxima?.querySelector<HTMLElement>('.pd-linha-nome') ?? el.querySelector<HTMLElement>('[data-fim] button');
      alvo?.focus();
    }, 90);
  };
  const apagar = async (caso: CasoDasPendencias, card: CardDoCaso, ficam: CardDoCaso[]) => {
    await apagarOCard(card.producao!, caso.titulo, false, { fica: ficam[0]?.producao ?? null, codigo: card.codigo });
    gravouEm.current = performance.now();
    seguir(caso.id);
  };
  const escolher = (id: string) => setAtivo((a) => (a === id && !largo ? null : id));

  const daPraca = praca && lista.comPraca ? ` ${praca === 'RJ' ? 'do' : 'de'} ${praca}` : '';
  const proxima = p.listas.find((l) => l.id !== aba && l.total > 0);
  const fim = (
    <div className="pd-fim" data-fim>
      {busca.trim() ? (
        <Vazio>Nada com “{busca.trim()}”.</Vazio>
      ) : (
        <>
          <Vazio>
            Acabou: nada mais em {lista.nome}
            {daPraca}.
          </Vazio>
          {praca && p.noutrasPracas[aba] ? (
            <button type="button" className="botao primario pd-botao" onClick={() => setPraca(null)}>
              Ver todas as praças
            </button>
          ) : (
            proxima && (
              <button type="button" className="botao primario pd-botao" onClick={() => mudarAba(proxima.id)}>
                Ir para {proxima.nome}
              </button>
            )
          )}
        </>
      )}
    </div>
  );

  const caso = (c: CasoDasPendencias) => <ComparacaoDosCards key={c.id} titulo={c.titulo} cards={c.cards} apagar={(card, ficam) => apagar(c, card, ficam)} />;

  return (
    <div className="pagina pendencias">
      {topo}
      <BuscaDaTela valor={busca} mudar={setBusca} ativa rotulo="Buscar nas Pendências" dica="Buscar claquete ou código do card" />
      <main
        className="pd-tela"
        ref={raiz}
        onPointerDownCapture={() => (noTeclado.current = false)}
        onKeyDownCapture={(e) => {
          noTeclado.current = true;
          // um Enter vale por uma decisão: a tecla presa não repete, e o Enter que acabou de apagar não abre a próxima confirmação
          if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'BUTTON' && (e.repeat || performance.now() - gravouEm.current < TRAVA_DO_ENTER)) e.preventDefault();
        }}
      >
        <div className="pd-titulo">
          <h1>Pendências</h1>
          <EscolhaNoBalao
            className="pd-praca"
            valor={praca ?? TODAS_AS_PRACAS}
            opcoes={[{ id: TODAS_AS_PRACAS, nome: 'Todas as praças' }, ...pracasRegistradas().map((s) => ({ id: s.sigla, nome: s.sigla }))]}
            escolher={(id) => (setPraca(id === TODAS_AS_PRACAS ? null : id), setAtivo(null))}
            rotulo="Filtrar pela praça"
            titulo="Praça"
            largura={200}
            alvoDeToque
            noPeNoCelular
          />
        </div>
        <div className="pd-barra">
          <div className="abas-cad pd-abas" role="tablist" aria-label="As listas das Pendências">
            {p.listas.map((l) => (
              <AbaDaLista key={l.id} nome={l.nome} icone={<Icone nome={l.icone} tam={16} />} semZero aba={{ ativa: aba === l.id, total: l.total, abrir: () => mudarAba(l.id) }} />
            ))}
          </div>
        </div>
        {falha && <p className="pd-aviso" role="alert">{falha}</p>}
        <div className="pd-corpo" data-painel={comPainel || undefined}>
          <div className="pd-lista" aria-busy={!entrada || undefined}>
            {entrada && (
              <Vagas itens={p.duplicadas} chave={(c) => c.id} vazio={fim}>
                {(c) => {
                  const aberto = casoAtivo?.id === c.id;
                  return (
                    <div className="pd-linha" data-linha={c.id} data-ativa={aberto || undefined}>
                      <button type="button" className="pd-linha-nome" aria-expanded={largo ? undefined : aberto} aria-current={largo && aberto ? 'true' : undefined} onClick={() => escolher(c.id)}>
                        <b>{c.titulo}</b>
                        <SeloDaPraca praca={c.praca} />
                        {c.cards.length > 2 && <span className="pd-sub">{c.cards.length} cards</span>}
                        {!largo && <Icone nome="baixo" tam={13} />}
                      </button>
                      {!largo && (
                        <Dobra dobrada={!aberto} className="pd-dobra">
                          {aberto && caso(c)}
                        </Dobra>
                      )}
                    </div>
                  );
                }}
              </Vagas>
            )}
          </div>
          {comPainel && casoAtivo && (
            <aside className="pd-painel" aria-label={casoAtivo.titulo}>
              <div className="pd-painel-rolo">
                <h2 className="pd-caso-titulo">{casoAtivo.titulo}</h2>
                {caso(casoAtivo)}
              </div>
            </aside>
          )}
        </div>
        <div className="pd-pe" aria-hidden="true" />
      </main>
    </div>
  );
}
