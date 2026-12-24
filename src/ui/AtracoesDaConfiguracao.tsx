import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  mudarSubpastasDaAtracao,
  apagarRegraDaAtracao,
  cadastrar,
  darKey,
  desfazerImportacao,
  exemplosDaKey,
  ficarComAKey,
  ignorarKey,
  lerAcervoDaFicha,
  lerCadastros,
  lerImportacoes,
  lerRegrasDaAtracao,
  lerSemCadastro,
  lerTotaisDoAcervo,
  mudarAcervo,
  mudarAtracao,
  pode as poder,
  preverImportacao,
  removerCadastro,
  retomarImportacao,
  type AcervoDaAtracao,
  type AcervoDaFicha,
  type AtracaoCadastro,
  type Cadastros,
  type ImportacaoDesfeita,
  type ImportacaoNoHistorico,
  type KeySemCadastro,
  type PreviaDaImportacao,
  type RegraDaAtracao,
  type ResultadoDaImportacao,
} from '../dados/armazenamento';
import { reconhecerNaFila } from '../dados/reconhecer';
import { SEM_CATEGORIA, areaDaPasta, camposQuePodeMudar, conflitosDasKeys, contagemPorCategoria, gruposPorCategoria, keyComparavel, type ConflitoDeKey, type PastaDaArea } from '../modelo/atracoesDaConfiguracao';
import { buscarNoBancoDeAtracoes, linhaDaAtracao } from '../modelo/bancoDeAtracoes';
import { compartilhamentosDasPastas, raizesPorCompartilhamento } from '../modelo/pastasDasAtracoes';
import { nosDoisSistemas } from '../modelo/caminhosDaArte';
import { pracasRegistradas, siglasDasPracas } from '../modelo/pracas';
import { Dobra } from './ArtesQueRecolhem';
import { CapaDoBanco, GradeDoBanco, ItemDoBanco } from './GradeDoBanco';
import { SeletorComIcones, type OpcaoDoSeletor } from './IconeDoSeletor';
import { ListaDeAchados, useBuscaNoLugar } from './ListaDeAchados';
import { useDeslize } from './movimentoDasProducoes';
import { BasesDaEdicao, BotaoDeCopiar, SubpastasEditaveis } from './CaminhosDaArte';
import { caminhosDoCard, pastasDaAtracao, referenciasSobABase, type SubpastaDaSaida } from '../modelo/caminhosDoCard';
import { CaminhoEmPilulas, CampoDeCaminho } from './CampoDeCaminho';
import { REGRA_DAS_BASES, pastaDaEdicao } from '../modelo/basesDaEdicao';
import { preencherTokens, type ContextoDosTokens } from '../modelo/tokensDoCaminho';
import { referenciasDoCampo } from '../modelo/sugestoesDoCaminho';
import { CardAberto, FecharOCardAberto, useFecharCardAberto } from './CardAberto';
import type { ResumoDaPagina } from './ColunaDaConfiguracao';
import { CaixinhaDoDesfazer, useDesfazerAdiado, type Desfazivel } from './desfazer';
import { FichaNoCelular, ListaDoAcervo, SecaoAcervo } from './FichaDaAtracao';
import { Icone } from './icones';
import { ImagemDaAtracao } from './ImagemDaAtracao';
import { AreaDeImportar, ConferenciaDaImportacao, HistoricoDasImportacoes, RegrasDaAtracaoNaFicha, ResultadoDaImportacaoNaTela } from './ImportarAcervo';
import { BolinhaDeEstado, BotaoDeIncluir, Conta, PilulaDeFiltro, Vazio } from './pecas';
import { CabecaDaPagina, SecaoDaConfiguracao, casaComABusca, plural } from './pecasDaConfiguracao';
import { BuscaDaTela, useBuscaDaTela } from './BuscaDaTela';
import { keysDaAtracao, semAcento } from '../modelo/vocabularios';
import { ACERVOS, ChipKey, Chips, EscolhaDaCategoria, EscolhaDoAcervo, LinhaSemCadastro, MenuLigar, NovaKey, NovoPacote, comoKey, nomeDaAtracaoNova, rotuloDoAcervo, type AtracaoNova } from './pecasDosCadastros';
import { Vagas } from './vagas';
import { SISTEMA_DE_QUEM_VE } from './util';
import './configuracao.css';

/* As atrações (#220), comum a redação, design e edição (quem tem "cadastrar"), em dois lugares. Na Configuração, a
   página só de leitura: o atalho para o banco, as categorias, as raízes das pastas (tiradas dos caminhos das
   atrações), as bases da edição (a regra EDIT RJ / CATEGORIA / ATRAÇÃO / CLAQUETE) e os compartilhamentos. Na Fila, o
   Banco de atrações com o cadastro inteiro: o aviso de cada key em duas atrações com o "fica com…", as claquetes sem
   atração (recolhidas), a grade ou a tabela, a ficha no card aberto (o nome, as keys, a categoria, as pastas por área,
   o acervo) e a atração nova. O PROMeiro grava no Teable só nos campos da atração e nas keys dela. No celular, só
   consulta. */

/** O que a página lê: os cadastros (com o conflito e as pastas), as claquetes sem atração e o total do acervo. */
export interface EstadoDasAtracoes {
  dados: Cadastros | null;
  falha: string;
  sem: KeySemCadastro[] | null;
  /** quantas artes cada atração tem no acervo (pelo nome comparável); null: o acervo não está ligado */
  noAcervo: Map<string, number> | null;
  carregar: (renovar?: boolean) => Promise<void>;
  carregarSem: () => Promise<void>;
  carregarTotais: () => Promise<void>;
  setSem: React.Dispatch<React.SetStateAction<KeySemCadastro[] | null>>;
}

const nomeComparavel = (nome: string) => nome.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim();

/** Lê a página Atrações (só quando a pessoa a vê): a coluna mostra a bolinha dela mesmo com outra página aberta. */
export function useAtracoes(ligada: boolean): EstadoDasAtracoes {
  const [dados, setDados] = useState<Cadastros | null>(null);
  const [falha, setFalha] = useState('');
  const [sem, setSem] = useState<KeySemCadastro[] | null>(null);
  const [noAcervo, setNoAcervo] = useState<Map<string, number> | null>(null);
  const carregar = useCallback(
    (renovar = false) =>
      lerCadastros(renovar).then(
        (d) => (setDados(d), setFalha('')),
        (e: Error) => setFalha(e.message || 'Não consegui ler as atrações.'),
      ),
    [],
  );
  const carregarSem = useCallback(() => lerSemCadastro().then((r) => setSem(r.keys), () => setSem([])), []);
  const carregarTotais = useCallback(
    () =>
      lerTotaisDoAcervo().then(
        (r) => setNoAcervo(r.ligado ? new Map(Object.entries(r.totais).map(([nome, n]) => [nomeComparavel(nome), n])) : null),
        () => setNoAcervo(null),
      ),
    [],
  );
  useEffect(() => {
    if (!ligada) return;
    void carregar();
    void carregarSem();
    void carregarTotais();
  }, [ligada, carregar, carregarSem, carregarTotais]);
  return { dados, falha, sem, noAcervo, carregar, carregarSem, carregarTotais, setSem };
}

/** A bolinha da página na coluna: os conflitos de key pedem atenção (cada um tem o seu aviso na página; as claquetes
    sem atração, a faixa delas; as sem categoria, o filtro "sem categoria"). */
export function resumoDasAtracoes(a: EstadoDasAtracoes): ResumoDaPagina {
  if (a.falha) return { n: 0, cor: 'falta', destaque: 'não consegui ler as atrações', partes: [] };
  if (!a.dados) return { n: 0, cor: 'ok', destaque: '', partes: [] };
  const conflitos = a.dados.conflitos ?? conflitosDasKeys(a.dados.atracoes);
  const raizes = raizesPorCompartilhamento(a.dados.atracoes.map((x) => pastasDaAtracao(x.caminhos ?? {}))).length;
  const partes = [plural(a.dados.categorias.length, 'categoria', 'categorias'), plural(raizes, 'raiz', 'raízes'), '2 bases da edição'];
  return { n: conflitos.length, cor: conflitos.length ? 'tem' : 'ok', destaque: conflitos.length ? plural(conflitos.length, 'key em duas atrações', 'keys em mais de uma atração') : '', partes };
}

/** A área de cada pasta, como a ficha mostra. */
const PASTAS: { id: PastaDaArea; nome: string; de: string; formula: string }[] = [
  { id: 'projeto', nome: 'Projeto', de: 'do design', formula: 'projeto_win' },
  { id: 'output', nome: 'Output', de: 'do design e da edição', formula: 'output_win' },
];

/** O caminho de uma pasta da atração (a fórmula do Teable): a de nome igual, ou a que começa pela área. */
const caminhoDaPasta = (a: AtracaoCadastro, pasta: PastaDaArea) => a.caminhos[PASTAS.find((p) => p.id === pasta)!.formula] ?? Object.entries(a.caminhos).find(([k]) => k.toLowerCase().startsWith(pasta))?.[1] ?? '';

/** Hoje, como a claquete escreve ("14/12"): o exemplo da base da edição. */
const hojeNaClaquete = () => {
  const d = new Date();
  return `${d.getDate()}/${d.getMonth() + 1}`;
};

/** As três bolinhas da linha: o projeto, o output e a base da edição (que precisa da categoria). */
function PastasNaLinha({ a }: { a: AtracaoCadastro }) {
  const pastas = [
    { nome: 'proj', ok: !!caminhoDaPasta(a, 'projeto'), dica: 'a pasta do projeto' },
    { nome: 'out', ok: !!caminhoDaPasta(a, 'output'), dica: 'a pasta de output' },
    { nome: 'edit', ok: !!a.categoria.trim(), dica: 'a base da edição (precisa da categoria)' },
  ];
  return (
    <span className="cfg-atr-pastas">
      {pastas.map((p) => (
        <span key={p.nome} className={`cfg-atr-pasta${p.ok ? '' : ' sem-pasta'}`}>
          <BolinhaDeEstado estado={p.ok ? 'ok' : 'falta'} />
          {p.nome}
        </span>
      ))}
    </span>
  );
}

/** O aviso de uma key em duas atrações: as atrações e o "fica com…". Sem `ficar`, só consulta. */
function AvisoDoConflito({ c, ficar }: { c: ConflitoDeKey; ficar?: (atracao: { id: string; nome: string }) => void }) {
  return (
    <section className="cfg-conflito" aria-label={`A key ${c.key} aponta para ${c.atracoes.length} atrações`} data-key={c.key}>
      <div className="cfg-conflito-topo">
        <h2>
          A key <code>{c.key}</code> aponta para {c.atracoes.length === 2 ? 'duas' : c.atracoes.length} atrações
        </h2>
        <span className="cfg-conflito-nota">até resolver, o PROMeiro pergunta qual é</span>
      </div>
      <div className="cfg-conflito-linha">
        <span className="cfg-conflito-atracoes">
          {c.atracoes.map((a, i) => (
            <span key={a.id}>
              {i > 0 && <span className="cfg-conflito-x" aria-hidden>×</span>}
              <span className="cfg-conflito-atracao">{a.nome}</span>
            </span>
          ))}
        </span>
        {ficar && (
          <span className="cfg-conflito-acoes">
            <span className="cfg-conflito-fica">fica com</span>
            {c.atracoes.map((a) => (
              <button key={a.id} type="button" className="botao" onClick={() => ficar(a)}>
                {a.nome}
              </button>
            ))}
          </span>
        )}
      </div>
    </section>
  );
}

/** O que a pessoa pode na página. */
interface Pode {
  mudar: boolean;
  apagar: boolean;
  acervo: boolean;
  pastas: PastaDaArea[];
}

/** O que a pessoa pode nas atrações: na página e na ficha, onde ela abrir (a Configuração › Atrações e o banco de
    atrações da Fila, #510). No celular, só consulta. */
const podeNasAtracoes = (dados: Cadastros | null, celular: boolean): Pode => ({ mudar: !celular && poder('cadastrar'), apagar: !celular && !!dados?.podeApagar, acervo: !celular && poder('acervo'), pastas: celular ? [] : (dados?.minhasPastas ?? []) });

/** Remove a atração pelo desfazer adiado: some na hora e só vai ao servidor no fim do prazo; depois, relê. */
const removerComDesfazer = (a: EstadoDasAtracoes, x: AtracaoCadastro, comDesfazer: ReturnType<typeof useDesfazerAdiado>['comDesfazer'], avisar: (t: string) => void) =>
  comDesfazer(x.id, <><b>{x.nome}</b> removida.</>, async () => {
    try {
      await removerCadastro('atracoes', x.id);
    } catch (e) {
      avisar(e instanceof Error ? e.message : 'Não consegui remover.');
    }
    await a.carregar(true);
  });

/** O aviso da importação desfeita fora da tela do resultado. */
const avisoDaImportacaoDesfeita = (atracao: string, feito: ImportacaoDesfeita) =>
  `Importação desfeita: o acervo de ${atracao} tem ${feito.depois}.` + (feito.naoVoltaram.length ? ` ${plural(feito.naoVoltaram.length, 'linha não voltou', 'linhas não voltaram')}: veja em Importações.` : '');

/** Retoma a importação pelo histórico da ficha, com o aviso. */
async function retomarComAviso(id: string, atracao: string, avisar: (t: string) => void) {
  try {
    const r = await retomarImportacao(id);
    avisar(`Importação retomada: o acervo de ${atracao} tem ${r.depois}.`);
  } catch (e) {
    avisar(e instanceof Error ? e.message : 'Não consegui retomar a importação.');
  }
}

/** A importação do acervo da atração aberta: lendo o CSV, a conferência ou o resultado gravado. */
type Importacao = { atracao: string; lendo: boolean; falha: string; previa?: PreviaDaImportacao; resultado?: ResultadoDaImportacao; desfazendo?: boolean; desfeita?: ImportacaoDesfeita };

/** Como o banco mostra as atrações: a grade das capas ou a tabela com as keys, o acervo e as pastas. */
type VistaDoBanco = 'grade' | 'tabela';
const CHAVE_DA_VISTA = 'promeiro:banco:vista';
const VISTAS: readonly OpcaoDoSeletor<VistaDoBanco>[] = [
  { id: 'grade', nome: 'Grade', icone: <Icone nome="quadro" tam={15} /> },
  { id: 'tabela', nome: 'Tabela', icone: <Icone nome="lista" tam={15} /> },
];
function vistaLembrada(): VistaDoBanco {
  try {
    return localStorage.getItem(CHAVE_DA_VISTA) === 'tabela' ? 'tabela' : 'grade';
  } catch {
    return 'grade';
  }
}
function useVistaDoBanco() {
  const [vista, setVista] = useState(vistaLembrada);
  const mudar = (v: VistaDoBanco) => {
    setVista(v);
    try {
      localStorage.setItem(CHAVE_DA_VISTA, v);
    } catch {
      /* sem armazenamento: vale só nesta sessão */
    }
  };
  return [vista, mudar] as const;
}

/** O id do grupo no DOM: a categoria sem acento, em minúsculas e com hífens; "sem categoria" é "sem". */
const idDaCategoria = (c: string) =>
  c === SEM_CATEGORIA
    ? 'sem'
    : semAcento(c)
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'categoria';

/** O que o banco põe no topo de quem o mostra: o total (null enquanto lê), o "+ Nova atração" (só para quem cadastra,
    no computador) e a troca Grade · Tabela. */
export interface TopoDoBanco {
  total: number | null;
  nova: ReactNode;
  vista: ReactNode;
}

/**
 * O banco de atrações (#510), uma aba da Agenda da Fila, com o cadastro inteiro das atrações (o que antes morava na
 * Configuração › Atrações): o aviso de cada key em duas atrações com o "fica com…" (no celular, numa linha recolhida,
 * só para ler), as keys de claquete sem atração recolhidas, e as atrações em grade (a `GradeDoBanco`, um grupo por
 * categoria, com a capa quadrada) ou em tabela (os filtros por categoria e as linhas com as keys, o acervo e as pastas).
 * A lupa do topo busca no banco inteiro (o nome, a categoria e as keys) na `ListaDeAchados`. O clique abre a ficha no
 * card aberto; "+ Nova atração" abre a ficha da atração nova; o CSV do acervo, vindo da ficha, toma o lugar das
 * atrações com a conferência. O PROMeiro grava no Teable só nos campos da atração e nas keys dela. No celular, só
 * consulta.
 */
export function BancoDeAtracoes({ busca, setBusca, avisar, celular, inicio, topo }: { busca: string; setBusca: (b: string) => void; avisar: (t: string) => void; celular: boolean; /** a atração nova pedida de fora (o "+ Nova atração" do balão da fila): o nome e a key, ou a claquete */ inicio?: Partial<AtracaoNova> & { claquete?: string }; topo: (t: TopoDoBanco) => ReactNode }) {
  const a = useAtracoes(true);
  const [vista, setVista] = useVistaDoBanco();
  const [filtro, setFiltro] = useState<string | null>(null);
  const [semAberto, setSemAberto] = useState(false);
  const [conflitosAbertos, setConflitosAbertos] = useState(false);
  // a key sem atração aberta no card, no contexto (#232), e a linha de onde ele cresce
  const [keyAberta, setKeyAberta] = useState<{ key: string; origem: HTMLElement | null } | null>(null);
  const [recem, setRecem] = useState<string[]>([]);
  const { escondidos, desfazer, comDesfazer } = useDesfazerAdiado();
  const { dados, sem } = a;
  const pode = podeNasAtracoes(dados, celular);

  // a ficha aberta no card (o id da atração; 'nova' é a atração nova), e a linha de onde ela cresce
  const [ficha, setFicha] = useState<{ id: string; origem: HTMLElement | null; acervo?: boolean } | null>(null);
  const [nova, setNova] = useState<{ nome: string; keys: string[]; claquete?: string } | null>(null);
  const veio = useRef(false);
  useEffect(() => {
    if (veio.current || !inicio || (!inicio.nome && !inicio.key && !inicio.claquete) || !dados) return;
    veio.current = true;
    const nome = inicio.nome ?? (inicio.claquete ? nomeDaAtracaoNova('', inicio.key ?? '', [inicio.claquete], dados.atracoes.map((x) => x.nome)) : '');
    setNova({ nome, keys: inicio.key ? [comoKey(inicio.key)] : nome ? [comoKey(nome)] : [], claquete: inicio.claquete });
    setFicha({ id: 'nova', origem: null });
  }, [inicio, dados]);

  const marcarRecem = (ids: string[]) => {
    setRecem(ids);
    setTimeout(() => setRecem([]), 2400);
  };

  // a importação do acervo (vinda da ficha): a conferência e o resultado tomam o lugar das atrações
  const [importacao, setImportacao] = useState<Importacao | null>(null);
  const importacaoAgora = useRef(importacao);
  importacaoAgora.current = importacao;
  const [caixinha, setCaixinha] = useState<{ id: string; atracao: string; novas: number } | null>(null);
  // a ficha relê o acervo, o histórico e as regras quando a importação muda
  const [releitura, setReleitura] = useState(0);

  const conflitos = (dados?.conflitos ?? []).filter((c) => !escondidos.includes(`conflito:${c.key}`));
  const atracoes = (dados?.atracoes ?? []).filter((x) => !escondidos.includes(x.id));
  const grupos = gruposPorCategoria(atracoes, dados?.categorias ?? [], vista === 'tabela' ? filtro : null);
  const contagens = contagemPorCategoria(atracoes, dados?.categorias ?? []);
  const keysEmConflito = new Set(conflitos.map((c) => c.key));
  const semVisiveis = (sem ?? []).filter((k) => !escondidos.includes(`sem:${k.key}`));
  const nomes = atracoes.map((x) => x.nome).sort((x, y) => x.localeCompare(y, 'pt-BR'));

  // a busca: com o termo, os achados ficam no lugar das atrações (e saem animando); o Esc fora do campo também limpa
  const { presenca, voltando } = useBuscaNoLugar(busca, setBusca, !!ficha || !!keyAberta);
  // a troca Grade · Tabela: cada categoria desliza do lugar de antes para o novo, como na troca de visualização das Produções
  const corpo = useRef<HTMLDivElement>(null);
  useDeslize(corpo, '[data-bloco]', 'data-bloco', vista, { maximo: Infinity, esmaecer: false, crescer: true });
  const achados = buscarNoBancoDeAtracoes(atracoes, busca);
  const abrir = (x: AtracaoCadastro, origem: HTMLElement | null) => setFicha({ id: x.id, origem });

  const ficar = (c: ConflitoDeKey) => (alvo: { id: string; nome: string }) =>
    comDesfazer(`conflito:${c.key}`, <><b className="mono">{c.key}</b> fica só com {alvo.nome}.</>, async () => {
      try {
        const r = await ficarComAKey(c.key, alvo.id);
        avisar(`${r.key} agora é só de ${r.ficou}.`);
      } catch (e) {
        avisar(e instanceof Error ? e.message : 'Não consegui resolver o conflito.');
      }
      await a.carregar(true);
    });

  /** Liga a key a uma atração (#232): a linha some na hora e a caixinha do desfazer espera; só no fim do prazo a key vai
      para o Teable (o mesmo desfazer adiado do ignorar). */
  const ligarKey = (key: string, nome: string) => {
    const x = dados?.atracoes.find((y) => y.nome === nome);
    if (!x) return avisar(`${nome} não está nas atrações.`);
    comDesfazer(`sem:${key}`, <><b className="mono">{key}</b> agora é de {x.nome}.</>, async () => {
      try {
        await darKey('atracoes', x.id, key);
        a.setSem((l) => l?.filter((k) => k.key !== key) ?? l);
        await a.carregar(true);
        marcarRecem([x.id]);
        const n = await reconhecerNaFila(x.nome);
        if (n) avisar(`${x.nome}: ${plural(n, 'roteiro reconhecido', 'roteiros reconhecidos')} na fila.`);
      } catch (e) {
        avisar(e instanceof Error ? e.message : 'Não consegui ligar a key.');
      }
    });
  };
  const ignorar = (key: string) =>
    comDesfazer(`sem:${key}`, <><b className="mono">{key}</b> ignorada.</>, async () => {
      try {
        await ignorarKey(key);
        a.setSem((l) => l?.filter((x) => x.key !== key) ?? l);
      } catch (e) {
        avisar(e instanceof Error ? e.message : 'Não consegui ignorar.');
      }
    });
  const abrirNova = (origem: HTMLElement | null, comeco: { nome: string; keys: string[] } = { nome: '', keys: [] }) => {
    setNova(comeco);
    setFicha({ id: 'nova', origem });
  };

  /* ---------- a importação do acervo ---------- */
  const preverOCsv = async (atracao: string, nome: string, ler: () => Promise<string>) => {
    setImportacao({ atracao, lendo: true, falha: '' });
    try {
      const previa = await preverImportacao(atracao, nome, await ler());
      setImportacao((i) => (i?.atracao === atracao ? { atracao, lendo: false, falha: '', previa } : i));
      // a conferência toma o lugar das atrações: a ficha fecha
      setFicha(null);
      window.scrollTo(0, 0);
    } catch (e) {
      setImportacao((i) => (i?.atracao === atracao ? { atracao, lendo: false, falha: e instanceof Error ? e.message : 'Não consegui ler o CSV.' } : i));
    }
  };
  const desfazerAImportacao = async (id: string, atracao: string) => {
    setCaixinha(null);
    const naTela = () => importacaoAgora.current?.resultado?.importacao === id;
    setImportacao((i) => (i?.resultado?.importacao === id ? { ...i, desfazendo: true } : i));
    try {
      const feito = await desfazerImportacao(id);
      setImportacao((i) => (i?.resultado?.importacao === id ? { ...i, desfazendo: false, desfeita: feito } : i));
      if (!naTela()) avisar(avisoDaImportacaoDesfeita(atracao, feito));
    } catch (e) {
      setImportacao((i) => (i?.resultado?.importacao === id ? { ...i, desfazendo: false } : i));
      avisar(e instanceof Error ? e.message : 'Não consegui desfazer a importação.');
    }
    setReleitura((n) => n + 1);
    void a.carregarTotais();
  };
  const retomarAImportacao = async (id: string, atracao: string) => {
    await retomarComAviso(id, atracao, avisar);
    setReleitura((n) => n + 1);
    void a.carregarTotais();
  };
  /** Sai da conferência (ou do resultado) de volta à ficha da atração. */
  const voltarDaImportacao = (atracao: string, verOAcervo = false) => {
    setImportacao(null);
    setReleitura((n) => n + 1);
    void a.carregarTotais();
    const x = dados?.atracoes.find((y) => y.nome === atracao);
    if (x) setFicha({ id: x.id, origem: null, acervo: verOAcervo });
  };
  /** O CSV de outra atração (#62): a conferência recomeça na atração em cuja pasta estão os caminhos. */
  const importarEmOutra = (previa: PreviaDaImportacao) => (nome: string) => {
    const x = dados?.atracoes.find((y) => y.nome.localeCompare(nome, 'pt-BR', { sensitivity: 'base' }) === 0);
    if (x) void preverOCsv(x.nome, previa.arquivo, async () => previa.csv);
  };

  const emImportacao = importacao?.previa ? importacao : null;
  const atracaoAberta = ficha && ficha.id !== 'nova' ? (dados?.atracoes.find((x) => x.id === ficha.id) ?? null) : null;

  const avisosDosConflitos = (
    <Vagas itens={conflitos} chave={(c) => c.key}>
      {(c) => <AvisoDoConflito c={c} ficar={pode.mudar ? ficar(c) : undefined} />}
    </Vagas>
  );

  return (
    <div className="banco-atracoes">
      {topo({
        total: dados ? atracoes.length : null,
        nova: pode.mudar && dados && (
          <BotaoDeIncluir className="banco-nova-atracao" onClick={(e) => abrirNova(e.currentTarget)}>
            + Nova atração
          </BotaoDeIncluir>
        ),
        vista: <SeletorComIcones opcoes={VISTAS} escolhida={vista} escolher={setVista} rotulo="Ver o banco em" dado="vista" />,
      })}
      {presenca.montado && (
        <ListaDeAchados
          classe="atracoes-busca"
          itens={achados}
          chave={(x) => x.id}
          saindo={presenca.saindo}
          titulo={
            achados.length ? (
              <>
                {plural(achados.length, 'atração', 'atrações')} com <q>{busca.trim()}</q>
              </>
            ) : (
              <>
                Nada com <q>{busca.trim()}</q>
              </>
            )
          }
          dica="no banco inteiro · Esc limpa"
          nada={achados.length ? null : 'nenhuma atração com isso no banco'}
          linha={(x) => <AchadoDaAtracao x={x} abrir={abrir} />}
        />
      )}
      <div ref={corpo} className={`banco-atracoes-corpo${voltando ? ' voltando' : ''}`} hidden={presenca.montado}>
        {a.falha && !dados ? (
          <p className="banco-atracoes-falha">Não deu para ler o banco de atrações: {a.falha}</p>
        ) : !dados ? (
          <p className="banco-atracoes-lendo">Lendo as atrações…</p>
        ) : emImportacao ? (
          <section className="cfg-atr-importar cartao-do-grupo" aria-label="Importar acervo">
            <p className="trilha-cad">
              <button type="button" className="botao-texto" onClick={() => setImportacao(null)}>
                Banco de atrações
              </button>
              <Icone nome="direita" tam={13} />
              <button type="button" className="botao-texto" onClick={() => voltarDaImportacao(emImportacao.atracao)}>
                {emImportacao.atracao}
              </button>
              <Icone nome="direita" tam={13} />
              <b>Importar acervo</b>
            </p>
            {emImportacao.resultado ? (
              <ResultadoDaImportacaoNaTela
                previa={emImportacao.previa!}
                resultado={emImportacao.resultado}
                desfeita={emImportacao.desfeita}
                desfazendo={!!emImportacao.desfazendo}
                desfazer={() => emImportacao.resultado?.importacao && void desfazerAImportacao(emImportacao.resultado.importacao, emImportacao.atracao)}
                verFicha={() => voltarDaImportacao(emImportacao.atracao)}
                verAcervo={() => voltarDaImportacao(emImportacao.atracao, true)}
              />
            ) : (
              <ConferenciaDaImportacao
                previa={emImportacao.previa!}
                cancelar={() => voltarDaImportacao(emImportacao.atracao)}
                gravado={(resultado) => {
                  setImportacao((i) => (i ? { ...i, resultado } : i));
                  window.scrollTo(0, 0);
                  if (resultado.importacao) setCaixinha({ id: resultado.importacao, atracao: emImportacao.atracao, novas: resultado.novas });
                }}
                importarEm={pode.acervo ? importarEmOutra(emImportacao.previa!) : undefined}
              />
            )}
          </section>
        ) : (
          <>
            {!dados.ligado && <p className="cfg-falha">As atrações vêm do Teable, e este servidor ainda não está ligado a ele (TEABLE_URL, TEABLE_TOKEN e as tabelas).</p>}
            {/* a key em duas atrações: um aviso por conflito, no topo; no celular, onde não se resolve, numa linha recolhida (S8).
                A `key` separa as duas listas: ao cruzar a largura, a vaga que fecha numa não é desenhada pela outra */}
            {celular ? (
              <Vagas key="no-celular" itens={conflitos.length ? [conflitos] : []} chave={() => 'conflitos'}>
                {(l) => (
                  <LinhaQueRecolhe id="banco-conflitos" aberta={conflitosAbertos} alternar={() => setConflitosAbertos((x) => !x)} titulo={plural(l.length, 'key em duas atrações', 'keys em mais de uma atração')} sub="resolve no computador">
                    {avisosDosConflitos}
                  </LinhaQueRecolhe>
                )}
              </Vagas>
            ) : (
              avisosDosConflitos
            )}

            {/* as claquetes que nenhuma atração reconhece, recolhidas */}
            <Vagas itens={semVisiveis.length ? [semVisiveis] : []} chave={() => 'sem'}>
              {(keys) => (
                <LinhaQueRecolhe id="cfg-atr-sem" aberta={semAberto} alternar={() => setSemAberto((x) => !x)} titulo={plural(keys.length, 'key de claquete sem atração', 'keys de claquete sem atração')} sub="ligar a uma atração, criar uma nova ou ignorar">
                  <Vagas itens={keys} chave={(k) => k.key}>
                    {(k) => <LinhaSemCadastro k={k} abrir={(origem) => setKeyAberta({ key: k.key, origem })} ligar={(n) => ligarKey(k.key, n)} ignorar={() => ignorar(k.key)} />}
                  </Vagas>
                </LinhaQueRecolhe>
              )}
            </Vagas>

            {!atracoes.length ? (
              <Vazio className="nada">nenhuma atração no cadastro</Vazio>
            ) : vista === 'grade' ? (
              <GradeDoBanco
                classe="banco-de-atracoes"
                dado="categoria"
                grupos={grupos.map((g) => ({ chave: g.categoria, nome: g.categoria, itens: g.atracoes }))}
                idDoGrupo={idDaCategoria}
                chave={(x) => x.id}
                contar={(n) => plural(n, 'atração', 'atrações')}
                lembrar="atracoes"
                proporcao="quadrada"
                item={(x) => <ItemDoBanco capa={<CapaDoBanco imagem={x.imagem} icone="atracao" />} nome={x.nome} linha={linhaDaAtracao(x)} rotulo={x.nome} abrir={(origem) => abrir(x, origem)} />}
              />
            ) : (
              <>
                <div className="cfg-filtros" data-bloco="filtros" role="group" aria-label="Filtrar por categoria">
                  <PilulaDeFiltro ligado={!filtro} n={atracoes.length} alternar={() => setFiltro(null)}>
                    Todas
                  </PilulaDeFiltro>
                  {contagens.map((c) => (
                    <PilulaDeFiltro key={c.categoria} ligado={filtro === c.categoria} n={c.n} alternar={() => setFiltro((f) => (f === c.categoria ? null : c.categoria))}>
                      {c.categoria === SEM_CATEGORIA ? <i>{c.categoria}</i> : c.categoria}
                    </PilulaDeFiltro>
                  ))}
                </div>
                <TabelaDasAtracoes grupos={grupos} keysEmConflito={keysEmConflito} noAcervo={a.noAcervo} recem={recem} aberta={ficha?.id ?? null} abrir={abrir} />
              </>
            )}
          </>
        )}
      </div>

      {ficha && dados && (ficha.id === 'nova' ? nova : atracaoAberta) && (
        <CardAberto origem={ficha.origem} titulo="cfg-ficha-atracao-titulo" fechar={() => setFicha(null)}>
          {ficha.id === 'nova' && nova ? (
            <NovaAtracao
              dados={dados}
              comeco={nova}
              pastas={pode.pastas}
              avisar={avisar}
              criada={async (id, nome, keys) => {
                setFicha(null);
                a.setSem((l) => l?.filter((k) => !keys.includes(comoKey(k.key))) ?? l);
                await a.carregar(true);
                void a.carregarSem();
                marcarRecem([id]);
                const n = await reconhecerNaFila(nome);
                if (n) avisar(`${nome}: ${plural(n, 'roteiro reconhecido', 'roteiros reconhecidos')} na fila.`);
              }}
            />
          ) : (
            atracaoAberta && (
              <FichaDaAtracao
                key={atracaoAberta.id}
                a={atracaoAberta}
                comOAcervo={!!ficha.acervo}
                dados={dados}
                pode={pode}
                celular={celular}
                avisar={avisar}
                releitura={releitura}
                recarregar={() => a.carregar(true)}
                carregarTotais={a.carregarTotais}
                conflitos={conflitos}
                remover={() => {
                  setFicha(null);
                  removerComDesfazer(a, atracaoAberta, comDesfazer, avisar);
                }}
                comImportacao={{ importacao: importacao?.atracao === atracaoAberta.nome ? importacao : null, importar: (arquivo) => void preverOCsv(atracaoAberta.nome, arquivo.name, () => arquivo.text()) }}
                desfazerImportacao={(id) => desfazerAImportacao(id, atracaoAberta.nome)}
                retomarImportacao={(id) => retomarAImportacao(id, atracaoAberta.nome)}
              />
            )
          )}
        </CardAberto>
      )}

      {keyAberta && (sem ?? []).some((k) => k.key === keyAberta.key) && (
        <CardAberto origem={keyAberta.origem} titulo="cfg-key-titulo" fechar={() => setKeyAberta(null)}>
          <CardDaKey
            k={(sem ?? []).find((k) => k.key === keyAberta.key)!}
            atracoes={nomes}
            podeMudar={pode.mudar}
            ligar={(n) => ligarKey(keyAberta.key, n)}
            nova={(b) => {
              const k = (sem ?? []).find((x) => x.key === keyAberta.key)!;
              abrirNova(null, { nome: nomeDaAtracaoNova(b, k.key, exemplosDaKey(k), nomes), keys: [comoKey(k.key)] });
            }}
            ignorar={() => ignorar(keyAberta.key)}
          />
        </CardAberto>
      )}

      <CaixinhaDoDesfazer
        className={!desfazer && caixinha ? 'caixinha-importacao' : ''}
        caixinha={
          desfazer ??
          (caixinha && {
            id: caixinha.id,
            texto: caixinha.novas ? <><b>+{caixinha.novas}</b> no acervo de {caixinha.atracao}.</> : <>Importação gravada no acervo de {caixinha.atracao}.</>,
            desfazer: () => void desfazerAImportacao(caixinha.id, caixinha.atracao),
            fechar: () => setCaixinha(null),
          })
        }
      />
    </div>
  );
}

/** Uma linha que recolhe no banco (as keys sem atração e, no celular, os conflitos): a bolinha, o que é, o que fazer e
    a seta; aberta, a lista embaixo. */
function LinhaQueRecolhe({ id, aberta, alternar, titulo, sub, children }: { id: string; aberta: boolean; alternar: () => void; titulo: string; sub: string; children: ReactNode }) {
  return (
    <section className="cfg-atr-sem cartao-do-grupo" aria-labelledby={id}>
      <button type="button" id={id} className="cfg-atr-sem-topo" aria-expanded={aberta} onClick={alternar}>
        <BolinhaDeEstado estado="falta" />
        <b>{titulo}</b>
        <span>{sub}</span>
        <Icone nome="baixo" tam={13} style={{ transform: aberta ? 'rotate(180deg)' : undefined }} />
      </button>
      <Dobra dobrada={!aberta}>
        <div className="cfg-atr-sem-lista">{children}</div>
      </Dobra>
    </section>
  );
}

/** A tabela das atrações, agrupada pela categoria: o nome, as keys (a que está em duas atrações, marcada), o acervo e
    as três bolinhas das pastas. A linha abre a ficha. */
function TabelaDasAtracoes({ grupos, keysEmConflito, noAcervo, recem, aberta, abrir }: { grupos: { categoria: string; atracoes: AtracaoCadastro[] }[]; keysEmConflito: Set<string>; noAcervo: Map<string, number> | null; recem: string[]; aberta: string | null; abrir: (x: AtracaoCadastro, origem: HTMLElement) => void }) {
  return (
    <div className="cfg-tabela-atracoes" role="table" aria-label="As atrações" aria-colcount={4}>
      <div className="cfg-ta-cabeca" data-bloco="colunas" role="row">
        <span role="columnheader" aria-colindex={1}>Atração</span>
        <span role="columnheader" aria-colindex={2} className="c-keys">Keys</span>
        <span role="columnheader" aria-colindex={3} className="c-acervo">Acervo</span>
        <span role="columnheader" aria-colindex={4} className="c-pastas">Pastas</span>
      </div>
      <Vagas itens={grupos} chave={(g) => g.categoria}>
        {(g) => (
          <div role="rowgroup" aria-labelledby={`cfg-ta-${idDaCategoria(g.categoria)}`} className="cfg-ta-grupo" data-categoria={g.categoria} data-bloco={idDaCategoria(g.categoria)}>
            <div className="cfg-ta-titulo" role="row">
              <span role="cell" aria-colindex={1} aria-colspan={4}>
                <span id={`cfg-ta-${idDaCategoria(g.categoria)}`} className="cfg-ta-nome">
                  {g.categoria}
                </span>
                <Conta n={g.atracoes.length} rotulo={plural(g.atracoes.length, 'atração', 'atrações')} />
              </span>
            </div>
            <Vagas itens={g.atracoes} chave={(x) => x.id}>
              {(x) => {
                const n = noAcervo?.get(nomeComparavel(x.nome));
                return (
                  <div
                    className={`cfg-ta-linha${recem.includes(x.id) ? ' chegou' : ''}${aberta === x.id ? ' aberta' : ''}`}
                    role="row"
                    data-atracao={x.nome}
                    tabIndex={0}
                    onClick={(e) => abrir(x, e.currentTarget)}
                    onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), abrir(x, e.currentTarget))}
                  >
                    <span role="cell" aria-colindex={1} className="c-nome">
                      <b>{x.nome}</b>
                    </span>
                    <span role="cell" aria-colindex={2} className="c-keys">
                      {x.keys.map((k) => (
                        <span key={k.id} className={`key${keysEmConflito.has(keyComparavel(k.key)) ? ' em-conflito' : ''}`} title={keysEmConflito.has(keyComparavel(k.key)) ? 'em mais de uma atração' : undefined}>
                          {k.key}
                        </span>
                      ))}
                    </span>
                    <span role="cell" aria-colindex={3} className="c-acervo">
                      {x.acervo === 'proprio' ? (n != null ? plural(n, 'arte', 'artes') : 'acervo próprio') : x.acervo === 'sem' ? 'sem acervo' : `acervo ${rotuloDoAcervo(x.acervo)}`}
                    </span>
                    <span role="cell" aria-colindex={4} className="c-pastas">
                      <PastasNaLinha a={x} />
                      <Icone nome="direita" tam={14} />
                    </span>
                  </div>
                );
              }}
            </Vagas>
          </div>
        )}
      </Vagas>
    </div>
  );
}

/** Uma linha da busca: a capa da atração (#516: a imagem dela, a mesma `CapaDoBanco` da grade; sem imagem, o ícone), o nome, as keys e a categoria. O clique abre a ficha, que cresce do ícone. */
function AchadoDaAtracao({ x, abrir }: { x: AtracaoCadastro; abrir: (x: AtracaoCadastro, origem: HTMLElement | null) => void }) {
  return (
    <button type="button" className="prod-achado-abrir atracao-achado" aria-haspopup="dialog" onClick={(e) => abrir(x, e.currentTarget.querySelector<HTMLElement>('.atracao-achado-icone') ?? e.currentTarget)}>
      <span className="atracao-achado-icone" aria-hidden="true">
        <CapaDoBanco imagem={x.imagem} icone="atracao" />
      </span>
      <span className="atracao-achado-nome">{x.nome}</span>
      <span className="atracao-achado-keys">{linhaDaAtracao(x)}</span>
      <span className="atracao-achado-categoria">{x.categoria.trim() || SEM_CATEGORIA}</span>
    </button>
  );
}

/* ---------- a página Atrações da Configuração ---------- */

/** Uma linha de caminho dos grupos da página: a bolinha, o nome, o caminho em mono e a nota; o copiar na ponta. Só
    leitura: os caminhos saem da regra das pastas e das próprias atrações, sem um lugar para gravar outro. */
function LinhaDoCaminho({ id, nome, caminho, nota }: { id: string; nome: string; caminho: string; nota: string }) {
  return (
    <li className="cfg-lig cfg-atr-raiz" data-pasta={id}>
      <BolinhaDeEstado estado="ok" />
      <span className="cfg-lig-texto">
        <b>{nome}</b>
        {caminho && <code>{caminho}</code>}
        <small>{nota}</small>
      </span>
      {caminho && <BotaoDeCopiar icone texto={caminho} descricao={`Copiar o caminho: ${nome}`} />}
    </li>
  );
}

const NOME_DA_AREA = { projeto: 'Projeto', output: 'Output' } as const;

/** O caminho no sistema de quem vê (o do outro, quando só ele se sabe). */
const noSistema = (caminho: string) => {
  const nos = nosDoisSistemas(caminho);
  return (nos && (nos[SISTEMA_DE_QUEM_VE] || nos.win || nos.mac)) || caminho;
};

/**
 * A página Atrações da Configuração (#220), comum a redação, design e edição (quem tem "cadastrar"): o atalho para o
 * cadastro, que mora no Banco de atrações da Fila (o "Abrir o banco"), e o que vale para todas as atrações: as
 * categorias (com quantas atrações cada uma tem), as raízes das pastas (a pasta que as atrações de cada compartilhamento
 * dividem), as bases da edição (a pasta de cada praça e a regra) e os compartilhamentos (o servidor no Windows e o volume
 * no Mac). Tudo só para ler: as categorias são as opções do campo do Teable, e os caminhos saem da regra das pastas
 * (`pastasDasAtracoes.ts`, `basesDaEdicao.ts`) e das próprias atrações.
 */
export function PaginaDasAtracoes({ a, resumo, abrirOBanco }: { a: EstadoDasAtracoes; resumo: ResumoDaPagina; abrirOBanco: () => void }) {
  const { dados } = a;
  const [praca, setPraca] = useState<'RJ' | 'SP'>('RJ');
  const atracoes = dados?.atracoes ?? [];
  const conflitos = dados ? (dados.conflitos ?? conflitosDasKeys(dados.atracoes)) : [];
  const contagens = contagemPorCategoria(atracoes, dados?.categorias ?? []);
  const semCategoria = contagens.find((c) => c.categoria === SEM_CATEGORIA)?.n ?? 0;
  const pastas = atracoes.map((x) => pastasDaAtracao(x.caminhos ?? {}));
  const raizes = raizesPorCompartilhamento(pastas);
  const compartilhamentos = compartilhamentosDasPastas(pastas);
  const siglas = siglasDasPracas(pracasRegistradas());
  const bases = [
    { pasta: pastaDaEdicao('RJ'), pracas: siglas.filter((s) => pastaDaEdicao(s) === 'EDIT RJ') },
    { pasta: pastaDaEdicao('SP'), pracas: siglas.filter((s) => pastaDaEdicao(s) === 'EDIT SP') },
  ];
  const exemplo = atracoes.find((x) => x.categoria.trim()) ?? atracoes[0];
  // a lupa do topo busca nas categorias
  const [busca, setBusca] = useBuscaDaTela();
  return (
    <>
      <CabecaDaPagina titulo="Atrações" quem="quem tem cadastrar" resumo={resumo} />
      <BuscaDaTela valor={busca} mudar={setBusca} ativa dica="Buscar categoria" rotulo="Buscar nas Atrações" />
      {a.falha && <p className="cfg-falha">{a.falha}</p>}
      {dados && !dados.ligado && <p className="cfg-falha">As atrações vêm do Teable, e este servidor ainda não está ligado a ele (TEABLE_URL, TEABLE_TOKEN e as tabelas).</p>}
      {!dados && !a.falha && <p className="cfg-lendo">Lendo…</p>}
      {dados && (
        <>
          <SecaoDaConfiguracao
            id="cfg-cadastro-das-atracoes"
            icone="atracao"
            titulo="Cadastro das atrações"
            conta={{ n: atracoes.length, rotulo: plural(atracoes.length, 'atração', 'atrações') }}
            ajuda="O cadastro das atrações (o nome, as keys, a categoria, o acervo e as pastas) mora no Banco de atrações, uma aba da Agenda da Fila. Lá ficam também as keys em duas atrações e as claquetes sem atração."
            cor={conflitos.length ? 'tem' : 'ok'}
            resumo={conflitos.length ? `${plural(conflitos.length, 'key em duas atrações', 'keys em mais de uma atração')} · no Banco de atrações` : 'no Banco de atrações'}
            extra={
              <button type="button" className="botao primario" onClick={abrirOBanco}>
                Abrir o banco
              </button>
            }
          />

          <SecaoDaConfiguracao
            id="cfg-categorias"
            icone="etiqueta"
            titulo="Categorias"
            conta={{ n: dados.categorias.length, rotulo: plural(dados.categorias.length, 'categoria', 'categorias') }}
            ajuda="As categorias são as opções do campo categoria da tabela de atrações do Teable. A base da edição usa a categoria no caminho: sem ela, a atração fica sem base."
            cor={semCategoria ? 'tem' : 'ok'}
            resumo={semCategoria ? plural(semCategoria, 'atração sem categoria', 'atrações sem categoria') : 'toda atração tem categoria'}
          >
            <ul className="cfg-atr-categorias">
              <Vagas como="li" itens={contagens.filter((c) => casaComABusca(busca, c.categoria))} chave={(c) => c.categoria}>
                {(c) => (
                  <div className="cfg-atr-categoria" data-categoria={c.categoria}>
                    <span className="cfg-atr-categoria-nome">{c.categoria === SEM_CATEGORIA ? <i>{c.categoria}</i> : c.categoria}</span>
                    <span className="cfg-atr-categoria-n">{plural(c.n, 'atração', 'atrações')}</span>
                  </div>
                )}
              </Vagas>
            </ul>
          </SecaoDaConfiguracao>

          <SecaoDaConfiguracao
            id="cfg-raizes"
            icone="pasta"
            titulo="Raízes das pastas"
            conta={{ n: raizes.length, rotulo: plural(raizes.length, 'raiz', 'raízes') }}
            ajuda="A pasta de cima das pastas das atrações, em cada compartilhamento: o Projeto (do design) e o Output (do design e da edição). O caminho de cada atração é digitado na ficha dela, no Banco de atrações."
            resumo="o caminho de cada atração é à mão, na ficha"
          >
            {raizes.length ? (
              <ul className="cfg-atr-caminhos">
                {raizes.map((r) => (
                  <LinhaDoCaminho key={`${r.area}-${r.volume}`} id={`${r.area}-${r.volume.toLowerCase()}`} nome={NOME_DA_AREA[r.area]} caminho={noSistema(r.caminho)} nota={`no ${r.volume} · ${plural(r.atracoes, 'atração', 'atrações')}`} />
                ))}
              </ul>
            ) : (
              <Vazio pequeno>nenhuma atração com pasta</Vazio>
            )}
          </SecaoDaConfiguracao>

          <SecaoDaConfiguracao
            id="cfg-bases-da-edicao"
            icone="edicao"
            titulo="Bases da edição"
            conta={{ n: bases.length, rotulo: plural(bases.length, 'base', 'bases') }}
            ajuda="Por onde a edição manda as bases para o design trabalhar. A praça da claquete escolhe a pasta: a SP vai para EDIT SP, as outras para EDIT RJ. O PROMeiro mostra o caminho para copiar, na Pauta e no card da Produção; não cria pastas."
            resumo="cada praça usa a sua"
          >
            <ul className="cfg-atr-caminhos">
              {bases.map((b) => (
                <LinhaDoCaminho key={b.pasta} id={b.pasta.toLowerCase().replace(' ', '-')} nome={b.pasta} caminho="" nota={b.pracas.length ? `praças: ${b.pracas.join(', ')}` : 'nenhuma praça'} />
              ))}
            </ul>
            <div className="cfg-atr-regra" data-pasta="edicao">
              <b>A regra</b>
              <CaminhoEmPilulas padrao={REGRA_DAS_BASES} />
              {exemplo && <BasesDaEdicao praca={praca} atracao={exemplo.nome} categoria={exemplo.categoria} claquete={`${exemplo.keys[0]?.key ?? exemplo.nome} ${hojeNaClaquete()}`} trocarPraca={setPraca} exemplo />}
            </div>
          </SecaoDaConfiguracao>

          <SecaoDaConfiguracao
            id="cfg-compartilhamentos"
            icone="chip"
            titulo="Compartilhamentos"
            conta={{ n: compartilhamentos.length, rotulo: plural(compartilhamentos.length, 'compartilhamento', 'compartilhamentos') }}
            ajuda="Os compartilhamentos de rede em que ficam as pastas das atrações: no Windows, o caminho de rede (o servidor vem da configuração do PROMeiro); no Mac, o volume montado em /Volumes."
            resumo="as raízes escolhem daqui"
          >
            {compartilhamentos.length ? (
              <ul className="cfg-atr-caminhos">
                {compartilhamentos.map((c) => (
                  <LinhaDoCaminho key={c.volume} id={c.volume.toLowerCase().replace(/_/g, '-')} nome={c.volume} caminho={SISTEMA_DE_QUEM_VE === 'mac' ? c.mac : c.win || c.mac} nota={[`Mac: ${c.mac}`, NOME_DA_AREA[c.area]].join(' · ')} />
                ))}
              </ul>
            ) : (
              <Vazio pequeno>nenhuma atração com pasta</Vazio>
            )}
          </SecaoDaConfiguracao>
        </>
      )}
    </>
  );
}

/** A key sem atração no card aberto (#232): onde ela aparece (as claquetes, quantos roteiros), a atração parecida e,
    ali mesmo, ligar a uma atração (a busca de ligar, com o "+ Nova atração") ou ignorar. Sem `podeMudar`, só consulta. */
function CardDaKey({ k, atracoes, podeMudar, ligar: ligarJa, nova: novaJa, ignorar: ignorarJa }: { k: KeySemCadastro; atracoes: string[]; podeMudar: boolean; ligar: (nome: string) => void; nova: (busca: string) => void; ignorar: () => void }) {
  const fechar = useFecharCardAberto();
  // o card volta para a linha e a ação segue (a linha some com a caixinha do desfazer)
  const ligar = (nome: string) => (fechar(), ligarJa(nome));
  const nova = (busca: string) => (fechar(), novaJa(busca));
  const ignorar = () => (fechar(), ignorarJa());
  return (
    <div className="cfg-ficha-atracao cfg-card-key">
      <header className="cfg-ficha-topo">
        <div>
          <p className="cfg-ficha-sobre">key de claquete sem atração</p>
          <h2 id="cfg-key-titulo">
            <code>{k.key}</code>
          </h2>
        </div>
        <FecharOCardAberto />
      </header>
      <div className="campo-cad">
        <span>
          Onde aparece <small>· {k.roteiros === 1 ? '1 roteiro começa' : `${k.roteiros} roteiros começam`} com ela</small>
        </span>
        <ul className="cfg-key-onde">
          {exemplosDaKey(k).map((e) => (
            <li key={e}>
              <code>{e}</code>
            </li>
          ))}
        </ul>
      </div>
      {podeMudar ? (
        <>
          {k.sugestao && (
            <div className="campo-cad">
              <span>Parece</span>
              <div>
                <button type="button" className="botao" onClick={() => ligar(k.sugestao)}>
                  Ligar a {k.sugestao}
                </button>
              </div>
            </div>
          )}
          <div className="campo-cad">
            <span>Ligar a uma atração</span>
            <MenuLigar dentro atracoes={atracoes} ligar={ligar} nova={nova} fechar={fechar} keysDe={keysDaAtracao} />
          </div>
          <div className="rodape-ficha">
            <span className="cfg-nota">Não é atração? Ignorada, a key sai daqui e não volta.</span>
            <span className="espaco" />
            <button type="button" className="botao-texto perigo" onClick={ignorar}>
              Ignorar {k.key}
            </button>
          </div>
        </>
      ) : (
        <p className="cfg-nota">No celular, só consulta. Ligar é no computador.</p>
      )}
    </div>
  );
}

/** Uma pasta da ficha: o caminho já resolvido (os tokens do #244 pela atração e pela claquete de exemplo) com o copiar
    e, para a área dela, os campos que o formam, com as pílulas dos tokens e o autocompletar. */
function PastaDaFicha({ pasta, a, campos, salvar, contexto, referencias }: { pasta: (typeof PASTAS)[number]; a: AtracaoCadastro; campos: string[]; salvar: (campo: string, valor: string) => Promise<void>; contexto: ContextoDosTokens; referencias: (campo: string) => string[] }) {
  const caminho = preencherTokens(caminhoDaPasta(a, pasta.id), contexto);
  return (
    <div className="cfg-atr-pasta-bloco" data-pasta={pasta.id}>
      <div className="cfg-atr-pasta-topo">
        <b>{pasta.nome}</b>
        <span>{pasta.de}</span>
      </div>
      {caminho ? (
        <div className="cda-caminho cfg-atr-caminho">
          <code className="cda-texto">{caminho}</code>
          <BotaoDeCopiar texto={caminho} rotulo="Copiar" descricao={`Copiar o caminho ${pasta.id === 'projeto' ? 'do projeto' : 'de output'}`} />
        </div>
      ) : (
        <p className="cfg-nota">sem caminho no Teable</p>
      )}
      {campos.map((c) => (
        <CampoDaPasta key={c} nome={c} valor={a.campos[c] ?? ''} salvar={(v) => salvar(c, v)} contexto={contexto} referencias={referencias(c)} />
      ))}
    </div>
  );
}

/** As subpastas da saída da atração (#249), o padrão do card aberto: cada uma com o caminho inteiro (a pasta de saída +
    a subpasta, com os tokens pela atração e pela claquete de exemplo) e o copiar; para quem muda o Output, o editor
    (o mesmo do card, #254: `/NOME` e Enter), que grava a lista inteira, com o desfazer. */
function SubpastasDaFicha({ a, contexto, referencias, mudar }: { a: AtracaoCadastro; contexto: ContextoDosTokens; referencias: readonly string[]; mudar?: (l: SubpastaDaSaida[]) => void }) {
  const pastas = { ...pastasDaAtracao(a.caminhos), subpastas: a.subpastas ?? [] };
  const c = caminhosDoCard({ claquete: contexto.claquete ?? '', pastas, raizes: { saida: '', projeto: '' }, sistema: SISTEMA_DE_QUEM_VE, contexto });
  return (
    <div className="cfg-atr-pasta-bloco" data-pasta="subpastas">
      <div className="cfg-atr-pasta-topo">
        <b>Subpastas da saída</b>
        <span>embaixo do output; cada card pode ajustar</span>
      </div>
      {!c.subpastas.length && !mudar && <p className="cfg-nota">sem subpastas</p>}
      <SubpastasEditaveis subpastas={a.subpastas ?? []} mostradas={c.subpastas} gravar={mudar} referencias={referenciasSobABase(c.saida.texto, referencias)} contexto={contexto} />
    </div>
  );
}

/** Um campo de uma pasta (o servidor, a pasta…): o campo de caminho (#244: as pílulas dos tokens e o autocompletar);
    grava ao sair do campo ou no Enter. */
export function CampoDaPasta({ nome, valor, salvar, contexto, referencias }: { nome: string; valor: string; salvar: (v: string) => Promise<void>; contexto: ContextoDosTokens; referencias: string[] }) {
  const [texto, setTexto] = useState(valor);
  // #335: uma releitura das atrações no meio da digitação não atropela o que a pessoa escreve; o valor de fora só vale
  // com o campo parado (fora do foco); sem nada mudado à mão, sair do campo fica com o valor de fora, sem gravar
  const noFoco = useRef<string | null>(null);
  useEffect(() => {
    if (noFoco.current === null) setTexto(valor);
  }, [valor]);
  const gravar = () => {
    if (texto === noFoco.current) return setTexto(valor);
    if (texto.trim() !== valor.trim()) void salvar(texto);
  };
  return (
    <label className="campo-cad cfg-atr-campo" onFocus={() => (noFoco.current ??= texto)} onBlur={() => (noFoco.current = null)}>
      <span>{nome.replace(/_/g, ' ')}</span>
      <CampoDeCaminho rotulo={nome.replace(/_/g, ' ')} valor={texto} mudar={setTexto} gravar={gravar} referencias={referencias} contexto={contexto} />
    </label>
  );
}

/** A ficha da atração, no card aberto: o nome, as keys, a categoria, as pastas por área e o acervo; na página, com a
    importação do CSV (`comImportacao`). */
export function FichaDaAtracao({
  a,
  comOAcervo,
  dados,
  pode,
  celular,
  avisar,
  releitura,
  recarregar,
  carregarTotais,
  conflitos,
  remover,
  comImportacao,
  desfazerImportacao: desfazerAImportacao,
  retomarImportacao: retomarAImportacao,
}: {
  a: AtracaoCadastro;
  /** abre já no acervo ("Ver o acervo" do resultado da importação) */
  comOAcervo: boolean;
  dados: Cadastros;
  pode: Pode;
  celular: boolean;
  avisar: (t: string) => void;
  releitura: number;
  recarregar: () => Promise<void>;
  carregarTotais: () => Promise<void>;
  conflitos: ConflitoDeKey[];
  remover: () => void;
  /** a importação do CSV: só na página (a conferência toma o lugar dela); sem ela, a ficha não mostra a área de importar */
  comImportacao?: { importacao: Importacao | null; importar: (arquivo: File) => void };
  desfazerImportacao: (id: string) => Promise<void>;
  retomarImportacao: (id: string) => Promise<void>;
}) {
  const [nome, setNome] = useState(a.nome);
  useEffect(() => setNome(a.nome), [a.nome]);
  const [praca, setPraca] = useState<'RJ' | 'SP'>('RJ');
  const [indo, setIndo] = useState(false);
  const [verAcervo, setVerAcervo] = useState(comOAcervo);
  const [acervo, setAcervo] = useState<{ acervo: AcervoDaFicha | null; falha: string }>({ acervo: null, falha: '' });
  const [historico, setHistorico] = useState<ImportacaoNoHistorico[] | null>(null);
  const [regras, setRegras] = useState<RegraDaAtracao[] | null>(null);
  const { escondidos, desfazer, comDesfazer } = useDesfazerAdiado();
  // as subpastas da saída mudadas (#249) e a imagem trocada ou tirada (#514): na hora, com a caixinha que põe a de antes
  const [desfazerNaHora, setDesfazerNaHora] = useState<Desfazivel | null>(null);
  // a imagem da atração (#514): a nova vale na hora, e a releitura do cadastro a confirma
  const [imagem, setImagem] = useState(a.imagem ?? null);
  useEffect(() => setImagem(a.imagem ?? null), [a.imagem]);
  const fechar = useFecharCardAberto();
  useEffect(() => {
    let vivo = true;
    lerAcervoDaFicha(a.nome).then(
      (r) => vivo && setAcervo({ acervo: r, falha: '' }),
      (e: Error) => vivo && setAcervo({ acervo: null, falha: e.message || 'Não consegui ler o acervo.' }),
    );
    lerImportacoes(a.nome).then((r) => vivo && setHistorico(r.importacoes), () => vivo && setHistorico([]));
    if (poder('acervo')) lerRegrasDaAtracao(a.nome).then((r) => vivo && setRegras(r.regras), () => vivo && setRegras([]));
    return () => {
      vivo = false;
    };
  }, [a.nome, releitura]);

  const mudar = async (mudanca: Parameters<typeof mudarAtracao>[1], texto: string) => {
    setIndo(true);
    try {
      await mudarAtracao(a.id, mudanca);
      await recarregar();
      avisar(texto);
    } catch (e) {
      avisar(e instanceof Error ? e.message : 'Não consegui mudar a atração.');
      setNome(a.nome);
    }
    setIndo(false);
  };
  const novaKey = async (key: string) => {
    try {
      await darKey('atracoes', a.id, key);
      await recarregar();
      const n = await reconhecerNaFila(a.nome);
      if (n) avisar(`${plural(n, 'roteiro reconhecido', 'roteiros reconhecidos')} na fila.`);
      return true;
    } catch (e) {
      avisar(e instanceof Error ? e.message : 'Não consegui gravar a key.');
      return false;
    }
  };
  const tirarKey = (k: { id: string; key: string }) => () =>
    comDesfazer(`${a.id}:${k.id}`, <>Key <b className="mono">{k.key}</b> removida.</>, async () => {
      try {
        await removerCadastro('atracoes', a.id, k.id);
      } catch (e) {
        avisar(e instanceof Error ? e.message : 'Não consegui remover a key.');
      }
      await recarregar();
    });
  const trocarAcervo = async (qual: AcervoDaAtracao) => {
    try {
      await mudarAcervo(a.id, qual);
      await recarregar();
      avisar(`${a.nome}: acervo ${rotuloDoAcervo(qual)}.`);
    } catch (e) {
      avisar(e instanceof Error ? e.message : 'Não consegui trocar o acervo.');
    }
  };
  const camposDasPastas = dados.camposDasPastas ?? {};
  const meus = camposQuePodeMudar(camposDasPastas, pode.pastas);
  const gravarSubpastas = async (lista: SubpastaDaSaida[], antes: SubpastaDaSaida[] | null) => {
    try {
      await mudarSubpastasDaAtracao(a.id, lista);
      await recarregar();
      setDesfazerNaHora(antes ? { id: Date.now(), texto: <>Subpastas da saída de <b>{a.nome}</b> gravadas.</>, desfazer: () => void gravarSubpastas(antes, null), fechar: () => setDesfazerNaHora(null) } : null);
    } catch (e) {
      avisar(e instanceof Error ? e.message : 'Não consegui gravar as subpastas.');
    }
  };
  const outra = (keyId: string) => conflitos.find((c) => c.atracoes.some((x) => x.keyId === keyId))?.atracoes.filter((x) => x.id !== a.id).map((x) => x.nome) ?? [];
  const exemplo = `${a.keys[0]?.key ?? comoKey(a.nome)} ${hojeNaClaquete()}`;
  // os tokens dos caminhos (#244): a atração aberta e a claquete de exemplo; as referências do autocompletar são os
  // caminhos que o PROMeiro já conhece (os das atrações, a regra das bases e os projetos que o Padeiro registrou)
  const contexto: ContextoDosTokens = { atracao: a.nome, tipo: a.categoria, claquete: exemplo, praca };
  const conhecidos = [...dados.atracoes.flatMap((x) => Object.values(x.caminhos ?? {})), ...(dados.pastasDoPadeiro ?? []), REGRA_DAS_BASES];

  if (verAcervo)
    return (
      <div className="cfg-ficha-atracao">
        <header className="cfg-ficha-topo">
          <div>
            <p className="cfg-ficha-sobre">atração · acervo</p>
            <h2 id="cfg-ficha-atracao-titulo">{a.nome}</h2>
          </div>
          <FecharOCardAberto />
        </header>
        <ListaDoAcervo nome={a.nome} acervo={acervo.acervo} voltar={() => setVerAcervo(false)} />
      </div>
    );

  return (
    <div className="cfg-ficha-atracao">
      <header className="cfg-ficha-topo">
        <div>
          <p className="cfg-ficha-sobre">atração{a.categoria ? ` · ${a.categoria}` : ''}</p>
          <h2 id="cfg-ficha-atracao-titulo">{a.nome}</h2>
        </div>
        <FecharOCardAberto />
      </header>

      <ImagemDaAtracao
        id={a.id}
        nome={a.nome}
        imagem={imagem}
        podeMudar={pode.mudar}
        avisar={avisar}
        mudou={(nova) => {
          setImagem(nova);
          void recarregar();
        }}
        oferecer={(texto, desfazerAImagem) => setDesfazerNaHora({ id: Date.now(), texto, desfazer: () => (setDesfazerNaHora(null), desfazerAImagem()), fechar: () => setDesfazerNaHora(null) })}
      />

      <label className="campo-cad">
        <span>Nome</span>
        <input className="entrada-cad" value={nome} disabled={!pode.mudar || indo} onChange={(e) => setNome(e.target.value)} onBlur={() => nome.trim() && nome.trim() !== a.nome && void mudar({ nome }, `Agora é ${nome.trim()}.`)} onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()} />
      </label>

      <div className="campo-cad">
        <span>
          Keys <small>· como a claquete começa</small>
        </span>
        <div className="keys-ficha">
          <Vagas eixo="x" itens={a.keys.filter((k) => !escondidos.includes(`${a.id}:${k.id}`))} chave={(k) => k.id}>
            {(k) => {
              const tambem = outra(k.id);
              return (
                <span className={tambem.length ? 'em-conflito' : undefined}>
                  <ChipKey k={tambem.length ? { ...k, key: `${k.key} · também em ${tambem.join(', ')}` } : k} recem={false} remover={pode.apagar ? tirarKey(k) : undefined} />
                </span>
              );
            }}
          </Vagas>
          {pode.mudar && <NovaKey salvar={novaKey} />}
        </div>
      </div>

      {!!dados.categorias.length && (
        <div className="campo-cad">
          <span>Categoria</span>
          <EscolhaDaCategoria categorias={dados.categorias} valor={a.categoria} desligado={!pode.mudar || indo} mudar={(c) => void mudar({ categoria: c }, c ? `${a.nome}: ${c}.` : `${a.nome} ficou sem categoria.`)} />
          {!a.categoria && <small className="cfg-atr-falta">sem categoria, a base da edição não tem pasta</small>}
        </div>
      )}

      <div className="campo-cad cfg-atr-pastas-ficha">
        <span>
          Pastas por área <small>· cada área muda só a sua</small>
        </span>
        {PASTAS.map((p) => (
          <PastaDaFicha
            key={p.id}
            pasta={p}
            a={a}
            campos={(camposDasPastas[p.id] ?? []).filter((c) => meus.includes(c))}
            salvar={(campo, valor) => mudar({ campos: { [campo]: valor } }, `${a.nome}: ${campo.replace(/_/g, ' ')} gravado.`)}
            contexto={contexto}
            referencias={(campo) => referenciasDoCampo({ formula: Object.entries(dados.formulas ?? {}).find(([f]) => areaDaPasta(f) === p.id)?.[1] ?? '', campo, caminhos: conhecidos, valores: dados.atracoes.filter((x) => x.id !== a.id).map((x) => x.campos[campo] ?? '') })}
          />
        ))}
        <SubpastasDaFicha a={a} contexto={contexto} referencias={conhecidos} mudar={pode.pastas.includes('output') ? (l) => void gravarSubpastas(l, a.subpastas ?? []) : undefined} />
        <div className="cfg-atr-pasta-bloco" data-pasta="edicao">
          <div className="cfg-atr-pasta-topo">
            <b>Edição · as bases</b>
            <span>da edição; o design acessa</span>
          </div>
          <BasesDaEdicao praca={praca} atracao={a.nome} categoria={a.categoria} claquete={exemplo} trocarPraca={setPraca} exemplo />
          <p className="cfg-nota">
            A regra: <CaminhoEmPilulas padrao={REGRA_DAS_BASES} />. Os tokens são os mesmos do Padeiro. O PROMeiro mostra o caminho para copiar, na Pauta e no card da Produção; não cria pastas. As antigas ficam como estão.
          </p>
        </div>
      </div>

      <div className="campo-cad">
        <span>Acervo</span>
        <EscolhaDoAcervo valor={a.acervo} mudar={(q) => q !== a.acervo && void trocarAcervo(q)} desligado={!pode.mudar} />
        <small>{ACERVOS.find((x) => x.valor === a.acervo)?.dica}</small>
      </div>
      {/* no celular, só consulta: o acervo com a busca "tem essa arte?" e "Importar CSV é no computador" */}
      {celular ? (
        <FichaNoCelular nome={a.nome} acervo={acervo.acervo} falha={acervo.falha} />
      ) : (
        <SecaoAcervo acervo={acervo.acervo} falha={acervo.falha} ver={() => setVerAcervo(true)} />
      )}
      {!celular && comImportacao && acervo.acervo?.ligado && acervo.acervo.acervo === 'proprio' && <AreaDeImportar pode={pode.apagar} lendo={!!comImportacao.importacao?.lendo} falha={comImportacao.importacao?.falha ?? ''} abrir={comImportacao.importar} />}
      {!celular && historico && <HistoricoDasImportacoes importacoes={historico} desfazer={desfazerAImportacao} retomar={retomarAImportacao} />}
      {pode.acervo && regras && (
        <RegrasDaAtracaoNaFicha
          regras={regras}
          apagar={async (id) => {
            try {
              await apagarRegraDaAtracao(id);
            } catch (e) {
              avisar(e instanceof Error ? e.message : 'Não consegui apagar a regra.');
            }
            setRegras((await lerRegrasDaAtracao(a.nome).catch(() => ({ regras: [] }))).regras);
          }}
        />
      )}
      {(pode.acervo || pode.apagar) && (
        <div className="rodape-ficha">
          {pode.acervo && a.acervo === 'proprio' && (
            <NovoPacote
              nome={a.nome}
              avisar={avisar}
              depois={() => {
                void carregarTotais();
                void lerAcervoDaFicha(a.nome).then((r) => setAcervo({ acervo: r, falha: '' }), () => {});
              }}
            />
          )}
          <span className="espaco" />
          {pode.apagar && (
            <button type="button" className="botao-texto perigo" onClick={() => (fechar(), remover())}>
              Remover a atração
            </button>
          )}
        </div>
      )}
      <CaixinhaDoDesfazer caixinha={desfazerNaHora ?? desfazer} />
    </div>
  );
}

/** A atração nova, no card aberto: o nome, as keys, a categoria, o acervo e os campos das pastas da área. */
function NovaAtracao({ dados, comeco, pastas, avisar, criada }: { dados: Cadastros; comeco: { nome: string; keys: string[]; claquete?: string }; pastas: PastaDaArea[]; avisar: (t: string) => void; criada: (id: string, nome: string, keys: string[]) => Promise<void> }) {
  const [atr, setAtr] = useState({ nome: comeco.nome, keys: comeco.keys, categoria: '', acervo: 'proprio' as AcervoDaAtracao, campos: {} as Record<string, string> });
  const [salvando, setSalvando] = useState(false);
  // o nome que a pessoa confirmou ser de outra atração, depois do aviso de que parece uma que já existe (#118)
  const [outra, setOutra] = useState('');
  const meus = camposQuePodeMudar(dados.camposDasPastas ?? {}, pastas);
  const pronto = !!atr.nome.trim() && atr.keys.length > 0 && dados.ligado;
  const salvar = async () => {
    if (!pronto || salvando) return;
    setSalvando(true);
    try {
      const r = await cadastrar<{ id: string; nome: string }>('atracoes', { ...atr, campos: Object.fromEntries(Object.entries(atr.campos).filter(([c]) => meus.includes(c))), ...(outra && outra === atr.nome ? { outra: true } : {}) });
      avisar(`${r.nome} cadastrada.`);
      await criada(r.id, r.nome, atr.keys.map(comoKey));
    } catch (e) {
      if ((e as { status?: number }).status === 409 && e instanceof Error && e.message.includes(' parece ')) setOutra(atr.nome);
      avisar(e instanceof Error ? e.message : 'Não consegui cadastrar.');
    }
    setSalvando(false);
  };
  return (
    <form
      className="cfg-ficha-atracao"
      onSubmit={(e) => {
        e.preventDefault();
        void salvar();
      }}
    >
      <header className="cfg-ficha-topo">
        <div>
          <p className="cfg-ficha-sobre">atração nova</p>
          <h2 id="cfg-ficha-atracao-titulo">{atr.nome.trim() || 'Nova atração'}</h2>
        </div>
        <FecharOCardAberto />
      </header>
      {comeco.claquete && (
        <p className="dica">
          Veio de <b>{comeco.claquete}</b>, que ninguém reconheceu.
        </p>
      )}
      <label className="campo-cad">
        <span>Nome</span>
        <input className="entrada-cad" value={atr.nome} onChange={(e) => setAtr({ ...atr, nome: e.target.value })} placeholder="Como a atração se chama" autoFocus />
      </label>
      <div className="campo-cad">
        <span>
          Keys <small>· como a claquete começa</small>
        </span>
        <Chips itens={atr.keys} mudar={(keys) => setAtr({ ...atr, keys })} rotulo="Keys" placeholder="Como começa a claquete" />
      </div>
      {!!dados.categorias.length && (
        <div className="campo-cad">
          <span>Categoria</span>
          <EscolhaDaCategoria categorias={dados.categorias} valor={atr.categoria} mudar={(categoria) => setAtr({ ...atr, categoria })} />
        </div>
      )}
      <div className="campo-cad">
        <span>Acervo</span>
        <EscolhaDoAcervo valor={atr.acervo} mudar={(acervo) => setAtr({ ...atr, acervo })} />
        <small>{ACERVOS.find((x) => x.valor === atr.acervo)?.dica}</small>
      </div>
      {dados.camposCaminho
        .filter((c) => meus.includes(c.nome))
        .map((c) => (
          <label key={c.nome} className="campo-cad">
            <span>{c.nome.replace(/_/g, ' ')}</span>
            {c.opcoes?.length ? (
              <div className="cats">
                {c.opcoes.map((o) => (
                  <button key={o} type="button" aria-pressed={atr.campos[c.nome] === o} onClick={() => setAtr({ ...atr, campos: { ...atr.campos, [c.nome]: atr.campos[c.nome] === o ? '' : o } })}>
                    {o}
                  </button>
                ))}
              </div>
            ) : (
              <CampoDeCaminho
                rotulo={c.nome.replace(/_/g, ' ')}
                valor={atr.campos[c.nome] ?? ''}
                mudar={(v) => setAtr({ ...atr, campos: { ...atr.campos, [c.nome]: v } })}
                contexto={{ atracao: atr.nome, tipo: atr.categoria }}
                referencias={referenciasDoCampo({ formula: Object.values(dados.formulas ?? {}).find((f) => f.includes(`{${c.nome}}`)) ?? '', campo: c.nome, caminhos: [...dados.atracoes.flatMap((x) => Object.values(x.caminhos ?? {})), ...(dados.pastasDoPadeiro ?? [])], valores: dados.atracoes.map((x) => x.campos[c.nome] ?? '') })}
              />
            )}
          </label>
        ))}
      <p className="efeito">Cria a atração e as keys no Teable. Os roteiros da fila que começam com essas keys são reconhecidos na hora.</p>
      <div className="acoes">
        <button className="botao primario" disabled={!pronto || salvando}>
          <Icone nome="mais" tam={15} traco={2.2} /> {salvando ? 'Cadastrando…' : 'Cadastrar'}
        </button>
      </div>
    </form>
  );
}
