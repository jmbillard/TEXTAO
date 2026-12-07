import { useEffect, useState } from 'react';
import { gravarRegraDosCaminhosDosFilmes, lerEspelhoDosFilmes, lerRegraDosCaminhosDosFilmes, ligarEspelhoDosFilmes, type EspelhoDosFilmes } from '../dados/armazenamento';
import { CAMPOS_DO_ESPELHO, textoDoProblemaDoEspelho, type CampoDoEspelho } from '../modelo/espelhoDosFilmes';
import { CampoDoCadastro } from './AgendaDeFilmes';
import { caminhosAutomaticos, type RegraDosCaminhosDosFilmes } from '../modelo/caminhosDoFilme';
import { CampoDaPasta } from './AtracoesDaConfiguracao';
import { BotaoDeCopiar } from './CaminhosDaArte';
import { PosteresDaPrevia } from './PosteresDaPrevia';
import { temConector, type SecaoFilmes } from '../dados/armazenamento';
import { type Ligacao, type QuadroLido } from '../modelo/ligarPeloNome';
import { CHAVE_DA_ETIQUETA, CHAVE_DA_LISTA, ESPERA_PADRAO_MS, PAUSA_PADRAO_MS, duracao, etiquetasQueLigam, semEtiquetaPropria, type EstadoDosFilmes, type LigacoesDosFilmes, type NumeroDosFilmes } from '../modelo/ligarOsFilmes';
import { type Praca } from '../modelo/pracas';
import { BalaoDeEscolha } from './BalaoDeEscolha';
import { BolinhaDeEstado } from './pecas';
import { BuscaDaTela, useBuscaDaTela } from './BuscaDaTela';
import { NadaNaBusca } from './pecas';
import { CabecaDaPagina, CartaoDeExcecao, ListaDeExcecoes, COMO_FOI, COR_DA_OPCAO, LinhaForaDoAr, TopoDaSecao, casaComABusca, comForaDoAr, plural } from './pecasDaConfiguracao';
import type { ResumoDaPagina } from './ColunaDaConfiguracao';
import type { EstadoDaConfiguracao } from './estadoDaConfiguracao';
import './configuracao.css';

/* A página Filmes da Configuração (#218; a seção de antes, #75): para onde vai o card de filme, a etiqueta de cada
   sessão e a leitura da prévia. */

/** O que se escolhe à mão nos filmes: a lista, a etiqueta de todos ou a de uma sessão (pela chave). */
export interface EscolhaNosFilmes {
  chave: string;
  ancora: DOMRect;
}

interface PropsDosFilmes {
  secao: SecaoFilmes;
  rascunho: LigacoesDosFilmes;
  estado: EstadoDosFilmes | null;
  /** as praças do rascunho (a nova junto): a praça dos cards é uma delas */
  pracas: Praca[];
  quadro: QuadroLido | null;
  podeMudar: boolean;
  escolher: (e: EscolhaNosFilmes) => void;
  desfazer: (chaves: string[]) => void;
  mudar: (m: Partial<LigacoesDosFilmes>) => void;
}

const AJUDA_DOS_FILMES =
  'Para onde vai o card de filme que a aba Filmes cria: a praça dele (uma das praças), a lista com FILME no nome, a etiqueta FILME em todos e a etiqueta com o nome da sessão (Sessão Pipoca → SESSÃO PIPOCA). As sessões vêm do cadastro de atrações (acervo do filme, mais a Sessão da Tarde). Ligadas pelo nome.';

function textoDaExcecaoNosFilmes(l: Ligacao, estado: EstadoDosFilmes, quadro: QuadroLido | null): { titulo: string; detalhe: string } {
  const nome = l.nome ? `"${l.nome}"` : '';
  const doDobro = () =>
    l.candidatos
      .map((id) => `"${(l.chave === CHAVE_DA_LISTA ? quadro?.listas.find((x) => x.id === id)?.nome : quadro?.etiquetas?.find((x) => x.id === id)?.nome) ?? id}"`)
      .join(' e ') + '. Qual vale?';
  if (l.chave === CHAVE_DA_LISTA) {
    if (l.problema === 'dobro') return { titulo: 'Duas listas com FILME no nome', detalhe: doDobro() };
    if (l.problema === 'nenhum') return { titulo: 'Sem a lista dos cards de filme', detalhe: 'nenhuma lista com FILME no nome: o Enviar da aba Filmes some' };
    if (l.problema === 'sumiu') return { titulo: 'A lista dos cards de filme sumiu', detalhe: 'não está mais no quadro' };
    if (l.problema === 'arquivada') return { titulo: 'A lista dos cards de filme está arquivada', detalhe: `${nome} está arquivada no Trello` };
    return { titulo: `Lista dos cards: ${nome}`, detalhe: 'ligada à mão' };
  }
  if (l.chave === CHAVE_DA_ETIQUETA) {
    if (l.problema === 'dobro') return { titulo: 'Duas etiquetas "FILME"', detalhe: doDobro() };
    if (l.problema === 'nenhum') return { titulo: 'Sem a etiqueta FILME', detalhe: 'não achei pelo nome: o card de filme vai sem ela' };
    if (l.problema === 'sumiu') return { titulo: 'A etiqueta de todos sumiu', detalhe: 'não está mais no quadro' };
    return { titulo: `Etiqueta de todos: ${nome}`, detalhe: 'ligada à mão' };
  }
  const sessao = estado.sessoes.find((x) => x.chave === l.chave)?.sessao ?? '';
  if (l.problema === 'dobro') return { titulo: `${sessao}: duas etiquetas`, detalhe: doDobro() };
  if (l.problema === 'nenhum') return { titulo: `${sessao}: sem etiqueta`, detalhe: `nenhuma etiqueta "${sessao}" no quadro: o card sai só com a de todos` };
  if (l.problema === 'sumiu') return { titulo: `${sessao}: a etiqueta sumiu`, detalhe: 'não está mais no quadro' };
  return { titulo: `${sessao}: ${nome}`, detalhe: 'ligada à mão' };
}

/** Uma linha de "Para onde vai o card": a bolinha, o que é, o nome e como foi ligado, e o "trocar". */
function LinhaDaLigacao({ rotulo, l, podeMudar, escolher }: { rotulo: string; l: Ligacao; podeMudar: boolean; escolher: (e: EscolhaNosFilmes) => void }) {
  return (
    <div className="cfg-lig" data-chave={l.chave}>
      <BolinhaDeEstado estado={l.problema ? 'falta' : 'ok'} />
      <span className="cfg-lig-texto">
        <b>{rotulo}</b>
        <small>
          <code>{l.nome || '—'}</code> · {l.problema ? COMO_FOI[l.problema] : l.como === 'mao' ? 'ligada à mão' : 'achada pelo nome'}
        </small>
      </span>
      {podeMudar && (
        <button type="button" className="botao-texto" onClick={(e) => escolher({ chave: l.chave, ancora: e.currentTarget.getBoundingClientRect() })}>
          trocar
        </button>
      )}
    </div>
  );
}

/** Para onde vai o card de filme: a praça (uma das praças), a lista e a etiqueta de todos, e o que pede você. */
export function SecaoDosFilmes(props: PropsDosFilmes) {
  const { secao, rascunho, estado, pracas, podeMudar, escolher, desfazer, mudar } = props;
  // as sessões ligadas à mão ficam na "Etiqueta de cada sessão", agrupadas; aqui, só os problemas delas
  const sessoes = new Set(estado?.sessoes.map((s) => s.chave));
  const ligacoes = estado?.excecoes.filter((l) => l.chave !== estado.praca.chave && (l.problema || !sessoes.has(l.chave))) ?? [];
  const temProblema = !!estado?.praca.problema || ligacoes.length > 0;
  return (
    <section className="cfg-secao" aria-labelledby="cfg-filmes" data-secao="filmes">
      <TopoDaSecao
        id="cfg-filmes"
        titulo="Para onde vai o card"
        ajuda={AJUDA_DOS_FILMES}
        cor={secao.erro || secao.foraDoAr ? 'falta' : estado?.excecoes.some((l) => l.problema) ? 'tem' : 'ok'}
        resumo={comForaDoAr(estado?.resumo ?? 'sem o quadro do Trello', secao.foraDoAr)}
        verTudo={null}
        alternarVerTudo={() => {}}
      />
      <div className="cfg-secao-corpo">
        {secao.foraDoAr && <LinhaForaDoAr f={secao.foraDoAr} />}
        {secao.erro && !secao.estado && <p className="cfg-falha">{secao.erro}</p>}
        <div className="cfg-filmes-praca">
          <span id="cfg-filmes-praca">Praça dos cards</span>
          <span className="cfg-editor-onde" role="radiogroup" aria-labelledby="cfg-filmes-praca">
            {pracas.map((p) => (
              <button key={p.sigla} type="button" role="radio" aria-checked={rascunho.praca === p.sigla} disabled={!podeMudar} onClick={() => mudar({ praca: p.sigla })}>
                {p.sigla}
              </button>
            ))}
          </span>
        </div>
        {estado && (
          <>
            <LinhaDaLigacao rotulo="Lista dos cards" l={estado.lista} podeMudar={podeMudar} escolher={escolher} />
            <LinhaDaLigacao rotulo="Etiqueta de todos" l={estado.etiqueta} podeMudar={podeMudar} escolher={escolher} />
          </>
        )}
        {estado && temProblema && (
          <ListaDeExcecoes>
            {estado.praca.problema && (
              <CartaoDeExcecao
                chave={estado.praca.chave}
                mao={false}
                dobro={false}
                titulo={estado.praca.problema === 'nenhum' ? 'Praça dos cards: nenhuma escolhida' : 'A praça dos cards não é uma das praças'}
                detalhe={podeMudar ? 'o card de filme vai sem a praça · escolha uma acima' : 'o card de filme vai sem a praça'}
              />
            )}
            {ligacoes.map((l) => {
              const t = textoDaExcecaoNosFilmes(l, estado, props.quadro);
              return (
                <CartaoDeExcecao
                  key={l.chave}
                  chave={l.chave}
                  mao={!l.problema}
                  dobro={l.problema === 'dobro'}
                  titulo={t.titulo}
                  detalhe={t.detalhe}
                  escolher={podeMudar ? (ancora) => escolher({ chave: l.chave, ancora }) : undefined}
                  desfazer={podeMudar ? () => desfazer([l.chave]) : undefined}
                />
              );
            })}
          </ListaDeExcecoes>
        )}
        {secao.avisoDasSessoes && <p className="cfg-nota">{secao.avisoDasSessoes}</p>}
      </div>
    </section>
  );
}

/** As sessões agrupadas pela etiqueta: um grupo por etiqueta ligada à mão ("IGNORAR ← 11 sessões") e um com as que o
    nome achou, cada uma com a etiqueta dela. As que pedem você ficam fora (estão em "Para onde vai o card"). */
export function gruposDasSessoes(sessoes: readonly (Ligacao & { sessao: string })[]): { chave: string; etiqueta: string; mao: boolean; sessoes: (Ligacao & { sessao: string })[] }[] {
  const grupos = new Map<string, { chave: string; etiqueta: string; mao: boolean; sessoes: (Ligacao & { sessao: string })[] }>();
  for (const s of sessoes) {
    if (s.problema) continue;
    const mao = s.como === 'mao';
    // #232: a sem etiqueta própria fica num grupo à parte, no fim, sem pedir nada
    const chave = mao ? `mao:${s.id}` : semEtiquetaPropria(s) ? 'sem' : 'nome';
    const g = grupos.get(chave) ?? { chave, etiqueta: mao ? s.nome : '', mao, sessoes: [] };
    g.sessoes.push(s);
    grupos.set(chave, g);
  }
  // as à mão primeiro, a maior antes; as do nome depois; as sem etiqueta própria no fim
  const peso = (g: { chave: string; mao: boolean }) => (g.mao ? 0 : g.chave === 'nome' ? 1 : 2);
  return [...grupos.values()].sort((a, b) => peso(a) - peso(b) || b.sessoes.length - a.sessoes.length);
}

function SecaoDasSessoes({ estado, podeMudar, escolher, desfazer, busca }: PropsDosFilmes & { estado: EstadoDosFilmes; busca: string }) {
  const grupos = gruposDasSessoes(estado.sessoes)
    .map((g) => ({ ...g, sessoes: g.sessoes.filter((s) => casaComABusca(busca, s.sessao, s.nome, g.etiqueta)) }))
    .filter((g) => g.sessoes.length);
  if (busca && !grupos.length) return null;
  const pill = (s: Ligacao & { sessao: string }, comEtiqueta: boolean) => {
    const conteudo = (
      <>
        {s.sessao}
        {comEtiqueta && (
          <>
            {' '}
            <span className="seta" aria-label="etiqueta">→</span> <code>{s.nome}</code>
          </>
        )}
      </>
    );
    return podeMudar ? (
      <button key={s.chave} type="button" className="cfg-sessao" data-chave={s.chave} title={`Trocar a etiqueta de ${s.sessao}`} onClick={(e) => escolher({ chave: s.chave, ancora: e.currentTarget.getBoundingClientRect() })}>
        {conteudo}
      </button>
    ) : (
      <span key={s.chave} className="cfg-sessao" data-chave={s.chave}>
        {conteudo}
      </span>
    );
  };
  return (
    <section className="cfg-secao" aria-labelledby="cfg-sessoes" data-secao="sessoes">
      <TopoDaSecao id="cfg-sessoes" titulo="Etiqueta de cada sessão" ajuda="A etiqueta que vai no card de cada sessão de filme, além da de todos. O PROMeiro liga pelo nome da sessão; a ligada à mão (como a IGNORAR, que deixa a sessão sem etiqueta de propósito) fica junta, numa linha só." cor="ok" resumo="agrupadas pela etiqueta" verTudo={null} alternarVerTudo={() => {}} />
      <div className="cfg-secao-corpo">
        {!estado.sessoes.length && <p className="cfg-nota">Nenhuma sessão de filme no cadastro de atrações.</p>}
        {grupos.map((g) => (
          <div key={g.chave} className="cfg-grupo-sessoes" data-grupo={g.mao ? g.etiqueta : g.chave === 'sem' ? 'sem etiqueta própria' : 'pelo nome'}>
            <div className="cfg-grupo-sessoes-eti">
              <span className={`cfg-eti ${g.mao ? '' : 'pelo-nome'}`}>{g.mao ? g.etiqueta || '(sem nome)' : g.chave === 'sem' ? 'sem etiqueta própria' : 'pelo nome'}</span>
              <small>
                {g.mao
                  ? `${plural(g.sessoes.length, 'sessão', 'sessões')} · à mão`
                  : g.chave === 'sem'
                    ? `${plural(g.sessoes.length, 'sessão', 'sessões')}: o card vai só com a etiqueta de todos`
                    : `${plural(g.sessoes.length, 'etiqueta', 'etiquetas')} com o nome da sessão`}
                {g.mao && podeMudar && (
                  <>
                    {' · '}
                    <button type="button" className="botao-texto" onClick={() => desfazer(g.sessoes.map((s) => s.chave))}>
                      desfazer
                    </button>
                  </>
                )}
              </small>
            </div>
            <div className="cfg-sessoes">{g.sessoes.map((s) => pill(s, g.chave === 'nome'))}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

const msDoTexto = (t: string) => {
  const v = t.trim().replace(',', '.');
  if (!v) return '';
  const n = Number(v);
  return Number.isFinite(n) ? String(Math.round(n * 1000)) : t.trim();
};
const segundosDe = (ms: string) => (ms === '' ? '' : Number.isFinite(Number(ms)) ? String(Number(ms) / 1000).replace('.', ',') : ms);

/** Um número da leitura da prévia: no computador, em segundos (vazio = o padrão); no celular, só o valor. */
function NumeroDaLeitura({ rotulo, chave, valor, numero, padrao, podeMudar, mudar }: { rotulo: string; chave: string; valor: string; numero: NumeroDosFilmes; padrao: number; podeMudar: boolean; mudar: (ms: string) => void }) {
  const [texto, setTexto] = useState(segundosDe(valor));
  // o rascunho voltou (descartar, salvar): o campo acompanha
  useEffect(() => setTexto((t) => (msDoTexto(t) === valor ? t : segundosDe(valor))), [valor]);
  return (
    <div className="cfg-tudo-l" data-chave={chave}>
      <span className="cfg-tudo-rotulo">{rotulo}</span>
      <span className="cfg-tudo-valor">
        {podeMudar ? (
          <label className="cfg-num">
            <input
              value={texto}
              inputMode="decimal"
              placeholder={segundosDe(String(padrao))}
              aria-label={`${rotulo}, em segundos`}
              onChange={(e) => {
                setTexto(e.target.value);
                mudar(msDoTexto(e.target.value));
              }}
            />
            s
          </label>
        ) : (
          duracao(numero.ms)
        )}
      </span>
      <span className="cfg-tudo-como">{numero.como === 'padrao' ? 'padrão' : podeMudar ? `padrão: ${duracao(padrao)}` : 'configurado'}</span>
    </div>
  );
}

/** A leitura da prévia: a pausa entre as páginas e a espera por página, e os pôsteres das prévias. */
function SecaoDaPrevia({ estado, rascunho, podeMudar, mudar }: PropsDosFilmes & { estado: EstadoDosFilmes }) {
  return (
    <section className="cfg-secao" aria-labelledby="cfg-previa" data-secao="previa">
      <TopoDaSecao id="cfg-previa" titulo="Leitura da prévia" ajuda="Quanto o PROMeiro espera entre as páginas da prévia do filme e por cada página, em segundos. Vazio, vale o padrão. E os pôsteres das prévias, num pacote .zip." cor="ok" resumo={estado.pausa.como === 'padrao' && estado.espera.como === 'padrao' ? 'os padrões' : 'configurada'} verTudo={null} alternarVerTudo={() => {}} />
      <div className="cfg-secao-corpo">
        <div className="cfg-tudo">
          <NumeroDaLeitura rotulo="Pausa entre páginas" chave="filmes.pausa" valor={rascunho.pausaMs} numero={estado.pausa} padrao={PAUSA_PADRAO_MS} podeMudar={podeMudar} mudar={(ms) => mudar({ pausaMs: ms })} />
          <NumeroDaLeitura rotulo="Espera por página" chave="filmes.espera" valor={rascunho.esperaMs} numero={estado.espera} padrao={ESPERA_PADRAO_MS} podeMudar={podeMudar} mudar={(ms) => mudar({ esperaMs: ms })} />
        </div>
        <PosteresDaPrevia podeMudar={podeMudar} />
      </div>
    </section>
  );
}

/** O filme de exemplo da regra dos caminhos (inventado). */
const FILME_DE_EXEMPLO = { titulo: 'O Filme de Exemplo', ano_de_producao: 2024 };
const OS_CAMINHOS: { id: keyof RegraDosCaminhosDosFilmes; nome: string; de: string }[] = [
  { id: 'projeto', nome: 'Projeto', de: 'a pasta do projeto do filme' },
  { id: 'saida', nome: 'Saída da arte', de: 'o output do filme' },
];

/**
 * Os caminhos dos filmes (#312, #518): a regra do Projeto e da Saída de cada filme, com os tokens do caminho (#244), como
 * o tipo de projeto FILME do Padeiro. Vale para todos os filmes, pelo título e pelo ano de agora, menos o caminho posto à
 * mão na ficha do filme. Os mesmos blocos da pasta na ficha da atração: o exemplo resolvido, o copiar e o campo de
 * caminho (grava ao sair do campo ou no Enter).
 */
function SecaoDosCaminhos({ podeMudar }: { podeMudar: boolean }) {
  const [regra, setRegra] = useState<RegraDosCaminhosDosFilmes | null>(null);
  const [falha, setFalha] = useState('');
  useEffect(() => {
    lerRegraDosCaminhosDosFilmes()
      .then((r) => setRegra(r.regra))
      .catch((e) => setFalha(e instanceof Error ? e.message : String(e)));
  }, []);
  const salvar = (qual: keyof RegraDosCaminhosDosFilmes) => async (valor: string) => {
    if (!regra) return;
    setFalha('');
    try {
      setRegra((await gravarRegraDosCaminhosDosFilmes({ ...regra, [qual]: valor.trim() })).regra);
    } catch (e) {
      setFalha(e instanceof Error ? e.message : String(e));
    }
  };
  const exemplo = regra ? caminhosAutomaticos(FILME_DE_EXEMPLO, regra) : null;
  const escritas = regra ? OS_CAMINHOS.filter((c) => regra[c.id]).length : 0;
  return (
    <section className="cfg-secao" aria-labelledby="cfg-caminhos-dos-filmes" data-secao="caminhos-dos-filmes">
      <TopoDaSecao
        id="cfg-caminhos-dos-filmes"
        titulo="Caminhos dos filmes"
        ajuda="O Projeto e a Saída de todos os filmes, com os tokens, como o tipo FILME do Padeiro: seguem o título e o ano de cada filme, e mudar o título muda o caminho. Só o caminho posto à mão na ficha do filme não segue a regra; apagá-lo volta a ela. O card do filme, o card da sessão ligada ao filme e o Padeiro usam esses caminhos. O PROMeiro não cria nem renomeia pastas no servidor."
        cor={falha ? 'falta' : escritas === 2 ? 'ok' : 'tem'}
        resumo={!regra ? 'lendo' : escritas === 2 ? 'vale para todos os filmes sem caminho à mão' : escritas ? 'falta uma das pastas' : 'sem regra: só valem os caminhos à mão'}
        verTudo={null}
        alternarVerTudo={() => {}}
      />
      <div className="cfg-secao-corpo cfg-caminhos-dos-filmes">
        {falha && <p className="cfg-nota">{falha}</p>}
        {regra &&
          OS_CAMINHOS.map((c) => {
            const caminho = exemplo?.[c.id] ?? '';
            return (
              <div key={c.id} className="cfg-atr-pasta-bloco" data-pasta={c.id}>
                <div className="cfg-atr-pasta-topo">
                  <b>{c.nome}</b>
                  <span>{c.de}</span>
                </div>
                {caminho ? (
                  <div className="cda-caminho cfg-atr-caminho">
                    <code className="cda-texto">{caminho}</code>
                    <BotaoDeCopiar texto={caminho} rotulo="Copiar" descricao={`Copiar o exemplo: ${c.nome}`} />
                  </div>
                ) : (
                  <p className="cfg-nota">sem regra</p>
                )}
                {podeMudar && <CampoDaPasta nome={`regra: ${c.nome}`} valor={regra[c.id]} salvar={salvar(c.id)} contexto={{ atracao: FILME_DE_EXEMPLO.titulo, anoProducao: FILME_DE_EXEMPLO.ano_de_producao, tipo: 'FILME' }} referencias={[]} />}
              </div>
            );
          })}
      </div>
    </section>
  );
}

/** "1/12/2026, 14:03" (em São Paulo). */
const quandoFoi = (iso: string) => new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/**
 * O espelho no Teable (#315): os dois campos de texto da tabela filmes do Teable que recebem o Projeto e a Saída de cada
 * filme (os que o PROMeiro grava), ligados pelo nome. O servidor confere (o campo existe e é de texto) antes de salvar;
 * sem os campos, nada vai ao Teable. Ligar manda todos os filmes, uma vez. O campo guarda ao sair, como o da ficha do
 * filme.
 */
function SecaoDoEspelho({ podeMudar }: { podeMudar: boolean }) {
  const [espelho, setEspelho] = useState<EspelhoDosFilmes | null>(null);
  const [falha, setFalha] = useState('');
  useEffect(() => {
    lerEspelhoDosFilmes()
      .then(setEspelho)
      .catch((e) => setFalha(e instanceof Error ? e.message : String(e)));
  }, []);
  const guardar = (id: CampoDoEspelho) => async (nome: string) => setEspelho(await ligarEspelhoDosFilmes({ [id]: nome }));
  const campos = espelho?.campos ?? [];
  const ligados = campos.filter((c) => c.campo).length;
  const comProblema = campos.some((c) => c.problema);
  return (
    <section className="cfg-secao" aria-labelledby="cfg-espelho-dos-filmes" data-secao="espelho-dos-filmes">
      <TopoDaSecao
        id="cfg-espelho-dos-filmes"
        titulo="Espelho no Teable"
        ajuda="O Projeto e a Saída de cada filme também vão para dois campos de texto da tabela filmes do Teable, criados à mão lá. Ligue cada um pelo nome: o PROMeiro confere se o campo existe e é de texto. Ao ligar, todos os filmes vão uma vez; depois, cada filme gravado vai junto. O que o PROMeiro grava vale: o Teable é espelho."
        cor={falha || comProblema ? 'falta' : ligados === 2 ? 'ok' : 'tem'}
        resumo={!espelho ? (falha ? 'não li' : 'lendo') : comProblema ? 'um campo não confere' : ligados === 2 ? 'o Projeto e a Saída vão ao Teable' : ligados ? (campos.find((c) => c.campo)?.id === 'projeto' ? 'só o Projeto vai ao Teable' : 'só a Saída vai ao Teable') : 'desligado: nada vai ao Teable'}
        verTudo={null}
        alternarVerTudo={() => {}}
      />
      <div className="cfg-secao-corpo cfg-caminhos-dos-filmes">
        {falha && <p className="cfg-nota">{falha}</p>}
        {espelho &&
          CAMPOS_DO_ESPELHO.map((c) => {
            const l = espelho.campos.find((x) => x.id === c.id);
            const estado = l?.problema ? 'falta' : l?.campo ? 'ok' : 'entrada';
            return (
              <div key={c.id} className="cfg-atr-pasta-bloco cfg-espelho" data-espelho={c.id}>
                <div className="cfg-lig">
                  <BolinhaDeEstado estado={estado} />
                  <span className="cfg-lig-texto">
                    <b>{c.rotulo}</b>
                    <small>
                      <code>{l?.nome || '—'}</code> · {l?.problema ? textoDoProblemaDoEspelho(l) : l?.campo ? 'recebe o espelho' : 'desligado'}
                    </small>
                  </span>
                </div>
                {podeMudar && <CampoDoCadastro rotulo={`Campo no Teable: ${c.rotulo}`} valor={l?.nome ?? ''} placeholder={espelho.sugeridos[c.id]} guardar={guardar(c.id)} />}
              </div>
            );
          })}
        {espelho?.inteiro && (
          <p className="cfg-nota">
            {plural(espelho.inteiro.filmes, 'filme espelhado', 'filmes espelhados')} de uma vez em {quandoFoi(espelho.inteiro.em)}
          </p>
        )}
      </div>
    </section>
  );
}

/** A página Filmes (#218): para onde vai o card, a etiqueta de cada sessão (agrupadas) e a leitura da prévia. */
export function PaginaDosFilmes({ e, resumo, celular }: { e: EstadoDaConfiguracao; resumo: ResumoDaPagina; celular: boolean }) {
  const [busca, setBusca] = useBuscaDaTela();
  const pronto = e.secoes && e.rascunhoFilmes && e.completo;
  const props: PropsDosFilmes | null = pronto
    ? { secao: e.secoes!.filmes, rascunho: e.rascunhoFilmes!, estado: e.estadoFilmes, pracas: e.completo!.pracas.filter((p) => !p.semOpcao), quadro: e.quadro, podeMudar: e.podeMudar, escolher: e.setEscolhaFilmes, desfazer: e.desfazerNosFilmes, mudar: e.mudarFilmes }
    : null;
  const estado = e.estadoFilmes;
  // #436 (ADR 0013): o que é de um conector só existe com ele: para onde vai o card (o Trello) e o espelho (o Teable)
  const comTrello = temConector('trello');
  const comTeable = temConector('teable');
  const vePara = comTrello && casaComABusca(busca, 'para onde vai o card praça lista etiqueta de todos', estado?.lista.nome, estado?.etiqueta.nome, e.rascunhoFilmes?.praca);
  const vePrevia = casaComABusca(busca, 'leitura da prévia pausa espera pôsteres');
  const veCaminhos = casaComABusca(busca, 'caminhos dos filmes projeto saída output pasta regra tokens');
  const veEspelho = comTeable && casaComABusca(busca, 'espelho no teable campo projeto saída texto');
  const veSessoes = !!estado && estado.sessoes.some((s) => casaComABusca(busca, s.sessao, s.nome));
  return (
    <>
      <CabecaDaPagina titulo="Filmes" quem="só o admin" resumo={resumo} celular={celular} />
      <BuscaDaTela valor={busca} mudar={setBusca} ativa={!e.escolhaFilmes} dica="Buscar sessão ou etiqueta" rotulo="Buscar nos Filmes" />
      {!props ? (
        <p className="cfg-lendo">{comTrello ? 'Lendo o quadro do Trello…' : 'Lendo…'}</p>
      ) : (
        <>
          {vePara && <SecaoDosFilmes {...props} />}
          {estado && (veSessoes || !busca) && <SecaoDasSessoes {...props} estado={estado} busca={busca} />}
          {estado && vePrevia && <SecaoDaPrevia {...props} estado={estado} />}
          {busca && !vePara && !veSessoes && !vePrevia && !veCaminhos && !veEspelho && <NadaNaBusca termo={busca} onde="nos Filmes" />}
        </>
      )}
      {/* #312: a regra dos caminhos dos filmes não depende do quadro do Trello */}
      {/* quem abre a Configuração › Filmes (o admin) muda a regra; no celular, só lê, como o resto da página */}
      {veCaminhos && <SecaoDosCaminhos podeMudar={!celular} />}
      {/* #315: o espelho do Projeto e da Saída nos dois campos de texto da tabela filmes do Teable */}
      {veEspelho && <SecaoDoEspelho podeMudar={!celular} />}
      {e.escolhaFilmes && e.quadro && e.rascunhoFilmes && (
        <EscolherNosFilmes escolha={e.escolhaFilmes} quadro={e.quadro} rascunho={e.rascunhoFilmes} estado={e.estadoFilmes} ligar={(id) => e.ligarNosFilmes(e.escolhaFilmes!.chave, id)} fechar={e.fecharEscolhaFilmes} />
      )}
    </>
  );
}

export function EscolherNosFilmes({ escolha, quadro, rascunho, estado, ligar, fechar }: { escolha: EscolhaNosFilmes; quadro: QuadroLido; rascunho: LigacoesDosFilmes; estado: EstadoDosFilmes | null; ligar: (id: string) => void; fechar: () => void }) {
  const ligacao = estado && [estado.lista, estado.etiqueta, ...estado.sessoes].find((l) => l.chave === escolha.chave);
  if (escolha.chave === CHAVE_DA_LISTA) {
    const opcoes = quadro.listas.filter((l) => !l.arquivada).map((l) => ({ id: l.id, nome: l.nome, nota: '', desligada: false }));
    return <BalaoDeEscolha titulo="Lista dos cards de filme" ancora={escolha.ancora} opcoes={opcoes} candidatos={ligacao?.candidatos ?? []} atuais={rascunho.lista ? [rascunho.lista] : []} escolher={ligar} fechar={fechar} />;
  }
  const sessao = estado?.sessoes.find((l) => l.chave === escolha.chave)?.sessao;
  // a etiqueta que já é de outra sessão (ou a de todos): "é a de Supercine"
  const usoDa = (id: string) => {
    if (escolha.chave !== CHAVE_DA_ETIQUETA && rascunho.etiquetas.includes(id)) return 'é a de todos';
    const outra = rascunho.sessoes.find((s) => s.etiqueta === id && s.nome !== sessao);
    return outra ? `é a de ${outra.nome}` : '';
  };
  // a etiqueta IGNORAR (#214) nunca é de filme nem de sessão: nem aparece para escolher
  const opcoes = etiquetasQueLigam(quadro).map((e) => ({ id: e.id, nome: e.nome || '(sem nome)', nota: [usoDa(e.id), e.cor && COR_DA_OPCAO[e.cor]].filter(Boolean).join(' · '), desligada: false }));
  const daSessao = rascunho.sessoes.find((s) => s.nome === sessao)?.etiqueta;
  const atuais = escolha.chave === CHAVE_DA_ETIQUETA ? rascunho.etiquetas : daSessao ? [daSessao] : [];
  return <BalaoDeEscolha titulo={escolha.chave === CHAVE_DA_ETIQUETA ? 'Etiqueta de todo card de filme' : `Etiqueta de ${sessao}`} ancora={escolha.ancora} opcoes={opcoes} candidatos={ligacao?.candidatos ?? []} atuais={atuais} escolher={ligar} fechar={fechar} />;
}

