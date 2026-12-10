import { ehDemonstracao, recomecarADemo } from '../dados/demonstracao';
import { useCallback, useEffect, useState } from 'react';
import { lerBasesDoTeable, lerQuadrosDoTrello, trocarConexao, type ConexoesDaConfiguracao, type SecoesDaConfiguracao } from '../dados/armazenamento';
import { nomeComparavel } from '../modelo/ligarPeloNome';
import { conectoresLidos } from '../modelo/conectores';
import { TABELAS_DO_TEABLE } from '../modelo/tabelasDoTeable';
import { ChaveDaVirada } from './ViradaDaConfiguracao';
import { CargaDasProducoes, resumoDaCarga } from './CargaDasProducoes';
import type { AvisoDoTrelloNoSistema, ContagemDasProducoes, CopiaDosCadastros } from '../dados/armazenamento';
import { SenhaDaRede } from './SenhaDaRede';
import { EstadoDoBanco, TamanhosDoBancoNaTela, resumoDoBanco } from './BancoDaConfiguracao';
import { Icone, LogoDoTrello } from './icones';
import { lidoHa, resumoDoAndamento, useAndamento } from './Andamento';
import { lerHistoricoDaConfiguracao, lerListaDoPortainer, type EntradaDoHistorico, type ListaDoPortainer } from '../dados/armazenamento';
import { BuscaDaTela, useBuscaDaTela } from './BuscaDaTela';
import { Ajuda, CabecaDaPagina, CartaoDeExcecao, LinhaForaDoAr, SecaoCurta, TopoDaSecao, casaComABusca, plural, quandoFoi } from './pecasDaConfiguracao';
import type { ResumoDaPagina } from './ColunaDaConfiguracao';
import type { EstadoDaConfiguracao } from './estadoDaConfiguracao';
import './configuracao.css';
import { Vagas } from './vagas';

/* A página Sistema da Configuração (#218), só do administrador: as conexões, o banco e o backup, a virada da pauta,
   o Portainer, a senha da rede local e o histórico. Só chama atenção quando algo está errado. */

const AJUDA_DO_BANCO =
  'O banco do PROMeiro e o backup diário: uma cópia inteira por dia, guardada pelos dias de BACKUPS, no volume do banco e, com BACKUP_FORA (um caminho montado de fora), também fora da máquina. Os roteiros, as versões e os originais ficam para sempre; os avisos já vistos e os envios antigos do cartão do Teams saem sozinhos. O "ver tudo" mede cada tabela. Muda no Portainer.';
const AJUDA_DA_VIRADA =
  'A virada da pauta da edição (#134). Desligada, a pauta do Teable vem da planilha, pelo fluxo do n8n, e o que a coordenação publica no PROMeiro aparece junto. Ligada, publicar grava o dia na pauta da edição do Teable (uma linha por demanda, os avisos e o recado com a caixinha de anotação), republicar ajusta as linhas sem duplicar, desfazer volta o Teable para a publicação anterior, e na Pauta vale o publicado. O rascunho nunca vai. Antes de ligar, desative o fluxo do n8n que lê a planilha (o passo a passo está no README).';

/* ---------- as Conexões (#76) ---------- */

/** O aviso do topo: a tabela que não está na base, ou a coluna que o código usa e a tabela não tem. Só consulta, sem
    link (#368: o "ver as tabelas" não levava a nada); vira uma pendência na página Pendências (#360). */
export function AvisoDoTopo({ conexoes }: { conexoes: ConexoesDaConfiguracao }) {
  if (!conexoes.avisos.length) return null;
  return (
    <CartaoDeExcecao
      chave="tabelas"
      className="cfg-aviso-topo"
      papel="alert"
      titulo={conexoes.avisos.length === 1 ? conexoes.avisos[0].texto : `${conexoes.avisos.length} problemas nas tabelas do Teable`}
      detalhe={`O que usa ${conexoes.avisos.length === 1 ? 'essa tabela' : 'essas tabelas'} não funciona direito até o Teable ter o que falta.`}
    >
      {conexoes.avisos.length > 1 && (
        <ul>
          {conexoes.avisos.map((a) => (
            <li key={a.tabela + a.texto}>{a.texto}</li>
          ))}
        </ul>
      )}
    </CartaoDeExcecao>
  );
}

/** A ajuda das Conexões, só com o que está conectado nesta instância (#436). */
const ajudaDasConexoes = ({ trello, teable }: { trello: boolean; teable: boolean }) =>
  [
    `${[trello && 'O quadro do Trello', teable && (trello ? 'a base do Teable' : 'A base do Teable')].filter(Boolean).join(' e ')} em que o PROMeiro trabalha.`,
    teable && 'As tabelas são achadas pelo nome na base; o nome delas no Postgres vem do próprio Teable.',
    `Trocar ${trello && teable ? 'o quadro ou a base' : trello ? 'o quadro' : 'a base'} liga tudo de novo pelo nome. O n8n continua com os ids dele.`,
  ]
    .filter(Boolean)
    .join(' ');
const COMO_A_TABELA: Record<string, string> = { variavel: 'pelo id do Portainer', lembrado: 'pelo id (renomeada no Teable)', nome: 'achada pelo nome' };

export function SecaoDasConexoes({ conexoes, aberta, alternar, podeMudar, trocar }: { conexoes: ConexoesDaConfiguracao; aberta: boolean; alternar: () => void; podeMudar: boolean; trocar: (o: 'quadro' | 'base') => void }) {
  const achadas = conexoes.tabelas.filter((t) => t.id).length;
  // #436: só o conector configurado tem linha, resumo e ajuda; sem nenhum, a seção nem aparece (`secoesDoSistema`)
  const tem = conectoresLidos(conexoes.conectores);
  const resumo = [tem.trello && (conexoes.quadro ? `Trello: ${conexoes.quadro.nome || 'quadro sem nome'}` : 'Trello: sem quadro'), tem.teable && (conexoes.base ? `Teable: ${conexoes.base.nome || conexoes.base.id}` : 'Teable: sem base')].filter(Boolean).join(' · ');
  return (
    <section className="cfg-secao cfg-conexoes" aria-labelledby="cfg-conexoes" data-secao="conexoes">
      <header className="cfg-secao-topo">
        <h2 id="cfg-conexoes">Conexões</h2>
        <Ajuda texto={ajudaDasConexoes(tem)} />
        <span className={`cfg-estado ${conexoes.trelloForaDoAr || conexoes.teableForaDoAr ? 'falta' : conexoes.avisos.length || conexoes.foraDoAr || (tem.trello && !conexoes.quadro) ? 'tem' : 'ok'}`}>{resumo}</span>
        <span className="espaco" />
        <button type="button" className="cfg-ver-tudo" aria-expanded={aberta} onClick={alternar}>
          {aberta ? 'esconder' : 'abrir'} <Icone nome="baixo" tam={13} style={{ transform: aberta ? 'rotate(180deg)' : undefined }} />
        </button>
      </header>
      {aberta && (
        <div className="cfg-secao-corpo">
          {conexoes.trelloForaDoAr && <LinhaForaDoAr f={conexoes.trelloForaDoAr} travado="Trocar o quadro fica travado" />}
          {conexoes.teableForaDoAr && <LinhaForaDoAr f={conexoes.teableForaDoAr} travado="Trocar a base fica travado" />}
          {tem.trello && (
            <div className="cfg-con-l">
              <span className="cfg-con-ico" aria-hidden>
                <LogoDoTrello tam={15} />
              </span>
              <span className="cfg-con-texto">
                <b>Quadro do Trello</b>
                <small>{conexoes.quadro ? `${conexoes.quadro.nome || conexoes.quadro.id}${conexoes.quadro.de === 'lista' ? ' · achado pela lista de uma praça' : ''}` : (conexoes.erroDoQuadro ?? 'não sei qual é o quadro')}</small>
              </span>
              {podeMudar && (
                <button type="button" className="botao" disabled={!!conexoes.trelloForaDoAr} onClick={() => trocar('quadro')}>
                  Trocar…
                </button>
              )}
            </div>
          )}
          {tem.teable && (
            <div className="cfg-con-l">
              <span className="cfg-con-ico" aria-hidden>
                <Icone nome="arquivo" tam={15} />
              </span>
              <span className="cfg-con-texto">
                <b>Base do Teable</b>
                <small>
                  {conexoes.semTeable ?? (conexoes.base ? `${conexoes.base.nome || conexoes.base.id} · ${plural(achadas, 'tabela achada', 'tabelas achadas')} pelo nome` : 'nenhuma base escolhida')}
                  {conexoes.foraDoAr && !conexoes.teableForaDoAr && ` · o Teable não respondeu: valem as tabelas da última leitura${conexoes.lidasEm ? ` (${new Date(conexoes.lidasEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })})` : ''}`}
                </small>
              </span>
              {podeMudar && (
                <button type="button" className="botao" disabled={!!conexoes.foraDoAr || !!conexoes.semTeable} onClick={() => trocar('base')}>
                  Trocar…
                </button>
              )}
            </div>
          )}
          {conexoes.tabelas.length > 0 && (
            <div className="cfg-tudo cfg-tabelas" role="list" aria-label="Tabelas do Teable">
              {conexoes.tabelas.map((t) => {
                const doMapa = TABELAS_DO_TEABLE.find((x) => x.nome === t.nome);
                const aviso = conexoes.avisos.some((a) => a.tabela === t.nome);
                return (
                  <div className={`cfg-tudo-l ${aviso ? 'com-aviso' : ''}`} role="listitem" key={t.nome}>
                    <span className="cfg-tudo-rotulo">{doMapa?.titulo ?? t.nome}</span>
                    <span className="cfg-tudo-valor">{t.id ? <code>{t.pg || t.nomeLido}</code> : <em>{t.problema === 'dobro' ? 'em dobro' : doMapa?.opcional ? 'não há (não é usada)' : 'não achada'}</em>}</span>
                    <span className="cfg-tudo-como">{t.id ? COMO_A_TABELA[t.como] : ''}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/** Trocar o quadro ou a base: escolher o novo e digitar o nome dele (a confirmação forte). */
export function DialogoDeTrocar({ o, conexoes, voltar, trocou }: { o: 'quadro' | 'base'; conexoes: ConexoesDaConfiguracao; voltar: () => void; trocou: (s: SecoesDaConfiguracao) => void }) {
  const [opcoes, setOpcoes] = useState<{ id: string; nome: string }[] | null>(null);
  const [falha, setFalha] = useState('');
  const [escolhido, setEscolhido] = useState<{ id: string; nome: string } | null>(null);
  const [digitado, setDigitado] = useState('');
  const [trocandoAgora, setTrocandoAgora] = useState(false);
  const atual = o === 'quadro' ? conexoes.quadro?.id : conexoes.base?.id;
  useEffect(() => {
    (o === 'quadro' ? lerQuadrosDoTrello() : lerBasesDoTeable()).then(setOpcoes, (e) => setFalha(e instanceof Error ? e.message : String(e)));
  }, [o]);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && !trocandoAgora && voltar();
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [voltar, trocandoAgora]);
  const confere = !!escolhido && nomeComparavel(digitado) !== '' && nomeComparavel(digitado) === nomeComparavel(escolhido.nome);
  const confirmar = async () => {
    if (!escolhido || !confere) return;
    setTrocandoAgora(true);
    setFalha('');
    try {
      trocou(await trocarConexao(o === 'quadro' ? { quadro: escolhido.id, confirmacao: digitado } : { base: escolhido.id, confirmacao: digitado }));
    } catch (e) {
      setFalha(e instanceof Error ? e.message : String(e));
      setTrocandoAgora(false);
    }
  };
  const outras = (opcoes ?? []).filter((x) => x.id !== atual);
  const qual = o === 'quadro' ? 'o quadro' : 'a base';
  return (
    <div className="cfg-veu">
      <div className="cfg-modal cfg-trocar" role="dialog" aria-modal="true" aria-labelledby="cfg-trocar-titulo">
        <div className="cfg-modal-corpo">
          <span className="cfg-modal-rotulo">Trocar {qual}</span>
          <h2 id="cfg-trocar-titulo">{escolhido ? <>Para <em>{escolhido.nome}</em>?</> : o === 'quadro' ? 'Qual quadro?' : 'Qual base?'}</h2>
          {!opcoes && !falha && <p className="cfg-lendo">Lendo {o === 'quadro' ? 'os quadros do Trello' : 'as bases do Teable'}…</p>}
          {opcoes && !escolhido && (
            outras.length ? (
              <ul className="cfg-escolher-conexao">
                {outras.map((x) => (
                  <li key={x.id}>
                    <button type="button" onClick={() => setEscolhido(x)}>
                      <Icone nome={o === 'quadro' ? 'quadro' : 'arquivo'} tam={15} /> {x.nome || x.id}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="cfg-lendo">{o === 'quadro' ? 'O token do Trello não enxerga outro quadro.' : 'O token do Teable não enxerga outra base.'}</p>
            )
          )}
          {escolhido && (
            <>
              {o === 'quadro' ? (
                <CartaoDeExcecao chave="trocar" papel="note" titulo="Tudo é ligado de novo pelo nome no quadro novo" detalhe="Listas, campos, opções e etiquetas. O que o nome não achar vira exceção. O n8n continua no antigo." />
              ) : (
                <CartaoDeExcecao chave="trocar" papel="note" titulo="As tabelas são achadas de novo pelo nome na base nova" detalhe="A que faltar aparece no aviso do topo. O n8n continua na antiga." />
              )}
              <div className="cfg-digitar">
                <label htmlFor="cfg-digitar">
                  Escreva <b>{escolhido.nome}</b> para confirmar
                </label>
                <input id="cfg-digitar" value={digitado} autoComplete="off" autoFocus onChange={(e) => setDigitado(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void confirmar()} />
              </div>
            </>
          )}
          {falha && (
            <p className="cfg-falha" role="alert">
              {falha}
            </p>
          )}
        </div>
        <footer>
          {escolhido && !trocandoAgora && (
            <button type="button" className="botao-texto" onClick={() => (setEscolhido(null), setDigitado(''))}>
              escolher outro
            </button>
          )}
          <span className="espaco" />
          <button type="button" className="botao" disabled={trocandoAgora} onClick={voltar}>
            Cancelar
          </button>
          {escolhido && (
            <button type="button" className="botao perigoso" disabled={!confere || trocandoAgora} onClick={() => void confirmar()}>
              {trocandoAgora ? 'Trocando…' : 'Trocar'}
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}


/* ---------- o aviso do Trello (#386) ---------- */

/** O estado do aviso do Trello numa frase, e o erro que acende a bolinha do Sistema (vazio: nada errado). */
export function resumoDoAviso(a: AvisoDoTrelloNoSistema): { cor: 'ok' | 'tem' | 'falta'; texto: string; erro: string } {
  if (!a.ligado) return { cor: 'tem', texto: 'desligado no Portainer (TRELLO_AVISO)', erro: '' };
  if (a.faltam.length) return { cor: 'falta', texto: 'ligado, sem o webhook', erro: 'o aviso do Trello está sem o webhook' };
  return { cor: 'ok', texto: 'ligado · o webhook do quadro', erro: '' };
}

/** O aviso do Trello (#386): ligado sem o webhook, o que falta. O PROMeiro não volta a ler do Teable por isso. */
export function AvisoDoTrelloCurto({ aviso }: { aviso: AvisoDoTrelloNoSistema }) {
  const r = resumoDoAviso(aviso);
  return (
    <SecaoCurta
      id="aviso-do-trello"
      titulo="Aviso do Trello"
      ajuda="O webhook do quadro: as mudanças do Trello chegam ao PROMeiro na hora e são a única fonte dos eventos das Produções. Vem ligado; só TRELLO_AVISO=0 desliga. Para o webhook, o Portainer precisa do TRELLO_SEGREDO (o Secret da API key) e do PROMEIRO_URL (o endereço público)."
      cor={r.cor}
      resumo={r.texto}
    >
      {aviso.ligado && aviso.faltam.length > 0 && (
        <div className="cfg-aviso-falta">
          <p className="cfg-carga-porque">Sem o webhook, as mudanças do Trello não chegam na hora; o PROMeiro não volta a ler do Teable. Falta no Portainer:</p>
          <ul className="cfg-aviso-faltam">
            {aviso.faltam.map((f) => (
              <li key={f} data-falta="">
                {f}
              </li>
            ))}
          </ul>
        </div>
      )}
    </SecaoCurta>
  );
}

/* ---------- a página Sistema (#218) ---------- */

/** O que está errado no sistema, numa frase curta cada (vazio: tudo respondendo). É o que acende a bolinha do Sistema
    na coluna: o resto da página fica quieto. */
export function errosDoSistema(s: SecoesDaConfiguracao): string[] {
  const c = s.conexoes;
  // #436 (ADR 0013): sem o conector configurado, nada avisa por falta dele
  const tem = conectoresLidos(c.conectores);
  return [
    tem.trello && c.trelloForaDoAr && 'o Trello não responde',
    tem.teable && (c.teableForaDoAr || c.foraDoAr) && 'o Teable não responde',
    tem.trello && !c.quadro && 'sem o quadro do Trello',
    tem.teable && c.avisos.length && (c.avisos.length === 1 ? 'falta algo numa tabela do Teable' : `${c.avisos.length} problemas nas tabelas do Teable`),
    s.banco && resumoDoBanco(s.banco).cor === 'falta' && 'a cópia do backup fora não está em dia',
    tem.trello && s.avisoDoTrello && resumoDoAviso(s.avisoDoTrello).erro,
    // #389: o card do plantão que não saiu (falta confirmar, ou o Teams recusou), até o plantão acabar
    s.plantao?.aviso,
    // #432: a cópia dos cadastros que não chega ao Teable depois de algumas tentativas
    s.copiaDosCadastros?.presa && 'a cópia dos cadastros para o Teable está presa',
  ].filter((x): x is string => typeof x === 'string' && !!x);
}

/** As seções do Sistema que são de um conector (#436, ADR 0013): cada uma só existe com o conector dela configurado.
    As Conexões, com um dos dois; a Pauta no Teable e a carga das Produções (que vem do Teable), com o Teable; o Aviso
    do Trello, com o Trello. O Andamento, que é lido do GitHub, sai sem ele só na demonstração (#437, #448), que ignora
    as variáveis do stack; no PROMeiro de verdade, fica com o aviso do que falta. O resto do Sistema é do PROMeiro e não
    depende disso. */
export function secoesDoSistema(s: SecoesDaConfiguracao, { demonstracao = false } = {}): { conexoes: boolean; virada: boolean; aviso: boolean; carga: boolean; andamento: boolean } {
  const tem = conectoresLidos(s.conexoes.conectores);
  return { conexoes: tem.trello || tem.teable, virada: !!s.virada && tem.teable, aviso: !!s.avisoDoTrello && tem.trello, carga: tem.teable, andamento: tem.github || !demonstracao };
}

/** A cópia dos cadastros (#432), o resumo: em dia, esperando o Teable, ou presa. */
export function resumoDaCopia(c: CopiaDosCadastros): { cor: 'ok' | 'tem' | 'falta'; texto: string } {
  if (!c.pendentes) return { cor: 'ok', texto: 'em dia' };
  const quantas = c.pendentes === 1 ? '1 mudança' : `${c.pendentes} mudanças`;
  return c.presa ? { cor: 'falta', texto: `presa · ${quantas} sem ir ao Teable` } : { cor: 'tem', texto: `${quantas} esperando o Teable` };
}

/** A fila de reenvio da cópia dos cadastros para o Teable (#432): só o resumo e, presa, desde quando e o erro. */
function CopiaDosCadastrosCurta({ copia }: { copia: CopiaDosCadastros }) {
  const r = resumoDaCopia(copia);
  return (
    <SecaoCurta
      id="copia-dos-cadastros"
      titulo="Cópia dos cadastros"
      ajuda="Os designers, os editores, os redatores e as atrações vivem no PROMeiro; o Teable conectado recebe uma cópia de cada mudança. A que falha (o Teable fora do ar) fica numa fila e vai sozinha quando ele volta, na ordem. Depois de algumas tentativas sem sucesso, ela fica presa: confira o Teable (o endereço, o token e as tabelas)."
      cor={r.cor}
      resumo={r.texto}
    >
      {copia.presa && (
        <p className="cfg-nota" data-copia-presa="">
          {copia.desde && `esperando ${lidoHa(copia.desde)}`}
          {copia.erro && ` · ${copia.erro}`}
        </p>
      )}
    </SecaoCurta>
  );
}

/** O Andamento (#242), o painel da meta, numa linha: a etapa atual, o que espera o usuário; "Abrir" leva ao painel. */
function AndamentoCurto({ abrir }: { abrir: () => void }) {
  const { dados, falha } = useAndamento();
  const r = resumoDoAndamento(dados, falha);
  const e = dados?.painel?.etapas.find((x) => x.atual);
  return (
    <SecaoCurta
      id="andamento"
      titulo="Andamento"
      ajuda="O painel da meta (ADR 0006), lido do GitHub: as etapas, os critérios de saída da etapa atual, o que espera você, o que está em andamento e o que fechou na semana."
      cor={r.cor}
      resumo={falha ? 'não consegui ler' : !dados ? 'lendo…' : r.destaque || (e ? `etapa ${e.ordem}, ${e.etapa}` : 'tudo pronto')}
      acao={
        <button type="button" className="botao-texto cfg-abrir" onClick={abrir}>
          Abrir
        </button>
      }
    >
      {falha && <p className="cfg-falha">{falha}</p>}
      {dados && (
        <p className="cfg-nota">
          {r.partes.join(' · ')}
          {dados.lidoEm && ` · lido do GitHub ${lidoHa(dados.lidoEm)}`}
        </p>
      )}
    </SecaoCurta>
  );
}

/** A carga das Produções (#375): começar do zero pelo Teable, só com o PROMeiro vazio. */
function ProducoesCurto({ podeMudar }: { podeMudar: boolean }) {
  const [estado, setEstado] = useState<{ c: ContagemDasProducoes | null; falha: string }>({ c: null, falha: '' });
  const mudou = useCallback((c: ContagemDasProducoes | null, falha: string) => setEstado((e) => ({ c: c ?? e.c, falha })), []);
  return (
    <SecaoCurta
      id="producoes"
      titulo="Carga das Produções"
      ajuda="A carga lê a produção da arte inteira do Teable e faz uma Produção por linha. Serve só para começar do zero: com Produções guardadas, quem as mantém em dia é o aviso do Trello, e a carga não roda."
      cor={estado.c && !estado.c.ligado ? 'falta' : 'ok'}
      resumo={resumoDaCarga(estado.c, estado.falha)}
    >
      <CargaDasProducoes mudou={mudou} podeMudar={podeMudar} />
    </SecaoCurta>
  );
}

/** "Pode apagar do Portainer" (#79) em três números; "Abrir" leva à página inteira. */
function PortainerEmNumeros({ abrir }: { abrir: () => void }) {
  const [lista, setLista] = useState<ListaDoPortainer | null>(null);
  const [falha, setFalha] = useState('');
  useEffect(() => {
    lerListaDoPortainer().then(setLista, (e) => setFalha(e instanceof Error ? e.message : String(e)));
  }, []);
  return (
    <SecaoCurta
      id="portainer"
      titulo="Pode apagar do Portainer"
      ajuda="As variáveis que o Portainer ainda tem: as que podem sair (o valor já está salvo na tela, ou o PROMeiro não lê mais), as que ainda não e as que ficam (segredos e infraestrutura). Os endereços do Teams saíram do Portainer (#388): ficam na Configuração › Teams, um por cartão; a antiga TEAMS_PAUTA_URL foi para o cartão da pauta na primeira subida e pode sair."
      cor={lista?.podeApagar.length ? 'tem' : 'ok'}
      resumo={lista ? (lista.podeApagar.length ? 'há o que apagar' : 'nada para apagar') : falha ? 'não consegui ler' : 'lendo…'}
      acao={
        <button type="button" className="botao-texto cfg-abrir" onClick={abrir}>
          Abrir
        </button>
      }
    >
      {falha && <p className="cfg-falha">{falha}</p>}
      {lista && (
        <dl className="cfg-numeros">
          <div>
            <dt>podem sair</dt>
            <dd>{lista.podeApagar.length}</dd>
          </div>
          <div>
            <dt>ainda não</dt>
            <dd>{lista.aindaNao.length}</dd>
          </div>
          <div>
            <dt>ficam</dt>
            <dd>{lista.ficam.length}</dd>
          </div>
        </dl>
      )}
    </SecaoCurta>
  );
}

/** O Histórico (#78) nas últimas mudanças; "Ver o histórico" leva à página inteira (com o voltar). */
function HistoricoCurto({ abrir, busca }: { abrir: () => void; busca: string }) {
  const [entradas, setEntradas] = useState<EntradaDoHistorico[] | null>(null);
  const [falha, setFalha] = useState('');
  useEffect(() => {
    lerHistoricoDaConfiguracao().then(setEntradas, (e) => setFalha(e instanceof Error ? e.message : String(e)));
  }, []);
  const linhas = (entradas ?? []).flatMap((e) => e.linhas.map((l, i) => ({ chave: `${e.id}-${i}`, em: e.em, quem: e.quem, ...l }))).filter((l) => casaComABusca(busca, l.oque, l.quem, l.antes, l.depois));
  return (
    <SecaoCurta
      id="historico"
      titulo="Histórico"
      ajuda="Quem mudou o quê na Configuração, e quando. Na página inteira, voltar aos valores de antes de uma mudança."
      cor="ok"
      resumo={entradas ? plural(entradas.length, 'mudança', 'mudanças') : falha ? 'não consegui ler' : 'lendo…'}
      acao={
        <button type="button" className="botao-texto cfg-abrir" onClick={abrir}>
          Ver o histórico
        </button>
      }
    >
      {falha && <p className="cfg-falha">{falha}</p>}
      {entradas && !entradas.length && <p className="cfg-nota">Nada mudou na Configuração ainda.</p>}
      {/* a lupa: a mudança que entra na busca abre a vaga e a que sai fecha (#261) */}
      <ul className="cfg-hist-curto">
        <Vagas como="li" itens={linhas.slice(0, 5)} chave={(l) => l.chave}>
          {(l) => (
            <div className="cfg-hist-curto-l">
              <small>{quandoFoi(l.em)}</small>
              <span>
                <b>{l.quem}</b> · {l.oque}: {l.antes} → {l.depois}
              </span>
            </div>
          )}
        </Vagas>
      </ul>
    </SecaoCurta>
  );
}

/** A demonstração (#428), só na instância de demonstração: o recomeçar volta aos dados de partida. Pede a confirmação
    na própria seção, porque não tem desfazer: o que foi feito na demonstração some. */
function DemonstracaoCurta({ podeMudar }: { podeMudar: boolean }) {
  const [fase, setFase] = useState<'parada' | 'confirmando' | 'recomecando'>('parada');
  const [falha, setFalha] = useState('');
  const recomecar = async () => {
    setFase('recomecando');
    setFalha('');
    try {
      await recomecarADemo();
      // de volta ao começo: o Hoje, com tudo lido de novo
      location.assign('#/');
      location.reload();
    } catch (e) {
      setFalha(e instanceof Error ? e.message : String(e));
      setFase('parada');
    }
  };
  return (
    <SecaoCurta id="demonstracao" titulo="Demonstração" ajuda="Esta é a instância de demonstração: o PROMeiro sozinho, sem conectores, com programas, pessoas e roteiros inventados. Recomeçar apaga o que foi feito nela e põe os dados de partida de novo, contados a partir de hoje." cor="tem" resumo="dados fictícios · sem conectores">
      {fase === 'recomecando' ? (
        <p className="cfg-teams-estado" role="status" data-demo="recomecando">
          Recomeçando: pondo os dados de partida de novo…
        </p>
      ) : fase === 'confirmando' ? (
        <div className="cfg-demo-confirmar" role="group" aria-label="Recomeçar a demonstração">
          <p className="cfg-teams-estado">Tudo o que foi feito nesta demonstração some, para todo mundo que está nela. Não tem desfazer.</p>
          <div className="cfg-demo-botoes">
            <button type="button" className="botao primario" data-demo="confirmar" onClick={() => void recomecar()}>
              Recomeçar agora
            </button>
            <button type="button" className="botao" onClick={() => setFase('parada')}>
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <div className="cfg-demo-botoes">
          <button type="button" className="botao" data-demo="recomecar" disabled={!podeMudar} title={podeMudar ? undefined : 'No computador'} onClick={() => setFase('confirmando')}>
            Recomeçar a demonstração
          </button>
        </div>
      )}
      {falha && (
        <p className="cfg-falha" role="alert">
          {falha}
        </p>
      )}
    </SecaoCurta>
  );
}

/** A página Sistema (#218), só do administrador: fica fora do caminho, no pé da coluna, e só chama atenção (o aviso
    do topo e a bolinha da coluna) quando algo está errado. */
export function PaginaDoSistema({ e, resumo, celular, historico, portainer, andamento }: { e: EstadoDaConfiguracao; resumo: ResumoDaPagina; celular: boolean; historico: () => void; portainer: () => void; andamento: () => void }) {
  const [verTudoBanco, setVerTudoBanco] = useState(false);
  const [conexoesAbertas, setConexoesAbertas] = useState(true);
  const [busca, setBusca] = useBuscaDaTela();
  const { secoes } = e;
  const ve = (...t: string[]) => casaComABusca(busca, ...t);
  // #436: as seções de um conector só existem com ele configurado
  const tem = secoes ? secoesDoSistema(secoes, { demonstracao: ehDemonstracao() }) : null;
  const vistas = secoes && tem
    ? {
        conexoes: tem.conexoes && ve('conexões quadro do trello base do teable tabelas', secoes.conexoes.quadro?.nome ?? '', secoes.conexoes.base?.nome ?? '', ...secoes.conexoes.tabelas.map((t) => t.nome)),
        banco: !!secoes.banco && ve('banco e backup'),
        virada: tem.virada && ve('pauta no teable virada'),
        // #437: a demonstração ignora as variáveis do stack (não há o que apagar de lá) e não fala de onde elas moram
        portainer: !ehDemonstracao() && ve('pode apagar do portainer variáveis'),
        // na demonstração (#428), a entrada é a dela: a senha da rede local não existe
        senha: !ehDemonstracao() && ve('senha da rede local'),
        demo: ehDemonstracao() && ve('demonstração recomeçar dados de partida fictícios'),
        andamento: tem.andamento && ve('andamento meta etapas critérios de saída github'),
        producoes: tem.carga && ve('carga das produções teable recarregar começar do zero'),
        aviso: tem.aviso && ve('aviso do trello webhook segredo endereço', ...(secoes.avisoDoTrello?.faltam ?? [])),
        copia: !!secoes.copiaDosCadastros && ve('cópia dos cadastros teable fila reenvio presa'),
      }
    : null;
  return (
    <>
      <CabecaDaPagina titulo="Sistema" quem="só o admin" resumo={resumo} celular={celular} />
      <BuscaDaTela valor={busca} mudar={setBusca} ativa={!e.trocando} dica="Buscar no sistema ou no histórico" rotulo="Buscar no Sistema" />
      {secoes && <AvisoDoTopo conexoes={secoes.conexoes} />}
      {!secoes || !vistas ? (
        <p className="cfg-lendo">Lendo…</p>
      ) : (
        <div className="cfg-grade">
          {vistas.demo && <DemonstracaoCurta podeMudar={!celular} />}
          {vistas.conexoes && <SecaoDasConexoes conexoes={secoes.conexoes} aberta={conexoesAbertas} alternar={() => setConexoesAbertas((v) => !v)} podeMudar={!celular} trocar={e.setTrocando} />}
          {vistas.banco && secoes.banco && (
            <section className="cfg-secao" aria-labelledby="cfg-banco" data-secao="banco">
              <TopoDaSecao id="cfg-banco" titulo="Banco e backup" ajuda={AJUDA_DO_BANCO} cor={resumoDoBanco(secoes.banco).cor} resumo={resumoDoBanco(secoes.banco).texto} verTudo={verTudoBanco} alternarVerTudo={() => setVerTudoBanco((v) => !v)} />
              <div className="cfg-secao-corpo">
                <EstadoDoBanco banco={secoes.banco} />
                {verTudoBanco && <TamanhosDoBancoNaTela />}
              </div>
            </section>
          )}
          {vistas.virada && secoes.virada && (
            <section className="cfg-secao" aria-labelledby="cfg-virada" data-secao="virada">
              <TopoDaSecao
                id="cfg-virada"
                titulo="Pauta no Teable"
                ajuda={AJUDA_DA_VIRADA}
                cor={secoes.virada.ligada ? 'ok' : secoes.virada.tabela ? 'tem' : 'falta'}
                resumo={secoes.virada.ligada ? 'ligada · o PROMeiro grava' : 'desligada · o n8n grava'}
                verTudo={null}
                alternarVerTudo={() => {}}
              />
              <div className="cfg-secao-corpo">
                <ChaveDaVirada virada={secoes.virada} podeMudar={!celular} mudou={(virada) => e.setSecoes((s) => (s ? { ...s, virada } : s))} />
              </div>
            </section>
          )}
          {vistas.andamento && <AndamentoCurto abrir={andamento} />}
          {vistas.aviso && secoes.avisoDoTrello && <AvisoDoTrelloCurto aviso={secoes.avisoDoTrello} />}
          {vistas.copia && secoes.copiaDosCadastros && <CopiaDosCadastrosCurta copia={secoes.copiaDosCadastros} />}
          {vistas.producoes && <ProducoesCurto podeMudar={!celular} />}
          {vistas.portainer && <PortainerEmNumeros abrir={portainer} />}
          {vistas.senha && (
            <SecaoCurta id="senha" titulo="Senha da rede local" ajuda="A sua senha para entrar pelo IP ou pelo nome da máquina, sem o Cloudflare Access. O servidor guarda só o hash." cor="ok" resumo="só para o acesso pela rede">
              <SenhaDaRede podeMudar={!celular} />
            </SecaoCurta>
          )}
          <HistoricoCurto abrir={historico} busca={busca} />
        </div>
      )}
      {e.trocando && secoes && <DialogoDeTrocar o={e.trocando} conexoes={secoes.conexoes} voltar={() => e.setTrocando(null)} trocou={e.trocou} />}
    </>
  );
}
