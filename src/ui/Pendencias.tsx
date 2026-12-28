import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { desfazerOJuntar, lerProducaoAberta, type PedidoDoJuntar, type ProducaoAberta as ProducaoLida, type RecriarDuplicada } from '../dados/armazenamento';
import { desfazerPassoDasPendencias, gravarNaAtracaoPelasPendencias, juntarPelasPendencias, lerPendencias, preencherNasPendencias } from '../dados/pendencias';
import { caminhosNoSistema } from '../modelo/caminhoDasPendencias';
import type { AtracaoDasPendencias, GravarNaAtracao } from '../modelo/faltasDasAtracoes';
import { horaEmSaoPaulo } from '../modelo/pauta';
import { horaCurta, hojeEmSaoPaulo } from '../modelo/prazo';
import { pracaComDe, pracasRegistradas, siglasDasPracas } from '../modelo/pracas';
import { abaInicial, CAMPO_DA_PRODUCAO, doMesmoRoteiro, faltaResolvida, LISTAS_A_RESOLVER, MAXIMO_DO_LOTE, pendencias, quantasPendencias, RESOLVIDOS, temProducao, vizinhosDe, type CampoDaProducao, type CardComProducao, type CardNaComparacao, type CasoDasPendencias, type EntradaDasPendencias, type IdDaLista, type ItemDa, type ItemDoPasso, type PassoResolvido, type ProducaoDasPendencias } from '../modelo/pendencias';
import { redatoresConhecidos } from '../modelo/vocabularios';
import { apagarOCard, sairComCaixinha, useApagadas, useRelerQuandoMudar, voltaram } from './apagarDoCard';
import { AtracaoComFalta } from './AtracaoComFalta';
import { BLOCO_DAS_MARCADAS, BlocoDasProducoes } from './BlocoDasProducoes';
import { Dobra } from './ArtesQueRecolhem';
import { EscolhaNoBalao } from './BalaoDeEscolha';
import { BuscaDaTela, useBuscaDaTela } from './BuscaDaTela';
import { useManutencao } from './CartaoDaManutencao';
import { ComparacaoDosCards } from './ComparacaoDosCards';
import { DialogoRecriar } from './DialogoRecriar';
import { fraseDoJuntar } from './EntreCards';
import { CaixinhaDoDesfazer } from './desfazer';
import { Icone } from './icones';
import { useMarcar } from './marcar';
import { AbaDaLista, BolinhaDeEstado, NadaNaBusca, NadaNoFiltro, PilulaDeFiltro, Vazio } from './pecas';
import { useCadastroDeAtracao } from './cadastroDeAtracao';
import { usePassoDasPendencias } from './passoDasPendencias';
import { ProducaoAberta } from './ProducaoAberta';
import { ProducaoComFalta, type CadastrarNaFalta } from './ProducaoComFalta';
import { SeloDaPraca } from './SeloDaPraca';
import { useMedia } from './useMedia';
import { focarPelaTela, SISTEMA_DE_QUEM_VE } from './util';
import { DURACAO_VAGA, Vagas } from './vagas';
import { TituloDaPagina } from './TituloDaPagina';
import './pendencias.css';

/* As Pendências (#593, #594): a tela só do Administrador que junta o que está errado nos dados, uma aba por lista. O
   título e, ao lado, a praça, que vale para todas as abas e para as contagens; as abas (a `AbaDaLista`, a vazia
   sem o zero); a lupa do topo; e o fim de lista que leva adiante. Cada item é um cartão próprio, com espaço entre eles.
   As regras (a praça, a busca, a ordem, as contagens) moram no modelo puro (`modelo/pendencias.ts`); aqui, cada lista
   tem só a linha do item (`LinhasDasListas`).

   Nas Atrações (#600, #601), cada atração com falta num cartão (`AtracaoComFalta`): as keys, o projeto, o output e a
   categoria se gravam ali, e o foco passa à falta seguinte do cartão ou ao cartão seguinte. Os caminhos aparecem no
   sistema de quem vê.
   Nas Produções (#597, #598), cada Produção com falta com os seletores do card aberto (`ProducaoComFalta`); as pílulas
   filtram pelo que falta. Escolher grava, a falta sai na hora (o item sai quando não falta mais nada) e o foco passa ao
   seletor seguinte. A pessoa marca várias (#599, o `useMarcar`), e com duas ou mais elas se juntam no bloco das
   marcadas (`BlocoDasProducoes`), no alto, que grava em todas num passo só: uma Produção é um lote de uma. O clique no
   cartão (fora dos seletores e do Trello) abre o card aberto da Produção, o mesmo das Produções, crescendo do cartão;
   enquanto ele está aberto, a lista não relê, e ao fechar ela relê: o card volta ao cartão, e o cartão mostra o que
   mudou (ou sai, se a falta foi resolvida no card). Na Manutenção, o aviso da Produção fora do Trello abre o card do
   mesmo jeito.

   Todo passo das listas (gravar nas Atrações, escolher nas Produções, as saídas da Manutenção) vai pelo
   `usePassoDasPendencias`: o servidor guarda o passo nos Resolvidos, o item sai, a recusa fica nele e a caixinha
   oferece o Desfazer.

   Nas Duplicadas, o caso só abre ao clicar: no computador, ao lado da lista, só com o título; no celular, dentro do
   próprio cartão. A lixeira de cada card apaga pela rota que já existe, e cada apagar tem
   a sua caixinha do desfazer (60 s), que guarda o lugar dela no pé.

   Nos Resolvidos (#596), um passo por cartão: o texto, a lista e a hora, e o desfazer com o verbo do registro (devolver a
   Produção, recriar o card); o passo com vários registros abre a lista deles, e cada um se desfaz sozinho. O registro
   que não se desfaz mais mostra o porquê no lugar do botão. O recriar passa antes pela confirmação do Recriar das
   Duplicadas. A lista segue o que o servidor diz: o registro desfeito sai na releitura, e o item volta à aba dele.

   Na Manutenção (#602), um aviso por cartão (o `CartaoDaManutencao`, com o `useManutencao`): o que a pessoa escolhe vai
   ao servidor, o aviso sai na releitura e o foco passa ao seguinte; o "ver" do Também abre o caso nas Duplicadas, sem
   sair da tela.

   O foco depois que um item sai é sempre o mesmo caminho (`focarDepoisDe`): o seguinte, o fim da lista ou o anterior. */

/** Os seletores das Produções com o foco: o primeiro de cada uma. */
const seletorDa = (id: string) => `[data-linha="${id}"] .pd-seletor button`;
/** O botão que abre o card (a claquete), onde o foco volta quando ele fecha. */
const abrirDa = (id: string) => `[data-linha="${id}"] [data-abre]`;
/** O instante que o card espera a leitura da Produção antes de abrir (o mesmo das Produções e da Pauta). */
const ESPERA_PARA_ABRIR_MS = 350;
/** O que leva o foco num cartão das Atrações e da Manutenção. */
const comFoco = (id: string) => `[data-linha="${id}"] [data-foco]`;

const TODAS_AS_PRACAS = 'todas';
const LARGO = '(min-width: 1100px)';
const NADA: EntradaDasPendencias = { itens: { atracoes: [], producoes: [], duplicadas: [], manutencao: [], resolvidos: [] }, desligadas: [], atracoes: [], categorias: [], caminhos: [], pessoas: [] };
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
      focarPelaTela(el);
      if (document.activeElement === el) return true;
    }
  return false;
}

/** O foco de ninguém: no corpo da página ou no item que sai (a vaga que fecha). */
const focoSolto = () => !document.activeElement || document.activeElement === document.body || !!document.activeElement.closest('.saindo');

/** Como o `focarOPrimeiro`; sem nenhum na tela ainda (o fim da lista só entra quando a última vaga fecha), espera ele
    aparecer, enquanto ninguém pôs o foco em outro lugar. */
function focarQuandoAparecer(raiz: HTMLElement, seletores: string[]) {
  if (focarOPrimeiro(raiz, seletores)) return;
  const mo = new MutationObserver(() => {
    if (!focoSolto() || focarOPrimeiro(raiz, seletores)) mo.disconnect();
  });
  // o controle desligado enquanto o passo vai religa sem mudar a árvore
  mo.observe(raiz, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] });
  setTimeout(() => mo.disconnect(), ESPERA_DO_FOCO);
}

/** O fim da lista, que só aparece quando a última vaga fecha. */
const FIM = ['[data-fim] button', '[data-fim]'];

/**
 * O foco depois que o item `id` sai da fila `ids` (a ordem de antes): `primeiro` (no próprio item), o seletor dos itens
 * seguintes, o fim da lista e o dos anteriores, do mais perto ao mais longe.
 */
function focarDepoisDe(raiz: HTMLElement | null, ids: readonly string[], id: string, seletor: (id: string) => string, primeiro: readonly string[] = []) {
  const { depois, antes } = vizinhosDe(ids, id);
  if (raiz) focarQuandoAparecer(raiz, [...primeiro, ...depois.map(seletor), ...FIM, ...antes.map(seletor)]);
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
            {LISTAS_A_RESOLVER[passo.lista].nome} · {horaCurta(horaEmSaoPaulo(new Date(passo.em)))}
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
                      {item.verbo.charAt(0).toLowerCase() + item.verbo.slice(1)}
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

export function Pendencias({ aba: pedida, mudarAba, contou }: { aba?: IdDaLista; mudarAba: (aba: IdDaLista) => void; contou: (total: number) => void }) {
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
  /** a Produção no card aberto: o cartão de onde ele cresce e a leitura de antes de abrir */
  const [aberta, setAberta] = useState<{ producao: string; lista: 'producoes' | 'manutencao'; linha: string; origem: HTMLElement; inicial: ProducaoLida | null } | null>(null);
  const comCardAberto = useRef(false);
  comCardAberto.current = !!aberta;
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
  // com o card aberto, a lista espera: relê quando ele fecha, e o cartão muda (ou sai) já com o card de volta nele
  useRelerQuandoMudar(useCallback(() => void (comCardAberto.current || ler()), [ler]));

  const passo = usePassoDasPendencias(ler);
  const caminhos = useMemo(() => caminhosNoSistema(entrada?.caminhos ?? [], SISTEMA_DE_QUEM_VE), [entrada?.caminhos]);
  const cadastro = useCadastroDeAtracao(setFalha);

  const p = pendencias(entrada ?? NADA, { praca, busca, apagadas, resolvidas: passo.saindo, filtro });
  const abas = [...p.listas, p.resolvidos];
  // a bolinha da coluna conta junto com as abas, em todas as praças
  const total = entrada && quantasPendencias(pendencias(entrada, { apagadas, resolvidas: passo.saindo }).listas);
  useLayoutEffect(() => {
    if (total !== null) contou(total);
  }, [total, contou]);
  const aba = abaInicial(p.listas, pedida);
  const lista = abas.find((l) => l.id === aba)!;


  /**
   * Tira o card do caso (`tirar`: o apagar ou o juntar) e passa o foco adiante: com o caso fechado, ao caso seguinte da
   * fila (ou ao fim da lista); com o caso aberto, à mesma ação na linha seguinte da tabela. A ordem é a de antes. Recusado,
   * o erro fica no caso.
   */
  const tirarDoCaso = async (caso: CasoDasPendencias, card: CardComProducao, acao: 'lixeira' | 'juntar', tirar: () => Promise<void>) => {
    const casos = p.itens.duplicadas.map((c) => c.id);
    const linhas = vizinhosDe(caso.cards.map((c) => c.card), card.card);
    const vizinhas = [...linhas.depois, ...linhas.antes];
    setRecusas(({ [caso.id]: _, ...outras }) => outras);
    try {
      await tirar();
    } catch (e) {
      setRecusas((r) => ({ ...r, [caso.id]: e instanceof Error ? e.message : 'O servidor não respondeu.' }));
      return;
    }
    const el = raiz.current;
    if (!el) return;
    if (caso.cards.length > 2) return void focarOPrimeiro(el, vizinhas.map((c) => `.cc-${acao}[data-card="${c}"]`));
    focarDepoisDe(el, casos, caso.id, (id) => `[data-linha="${id}"] .pd-linha-nome`);
  };

  const apagar = (caso: CasoDasPendencias, card: CardComProducao, ficam: CardNaComparacao[]) =>
    tirarDoCaso(
      caso,
      card,
      'lixeira',
      () => apagarOCard(card.producao, (noTrello) => (noTrello ? <>Apagou o card <b className="mono">{card.codigo}</b>. Ele sai do Trello ao fim do Desfazer.</> : <>Apagou o card <b className="mono">{card.codigo}</b>.</>), { fica: ficam.find(temProducao)?.producao ?? null, lista: 'duplicadas' }),
    );

  /** Junta dois cards do caso (#495) com as escolhas (#608): o juntar vira um passo dos Resolvidos, e a caixinha desfaz o
      passo. A recusa volta para a confirmação, que continua aberta. */
  const juntar = async (caso: CasoDasPendencias, pedido: PedidoDoJuntar) => {
    const doCaso = (id: string) => caso.cards.filter(temProducao).find((c) => c.producao === id)!;
    const [sai, fica] = [doCaso(pedido.sai), doCaso(pedido.fica)];
    const passo = await juntarPelasPendencias(pedido);
    await tirarDoCaso(caso, sai, 'juntar', () => sairComCaixinha(sai.producao, async () => ({ texto: fraseDoJuntar(sai.codigo, fica.codigo), desfazer: async () => void (await (passo ? desfazerPassoDasPendencias(passo) : desfazerOJuntar(pedido.sai))) })));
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
    const passos = p.itens.resolvidos.map((x) => x.id);
    const registros = item ? vizinhosDe(passo.itens.map((i) => i.id), item.id) : null;
    const vizinhos = registros ? [...registros.depois, ...registros.antes] : [];
    await ler();
    focarDepoisDe(raiz.current, passos, passo.id, (id) => `[data-linha="${id}"] button`, vizinhos.map((i) => `[data-item="${i}"] button`));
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
  const focarDepoisDaFalta = (x: ProducaoDasPendencias, campo: CampoDaProducao) => {
    const outro = x.faltas.some((f) => f !== campo) ? [`[data-linha="${x.id}"] .pd-seletor:not([data-campo="${campo}"]) button`] : [];
    focarDepoisDe(raiz.current, p.itens.producoes.map((y) => y.id), x.id, seletorDa, outro);
  };

  /**
   * Grava o `valor` no `campo` das Produções `alvo`, num passo só (uma Produção é um lote de uma): a falta sai na hora,
   * e a caixinha oferece o Desfazer (sem ela, no cadastro: a dele desfaz). O redator é do Roteiro: o servidor grava em
   * todas as Produções dele, e a falta sai de todas. `item`: onde ficam a recusa e o "ocupado".
   */
  const gravarNasProducoes = (alvo: readonly ProducaoDasPendencias[], campo: CampoDaProducao, valor: string, { item, comCaixinha = true, depois, desfeito }: { item: string; comCaixinha?: boolean; depois?: () => void; desfeito?: () => void }) => {
    const comFalta = (entrada?.itens.producoes ?? alvo).filter((y) => y.faltas.includes(campo));
    const juntas = campo === 'redator' ? [...new Map(alvo.flatMap((x) => doMesmoRoteiro(comFalta, x)).map((y) => [y.id, y])).values()] : alvo;
    return passo.dar({
      item,
      saem: juntas.map((y) => faltaResolvida(y.id, campo)),
      pedir: () => preencherNasPendencias(alvo.map((x) => x.id), campo, valor),
      frase: comCaixinha ? (
        alvo.length > 1 ? (
          <>
            <b>{juntas.length} Produções</b>: {CAMPO_DA_PRODUCAO[campo].nome.toLowerCase()} {valor}
          </>
        ) : (
          <>
            <b className="mono">{juntas.map((y) => y.claquete).join(', ')}</b> {CAMPO_DA_PRODUCAO[campo].feito(valor)}
          </>
        )
      ) : undefined,
      depois,
      desfeito,
    });
  };

  /** O "Cadastrar «nome»" do seletor de atração: cadastra e liga pelo `ligar`; a caixinha do cadastro tira o cadastro, e
      o servidor volta as Produções a como estavam. */
  const cadastrarELigar = (item: string, ligar: (atracao: string) => Promise<unknown>): CadastrarNaFalta | undefined =>
    cadastro.cadastrar &&
    ((nome, opcoes) => {
      passo.semRecusa(item);
      return cadastro.cadastrar!(nome, { ...opcoes, ligar: async (cadastrada) => ((await ligar(cadastrada)) ? () => void ler() : undefined) });
    });

  /** Escolhe o que falta numa Produção; o foco passa ao seletor seguinte. */
  const preencher = (x: ProducaoDasPendencias, campo: CampoDaProducao, valor: string, comCaixinha = true) => gravarNasProducoes([x], campo, valor, { item: x.id, comCaixinha, depois: () => focarDepoisDaFalta(x, campo) });

  /** Abre a `producao` do item `linha` da `lista` no card aberto, lida antes (até um instante), como nas Produções. */
  const abrirAProducao = (producao: string, lista: 'producoes' | 'manutencao', linha: string, origem: HTMLElement) => {
    let inicial: ProducaoLida | null = null;
    const pedido = lerProducaoAberta(producao, { rapida: true }).then((l) => (inicial = l), () => null);
    void Promise.race([pedido, new Promise((ok) => setTimeout(ok, ESPERA_PARA_ABRIR_MS))]).then(() => setAberta({ producao, lista, linha, origem, inicial }));
  };
  /** O card voltou ao cartão: a lista relê, e o foco fica na claquete; se o cartão saiu, passa ao seguinte. */
  const fecharAberta = () => {
    if (!aberta) return;
    const { linha: id, lista: daLista } = aberta;
    const ids = p.itens[daLista].map((x) => x.id);
    setAberta(null);
    const el = raiz.current;
    // o card aberto devolve o foco ao primeiro botão do cartão (o círculo de marcar): vale a claquete
    requestAnimationFrame(() => {
      const claquete = el?.querySelector<HTMLElement>(abrirDa(id));
      if (claquete) focarPelaTela(claquete);
    });
    void ler().then(() => requestAnimationFrame(() => focoSolto() && focarDepoisDe(el, ids, id, abrirDa)));
  };

  const marca = useMarcar({ itens: p.itens.producoes, chave: (x) => x.id, nome: (x) => x.claquete, ativa: aba === 'producoes', maximo: MAXIMO_DO_LOTE, abrir: (x, el) => abrirAProducao(x.id, 'producoes', x.id, el) });

  /** Escolhe no bloco: grava nas marcadas que têm a falta. As que saem da lista deixam de estar marcadas (a que ainda
      tem outra falta continua), e o Desfazer da caixinha devolve o grupo marcado. O foco passa ao outro seletor do
      bloco, aos seletores da lista ou ao fim dela. */
  const gravarNoBloco = async (campo: CampoDaProducao, valor: string, comCaixinha = true) => {
    const alvo = marca.marcadas.filter((x) => x.faltas.includes(campo));
    const ids = alvo.map((x) => x.id);
    const outro = `[data-linha="${BLOCO_DAS_MARCADAS}"] .pd-seletor:not([data-campo="${campo}"]) button`;
    const r = await gravarNasProducoes(alvo, campo, valor, {
      item: BLOCO_DAS_MARCADAS,
      comCaixinha,
      depois: () => focarDepoisDe(raiz.current, [BLOCO_DAS_MARCADAS, ...marca.naLista.map((x) => x.id)], BLOCO_DAS_MARCADAS, seletorDa, [outro]),
      desfeito: () => marca.juntar(ids),
    });
    marca.soltarAsQueSairem(ids);
    return r;
  };

  /** A pílula liga ou desliga o filtro, e a marcação recomeça. */
  const trocarFiltro = (id: string) => {
    setFiltro((x) => (x === id ? null : id));
    marca.desmarcarTodas();
  };

  /** Grava a falta de uma atração; o foco passa à falta seguinte do cartão, ao cartão seguinte ou ao fim da lista, só se
      ele estiver solto ou na falta que gravou: quem já foi para outro campo (o output, a lupa) segue nele, e o campo
      que perderia o foco não grava o que está pela metade. */
  const gravarNaAtracao = (a: AtracaoDasPendencias, g: GravarNaAtracao, mesmoAssim: boolean) =>
    passo.dar({
      item: a.id,
      pedir: () => gravarNaAtracaoPelasPendencias(a.id, g, mesmoAssim),
      frase: (
        <>
          <b>{a.nome}</b>: {g.campo} {g.campo === 'keys' ? g.valor.join(', ') : g.valor}
        </>
      ),
      depois: (r) => {
        const naFalta = !!document.activeElement?.closest(`[data-linha="${a.id}"] [data-campo="${g.campo}"]`);
        if (r && 'passo' in r && (focoSolto() || naFalta)) focarDepoisDe(raiz.current, p.itens.atracoes.map((x) => x.id), a.id, comFoco, [comFoco(a.id)]);
      },
    });

  const opcoesDaFalta = { atracao: entrada?.atracoes ?? [], redator: { nomes: redatoresConhecidos, pessoas: entrada?.pessoas ?? [] } };

  /** O "ver" do Também: o caso abre nas Duplicadas, e o foco vai a ele quando a aba aparece (rola até ele). */
  const verOCaso = (caso: string) => {
    setAtivo(caso);
    mudarAba('duplicadas');
    // o "ver" sai com a aba: o foco fica solto até o caso aparecer
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    if (raiz.current) focarQuandoAparecer(raiz.current, [`[data-linha="${caso}"] .pd-linha-nome`]);
  };
  const linhaDoAviso = useManutencao({
    passo,
    // o caso pode estar fora da busca de agora: vale o que o servidor mandou
    casos: new Set((entrada?.itens.duplicadas ?? []).map((c) => c.id)),
    focarDepois: (id) => focarDepoisDe(raiz.current, p.itens.manutencao.map((a) => a.id), id, comFoco),
    verOCaso,
    abrir: (a, el) => abrirAProducao(a.producao, 'manutencao', a.id, el),
  });

  const comparacao = (c: CasoDasPendencias) => <ComparacaoDosCards key={c.id} titulo={c.titulo} cards={c.cards} recusa={recusas[c.id]} apagar={(card, ficam) => void apagar(c, card, ficam)} juntar={(pedido) => juntar(c, pedido)} />;
  const linhas: LinhasDasListas = {
    atracoes: (a) => (
      <AtracaoComFalta
        atracao={a}
        categorias={entrada?.categorias ?? []}
        caminhos={caminhos}
        ocupado={passo.ocupados.has(a.id)}
        recusa={passo.recusas[a.id]}
        gravar={(g, mesmoAssim) => gravarNaAtracao(a, g, mesmoAssim)}
        desfazer={(feito) => passo.desfazer(a.id, feito)}
      />
    ),
    producoes: (x) => <ProducaoComFalta producao={x} repetida={p.repetidas.has(x.claquete)} opcoes={opcoesDaFalta} escolher={(campo, valor) => void preencher(x, campo, valor)} cadastrar={{ atracao: cadastrarELigar(x.id, (atracao) => preencher(x, 'atracao', atracao, false)) }} recusa={passo.recusas[x.id]} marca={marca.doItem(x)} abrir={(el) => abrirAProducao(x.id, 'producoes', x.id, el)} />,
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
    manutencao: linhaDoAviso,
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
    <>
      <BuscaDaTela valor={busca} mudar={setBusca} ativa rotulo="Buscar nas Pendências" dica="Buscar claquete ou código do card" />
      <main className="pd-tela pendencias" ref={raiz}>
        <div className="pd-titulo">
          <TituloDaPagina>Pendências</TituloDaPagina>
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
                <PilulaDeFiltro key={f.id} ligado={filtro === f.id} alternar={() => trocarFiltro(f.id)}>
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
            {/* uma fila por aba: o item que fecha a vaga é desenhado pela linha da lista dele */}
            {entrada && aba === 'producoes' && <BlocoDasProducoes marca={marca} filtro={filtro} repetidas={p.repetidas} opcoes={opcoesDaFalta} gravar={(campo, valor) => void gravarNoBloco(campo, valor)} cadastrar={cadastrarELigar(BLOCO_DAS_MARCADAS, (atracao) => gravarNoBloco('atracao', atracao, false))} recusa={passo.recusas[BLOCO_DAS_MARCADAS]} />}
            {/* com todas no bloco, a lista fica vazia sem o fim: ainda há o que resolver */}
            {entrada && <Fila key={aba} id={aba} itens={aba === 'producoes' ? marca.naLista : p.itens[aba]} linhas={linhas} vazio={aba === 'producoes' && marca.emBloco ? undefined : fim} />}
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
        {aberta && <ProducaoAberta producao={aberta.producao} origem={aberta.origem} inicial={aberta.inicial} hoje={hojeEmSaoPaulo()} fechar={fecharAberta} />}
        <CaixinhaDoDesfazer caixinhas={[passo.caixinha, cadastro.caixinha].filter((c) => !!c)} />
        {recriando && <DialogoRecriar apagado={recriando.item.confirma} recriar={() => recriarPeloPasso(recriando)} depois={() => depoisDoDesfazer(recriando.passo, recriando.item)} fechar={() => setRecriando(null)} />}
        <div className="pd-pe" aria-hidden="true" />
      </main>
    </>
  );
}
