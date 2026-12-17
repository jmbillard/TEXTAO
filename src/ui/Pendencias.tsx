import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { lerPendencias } from '../dados/armazenamento';
import { pracaComDe, pracasRegistradas, siglasDasPracas } from '../modelo/pracas';
import { abaInicial, LISTAS_DAS_PENDENCIAS, pendencias, temProducao, type CardComProducao, type CardNaComparacao, type CasoDasPendencias, type EntradaDasPendencias, type IdDaLista, type ItemDa } from '../modelo/pendencias';
import { apagarOCard, useApagadas, useRelerQuandoMudar } from './apagarDoCard';
import { Dobra } from './ArtesQueRecolhem';
import { EscolhaNoBalao } from './BalaoDeEscolha';
import { BuscaDaTela, useBuscaDaTela } from './BuscaDaTela';
import { ComparacaoDosCards } from './ComparacaoDosCards';
import { Icone } from './icones';
import { AbaDaLista, NadaNaBusca, Vazio } from './pecas';
import { SeloDaPraca } from './SeloDaPraca';
import { useMedia } from './useMedia';
import { DURACAO_VAGA, Vagas } from './vagas';
import './pendencias.css';

/* As Pendências (#593, #594): a tela só do Administrador que junta o que está errado nos dados, uma aba por lista. O
   título e, ao lado, a praça, que vale para todas as abas e para as contagens; as abas (a `AbaDaLista` sóbria, a vazia
   sem o zero); a lupa do topo; e o fim de lista que leva adiante. Cada item é um cartão próprio, com espaço entre eles.
   As regras (a praça, a busca, a ordem, as contagens) moram no modelo puro (`modelo/pendencias.ts`); aqui, cada lista
   tem só a linha do item (`LinhasDasListas`) e, quando abre ao lado no computador, o painel (`PaineisDasListas`).

   Nas Duplicadas, o caso só abre ao clicar: no computador, ao lado da lista, só com o título; no celular, dentro do
   próprio cartão. A lixeira de cada card apaga pela rota que já existe (escondida no modo só olhar), e cada apagar tem
   a sua caixinha do desfazer (60 s), que guarda o lugar dela no pé. */

const TODAS_AS_PRACAS = 'todas';
const LARGO = '(min-width: 1100px)';
const NADA: EntradaDasPendencias = { itens: { duplicadas: [] }, desligadas: [], soOlhar: true };

type LinhasDasListas = { [K in IdDaLista]: (item: ItemDa<K>) => ReactNode };
type PaineisDasListas = { [K in IdDaLista]?: (item: ItemDa<K>) => ReactNode };

/** A fila de uma lista, cada item na sua vaga. */
function Fila<K extends IdDaLista>({ id, itens, linhas, vazio }: { id: K; itens: readonly ItemDa<K>[]; linhas: LinhasDasListas; vazio: ReactNode }) {
  const linha: (item: ItemDa<K>) => ReactNode = linhas[id];
  return (
    <Vagas itens={itens} chave={(i) => i.id} vazio={vazio}>
      {linha}
    </Vagas>
  );
}

/** O foco vai ao primeiro vivo (fora de uma vaga que fecha) entre os seletores, na ordem. */
function focarOPrimeiro(raiz: HTMLElement, seletores: string[]) {
  for (const s of seletores) {
    const el = [...raiz.querySelectorAll<HTMLElement>(s)].find((x) => !x.closest('.saindo'));
    if (el) return el.focus(), true;
  }
  return false;
}

/** Como o `focarOPrimeiro`; sem nenhum na tela ainda (o fim da lista só entra quando a última vaga fecha), espera ele
    aparecer, enquanto ninguém pôs o foco em outro lugar. */
function focarQuandoAparecer(raiz: HTMLElement, seletores: string[]) {
  if (focarOPrimeiro(raiz, seletores)) return;
  const solto = () => !document.activeElement || document.activeElement === document.body;
  const mo = new MutationObserver(() => {
    if (!solto() || focarOPrimeiro(raiz, seletores)) mo.disconnect();
  });
  mo.observe(raiz, { childList: true, subtree: true });
  setTimeout(() => mo.disconnect(), 2 * DURACAO_VAGA);
}

export function Pendencias({ topo, aba: pedida, mudarAba }: { topo: ReactNode; aba?: IdDaLista; mudarAba: (aba: IdDaLista) => void }) {
  const [entrada, setEntrada] = useState<EntradaDasPendencias | null>(null);
  const [falha, setFalha] = useState('');
  const [busca, setBusca] = useBuscaDaTela();
  const [praca, setPraca] = useState<string | null>(null);
  const [ativo, setAtivo] = useState<string | null>(null);
  /** a recusa do servidor por caso: mora na tela, porque o caso de dois cards sai da lista na hora e volta remontado */
  const [recusas, setRecusas] = useState<Record<string, string>>({});
  const apagadas = useApagadas();
  const largo = useMedia(LARGO);
  const raiz = useRef<HTMLDivElement>(null);

  const ler = useCallback(() => {
    lerPendencias().then(
      (e) => (setEntrada(e), setFalha('')),
      (e: Error) => setFalha(e.message),
    );
  }, []);
  useEffect(ler, [ler]);
  useRelerQuandoMudar(ler);

  const p = pendencias(entrada ?? NADA, { praca, busca, apagadas });
  const aba = abaInicial(p.listas, pedida);
  const lista = p.listas.find((l) => l.id === aba)!;
  const soOlhar = entrada?.soOlhar ?? true;

  /**
   * Apaga o card e passa o foco adiante: com o caso fechado, ao caso seguinte da fila (ou ao fim da lista); com o caso
   * aberto, à lixeira da linha seguinte da tabela. A ordem é a de antes do apagar. Recusado, o erro fica no caso.
   */
  const apagar = async (caso: CasoDasPendencias, card: CardComProducao, ficam: CardNaComparacao[]) => {
    const casos = p.itens.duplicadas.map((c) => c.id);
    const depois = casos.slice(casos.indexOf(caso.id) + 1);
    const antes = casos.slice(0, casos.indexOf(caso.id)).reverse();
    const linhas = caso.cards.map((c) => c.card);
    const n = linhas.indexOf(card.card);
    const vizinhas = [...linhas.slice(n + 1), ...linhas.slice(0, n).reverse()];
    setRecusas(({ [caso.id]: _, ...outras }) => outras);
    try {
      await apagarOCard(card.producao, (noTrello) => (noTrello ? <>Apagou o card <b>{card.codigo}</b>. Ele sai do Trello ao fim do Desfazer.</> : <>Apagou o card <b>{card.codigo}</b>.</>), { fica: ficam.find(temProducao)?.producao ?? null });
    } catch (e) {
      setRecusas((r) => ({ ...r, [caso.id]: e instanceof Error ? e.message : 'O servidor não apagou o card.' }));
      return;
    }
    const el = raiz.current;
    if (!el) return;
    if (ficam.length > 1) return void focarOPrimeiro(el, vizinhas.map((c) => `.cc-lixeira[data-card="${c}"]`));
    focarQuandoAparecer(el, [...depois.map((id) => `[data-linha="${id}"] .pd-linha-nome`), '[data-fim] button', '[data-fim]', ...antes.map((id) => `[data-linha="${id}"] .pd-linha-nome`)]);
  };

  const comparacao = (c: CasoDasPendencias) => <ComparacaoDosCards key={c.id} titulo={c.titulo} cards={c.cards} recusa={recusas[c.id]} apagar={soOlhar ? undefined : (card, ficam) => void apagar(c, card, ficam)} />;
  const linhas: LinhasDasListas = {
    duplicadas: (c) => {
      const aberto = ativo === c.id;
      return (
        <div className="pd-linha" data-linha={c.id} data-ativa={aberto || undefined}>
          <button type="button" className="pd-linha-nome" aria-expanded={largo ? undefined : aberto} aria-current={largo && aberto ? 'true' : undefined} onClick={() => setAtivo((a) => (a === c.id && !largo ? null : c.id))}>
            <b>{c.titulo}</b>
            <SeloDaPraca praca={c.praca} />
            {c.cards.length > 2 && <span className="pd-sub">{c.cards.length} cards</span>}
            {!largo && <Icone nome="baixo" tam={13} />}
          </button>
          {!largo && (
            <Dobra dobrada={!aberto} className="pd-dobra">
              {aberto && comparacao(c)}
            </Dobra>
          )}
        </div>
      );
    },
  };
  const paineis: PaineisDasListas = {
    duplicadas: (c) => (
      <>
        <h2 className="pd-caso-titulo">{c.titulo}</h2>
        {comparacao(c)}
      </>
    ),
  };
  const itemAtivo = p.itens[aba].find((i) => i.id === ativo);
  const painel = largo && itemAtivo ? paineis[aba] : undefined;

  const proxima = p.listas.find((l) => l.id !== aba && l.total > 0);
  const fim = (
    <div className="pd-fim" data-fim tabIndex={-1}>
      {lista.desligada ? (
        <Vazio>{LISTAS_DAS_PENDENCIAS[aba].desligada}</Vazio>
      ) : busca.trim() ? (
        <NadaNaBusca termo={busca} onde={`em ${lista.nome}`} />
      ) : (
        <>
          <Vazio>
            Acabou: nada mais em {lista.nome}
            {praca && lista.comPraca ? ` ${pracaComDe(praca)}` : ''}.
          </Vazio>
          {praca && p.noutrasPracas[aba] ? (
            <button type="button" className="botao primario quebra" onClick={() => setPraca(null)}>
              Ver todas as praças
            </button>
          ) : (
            proxima && (
              <button type="button" className="botao primario quebra" onClick={() => mudarAba(proxima.id)}>
                Ir para {proxima.nome}
              </button>
            )
          )}
        </>
      )}
    </div>
  );

  return (
    <div className="pagina pendencias">
      {topo}
      <BuscaDaTela valor={busca} mudar={setBusca} ativa rotulo="Buscar nas Pendências" dica="Buscar claquete ou código do card" />
      <main className="pd-tela" ref={raiz}>
        <div className="pd-titulo">
          <h1>Pendências</h1>
          <EscolhaNoBalao
            className="pd-praca"
            valor={praca ?? TODAS_AS_PRACAS}
            opcoes={[{ id: TODAS_AS_PRACAS, nome: 'Todas as praças' }, ...siglasDasPracas(pracasRegistradas()).map((s) => ({ id: s, nome: s }))]}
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
        {falha && (
          <p className="pd-aviso" role="alert">
            {falha}
          </p>
        )}
        <div className="pd-corpo" data-painel={painel ? true : undefined}>
          <div className="pd-lista" aria-busy={!entrada || undefined}>
            {entrada && <Fila id={aba} itens={p.itens[aba]} linhas={linhas} vazio={fim} />}
          </div>
          {painel && itemAtivo && (
            <aside className="pd-painel" aria-label={itemAtivo.titulo}>
              <div className="pd-painel-rolo">{painel(itemAtivo)}</div>
            </aside>
          )}
        </div>
        <div className="pd-pe" aria-hidden="true" />
      </main>
    </div>
  );
}
