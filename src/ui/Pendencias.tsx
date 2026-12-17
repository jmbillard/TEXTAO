import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { desfazerPassoDasPendencias, lerPendencias } from '../dados/armazenamento';
import { pracaComDe, pracasRegistradas, siglasDasPracas } from '../modelo/pracas';
import { abaInicial, horaDoPasso, LISTAS_DAS_PENDENCIAS, pendencias, temProducao, type CardComProducao, type CardNaComparacao, type CasoDasPendencias, type EntradaDasPendencias, type IdDaLista, type ItemDa, type PassoResolvido } from '../modelo/pendencias';
import { apagarOCard, useApagadas, useRelerQuandoMudar, voltaram } from './apagarDoCard';
import { Dobra } from './ArtesQueRecolhem';
import { EscolhaNoBalao } from './BalaoDeEscolha';
import { BuscaDaTela, useBuscaDaTela } from './BuscaDaTela';
import { ComparacaoDosCards } from './ComparacaoDosCards';
import { Icone } from './icones';
import { AbaDaLista, BolinhaDeEstado, NadaNaBusca, Vazio } from './pecas';
import { SeloDaPraca } from './SeloDaPraca';
import { useMedia } from './useMedia';
import { Vagas } from './vagas';
import './pendencias.css';

/* As Pendências (#593, #594): a tela só do Administrador que junta o que está errado nos dados, uma aba por lista. O
   título e, ao lado, a praça, que vale para todas as abas e para as contagens; as abas (a `AbaDaLista` sóbria, a vazia
   sem o zero); a lupa do topo; e o fim de lista que leva adiante. Cada item é um cartão próprio, com espaço entre eles.
   As regras (a praça, a busca, a ordem, as contagens) moram no modelo puro (`modelo/pendencias.ts`); aqui, cada lista
   tem só a linha do item (`LinhasDasListas`) e, quando abre ao lado no computador, o painel (`PaineisDasListas`).

   Nas Duplicadas, o caso só abre ao clicar: no computador, ao lado da lista, só com o título; no celular, dentro do
   próprio cartão. A lixeira de cada card apaga pela rota que já existe (escondida no modo só olhar), e cada apagar tem
   a sua caixinha do desfazer (60 s), que guarda o lugar dela no pé.

   Nos Resolvidos (#596), um passo por cartão: o texto, a lista e a hora, e o desfazer com o verbo do passo; o passo com
   vários registros abre a lista deles, e cada um se desfaz sozinho. O registro que mudou depois do passo mostra o porquê
   no lugar do botão. O passo desfeito sai da lista, e o item volta à aba dele. */

const TODAS_AS_PRACAS = 'todas';
const LARGO = '(min-width: 1100px)';
const NADA: EntradaDasPendencias = { itens: { duplicadas: [], resolvidos: [] }, desligadas: [], soOlhar: true };

type LinhasDasListas = { [K in IdDaLista]: (item: ItemDa<K>) => ReactNode };
/** O painel ao lado, no computador: o nome dele (para o leitor de tela) e o que mostra. */
type PaineisDasListas = { [K in IdDaLista]?: (item: ItemDa<K>) => { titulo: string; corpo: ReactNode } };

/** A fila de uma lista, cada item na sua vaga. */
function Fila<K extends IdDaLista>({ id, itens, linhas, vazio }: { id: K; itens: readonly ItemDa<K>[]; linhas: LinhasDasListas; vazio: ReactNode }) {
  const linha: (item: ItemDa<K>) => ReactNode = linhas[id];
  return (
    <Vagas itens={itens} chave={(i) => i.id} vazio={vazio}>
      {linha}
    </Vagas>
  );
}

/** O painel do item ativo, se a lista dele tem painel. */
function abrirPainel<K extends IdDaLista>(id: K, item: ItemDa<K>, paineis: PaineisDasListas) {
  const painel: ((item: ItemDa<K>) => { titulo: string; corpo: ReactNode }) | undefined = paineis[id];
  return painel?.(item) ?? null;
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
  // o foco que ficou no item que sai (a vaga que fecha) também está solto
  const solto = () => !document.activeElement || document.activeElement === document.body || !!document.activeElement.closest('.saindo');
  const mo = new MutationObserver(() => {
    if (!solto() || focarOPrimeiro(raiz, seletores)) mo.disconnect();
  });
  mo.observe(raiz, { childList: true, subtree: true });
  // a vaga fecha e a lista relê: numa máquina lenta, passa das durações da animação
  setTimeout(() => mo.disconnect(), 2000);
}

/** Um passo dos Resolvidos. `desfazer()` desfaz o passo inteiro; `desfazer(i)`, só o registro `i`. */
function CartaoDoPasso({ passo, ocupado, recusa, desfazer }: { passo: PassoResolvido; ocupado: boolean; recusa?: string; desfazer: (item?: number) => void }) {
  const [aberto, setAberto] = useState(false);
  const varios = passo.itens.length > 1;
  const recusaDoUnico = varios ? null : passo.itens[0].recusa;
  return (
    <div className="pd-linha" data-linha={passo.id} aria-busy={ocupado || undefined}>
      <div className="pd-passo">
        <p className="pd-passo-texto">
          {passo.texto}
          <span className="pd-passo-sub">
            {LISTAS_DAS_PENDENCIAS[passo.lista].nome} · {horaDoPasso(passo.em)}
          </span>
        </p>
        {varios && (
          <button type="button" className="botao-texto pd-passo-ver" aria-expanded={aberto} onClick={() => setAberto((a) => !a)}>
            {aberto ? 'esconder' : `ver os ${passo.itens.length}`}
          </button>
        )}
        {recusaDoUnico ? (
          <span className="pd-passo-sub">{recusaDoUnico}</span>
        ) : (
          passo.itens.every((i) => !i.recusa) && (
            <button type="button" className="botao pd-passo-desfazer" disabled={ocupado} onClick={() => desfazer()}>
              {varios ? `${passo.verbo} os ${passo.itens.length}` : passo.verbo}
            </button>
          )
        )}
      </div>
      {varios && (
        <Dobra dobrada={!aberto} className="pd-dobra">
          <ul className="pd-passo-itens">
            {passo.itens.map((item, i) => (
              <li key={i}>
                <span>{item.rotulo}</span>
                {item.recusa ? (
                  <span className="pd-passo-sub">{item.recusa}</span>
                ) : (
                  <button type="button" className="botao-texto" disabled={ocupado} onClick={() => desfazer(i)}>
                    {passo.verbo.toLowerCase()}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </Dobra>
      )}
      {recusa && (
        <p className="pd-aviso" role="alert">
          <BolinhaDeEstado estado="falta" /> {recusa}
        </p>
      )}
    </div>
  );
}

export function Pendencias({ topo, aba: pedida, mudarAba }: { topo: ReactNode; aba?: IdDaLista; mudarAba: (aba: IdDaLista) => void }) {
  const [entrada, setEntrada] = useState<EntradaDasPendencias | null>(null);
  const [falha, setFalha] = useState('');
  const [busca, setBusca] = useBuscaDaTela();
  const [praca, setPraca] = useState<string | null>(null);
  const [ativo, setAtivo] = useState<string | null>(null);
  /** a recusa do servidor por item (o caso, o passo): mora na tela, porque o caso de dois cards sai da lista na hora e
      volta remontado */
  const [recusas, setRecusas] = useState<Record<string, string>>({});
  /** os passos dos Resolvidos que estão sendo desfeitos agora, e os já desfeitos nesta tela (saem antes de reler) */
  const [desfazendo, setDesfazendo] = useState<ReadonlySet<string>>(new Set());
  const [desfeitos, setDesfeitos] = useState<ReadonlySet<string>>(new Set());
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

  const lida = entrada ?? NADA;
  const p = pendencias({ ...lida, itens: { ...lida.itens, resolvidos: lida.itens.resolvidos.filter((x) => !desfeitos.has(x.id)) } }, { praca, busca, apagadas });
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

  /**
   * Desfaz o passo (ou um registro dele) pelos Resolvidos. O que voltou sai das apagadas desta janela e as telas releem;
   * o passo que acabou fecha a vaga, e o foco passa ao passo seguinte (ou ao fim da lista). Recusado, o porquê fica no passo.
   */
  const desfazer = async (passo: PassoResolvido, item?: number) => {
    const ids = p.itens.resolvidos.map((x) => x.id);
    const n = ids.indexOf(passo.id);
    const outros = [...ids.slice(n + 1), ...ids.slice(0, n).reverse()];
    const acaba = item === undefined || passo.itens.filter((i) => !i.recusa).length === 1;
    setRecusas(({ [passo.id]: _, ...outras }) => outras);
    setDesfazendo((s) => new Set([...s, passo.id]));
    try {
      const r = await desfazerPassoDasPendencias(passo.id, item);
      if (acaba) setDesfeitos((s) => new Set([...s, passo.id]));
      voltaram(r.producoes);
    } catch (e) {
      setRecusas((r) => ({ ...r, [passo.id]: e instanceof Error ? e.message : 'O servidor não desfez.' }));
      return;
    } finally {
      setDesfazendo((s) => new Set([...s].filter((x) => x !== passo.id)));
    }
    const el = raiz.current;
    if (!el) return;
    const daqui = `[data-linha="${passo.id}"]`;
    if (!acaba) return void focarOPrimeiro(el, [`${daqui} .pd-passo-itens li:nth-child(n + ${item! + 2}) button`, `${daqui} .pd-passo-itens button`]);
    focarQuandoAparecer(el, [...outros.map((id) => `[data-linha="${id}"] button`), '[data-fim]']);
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
    resolvidos: (passo) => <CartaoDoPasso passo={passo} ocupado={desfazendo.has(passo.id)} recusa={recusas[passo.id]} desfazer={(item) => void desfazer(passo, item)} />,
  };
  const paineis: PaineisDasListas = {
    duplicadas: (c) => ({
      titulo: c.titulo,
      corpo: (
        <>
          <h2 className="pd-caso-titulo">{c.titulo}</h2>
          {comparacao(c)}
        </>
      ),
    }),
  };
  const itemAtivo = p.itens[aba].find((i) => i.id === ativo);
  const painel = largo && itemAtivo ? abrirPainel(aba, itemAtivo, paineis) : null;

  const { vazio, desligada } = LISTAS_DAS_PENDENCIAS[aba];
  // a lista do que já foi feito não leva adiante, e ninguém é levado a ela
  const proxima = lista.feitos ? undefined : p.listas.find((l) => l.id !== aba && !l.feitos && l.total > 0);
  const fim = (
    <div className="pd-fim" data-fim tabIndex={-1}>
      {lista.desligada ? (
        <Vazio>{desligada}</Vazio>
      ) : busca.trim() ? (
        <NadaNaBusca termo={busca} onde={`em ${lista.nome}`} />
      ) : (
        <>
          <Vazio>
            {vazio ?? (
              <>
                Acabou: nada mais em {lista.nome}
                {praca && lista.comPraca ? ` ${pracaComDe(praca)}` : ''}.
              </>
            )}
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
          {painel && (
            <aside className="pd-painel" aria-label={painel.titulo}>
              <div className="pd-painel-rolo">{painel.corpo}</div>
            </aside>
          )}
        </div>
        <div className="pd-pe" aria-hidden="true" />
      </main>
    </div>
  );
}
