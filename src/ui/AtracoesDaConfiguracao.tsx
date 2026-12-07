import { useCallback, useEffect, useRef, useState } from 'react';
import {
  mudarSubpastasDaAtracao,
  apagarRegraDaAtracao,
  cadastrar,
  darKey,
  desfazerImportacao,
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
import { BuscaDaTela, useBuscaDaTela } from './BuscaDaTela';
import { BasesDaEdicao, BotaoDeCopiar, SISTEMA_DE_QUEM_VE, SubpastasEditaveis } from './CaminhosDaArte';
import { caminhosDoCard, pastasDaAtracao, referenciasSobABase, type SubpastaDaSaida } from '../modelo/caminhosDoCard';
import { CaminhoEmPilulas, CampoDeCaminho } from './CampoDeCaminho';
import { REGRA_DAS_BASES } from '../modelo/basesDaEdicao';
import { preencherTokens, type ContextoDosTokens } from '../modelo/tokensDoCaminho';
import { referenciasDoCampo } from '../modelo/sugestoesDoCaminho';
import { CardAberto, FecharOCardAberto, useFecharCardAberto } from './CardAberto';
import type { ResumoDaPagina } from './ColunaDaConfiguracao';
import { CaixinhaDoDesfazer, useDesfazerAdiado, type Desfazivel } from './desfazer';
import { FichaNoCelular, ListaDoAcervo, SecaoAcervo } from './FichaDaAtracao';
import { Icone } from './icones';
import { ImagemDaAtracao } from './ImagemDaAtracao';
import { AreaDeImportar, ConferenciaDaImportacao, HistoricoDasImportacoes, RegrasDaAtracaoNaFicha, ResultadoDaImportacaoNaTela } from './ImportarAcervo';
import { BolinhaDeEstado, BotaoDeIncluir, NadaNaBusca, Vazio } from './pecas';
import { CabecaDaPagina, casaComABusca, plural } from './pecasDaConfiguracao';
import { keysDaAtracao } from '../modelo/vocabularios';
import { ACERVOS, ChipKey, Chips, EscolhaDaCategoria, EscolhaDoAcervo, LinhaSemCadastro, MenuLigar, NovaKey, NovoPacote, comoKey, nomeDaAtracaoNova, rotuloDoAcervo, type AtracaoNova } from './pecasDosCadastros';
import { Vagas } from './vagas';
import './configuracao.css';

/* A página Atrações da Configuração (#220), comum a redação, design e edição (quem tem "cadastrar"): a linha do que
   pede atenção (a key em duas atrações, as atrações sem categoria, as claquetes sem atração), o aviso de cada conflito
   de key com o "fica com…", as claquetes sem atração (recolhidas), os filtros por categoria e a tabela agrupada pela
   categoria, com as keys, o acervo e as pastas (proj, out, edit). A linha abre a ficha no card aberto: o nome, as keys,
   a categoria, as pastas por área (cada área muda só a sua: o Projeto é do design, o Output do design e da edição, e a
   base da edição sai da regra EDIT RJ / CATEGORIA / ATRAÇÃO / CLAQUETE), o acervo (a importação e o novo pacote). O
   PROMeiro grava no Teable só nos campos da atração e nas keys dela; as keys e os apelidos das pessoas ficam no Teable.
   No celular, só consulta. */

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

/** A linha de resumo da página e a bolinha da coluna: os conflitos de key pedem atenção; o resto só conta. */
export function resumoDasAtracoes(a: EstadoDasAtracoes): ResumoDaPagina {
  if (a.falha) return { n: 0, cor: 'falta', destaque: 'não consegui ler as atrações', partes: [] };
  if (!a.dados) return { n: 0, cor: 'ok', destaque: '', partes: ['lendo…'] };
  const conflitos = a.dados.conflitos ?? conflitosDasKeys(a.dados.atracoes);
  const semCategoria = a.dados.atracoes.filter((x) => !x.categoria.trim()).length;
  const semAtracao = a.sem?.length ?? 0;
  return {
    n: conflitos.length,
    cor: conflitos.length ? 'tem' : 'ok',
    destaque: conflitos.length ? plural(conflitos.length, 'key em duas atrações', 'keys em mais de uma atração') : '',
    partes: [semCategoria ? plural(semCategoria, 'atração sem categoria', 'atrações sem categoria') : '', semAtracao ? plural(semAtracao, 'claquete sem atração', 'claquetes sem atração') : '', plural(a.dados.atracoes.length, 'atração', 'atrações')].filter(Boolean),
  };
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
        <span key={p.nome} className={`cfg-atr-pasta${p.ok ? '' : ' falta'}`} title={`${p.dica}: ${p.ok ? 'tem' : 'falta'}`}>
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
export const podeNasAtracoes = (dados: Cadastros | null, celular: boolean): Pode => ({ mudar: !celular && poder('cadastrar'), apagar: !celular && !!dados?.podeApagar, acervo: !celular && poder('acervo'), pastas: celular ? [] : (dados?.minhasPastas ?? []) });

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

export function PaginaDasAtracoes({ a, resumo, celular, avisar, inicio }: { a: EstadoDasAtracoes; resumo: ResumoDaPagina; celular: boolean; avisar: (t: string) => void; inicio?: Partial<AtracaoNova> & { claquete?: string } }) {
  const [busca, setBusca] = useBuscaDaTela();
  const [filtro, setFiltro] = useState<string | null>(null);
  const [semAberto, setSemAberto] = useState(false);
  // a key sem atração aberta no card, no contexto (#232), e a linha de onde ele cresce
  const [keyAberta, setKeyAberta] = useState<{ key: string; origem: HTMLElement | null } | null>(null);
  const [recem, setRecem] = useState<string[]>([]);
  const { escondidos, desfazer, comDesfazer } = useDesfazerAdiado();
  const { dados, sem } = a;
  const pode = podeNasAtracoes(dados, celular);

  // a ficha aberta no card (o id da atração; 'nova' é a atração nova), e a linha de onde ela cresce
  const [ficha, setFicha] = useState<{ id: string; origem: HTMLElement | null; acervo?: boolean } | null>(null);
  const [nova, setNova] = useState<{ nome: string; keys: string[]; claquete?: string } | null>(null);
  // a atração nova que veio do "+ Nova atração" do balão da fila (o nome e a key, ou a claquete)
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

  // a importação do acervo (vinda da ficha): a conferência e o resultado tomam o lugar da página
  const [importacao, setImportacao] = useState<Importacao | null>(null);
  const importacaoAgora = useRef(importacao);
  importacaoAgora.current = importacao;
  const [caixinha, setCaixinha] = useState<{ id: string; atracao: string; novas: number } | null>(null);
  // a ficha relê o acervo, o histórico e as regras quando a importação muda
  const [releitura, setReleitura] = useState(0);

  const conflitos = (dados?.conflitos ?? []).filter((c) => !escondidos.includes(`conflito:${c.key}`));
  const atracoes = (dados?.atracoes ?? []).filter((x) => !escondidos.includes(x.id));
  const naBusca = atracoes.filter((x) => casaComABusca(busca, x.nome, x.categoria, ...x.keys.map((k) => k.key)));
  const grupos = gruposPorCategoria(naBusca, dados?.categorias ?? [], filtro);
  const contagens = contagemPorCategoria(atracoes, dados?.categorias ?? []);
  const keysEmConflito = new Set(conflitos.map((c) => c.key));
  const semVisiveis = (sem ?? []).filter((k) => !escondidos.includes(`sem:${k.key}`) && casaComABusca(busca, k.key, ...k.exemplos));
  const nomes = atracoes.map((x) => x.nome).sort((x, y) => x.localeCompare(y, 'pt-BR'));

  const ficar = (c: ConflitoDeKey) => (alvo: { id: string; nome: string }) =>
    comDesfazer(`conflito:${c.key}`, <><b>{c.key}</b> fica só com {alvo.nome}.</>, async () => {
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
    comDesfazer(`sem:${key}`, <><b>{key}</b> agora é de {x.nome}.</>, async () => {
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
    comDesfazer(`sem:${key}`, <><b>{key}</b> ignorada.</>, async () => {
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
      // a conferência toma o lugar da página: a ficha fecha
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

  return (
    <>
      <CabecaDaPagina titulo="Atrações" quem="quem tem cadastrar" resumo={resumo} celular={celular} />
      <BuscaDaTela valor={busca} mudar={setBusca} ativa dica="Buscar atração, key ou categoria" rotulo="Buscar nas Atrações" />
      {a.falha && <p className="cfg-falha">{a.falha}</p>}
      {dados && !dados.ligado && <p className="cfg-falha">As atrações vêm do Teable, e este servidor ainda não está ligado a ele (TEABLE_URL, TEABLE_TOKEN e as tabelas).</p>}
      {!dados && !a.falha && <p className="cfg-lendo">Lendo…</p>}

      {emImportacao ? (
        <section className="cfg-secao cfg-atr-importar" aria-label="Importar acervo">
          <p className="trilha-cad">
            <button type="button" className="botao-texto" onClick={() => setImportacao(null)}>
              Atrações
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
        dados && (
          <>
            {/* a key em duas atrações: um aviso por conflito, no topo */}
            <Vagas itens={busca ? [] : conflitos} chave={(c) => c.key}>
              {(c) => <AvisoDoConflito c={c} ficar={pode.mudar ? ficar(c) : undefined} />}
            </Vagas>

            {/* as claquetes que nenhuma atração reconhece, recolhidas */}
            {!!semVisiveis.length && (
              <section className="cfg-secao cfg-atr-sem" aria-labelledby="cfg-atr-sem">
                <button type="button" id="cfg-atr-sem" className="cfg-atr-sem-topo" aria-expanded={semAberto} onClick={() => setSemAberto((x) => !x)}>
                  <BolinhaDeEstado estado="falta" />
                  <b>{plural(semVisiveis.length, 'key de claquete sem atração', 'keys de claquete sem atração')}</b>
                  <span>ligar a uma atração, criar uma nova ou ignorar</span>
                  <Icone nome="baixo" tam={13} style={{ transform: semAberto ? 'rotate(180deg)' : undefined }} />
                </button>
                {semAberto && (
                  <div className="cfg-atr-sem-lista">
                    <Vagas itens={semVisiveis} chave={(k) => k.key}>
                      {(k) => (
                        <LinhaSemCadastro k={k} abrir={(origem) => setKeyAberta({ key: k.key, origem })} ligar={(n) => ligarKey(k.key, n)} ignorar={() => ignorar(k.key)} />
                      )}
                    </Vagas>
                  </div>
                )}
              </section>
            )}

            <div className="cfg-lista-topo">
              <h3 className="cfg-grupo">comuns a redação, design e edição</h3>
              {pode.mudar && (
                <BotaoDeIncluir className="cfg-mais-pessoa" onClick={(e) => abrirNova(e.currentTarget)}>
                  + Nova atração
                </BotaoDeIncluir>
              )}
            </div>
            <div className="cfg-filtros" role="group" aria-label="Filtrar por categoria">
              <button type="button" className="cfg-filtro" aria-pressed={!filtro} onClick={() => setFiltro(null)}>
                Todas<b>{atracoes.length}</b>
              </button>
              {contagens.map((c) => (
                <button key={c.categoria} type="button" className={`cfg-filtro${c.categoria === SEM_CATEGORIA ? ' sem' : ''}`} aria-pressed={filtro === c.categoria} onClick={() => setFiltro((f) => (f === c.categoria ? null : c.categoria))}>
                  {c.categoria}
                  <b>{c.n}</b>
                </button>
              ))}
            </div>

            <div className="cfg-tabela-atracoes" role="table" aria-label="As atrações">
              <div className="cfg-ta-cabeca" role="row">
                <span role="columnheader">Atração</span>
                <span role="columnheader" className="c-keys">Keys</span>
                <span role="columnheader" className="c-acervo">Acervo</span>
                <span role="columnheader" className="c-pastas">Pastas</span>
              </div>
              {grupos.map((g) => (
                <div key={g.categoria} role="rowgroup" className="cfg-ta-grupo" data-categoria={g.categoria}>
                  <div className="cfg-ta-titulo" role="row">
                    <span role="cell">
                      {g.categoria} <b>{g.atracoes.length}</b>
                    </span>
                  </div>
                  <Vagas itens={g.atracoes} chave={(x) => x.id}>
                    {(x) => {
                      const n = a.noAcervo?.get(nomeComparavel(x.nome));
                      return (
                        <div
                          className={`cfg-ta-linha${recem.includes(x.id) ? ' chegou' : ''}${ficha?.id === x.id ? ' aberta' : ''}`}
                          role="row"
                          data-atracao={x.nome}
                          tabIndex={0}
                          onClick={(e) => setFicha({ id: x.id, origem: e.currentTarget })}
                          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setFicha({ id: x.id, origem: e.currentTarget }))}
                        >
                          <span role="cell" className="c-nome">
                            <b>{x.nome}</b>
                          </span>
                          <span role="cell" className="c-keys">
                            {x.keys.map((k) => (
                              <span key={k.id} className={`key${keysEmConflito.has(keyComparavel(k.key)) ? ' em-conflito' : ''}`} title={keysEmConflito.has(keyComparavel(k.key)) ? 'em mais de uma atração' : undefined}>
                                {k.key}
                              </span>
                            ))}
                          </span>
                          <span role="cell" className="c-acervo">
                            {x.acervo === 'proprio' ? (n != null ? plural(n, 'arte', 'artes') : 'acervo próprio') : x.acervo === 'sem' ? 'sem acervo' : `acervo ${rotuloDoAcervo(x.acervo)}`}
                          </span>
                          <span role="cell" className="c-pastas">
                            <PastasNaLinha a={x} />
                            <Icone nome="direita" tam={14} />
                          </span>
                        </div>
                      );
                    }}
                  </Vagas>
                </div>
              ))}
              {!grupos.length && (busca.trim() ? <NadaNaBusca termo={busca} onde="nas atrações" /> : <Vazio pequeno>nenhuma atração</Vazio>)}
            </div>
          </>
        )
      )}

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
                importacao={importacao?.atracao === atracaoAberta.nome ? importacao : null}
                importar={(arquivo) => void preverOCsv(atracaoAberta.nome, arquivo.name, () => arquivo.text())}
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
              abrirNova(null, { nome: nomeDaAtracaoNova(b, k.key, k.exemplos, nomes), keys: [comoKey(k.key)] });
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
          {k.exemplos.map((e) => (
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

/** A ficha da atração, no card aberto: o nome, as keys, a categoria, as pastas por área e o acervo. */
function FichaDaAtracao({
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
  importacao,
  importar,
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
  importacao?: Importacao | null;
  importar?: (arquivo: File) => void;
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
    comDesfazer(`${a.id}:${k.id}`, <>Key <b>{k.key}</b> removida.</>, async () => {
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
      {!celular && importar && acervo.acervo?.ligado && acervo.acervo.acervo === 'proprio' && <AreaDeImportar pode={pode.apagar} lendo={!!importacao?.lendo} falha={importacao?.falha ?? ''} abrir={importar} />}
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

/** A ficha da atração aberta fora da página (#510: o banco de atrações da Fila): a mesma ficha, no card aberto que
    cresce de onde a pessoa clicou, com as mesmas permissões (`podeNasAtracoes`); remover tem o desfazer, e o histórico
    das importações desfaz e retoma. Importar um CSV fica na Configuração › Atrações, onde a conferência toma a página. */
export function FichaDaAtracaoNoCard({ a, id, origem, celular, avisar, fechar, comDesfazer }: { a: EstadoDasAtracoes; id: string; origem: HTMLElement | null; celular: boolean; avisar: (t: string) => void; fechar: () => void; comDesfazer: ReturnType<typeof useDesfazerAdiado>['comDesfazer'] }) {
  const [releitura, setReleitura] = useState(0);
  const { dados } = a;
  const x = dados?.atracoes.find((y) => y.id === id) ?? null;
  if (!dados || !x) return null;
  const depois = () => {
    setReleitura((n) => n + 1);
    void a.carregarTotais();
  };
  return (
    <CardAberto origem={origem} titulo="cfg-ficha-atracao-titulo" fechar={fechar}>
      <FichaDaAtracao
        key={x.id}
        a={x}
        comOAcervo={false}
        dados={dados}
        pode={podeNasAtracoes(dados, celular)}
        celular={celular}
        avisar={avisar}
        releitura={releitura}
        recarregar={() => a.carregar(true)}
        carregarTotais={a.carregarTotais}
        conflitos={dados.conflitos ?? conflitosDasKeys(dados.atracoes)}
        remover={() => {
          fechar();
          removerComDesfazer(a, x, comDesfazer, avisar);
        }}
        desfazerImportacao={async (imp) => {
          try {
            avisar(avisoDaImportacaoDesfeita(x.nome, await desfazerImportacao(imp)));
          } catch (e) {
            avisar(e instanceof Error ? e.message : 'Não consegui desfazer a importação.');
          }
          depois();
        }}
        retomarImportacao={async (imp) => {
          await retomarComAviso(imp, x.nome, avisar);
          depois();
        }}
      />
    </CardAberto>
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
