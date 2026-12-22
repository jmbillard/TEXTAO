import { useCallback, useEffect, useState } from 'react';
import { lerAndamentoDoProjeto, type AndamentoDoProjeto } from '../dados/armazenamento';
import { tituloCurto, type Etapa, type EtapaDoPainel, type PainelDaMeta, type TicketDoPainel } from '../modelo/andamento';
import { Icone } from './icones';
import { BolinhaDeEstado, Vazio } from './pecas';
import { BuscaDaTela, useBuscaDaTela } from './BuscaDaTela';
import { CabecaDaPagina, CartaoDeExcecao, SecaoDaConfiguracao, casaComABusca, plural } from './pecasDaConfiguracao';
import type { NomeIcone } from './icones';
import type { ResumoDaPagina } from './ColunaDaConfiguracao';
import './configuracao.css';
import './andamento.css';
import { Vagas } from './vagas';

/* O Andamento (#92), o painel da meta (#242), em Configuração › Sistema e só para o admin: a meta com as 6 etapas do
   ADR 0006 e a atual destacada (pronta é ter todos os critérios de saída marcados no GitHub), os critérios de saída da
   etapa atual com os tickets que apoiam cada um, o que espera o usuário, o que está em andamento e o que vem depois, e
   o que fechou na semana. Lido do GitHub pelo servidor, guardado alguns minutos ("Lido do GitHub há N min", "Ler de
   novo"); sem token ou com o GitHub fora, diz isso e mostra a última leitura. A lupa do topo busca nos tickets e nos
   critérios. Cada ticket abre a issue no GitHub. Só consulta, no computador e no celular. */

const quando = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' });
const dia = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'numeric', timeZone: 'America/Sao_Paulo' });

/** "agora há pouco", "há 1 min", "há 3 h", "em 12/11/26 09:40". */
export function lidoHa(iso: string, agora = Date.now()) {
  const min = Math.floor((agora - Date.parse(iso)) / 60_000);
  if (min < 1) return 'agora há pouco';
  if (min < 60) return `há ${min} min`;
  if (min < 24 * 60) return `há ${Math.floor(min / 60)} h`;
  return `em ${quando(iso)}`;
}

/** A linha do topo da página (e da seção no Sistema): a etapa atual e quantos critérios faltam; o que espera o usuário. */
export function resumoDoAndamento(dados: AndamentoDoProjeto | null, falha = ''): ResumoDaPagina {
  if (falha) return { n: 1, cor: 'falta', destaque: 'não consegui ler o Andamento', partes: [] };
  if (!dados) return { n: 0, cor: 'ok', destaque: '', partes: ['lendo o GitHub…'] };
  const p = dados.painel;
  const aviso = dados.falta.length ? `falta no Portainer: ${dados.falta.join(' e ')}` : dados.foraDoAr ? 'o GitHub não responde' : '';
  // sem o token, o Andamento só não está ligado (é opcional): pede atenção sem ser erro
  const corDoAviso = dados.foraDoAr ? 'falta' : 'tem';
  if (!p) return { n: aviso ? 1 : 0, cor: aviso ? corDoAviso : 'ok', destaque: aviso, partes: ['nenhuma leitura do GitHub ainda'] };
  const e = p.etapas.find((x) => x.atual);
  const partes = [
    e ? `etapa ${e.ordem}, ${e.etapa}: ${e.criterios.total ? `${e.criterios.feitos} de ${plural(e.criterios.total, 'critério feito', 'critérios feitos')}` : 'sem critérios de saída ainda'}` : 'todas as etapas prontas',
    plural(p.emAndamento.filter((t) => t.situacao === 'em andamento').length, 'em andamento', 'em andamento'),
  ];
  const esperando = p.esperando.length ? plural(p.esperando.length, 'esperando você', 'esperando você') : '';
  return { n: p.esperando.length + (aviso ? 1 : 0), cor: aviso ? corDoAviso : esperando ? 'tem' : 'ok', destaque: [aviso, esperando].filter(Boolean).join(' · '), partes };
}

/** O resumo no topo da própria página (#634): o que falta no Portainer (e o GitHub fora do ar) já está no aviso logo
    abaixo, com o porquê; aqui fica só o resto, e nada quando não há leitura. */
export function resumoNoTopoDoAndamento(dados: AndamentoDoProjeto | null, falha = ''): ResumoDaPagina {
  const r = resumoDoAndamento(dados, falha);
  if (falha || !dados || (!dados.falta.length && !dados.foraDoAr)) return r;
  if (!dados.painel) return { ...r, destaque: '', partes: [] };
  const esperando = dados.painel.esperando.length;
  return { ...r, destaque: esperando ? plural(esperando, 'esperando você', 'esperando você') : '' };
}

/** O painel lido: o hook da página e da seção do Sistema (as duas pedem a mesma rota, guardada no servidor). */
export function useAndamento() {
  const [dados, setDados] = useState<AndamentoDoProjeto | null>(null);
  const [falha, setFalha] = useState('');
  const [lendo, setLendo] = useState(false);
  const carregar = useCallback((deNovo = false) => {
    setFalha('');
    setLendo(true);
    lerAndamentoDoProjeto(deNovo)
      .then(setDados)
      .catch((e) => setFalha(e instanceof Error ? e.message : String(e)))
      .finally(() => setLendo(false));
  }, []);
  useEffect(() => carregar(), [carregar]);
  return { dados, falha, lendo, carregar };
}

const Link = ({ url, children }: { url: string; children: string }) =>
  url.startsWith('https://') ? (
    <a href={url} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  ) : (
    <>{children}</>
  );

const BOLINHA: Record<TicketDoPainel['situacao'], string> = { 'em andamento': 'produzindo', aberto: 'entrada', fechado: 'entregue' };
const ESPERA: Record<NonNullable<TicketDoPainel['espera']>, string> = { 'precisa-info': 'precisa de informação', 'precisa-triagem': 'precisa de triagem', 'pronto-para-humano': 'pronto para você' };

export function PaginaDoAndamento() {
  const { dados, falha, lendo, carregar } = useAndamento();
  const [busca, setBusca] = useBuscaDaTela();
  // o "lido há N min" anda sozinho
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => setAgora(Date.now()), [dados]);

  const p = dados?.painel ?? null;
  const ve = (t: TicketDoPainel) => casaComABusca(busca, `#${t.numero}`, String(t.numero), t.titulo, t.espera ? ESPERA[t.espera] : '');
  const atual = p?.etapas.find((e) => e.atual) ?? null;

  return (
    <div className="andamento">
      <CabecaDaPagina titulo="Andamento" quem="só o admin" resumo={resumoNoTopoDoAndamento(dados, falha)} />
      <BuscaDaTela valor={busca} mudar={setBusca} ativa dica="Buscar um ticket ou um critério" rotulo="Buscar no Andamento" />
      {falha ? (
        <p className="cfg-falha" role="alert">
          {falha}{' '}
          <button className="botao-texto" onClick={() => carregar()}>
            Tentar de novo
          </button>
        </p>
      ) : !dados ? (
        <p className="cfg-lendo">Lendo o GitHub…</p>
      ) : (
        <>
          {/* sem leitura nenhuma, quem diz isso é o aviso de baixo (#634) */}
          {(dados.lidoEm || !dados.falta.length) && (
            <div className="and-lido">
              <span>{dados.lidoEm ? <>Lido do GitHub {lidoHa(dados.lidoEm, agora)}</> : dados.foraDoAr ? '' : 'Nenhuma leitura do GitHub ainda'}</span>
              {!dados.falta.length && (
                <button type="button" className="botao and-ler" onClick={() => carregar(true)} disabled={lendo}>
                  <Icone nome="historico" tam={13} /> {lendo ? 'Lendo…' : 'Ler de novo'}
                </button>
              )}
            </div>
          )}
          {dados.falta.length > 0 && (
            <CartaoDeExcecao
              chave="portainer"
              className="and-falta"
              papel="status"
              titulo={
                <>
                  Para ler ao vivo, falta no Portainer:{' '}
                  {dados.falta.map((n, i) => (
                    <span key={n}>
                      {i > 0 && ' e '}
                      <code>{n}</code>
                    </span>
                  ))}
                </>
              }
              detalhe={
                <>
                  {[dados.falta.includes('GITHUB_TOKEN') && 'GITHUB_TOKEN: um token fine-grained do GitHub, só leitura de Issues do repositório.', dados.falta.includes('GITHUB_REPO') && 'GITHUB_REPO: o repositório, dono/nome.'].filter(Boolean).join(' ')}{' '}
                  {p ? 'Até lá, vale a última leitura guardada.' : 'Ainda não há nenhuma leitura guardada.'}
                </>
              }
            />
          )}
          {dados.foraDoAr && (
            <p className="and-aviso fora" role="status">
              <Icone nome="atencao" tam={14} traco={2.4} />
              <span>
                O GitHub não responde desde {quando(dados.foraDoAr.desde)} ({dados.foraDoAr.motivo}). {p ? 'Vale a última leitura guardada.' : 'Ainda não há nenhuma leitura guardada.'}
              </span>
            </p>
          )}

          <SecaoDaConfiguracao id="and-meta" secao="meta" className="and-secao" icone="etapas" titulo="A meta" ajuda="O PROMeiro vira a ferramenta de gestão da arte, no lugar do Trello, do Teable e do n8n, por etapas e sem dia de virada (ADR 0006)." resumo="pronta é a etapa com todos os critérios de saída marcados">
            <Trilha etapas={p?.etapas ?? null} fixas={dados.etapas} />
          </SecaoDaConfiguracao>

          {p && (
            <>
              <Criterios p={p} atual={atual} busca={busca} ve={ve} />
              <Secao id="esperando" icone="pessoa" titulo="Esperando você" n={p.esperando.length}>
                <Tickets tickets={p.esperando.filter(ve)} busca={busca} comEspera vazio="Nada esperando você." />
              </Secao>
              <Secao id="em-andamento" icone="andamento" titulo="Em andamento e próximos" n={p.emAndamento.length}>
                <Tickets tickets={p.emAndamento.filter(ve)} busca={busca} vazio={atual ? `Nada aberto na etapa ${atual.ordem}.` : 'Todas as etapas estão prontas.'} />
                {p.semEtapa.length > 0 && (
                  <details className="and-sem-etapa">
                    <summary>
                      Sem etapa <small>· {plural(p.semEtapa.length, 'ticket aberto sem o rótulo etapa:*', 'tickets abertos sem o rótulo etapa:*')}</small>
                    </summary>
                    <Tickets tickets={p.semEtapa.filter(ve)} busca={busca} />
                  </details>
                )}
              </Secao>
              <Secao id="fechados" icone="historico" titulo="Fechados na semana" n={p.fechadosNaSemana.length}>
                <Tickets tickets={p.fechadosNaSemana.filter(ve)} busca={busca} comData vazio="Nada fechou nos últimos 7 dias." />
              </Secao>
            </>
          )}
        </>
      )}
    </div>
  );
}

function Secao({ id, icone, titulo, n, children }: { id: string; icone: NomeIcone; titulo: string; n: number; children: React.ReactNode }) {
  // #267: a lista fica montada também vazia, e o vazio entra pela vaga dela (as Vagas), sem aparecer de estalo
  return (
    <SecaoDaConfiguracao id={`and-${id}`} secao={id} className="and-secao" icone={icone} titulo={titulo} conta={{ n, rotulo: plural(n, 'ticket', 'tickets') }} ajuda={AJUDA_DAS_SECOES[id] ?? ''}>
      {children}
    </SecaoDaConfiguracao>
  );
}

const AJUDA_DAS_SECOES: Record<string, string> = {
  esperando: 'Os tickets da etapa que esperam uma resposta sua (o rótulo pronto-para-humano ou precisa-info).',
  'em-andamento': 'Os tickets abertos da etapa atual e os das próximas.',
  fechados: 'Os tickets fechados nos últimos 7 dias.',
};

function Trilha({ etapas, fixas }: { etapas: EtapaDoPainel[] | null; fixas: Etapa[] }) {
  const lista = etapas ?? fixas.map((e) => ({ ...e, pronta: false, atual: false, criterios: { feitos: 0, total: 0 }, issue: null }));
  return (
    <ol className="and-trilha" aria-label="As etapas da meta">
      {lista.map((e) => {
        const sit = e.pronta ? 'pronta' : e.atual ? 'atual' : 'futura';
        return (
          <li key={e.ordem} className="and-etapa" data-sit={sit} aria-current={e.atual ? 'step' : undefined}>
            <span className="and-ponto" aria-hidden="true" />
            <small>Etapa {e.ordem}</small>
            <strong>{e.etapa}</strong>
            <span className="and-etapa-resumo">{e.resumo}</span>
            <span className="and-selo">{e.pronta ? 'pronta' : e.criterios.total ? `${e.criterios.feitos} de ${e.criterios.total} critérios` : e.atual ? 'agora' : 'sem critérios ainda'}</span>
          </li>
        );
      })}
    </ol>
  );
}

function Criterios({ p, atual, busca, ve }: { p: PainelDaMeta; atual: EtapaDoPainel | null; busca: string; ve: (t: TicketDoPainel) => boolean }) {
  const vistos = p.criterios.filter((c) => casaComABusca(busca, c.texto, String(c.n)) || c.tickets.some(ve));
  return (
    <SecaoDaConfiguracao
      id="and-criterios"
      secao="criterios"
      className="and-secao"
      icone="lista"
      titulo={atual ? `Critérios de saída da etapa ${atual.ordem}` : 'Critérios de saída'}
      ajuda="A lista de tarefas da issue da etapa: cada critério marcado no GitHub conta aqui."
      resumo={atual ? `${atual.criterios.feitos} de ${atual.criterios.total} feitos` : ''}
      extra={
        atual?.issue && (
          <a className="botao-texto cfg-abrir" href={atual.issue.url} target="_blank" rel="noopener noreferrer">
            #{atual.issue.numero} no GitHub
          </a>
        )
      }
    >
        {!atual ? (
          <Vazio>Todas as etapas estão prontas.</Vazio>
        ) : !p.criterios.length ? (
          <Vazio>{atual.issue ? `A issue #${atual.issue.numero} não tem a lista de tarefas dos critérios.` : `A etapa ${atual.ordem} ainda não tem a issue dos critérios de saída.`}</Vazio>
        ) : !vistos.length ? (
          <Vazio>Nenhum critério com “{busca.trim()}”.</Vazio>
        ) : (
          <ol className="and-criterios">
            {/* a busca: o critério que entra abre a vaga e o que sai fecha (#261) */}
            <Vagas como="li" itens={vistos} chave={(c) => String(c.n)}>
              {(c) => (
              <div className="and-criterio" data-feito={c.feito || undefined} data-n={c.n}>
                <div className="and-criterio-topo">
                  <BolinhaDeEstado estado={c.feito ? 'ok' : 'falta'} tam="ficha" />
                  <span className="and-criterio-n">{c.n}.</span>
                  <span className="and-criterio-texto">{c.texto}</span>
                  <span className="and-criterio-sit">{c.feito ? 'feito' : 'falta'}</span>
                </div>
                {c.tickets.length > 0 && <Tickets tickets={c.tickets.filter((t) => ve(t) || casaComABusca(busca, c.texto))} busca="" denso />}
              </div>
              )}
            </Vagas>
          </ol>
        )}
    </SecaoDaConfiguracao>
  );
}

function Tickets({ tickets, busca, comEspera = false, comData = false, denso = false, vazio = 'Nenhum ticket.' }: { tickets: TicketDoPainel[]; busca: string; comEspera?: boolean; comData?: boolean; denso?: boolean; vazio?: string }) {
  return (
    <ul className={`and-tickets${denso ? ' denso' : ''}`}>
      <Vagas como="li" itens={tickets} chave={(t) => String(t.numero)} vazio={<Vazio pequeno>{busca.trim() ? `Nenhum ticket com “${busca.trim()}”.` : vazio}</Vazio>}>
        {(t) => (
        <div className="and-ticket" data-numero={t.numero} data-sit={t.situacao}>
          <BolinhaDeEstado estado={BOLINHA[t.situacao]} />
          <span className="and-num">
            <Link url={t.url}>{`#${t.numero}`}</Link>
          </span>
          <span className="and-titulo">{denso ? tituloCurto(t.titulo) : t.titulo}</span>
          {comEspera && t.espera && <span className="and-etiqueta">{ESPERA[t.espera]}</span>}
          {comData && t.fechadoEm ? <span className="and-quando">{dia(t.fechadoEm)}</span> : !comEspera && <span className="and-sit">{t.situacao}</span>}
        </div>
        )}
      </Vagas>
    </ul>
  );
}
