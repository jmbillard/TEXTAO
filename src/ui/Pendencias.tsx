import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { RecriarDuplicada } from '../dados/armazenamento';
import { agirNaManutencao, desfazerPassoDasPendencias, gravarNaAtracaoPelasPendencias, lerPendencias, preencherNasPendencias } from '../dados/pendencias';
import type { AtracaoDasPendencias, GravarNaAtracao } from '../modelo/faltasDasAtracoes';
import type { AvisoDaManutencao, ForaDoTrello } from '../modelo/avisosDaManutencao';
import { horaEmSaoPaulo } from '../modelo/pauta';
import { pracaComDe, pracasRegistradas, siglasDasPracas } from '../modelo/pracas';
import { abaInicial, CAMPOS_DA_PRODUCAO, faltaResolvida, LISTAS_A_RESOLVER, pendencias, RESOLVIDOS, temProducao, vizinhosDe, type CampoDaProducao, type CardComProducao, type CardNaComparacao, type CasoDasPendencias, type EntradaDasPendencias, type IdDaLista, type ItemDa, type ItemDoPasso, type PassoResolvido, type ProducaoDasPendencias } from '../modelo/pendencias';
import { redatoresConhecidos } from '../modelo/vocabularios';
import { apagarOCard, useApagadas, useRelerQuandoMudar, voltaram } from './apagarDoCard';
import { AtracaoComFalta } from './AtracaoComFalta';
import { Dobra } from './ArtesQueRecolhem';
import { EscolhaNoBalao } from './BalaoDeEscolha';
import { BuscaDaTela, useBuscaDaTela } from './BuscaDaTela';
import { CartaoDaManutencao } from './CartaoDaManutencao';
import { ComparacaoDosCards } from './ComparacaoDosCards';
import { DialogoRecriar } from './DialogoRecriar';
import { CaixinhaDoDesfazer } from './desfazer';
import { Icone } from './icones';
import { AbaDaLista, BolinhaDeEstado, NadaNaBusca, NadaNoFiltro, PilulaDeFiltro, Vazio } from './pecas';
import { useCadastroDeAtracao } from './cadastroDeAtracao';
import { usePassoDasPendencias } from './passoDasPendencias';
import type { OpcoesDoCadastro } from './pecasDosCadastros';
import { ProducaoComFalta } from './ProducaoComFalta';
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
   Nas Produções (#597, #598), cada Produção com falta com os seletores do card aberto (`ProducaoComFalta`); as pílulas
   filtram pelo que falta. Escolher grava, a falta sai na hora (o item sai quando não falta mais nada) e o foco passa ao
   seletor seguinte.

   Todo passo das listas (gravar nas Atrações, escolher nas Produções, as saídas da Manutenção) vai pelo
   `usePassoDasPendencias`: o servidor guarda o passo nos Resolvidos, o item sai, a recusa fica nele e a caixinha
   oferece o Desfazer.

   Nas Duplicadas, o caso só abre ao clicar: no computador, ao lado da lista, só com o título; no celular, dentro do
   próprio cartão. A lixeira de cada card apaga pela rota que já existe (escondida no modo só olhar), e cada apagar tem
   a sua caixinha do desfazer (60 s), que guarda o lugar dela no pé.

   Nos Resolvidos (#596), um passo por cartão: o texto, a lista e a hora, e o desfazer com o verbo do registro (devolver a
   Produção, recriar o card); o passo com vários registros abre a lista deles, e cada um se desfaz sozinho. O registro
   que não se desfaz mais mostra o porquê no lugar do botão. O recriar passa antes pela confirmação do Recriar das
   Duplicadas. A lista segue o que o servidor diz: o registro desfeito sai na releitura, e o item volta à aba dele.

   Na Manutenção (#602), um aviso por cartão (o `CartaoDaManutencao`): o que a pessoa escolhe vai ao servidor, o aviso
   sai na releitura e o foco passa ao seguinte. "Manter sem card" e "Deixar no Teable" têm a caixinha do desfazer; o
   apagar é o da lixeira (a caixinha de 60 s); o "ver" do Também abre o caso nas Duplicadas. */

/** Os seletores das Produções com o foco: o primeiro de cada uma. */
const seletorDa = (id: string) => `[data-linha="${id}"] .pd-seletor button`;
/** O que leva o foco num cartão das Atrações e da Manutenção. */
const comFoco = (id: string) => `[data-linha="${id}"] [data-foco]`;

const TODAS_AS_PRACAS = 'todas';
const LARGO = '(min-width: 1100px)';
const NADA: EntradaDasPendencias = { itens: { atracoes: [], producoes: [], duplicadas: [], manutencao: [], resolvidos: [] }, desligadas: [], soOlhar: true, atracoes: [], categorias: [] };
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

/** O que recebe o foco: o próprio elemento ou o primeiro de dentro dele. */
const FOCAVEL = 'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]';

/** O foco vai ao primeiro vivo (fora de uma vaga que fecha e não desligado) entre os seletores, na ordem; vale o que o
    foco de fato alcançou. */
function focarOPrimeiro(raiz: HTMLElement, seletores: string[]) {
  for (const s of seletores)
    for (const x of raiz.querySelectorAll<HTMLElement>(s)) {
      const el = x.matches(FOCAVEL) ? x : x.querySelector<HTMLElement>(FOCAVEL);
      if (!el || el.closest('.saindo')) continue;
      el.focus();
      if (document.activeElement === el) return true;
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
  // o controle desligado enquanto o passo vai religa sem mudar a árvore
  mo.observe(raiz, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] });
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

export function Pendencias({ topo, aba: pedida, caso, mudarAba }: { topo: ReactNode; aba?: IdDaLista; /** o caso de Duplicadas que abre (o "ver" do Também) */ caso?: string; mudarAba: (aba: IdDaLista, caso?: string) => void }) {
  const [entrada, setEntrada] = useState<EntradaDasPendencias | null>(null);
  const [falha, setFalha] = useState('');
  const [busca, setBusca] = useBuscaDaTela();
  const [praca, setPraca] = useState<string | null>(null);
  /** a pílula ligada (o id da falta) */
  const [filtro, setFiltro] = useState<string | null>(null);
  const [ativo, setAtivo] = useState<string | null>(caso ?? null);
  useEffect(() => void (caso && setAtivo(caso)), [caso]);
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

  const passo = usePassoDasPendencias(ler);
  const cadastro = useCadastroDeAtracao(setFalha);

  const p = pendencias(entrada ?? NADA, { praca, busca, apagadas, resolvidas: passo.saindo, filtro });
  const abas = [...p.listas, p.resolvidos];
  const aba = abaInicial(p.listas, pedida);
  const lista = abas.find((l) => l.id === aba)!;
  const soOlhar = entrada?.soOlhar ?? true;

  /**
   * Depois que um item de uma lista resolve algo, o foco passa adiante, na ordem de antes do passo: ao que `primeiro`
   * aponta (o que ainda falta no mesmo item), aos itens seguintes, aos anteriores e ao fim da lista. `fimAntes`: o fim
   * vem antes dos anteriores (a Manutenção).
   */
  const focarAdiante = <K extends IdDaLista>(lista: K, id: string, foco: (id: string) => string, { primeiro = [], fimAntes = false }: { primeiro?: string[]; fimAntes?: boolean } = {}) => {
    const { depois, antes } = vizinhosDe(p.itens[lista].map((x) => x.id), id);
    const fim = ['[data-fim] button', '[data-fim]'];
    const el = raiz.current;
    if (el) focarQuandoAparecer(el, [...primeiro, ...depois.map(foco), ...(fimAntes ? [...fim, ...antes.map(foco)] : [...antes.map(foco), ...fim])]);
  };

  /**
   * Apaga o card e passa o foco adiante: com o caso fechado, ao caso seguinte da fila (ou ao fim da lista); com o caso
   * aberto, à lixeira da linha seguinte da tabela. A ordem é a de antes do apagar. Recusado, o erro fica no caso.
   */
  const apagar = async (caso: CasoDasPendencias, card: CardComProducao, ficam: CardNaComparacao[]) => {
    const { depois, antes } = vizinhosDe(p.itens.duplicadas.map((c) => c.id), caso.id);
    const linhas = vizinhosDe(caso.cards.map((c) => c.card), card.card);
    const vizinhas = [...linhas.depois, ...linhas.antes];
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
    const passos = vizinhosDe(p.itens.resolvidos.map((x) => x.id), passo.id);
    const outros = [...passos.depois, ...passos.antes];
    const registros = item ? vizinhosDe(passo.itens.map((i) => i.id), item.id) : null;
    const vizinhos = registros ? [...registros.depois, ...registros.antes] : [];
    await ler();
    const el = raiz.current;
    if (el) focarQuandoAparecer(el, [...vizinhos.map((i) => `[data-item="${i}"] button`), ...outros.map((id) => `[data-linha="${id}"] button`), '[data-fim]']);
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

  /** Depois que a falta sai, o foco passa ao seletor seguinte: o do próximo campo que falta na mesma Produção, os das
      Produções seguintes, os das anteriores e, sem nenhum, o fim da lista. */
  const focarDepoisDaFalta = (x: ProducaoDasPendencias, campo: CampoDaProducao) =>
    focarAdiante('producoes', x.id, seletorDa, { primeiro: x.faltas.some((f) => f !== campo) ? [`[data-linha="${x.id}"] .pd-seletor:not([data-campo="${campo}"]) button`] : [] });

  /** Escolhe o que falta: a falta sai na hora e a caixinha oferece o Desfazer (sem ela, no cadastro: a dele desfaz). */
  const preencher = (x: ProducaoDasPendencias, campo: CampoDaProducao, valor: string, comCaixinha = true) =>
    passo.dar({
      item: x.id,
      saem: [faltaResolvida(x.id, campo)],
      pedir: () => preencherNasPendencias([x.id], campo, valor),
      frase: comCaixinha ? (
        <>
          <b>{x.claquete}</b> {CAMPOS_DA_PRODUCAO.find((c) => c.id === campo)?.feito(valor)}
        </>
      ) : undefined,
      depois: () => focarDepoisDaFalta(x, campo),
    });

  /** O "Cadastrar «nome»" do seletor de atração: cadastra e liga; a caixinha do cadastro tira o cadastro, e o servidor
      volta a Produção a como estava. */
  const cadastrarNaFalta = (x: ProducaoDasPendencias) =>
    cadastro.cadastrar &&
    ((nome: string, opcoes: OpcoesDoCadastro) => {
      passo.semRecusa(x.id);
      return cadastro.cadastrar!(nome, { ...opcoes, ligar: async (cadastrada) => ((await preencher(x, 'atracao', cadastrada, false)) ? () => void ler() : undefined) });
    });

  /** Depois que o aviso sai, o foco passa ao seguinte, ao fim da lista ou ao anterior (a ordem de antes). */
  const focarDepoisDoAviso = (id: string) => focarAdiante('manutencao', id, comFoco, { fimAntes: true });

  /** Grava a falta de uma atração; o foco passa à falta seguinte do cartão, ao cartão seguinte ou ao fim da lista. */
  const gravarNaAtracao = (a: AtracaoDasPendencias, g: GravarNaAtracao, mesmoAssim: boolean) =>
    passo.dar({
      item: a.id,
      pedir: () => gravarNaAtracaoPelasPendencias(a.id, g, mesmoAssim),
      frase: (
        <>
          <b>{a.nome}</b>: {g.campo} {g.campo === 'keys' ? g.valor.join(', ') : g.valor}
        </>
      ),
      depois: (r) => void (r && 'passo' in r && focarAdiante('atracoes', a.id, comFoco, { primeiro: [comFoco(a.id)] })),
    });

  /** Uma saída da Manutenção: vai ao servidor, relê, e o aviso sai; recusada, o porquê fica no aviso. */
  const agirNoAviso = (a: AvisoDaManutencao, acao: Parameters<typeof agirNaManutencao>[0]) =>
    passo.dar({
      item: a.id,
      pedir: () => agirNaManutencao(acao, a.producao),
      frase: acao === 'manter-sem-card' ? <><b>{a.titulo}</b> fica sem card.</> : acao === 'deixar-no-teable' ? <>A linha de <b>{a.titulo}</b> fica no Teable.</> : undefined,
      depois: () => focarDepoisDoAviso(a.id),
    });

  /** "Apagar a Produção" fora do Trello: a lixeira de sempre, com o passo na Manutenção. */
  const apagarDoAviso = async (a: ForaDoTrello) => {
    passo.semRecusa(a.id);
    try {
      await apagarOCard(a.producao, () => <>Apagou a Produção <b>{a.titulo}</b>.</>, { fica: a.fica, pendencias: true, manutencao: true });
      focarDepoisDoAviso(a.id);
    } catch (e) {
      passo.recusou(a.id, e);
    }
  };

  /** O "ver" do Também: o caso abre nas Duplicadas. */
  const verOCaso = (caso: string) => {
    mudarAba('duplicadas', caso);
    setTimeout(() => raiz.current?.querySelector(`[data-linha="${caso}"]`)?.scrollIntoView({ block: 'center' }), DURACAO_VAGA);
  };
  // o caso pode estar fora da busca de agora: vale o que o servidor mandou
  const casosNaLista = new Set((entrada?.itens.duplicadas ?? []).map((c) => c.id));

  const comparacao = (c: CasoDasPendencias) => <ComparacaoDosCards key={c.id} titulo={c.titulo} cards={c.cards} recusa={recusas[c.id]} apagar={soOlhar ? undefined : (card, ficam) => void apagar(c, card, ficam)} />;
  const linhas: LinhasDasListas = {
    atracoes: (a) => (
      <AtracaoComFalta
        atracao={a}
        categorias={entrada?.categorias ?? []}
        ocupado={passo.ocupados.has(a.id)}
        recusa={passo.recusas[a.id]}
        gravar={(g, mesmoAssim) => gravarNaAtracao(a, g, mesmoAssim)}
        desfazer={(feito) => passo.desfazer(a.id, feito)}
      />
    ),
    producoes: (x) => <ProducaoComFalta producao={x} repetida={p.repetidas.has(x.claquete)} opcoes={{ atracao: entrada?.atracoes ?? [], redator: redatoresConhecidos() }} escolher={(campo, valor) => void preencher(x, campo, valor)} cadastrar={{ atracao: cadastrarNaFalta(x) }} recusa={passo.recusas[x.id]} />,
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
    manutencao: (a) => (
      <CartaoDaManutencao
        aviso={a}
        ocupado={passo.ocupados.has(a.id)}
        soOlhar={soOlhar}
        recusa={passo.recusas[a.id]}
        acoes={{
          manter: () => void agirNoAviso(a, 'manter-sem-card'),
          tentarDeNovo: () => void agirNoAviso(a, 'tentar-de-novo'),
          deixar: () => void agirNoAviso(a, 'deixar-no-teable'),
          apagar: () => void (a.tipo === 'fora' && apagarDoAviso(a)),
          verOCaso: a.tambem && casosNaLista.has(a.tambem.caso) ? () => verOCaso(a.tambem!.caso) : undefined,
        }}
      />
    ),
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
        <CaixinhaDoDesfazer caixinhas={[passo.caixinha, cadastro.caixinha].filter((c) => !!c)} />
        {recriando && <DialogoRecriar apagado={recriando.item.confirma} recriar={() => recriarPeloPasso(recriando)} depois={() => depoisDoDesfazer(recriando.passo, recriando.item)} fechar={() => setRecriando(null)} />}
        <div className="pd-pe" aria-hidden="true" />
      </main>
    </div>
  );
}
