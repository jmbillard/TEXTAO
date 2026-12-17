import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { desfazerPassoDasPendencias, lerPendencias, type RecriarDuplicada } from '../dados/armazenamento';
import { horaEmSaoPaulo } from '../modelo/pauta';
import { pracaComDe, pracasRegistradas, siglasDasPracas } from '../modelo/pracas';
import { abaInicial, claquetesRepetidas, LISTAS_A_RESOLVER, pendencias, RESOLVIDOS, temProducao, type CardComProducao, type CardNaComparacao, type CasoDasPendencias, type EntradaDasPendencias, type IdDaLista, type ItemDa, type ItemDoPasso, type PassoResolvido } from '../modelo/pendencias';
import { apagarOCard, useApagadas, useRelerQuandoMudar, voltaram } from './apagarDoCard';
import { AtracaoComFalta, useGravarNasAtracoes } from './AtracaoComFalta';
import { Dobra } from './ArtesQueRecolhem';
import { EscolhaNoBalao } from './BalaoDeEscolha';
import { BuscaDaTela, useBuscaDaTela } from './BuscaDaTela';
import { ComparacaoDosCards } from './ComparacaoDosCards';
import { DialogoRecriar } from './DialogoRecriar';
import { Icone } from './icones';
import { AbaDaLista, BolinhaDeEstado, NadaNaBusca, NadaNoFiltro, PilulaDeFiltro, Vazio } from './pecas';
import { ProducaoComFalta, useLigarNasPendencias } from './ProducaoComFalta';
import { SeloDaPraca } from './SeloDaPraca';
import { useMedia } from './useMedia';
import { DURACAO_VAGA, Vagas } from './vagas';
import './pendencias.css';

/* As Pendências (#593, #594): a tela só do Administrador que junta o que está errado nos dados, uma aba por lista. O
   título e, ao lado, a praça, que vale para todas as abas e para as contagens; as abas (a `AbaDaLista` sóbria, a vazia
   sem o zero); a lupa do topo; e o fim de lista que leva adiante. Cada item é um cartão próprio, com espaço entre eles.
   As regras (a praça, a busca, a ordem, as contagens) moram no modelo puro (`modelo/pendencias.ts`); aqui, cada lista
   tem só a linha do item (`LinhasDasListas`).

   Nas Atrações (#600), cada atração com falta num cartão (`AtracaoComFalta`): as keys e a categoria se gravam ali, e o
   foco passa à falta seguinte do cartão ou ao cartão seguinte.
   Nas Produções (#597), cada Produção sem atração com o seletor do card aberto (`ProducaoComFalta`); a pílula "sem
   atração" filtra. Escolher grava, o item sai e o foco passa ao seletor do item seguinte.

   Nas Duplicadas, o caso só abre ao clicar: no computador, ao lado da lista, só com o título; no celular, dentro do
   próprio cartão. A lixeira de cada card apaga pela rota que já existe (escondida no modo só olhar), e cada apagar tem
   a sua caixinha do desfazer (60 s), que guarda o lugar dela no pé.

   Nos Resolvidos (#596), um passo por cartão: o texto, a lista e a hora, e o desfazer com o verbo do registro (devolver a
   Produção, recriar o card); o passo com vários registros abre a lista deles, e cada um se desfaz sozinho. O registro
   que não se desfaz mais mostra o porquê no lugar do botão. O recriar passa antes pela confirmação do Recriar das
   Duplicadas. A lista segue o que o servidor diz: o registro desfeito sai na releitura, e o item volta à aba dele. */

const TODAS_AS_PRACAS = 'todas';
const LARGO = '(min-width: 1100px)';
const NADA: EntradaDasPendencias = { itens: { atracoes: [], producoes: [], duplicadas: [], resolvidos: [] }, desligadas: [], soOlhar: true, atracoes: [] };
/** O foco espera a vaga que fecha e a que abre, com folga para a máquina ocupada. */
const ESPERA_DO_FOCO = 4 * DURACAO_VAGA;

type LinhasDasListas = { [K in IdDaLista]: (item: ItemDa<K>) => ReactNode };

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
  // o foco que ficou no item que sai (a vaga que fecha) também está solto
  const solto = () => !document.activeElement || document.activeElement === document.body || !!document.activeElement.closest('.saindo');
  const mo = new MutationObserver(() => {
    if (!solto() || focarOPrimeiro(raiz, seletores)) mo.disconnect();
  });
  mo.observe(raiz, { childList: true, subtree: true });
  setTimeout(() => mo.disconnect(), ESPERA_DO_FOCO);
}

/**
 * Um passo dos Resolvidos. `desfazer()` desfaz o passo inteiro; `desfazer(item)`, só aquele registro. `recusa` é a
 * resposta do servidor ao último desfazer; o `naoDesfaz` de cada registro, o porquê de ele não se desfazer mais.
 */
function CartaoDoPasso({ passo, ocupado, recusa, desfazer }: { passo: PassoResolvido; ocupado: boolean; recusa?: string; desfazer: (item?: ItemDoPasso) => void }) {
  const [aberto, setAberto] = useState(false);
  const varios = passo.itens.length > 1;
  const [unico] = passo.itens;
  // o recriar confirma um por um: o passo com vários só se desfaz inteiro sem ele
  const inteiro = passo.itens.every((i) => !i.naoDesfaz && !i.confirma);
  return (
    <div className="pd-linha" data-linha={passo.id} aria-busy={ocupado || undefined}>
      <div className="pd-passo">
        <p className="pd-passo-texto">
          {passo.texto}
          <span className="pd-passo-sub">
            {LISTAS_A_RESOLVER[passo.lista].nome} · {horaEmSaoPaulo(new Date(passo.em))}
          </span>
        </p>
        {varios && (
          <button type="button" className="botao-texto pd-passo-ver" aria-expanded={aberto} onClick={() => setAberto((a) => !a)}>
            {aberto ? 'esconder' : `ver os ${passo.itens.length}`}
          </button>
        )}
        {!varios && unico.naoDesfaz ? (
          <span className="pd-passo-sub">{unico.naoDesfaz}</span>
        ) : (
          (!varios || inteiro) && (
            <button type="button" className="botao pd-passo-desfazer" disabled={ocupado} onClick={() => desfazer()}>
              {varios ? `Desfazer os ${passo.itens.length}` : unico.verbo}
            </button>
          )
        )}
      </div>
      {varios && (
        <Dobra dobrada={!aberto} className="pd-dobra">
          <ul className="pd-passo-itens">
            <Vagas como="li" itens={passo.itens} chave={(i) => i.id}>
              {(item) => (
                <div className="pd-passo-item" data-item={item.id}>
                  <span>{item.rotulo}</span>
                  {item.naoDesfaz ? (
                    <span className="pd-passo-sub">{item.naoDesfaz}</span>
                  ) : (
                    <button type="button" className="botao-texto" disabled={ocupado} onClick={() => desfazer(item)}>
                      {item.verbo.toLowerCase()}
                    </button>
                  )}
                </div>
              )}
            </Vagas>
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

/** O recriar que espera a confirmação: o passo e o registro. */
type RecriarDoPasso = { passo: PassoResolvido; item: ItemDoPasso & { confirma: NonNullable<ItemDoPasso['confirma']> } };

export function Pendencias({ topo, aba: pedida, mudarAba }: { topo: ReactNode; aba?: IdDaLista; mudarAba: (aba: IdDaLista) => void }) {
  const [entrada, setEntrada] = useState<EntradaDasPendencias | null>(null);
  const [falha, setFalha] = useState('');
  const [busca, setBusca] = useBuscaDaTela();
  const [praca, setPraca] = useState<string | null>(null);
  /** a pílula ligada (o id da falta) */
  const [filtro, setFiltro] = useState<string | null>(null);
  const [ativo, setAtivo] = useState<string | null>(null);
  /** a recusa do servidor por item (o caso, o passo): mora na tela, porque o caso de dois cards sai da lista na hora e
      volta remontado */
  const [recusas, setRecusas] = useState<Record<string, string>>({});
  /** os passos dos Resolvidos que estão sendo desfeitos agora */
  const [desfazendo, setDesfazendo] = useState<ReadonlySet<string>>(new Set());
  /** o recriar que espera a confirmação */
  const [recriando, setRecriando] = useState<RecriarDoPasso | null>(null);
  const apagadas = useApagadas();
  const largo = useMedia(LARGO);
  const raiz = useRef<HTMLDivElement>(null);

  const ler = useCallback(
    () =>
      lerPendencias().then(
        (e) => (setEntrada(e), setFalha('')),
        (e: Error) => setFalha(e.message),
      ),
    [],
  );
  useEffect(() => void ler(), [ler]);
  useRelerQuandoMudar(ler);

  /** Depois de gravar numa atração, o foco passa à falta seguinte do cartão ou ao cartão seguinte (ou ao fim da lista). */
  const depoisDaAtracao = (atracao: { id: string }) => {
    const ids = p.itens.atracoes.map((x) => x.id);
    const n = ids.indexOf(atracao.id);
    const falta = (id: string) => `[data-linha="${id}"] [data-foco]`;
    const el = raiz.current;
    if (el) focarQuandoAparecer(el, [falta(atracao.id), ...ids.slice(n + 1).map(falta), ...ids.slice(0, n).reverse().map(falta), '[data-fim] button', '[data-fim]']);
  };
  const naAtracao = useGravarNasAtracoes({ reler: ler, depois: depoisDaAtracao, avisar: setFalha });

  /** Depois de ligar a atração, o foco passa ao seletor da Produção seguinte (ou da anterior, ou ao fim da lista). */
  const depoisDeLigar = (producao: { id: string }) => {
    const ids = p.itens.producoes.map((x) => x.id);
    const n = ids.indexOf(producao.id);
    const seletor = (id: string) => `[data-linha="${id}"] .pd-seletor button`;
    const el = raiz.current;
    if (el) focarQuandoAparecer(el, [...ids.slice(n + 1).map(seletor), ...ids.slice(0, n).reverse().map(seletor), '[data-fim] button', '[data-fim]']);
  };
  const ligacao = useLigarNasPendencias({ reler: ler, depois: depoisDeLigar, avisar: setFalha });
  const tirarDaLista = ligacao.ligando.size ? new Set([...apagadas, ...ligacao.ligando]) : apagadas;

  const p = pendencias(entrada ?? NADA, { praca, busca, apagadas: tirarDaLista, filtro });
  const abas = [...p.listas, p.resolvidos];
  const aba = abaInicial(p.listas, pedida);
  const lista = abas.find((l) => l.id === aba)!;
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
      await apagarOCard(card.producao, (noTrello) => (noTrello ? <>Apagou o card <b>{card.codigo}</b>. Ele sai do Trello ao fim do Desfazer.</> : <>Apagou o card <b>{card.codigo}</b>.</>), { fica: ficam.find(temProducao)?.producao ?? null, pendencias: true });
    } catch (e) {
      setRecusas((r) => ({ ...r, [caso.id]: e instanceof Error ? e.message : 'O servidor não apagou o card.' }));
      return;
    }
    const el = raiz.current;
    if (!el) return;
    if (ficam.length > 1) return void focarOPrimeiro(el, vizinhas.map((c) => `.cc-lixeira[data-card="${c}"]`));
    focarQuandoAparecer(el, [...depois.map((id) => `[data-linha="${id}"] .pd-linha-nome`), '[data-fim] button', '[data-fim]', ...antes.map((id) => `[data-linha="${id}"] .pd-linha-nome`)]);
  };

  /** Pede o desfazer ao servidor; recusado, o porquê fica no passo. @returns a resposta, ou null */
  const pedirODesfazer = async (passo: PassoResolvido, item?: ItemDoPasso) => {
    setRecusas(({ [passo.id]: _, ...outras }) => outras);
    setDesfazendo((s) => new Set([...s, passo.id]));
    try {
      const r = await desfazerPassoDasPendencias(passo.id, item?.id);
      voltaram(r.producoes);
      return r;
    } catch (e) {
      setRecusas((r) => ({ ...r, [passo.id]: e instanceof Error ? e.message : 'O servidor não desfez.' }));
      return null;
    } finally {
      setDesfazendo((s) => new Set([...s].filter((x) => x !== passo.id)));
    }
  };

  /** Depois do desfazer, a lista relê, e o foco passa ao registro vizinho no passo, ao passo seguinte ou ao fim da lista. */
  const depoisDoDesfazer = async (passo: PassoResolvido, item?: ItemDoPasso) => {
    const ids = p.itens.resolvidos.map((x) => x.id);
    const n = ids.indexOf(passo.id);
    const outros = [...ids.slice(n + 1), ...ids.slice(0, n).reverse()];
    const k = item ? passo.itens.findIndex((i) => i.id === item.id) : -1;
    const vizinhos = k < 0 ? [] : [...passo.itens.slice(k + 1), ...passo.itens.slice(0, k).reverse()];
    await ler();
    const el = raiz.current;
    if (el) focarQuandoAparecer(el, [...vizinhos.map((i) => `[data-item="${i.id}"] button`), ...outros.map((id) => `[data-linha="${id}"] button`), '[data-fim]']);
  };

  /** Desfaz o passo (ou um registro dele) pelos Resolvidos; o recriar do card passa antes pela confirmação. */
  const desfazer = async (passo: PassoResolvido, item?: ItemDoPasso) => {
    const alvo = item ?? (passo.itens.length === 1 ? passo.itens[0] : undefined);
    if (alvo?.confirma) return void setRecriando({ passo, item: { ...alvo, confirma: alvo.confirma } });
    if (await pedirODesfazer(passo, item)) await depoisDoDesfazer(passo, item);
  };

  /** O recriar confirmado: a resposta vai para a confirmação, que mostra o card novo ou o erro. */
  const recriarPeloPasso = async ({ passo, item }: RecriarDoPasso): Promise<RecriarDuplicada> => {
    try {
      const r = await desfazerPassoDasPendencias(passo.id, item.id);
      voltaram(r.producoes);
      return { ok: true, recriado: r.recriados[0] };
    } catch (e) {
      return { ok: false, erro: e instanceof Error ? e.message : 'O servidor não recriou o card.' };
    }
  };

  const repetidas = claquetesRepetidas(p.itens.producoes);
  const comparacao = (c: CasoDasPendencias) => <ComparacaoDosCards key={c.id} titulo={c.titulo} cards={c.cards} recusa={recusas[c.id]} apagar={soOlhar ? undefined : (card, ficam) => void apagar(c, card, ficam)} />;
  const linhas: LinhasDasListas = {
    atracoes: (a) => (
      <AtracaoComFalta
        atracao={a}
        categorias={entrada?.categorias ?? []}
        gravados={naAtracao.gravados[a.id]}
        inicial={naAtracao.iniciais[a.id]}
        corrigindo={naAtracao.corrigindo.has(a.id)}
        gravar={(campo, valor, mesmoAssim) => naAtracao.gravar(a, campo, valor, mesmoAssim)}
        corrigir={(g) => void naAtracao.corrigir(a, g)}
      />
    ),
    producoes: (x) => <ProducaoComFalta producao={x} repetida={repetidas.has(x.claquete)} atracoes={entrada?.atracoes ?? []} ligar={(nome) => ligacao.ligar(x, nome)} cadastrar={ligacao.cadastrar?.(x)} recusa={ligacao.recusas[x.id]} />,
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
  // no computador, o caso aberto fica ao lado da lista
  const casoAberto = largo && aba === 'duplicadas' ? p.itens.duplicadas.find((c) => c.id === ativo) : undefined;

  // os Resolvidos não levam adiante, e ninguém é levado a eles
  const proxima = aba === 'resolvidos' ? undefined : p.listas.find((l) => l.id !== aba && l.total > 0);
  const pilulas = aba === 'resolvidos' ? [] : p.pilulas[aba];
  const pilulaLigada = pilulas.find((f) => f.id === filtro);
  const fim = (
    <div className="pd-fim" data-fim tabIndex={-1}>
      {aba !== 'resolvidos' && lista.desligada ? (
        <Vazio>{LISTAS_A_RESOLVER[aba].desligada}</Vazio>
      ) : busca.trim() ? (
        <NadaNaBusca termo={busca} onde={`em ${lista.nome}`} />
      ) : pilulaLigada && lista.total > 0 ? (
        <NadaNoFiltro frase={`Nada ${pilulaLigada.nome} em ${lista.nome}.`} varios={false} desligar={() => setFiltro(null)} />
      ) : (
        <>
          <Vazio>
            {aba === 'resolvidos' ? (
              RESOLVIDOS.vazio
            ) : (
              <>
                Acabou: nada mais em {lista.nome}
                {praca && lista.comPraca ? ` ${pracaComDe(praca)}` : ''}.
              </>
            )}
          </Vazio>
          {aba !== 'resolvidos' && praca && p.noutrasPracas[aba] ? (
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
            {abas.map((l) => (
              <AbaDaLista key={l.id} nome={l.nome} icone={<Icone nome={l.icone} tam={16} />} semZero aba={{ ativa: aba === l.id, total: l.total, abrir: () => mudarAba(l.id) }} />
            ))}
          </div>
          {pilulas.length > 0 && (
            <div className="pd-pilulas" role="group" aria-label="Filtrar pelo que falta">
              {pilulas.map((f) => (
                <PilulaDeFiltro key={f.id} ligado={filtro === f.id} alternar={() => setFiltro((x) => (x === f.id ? null : f.id))}>
                  {f.nome}
                </PilulaDeFiltro>
              ))}
            </div>
          )}
        </div>
        {falha && (
          <p className="pd-aviso" role="alert">
            {falha}
          </p>
        )}
        <div className="pd-corpo" data-painel={casoAberto ? true : undefined}>
          <div className="pd-lista" aria-busy={!entrada || undefined}>
            {entrada && <Fila id={aba} itens={p.itens[aba]} linhas={linhas} vazio={fim} />}
          </div>
          {casoAberto && (
            <aside className="pd-painel" aria-label={casoAberto.titulo}>
              <div className="pd-painel-rolo">
                <h2 className="pd-caso-titulo">{casoAberto.titulo}</h2>
                {comparacao(casoAberto)}
              </div>
            </aside>
          )}
        </div>
        {recriando && <DialogoRecriar apagado={recriando.item.confirma} recriar={() => recriarPeloPasso(recriando)} depois={() => depoisDoDesfazer(recriando.passo, recriando.item)} fechar={() => setRecriando(null)} />}
        {naAtracao.caixinha}
        {ligacao.caixinhas}
        <div className="pd-pe" aria-hidden="true" />
      </main>
    </div>
  );
}
