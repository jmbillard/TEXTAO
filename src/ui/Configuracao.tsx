import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { SUAVE } from './cena';
import { semMovimento } from './util';
import { useTopoQueVolta } from './topoQueVolta';
import { haCorrecaoDeGrafia, ignorarNomeNovo, instanciaDasPaginas, permissoesDaConfiguracao, pode, souAdministrador, temConector, type WebhookDoTeams } from '../dados/armazenamento';
import { contarPendencias } from '../dados/pendencias';
import { useRelerQuandoMudar } from './apagarDoCard';
import { ehDemonstracao } from '../dados/demonstracao';
import { ilhasRepetidas, rotuloDaIlha } from '../modelo/ilhas';
import { paginaQueAbre, paginasQueVe, type IdDaPagina } from '../modelo/paginasDaConfiguracao';
import { useTelaDeCelular } from './faixa';
import { BotaoDeVoltar, FalhaDaLeitura } from './pecas';
import { useIlhas } from './IlhasNosCadastros';
import { ColunaDaConfiguracao, type ResumoDaPagina } from './ColunaDaConfiguracao';
import { useEstadoDaConfiguracao, type EstadoDaConfiguracao } from './estadoDaConfiguracao';
import { DialogoDeConferir, plural, tituloParaOFoco } from './pecasDaConfiguracao';
import { PaginaDaEdicao, PaginaDoDesign } from './PautaEEscalaDaConfiguracao';
import { PaginaDosFilmes } from './FilmesDaConfiguracao';
import { PaginaDoTrello } from './TrelloEPracasDaConfiguracao';
import { PaginaDoTeams, resumoDoTeams, useWebhooksDoTeams } from './TeamsDaConfiguracao';
import { PaginaDoSistema, errosDoSistema } from './SistemaDaConfiguracao';
import { PaginaDasPessoas } from './PessoasDaConfiguracao';
import { PaginaDoAndamento } from './Andamento';
import { PaginaDaCorrecaoDeGrafia } from './CorrecaoDeGrafia';
import { PaginaDoHistorico } from './HistoricoDaConfiguracao';
import { PaginaDosPadeiros, resumoDosPadeiros, usePadeiros } from './PadeirosDaConfiguracao';
import { PaginaDoPortainer } from './PortainerDaConfiguracao';
import { PaginaDasPreferencias } from './PaginaDasPreferencias';
import { PaginaDasAtracoes, resumoDasAtracoes, useAtracoes } from './AtracoesDaConfiguracao';
import './configuracao.css';

/* A Configuração (#72), por assunto (#218): uma página por assunto, numa coluna à esquerda que recolhe até ficar só
   com os ícones e as bolinhas de atenção (lembrada por pessoa). Cada página só aparece para quem tem a permissão
   dela: Pessoas e papéis, Atrações (#220), Edição e Design (#368: eram a Pauta e escala; a Arte virou Design em
   12/12/2026), Filmes, Trello e praças, Teams (#388) e, no pé, o Sistema, que só chama atenção quando algo está errado.
   O que pede atenção vai na bolinha da coluna e na seção que cuida dele; a contagem, na `Conta` de cada seção. O que
   muda fica num rascunho até "Conferir e salvar", na barra de baixo, que vale para todas as páginas (estadoDaConfiguracao.ts). No celular, só consulta, e a
   coluna vira uma fila de pílulas no topo. A lupa do topo busca na página aberta. As Pendências (#/pendencias) abrem
   aqui, no lugar da página, com a coluna à vista: a tela continua montada, e os rascunhos são descartados na entrada,
   como ao sair dela. */

interface Props {
  /** a página pedida no endereço (#/configuracao/edicao; o antigo #/configuracao/pauta leva à Edição, #368); sem ela, a primeira que a pessoa vê. O Andamento (#242,
      #/configuracao/andamento) é uma página do Sistema, só do admin, como o Histórico e o Portainer (#330); a Correção
      de grafia (#267, #/configuracao/grafia), uma página ao lado da Edição, de quem tem a manutenção */
  pagina?: IdDaPagina | 'historico' | 'portainer' | 'andamento' | 'grafia';
  irPara: (pagina: IdDaPagina) => void;
  /** abre o Histórico (#78), uma página do Sistema */
  historico: () => void;
  /** abre "Pode apagar do Portainer" (#79), uma página do Sistema */
  portainer: () => void;
  /** abre o Andamento (#242), o painel da meta, dentro do Sistema */
  andamento: () => void;
  /** abre a Correção de grafia (#267), ao lado da Edição */
  grafia?: () => void;
  avisar: (texto: string) => void;
  /** a barra do topo do app (#209): o logo, os caminhos, a lupa e o perfil */
  topo?: ReactNode;
  /** abre o Banco de atrações, a aba da Agenda da Fila onde mora o cadastro das atrações */
  abrirOBanco: () => void;
  /** abre as Pendências (#595): só para quem as vê (`veAsPendencias`); sem ele, a coluna não tem a porta */
  pendencias?: () => void;
  /** as Pendências abertas (#/pendencias), no lugar da página; elas dizem a `contou` quantos itens têm */
  nasPendencias?: (contou: (n: number) => void) => ReactNode;
  /** o e-mail de quem está usando, dono da cor nas Preferências (sem ele, a cor não aparece) */
  email: string;
}

/** Quantos itens as Pendências têm (#595), para a bolinha da porta; 0 enquanto conta ou se a contagem falha (a porta
    fica, sem bolinha). Conta de novo ao entrar nelas, ao sair e quando algo muda; com elas abertas, a tela diz o número
    (`contou`). */
function useQuantasPendencias(le: boolean, abertas: boolean) {
  const [n, setN] = useState(0);
  const pedido = useRef(0);
  const contar = useCallback(() => {
    if (!le) return;
    const meu = ++pedido.current;
    contarPendencias().then(
      (total) => meu === pedido.current && setN(total),
      () => {},
    );
  }, [le]);
  useEffect(contar, [contar, abertas]);
  useRelerQuandoMudar(contar);
  // o que a tela diz vale sobre a contagem que ainda está no caminho
  const contou = useCallback((total: number) => {
    pedido.current++;
    setN(total);
  }, []);
  return [n, contou] as const;
}

export function Configuracao({ pagina, irPara, historico, portainer, andamento, grafia, avisar, topo, abrirOBanco, pendencias, nasPendencias, email }: Props) {
  const celular = useTelaDeCelular();
  const admin = souAdministrador();
  // sem servidor, nenhuma: só as Preferências
  const permissoes = useMemo(() => permissoesDaConfiguracao(), []);
  // #436: as páginas desta instância (sem o Trello, a das praças é só "Praças"; sem os Filmes, a deles sai)
  const instancia = instanciaDasPaginas();
  const paginas = paginasQueVe(permissoes, instancia);
  // o Andamento (#242), o Histórico e o Portainer (#330) moram no Sistema: a coluna marca o Sistema
  // #437, #448: na demonstração, que ignora as variáveis do stack, o Andamento sem o GitHub não existe (o endereço dele
  // leva ao Sistema), e o "Pode apagar do Portainer" também não; no PROMeiro de verdade, ele fica com o aviso do que falta
  const noAndamento = pagina === 'andamento' && admin && (temConector('github') || !ehDemonstracao());
  const doSistema = (pagina === 'historico' || (pagina === 'portainer' && !ehDemonstracao())) && admin ? pagina : null;
  // a Correção de grafia (#267) mora ao lado da Edição: a coluna marca a Edição (ou a primeira que a pessoa vê)
  const naGrafia = pagina === 'grafia' && haCorrecaoDeGrafia();
  const emPendencias = !!nasPendencias;
  // no celular, #/configuracao é a lista das páginas
  const naLista = celular && !pagina && !emPendencias;
  const aberta = noAndamento || doSistema ? 'sistema' : paginaQueAbre(naGrafia ? 'edicao' : pagina, permissoes, instancia);
  const estado = useEstadoDaConfiguracao({ avisar, admin, permissoes, celular });
  const ilhas = useIlhas(paginas.some((p) => p.id === 'edicao'), avisar);
  const atracoes = useAtracoes(paginas.some((p) => p.id === 'atracoes'));
  // os Padeiros (#603): lidos por quem vê a página, para a bolinha da coluna
  const padeiros = usePadeiros(paginas.some((p) => p.id === 'padeiros'));
  const [nPendencias, contouAsPendencias] = useQuantasPendencias(!!pendencias, emPendencias);
  // os endereços do Teams (#388): lidos à parte, por quem vê a página
  const teams = useWebhooksDoTeams(paginas.some((p) => p.id === 'teams'));
  // o endereço do cartão da pauta salvo agora na página Teams vale na Edição na hora (a linha de estado e a coluna),
  // sem reler a Configuração (que descartaria os rascunhos das outras páginas)
  const e = useMemo(() => comOEnderecoDaPauta(estado, teams.cartoes), [estado, teams.cartoes]);
  // os nomes que a pauta não reconhece (#220): o aviso da Edição, que some quando a pessoa ignora
  const [ignorados, setIgnorados] = useState<string[]>([]);
  const nomesNovos = atracoes.dados && {
    nomes: (atracoes.dados.nomesNovos ?? []).filter((n) => !ignorados.includes(n.nome)),
    teable: atracoes.dados.teableEditores ?? '',
    ignorar: pode('cadastros')
      ? (nome: string) => {
          setIgnorados((l) => [...l, nome]);
          ignorarNomeNovo(nome).then(
            () => avisar(`${nome} fica na pauta como está. O PROMeiro não pergunta de novo.`),
            (x: Error) => (setIgnorados((l) => l.filter((n) => n !== nome)), avisar(x.message || 'Não consegui guardar a resposta.')),
          );
        }
      : undefined,
  };
  const base = resumosDasPaginas(e, ilhas.dados?.ilhas ?? null);
  const nNomes = nomesNovos?.nomes.length ?? 0;
  const resumos = {
    ...base,
    atracoes: resumoDasAtracoes(atracoes),
    teams: resumoDoTeams(teams),
    padeiros: resumoDosPadeiros(padeiros),
    edicao: nNomes ? { ...base.edicao, n: base.edicao.n + nNomes, cor: base.edicao.cor === 'falta' ? 'falta' : 'tem', destaque: [base.edicao.destaque, plural(nNomes, 'nome que a pauta não reconhece', 'nomes que a pauta não reconhece')].filter(Boolean).join(' · ') } : base.edicao,
  } satisfies Record<IdDaPagina, ResumoDaPagina>;

  // entrar nas Pendências descarta o que não foi salvo (como sair da tela); voltar delas lê de novo o que elas mudam
  const estavaEmPendencias = useRef(emPendencias);
  useLayoutEffect(() => {
    if (emPendencias) {
      e.descartar();
      e.setConferencia(null);
      ilhas.abrir(null);
    } else if (estavaEmPendencias.current) {
      e.carregar();
      void atracoes.carregar();
      void atracoes.carregarSem();
    }
    estavaEmPendencias.current = emPendencias;
    // só na entrada e na saída: as funções do estado mudam a cada desenho
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [emPendencias]);

  // a barra do topo que volta (#232): rolando para cima, ela reaparece presa no alto, deslizando
  const topoDaPagina = useTopoQueVolta();
  // a troca de página (#232): a página nova chega subindo de leve, como as listas que chegam; com o movimento reduzido,
  // troca sem animar
  const principal = useRef<HTMLDivElement & HTMLElement>(null);
  // para onde o foco vai ao fechar o Conferir: a barra; se ela não volta (salvou), o último controle que recebeu o
  // foco; se ele saiu com o editor da praça, o título da página
  const mexido = useRef<HTMLElement | null>(null);
  const depoisDeConferir = () => {
    const barra = document.querySelector<HTMLElement>('.cfg-barra-salvar');
    if (barra) return barra;
    if (mexido.current?.isConnected && !mexido.current.closest('.cfg-editor, .cfg-praca.nova, [inert], :disabled')) return mexido.current;
    return tituloParaOFoco();
  };
  const vista = emPendencias ? 'pendencias' : noAndamento ? 'andamento' : doSistema ? doSistema : naGrafia ? 'grafia' : aberta;
  const paginaAntes = useRef(vista);
  useLayoutEffect(() => {
    if (paginaAntes.current === vista) return;
    paginaAntes.current = vista;
    const el = principal.current;
    if (!el || typeof el.animate !== 'function' || semMovimento()) return;
    const a = el.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: SUAVE });
    return () => a.cancel();
  }, [vista]);

  const voltarALista = <BotaoDeVoltar className="cfg-voltar" rotulo="Configuração" voltar={() => (window.location.hash = '#/configuracao')} />;

  return (
    // nas Pendências, a barra do topo rola com a página: elas têm a barra delas presa no alto
    <div className={`pagina configuracao ${celular ? 'no-celular' : ''}`} data-topo={emPendencias ? undefined : topoDaPagina.estado} data-topo-anima={(!emPendencias && topoDaPagina.anima) || undefined}>
      {topo}
      <div className="cfg-casca">
        {(!celular || naLista) && <ColunaDaConfiguracao paginas={paginas} aberta={emPendencias ? 'pendencias' : aberta} resumos={resumos} irPara={irPara} celular={celular} pendencias={pendencias && { n: nPendencias, ir: pendencias }} />}
        {nasPendencias ? (
          <div className="cfg-pendencias" ref={principal}>
            {celular && voltarALista}
            {nasPendencias(contouAsPendencias)}
          </div>
        ) : !naLista && (
        <main className="cfg" data-pagina={vista} ref={principal} onFocus={(ev) => (mexido.current = ev.target)}>
          {celular && voltarALista}
          {noAndamento ? (
            <PaginaDoAndamento />
          ) : doSistema === 'historico' ? (
            <PaginaDoHistorico celular={celular} avisar={avisar} />
          ) : doSistema === 'portainer' ? (
            <PaginaDoPortainer avisar={avisar} />
          ) : naGrafia ? (
            <PaginaDaCorrecaoDeGrafia celular={celular} />
          ) : aberta === 'preferencias' ? (
            <PaginaDasPreferencias email={email} avisar={avisar} />
          ) : aberta === 'teams' ? (
            <PaginaDoTeams t={teams} resumo={resumos.teams} celular={celular} avisar={avisar} />
          ) : aberta === 'padeiros' ? (
            <PaginaDosPadeiros p={padeiros} resumo={resumos.padeiros} />
          ) : aberta === 'atracoes' ? (
            <PaginaDasAtracoes a={atracoes} resumo={resumos.atracoes} abrirOBanco={abrirOBanco} />
          ) : e.falha ? (
            <FalhaDaLeitura className="cfg-falha" tentar={e.carregar}>
              {e.falha}
            </FalhaDaLeitura>
          ) : aberta === 'edicao' ? (
            <PaginaDaEdicao e={e} ilhas={ilhas} resumo={resumos.edicao} celular={celular} nomesNovos={nomesNovos ?? undefined} avisar={avisar} grafia={haCorrecaoDeGrafia() ? grafia : undefined} />
          ) : aberta === 'design' ? (
            <PaginaDoDesign e={e} resumo={resumos.design} celular={celular} avisar={avisar} />
          ) : aberta === 'pessoas' ? (
            <PaginaDasPessoas e={e} resumo={resumos.pessoas} celular={celular} avisar={avisar} />
          ) : aberta === 'filmes' ? (
            <PaginaDosFilmes e={e} resumo={resumos.filmes} celular={celular} />
          ) : aberta === 'trello' ? (
            <PaginaDoTrello e={e} resumo={resumos.trello} />
          ) : (
            <PaginaDoSistema e={e} resumo={resumos.sistema} celular={celular} historico={historico} portainer={portainer} andamento={andamento} />
          )}
        </main>
        )}
      </div>

      {!emPendencias && ((e.podeMudar && e.nMudancas > 0) || (e.podeMudarTurnos && e.semTrello > 0)) && !e.conferencia && (
        <div className="cfg-barra" role="region" aria-label="Mudanças">
          <span className="cfg-barra-n">{plural(e.nMudancas, 'mudança', 'mudanças')}</span>
          <button type="button" className="cfg-barra-descartar" onClick={e.descartar}>
            Descartar
          </button>
          <button type="button" className="cfg-barra-salvar" onClick={() => void e.conferir()}>
            Conferir e salvar
          </button>
        </div>
      )}
      {e.conferencia && <DialogoDeConferir conferencia={e.conferencia} novas={e.novas} voltar={() => e.setConferencia(null)} salvar={() => void e.salvar()} volta={depoisDeConferir} />}
    </div>
  );
}

/** O estado da Configuração com o "falta o endereço" do cartão da pauta pelo que a página Teams sabe agora (#388). */
function comOEnderecoDaPauta(e: EstadoDaConfiguracao, cartoes: WebhookDoTeams[] | null): EstadoDaConfiguracao {
  const pauta = cartoes?.find((c) => c.cartao === 'pauta');
  if (!pauta || !e.daPauta) return e;
  const falta = pauta.salvo ? [] : ['pauta'];
  if (falta.join() === e.daPauta.teams.falta.join()) return e;
  return { ...e, daPauta: { ...e.daPauta, teams: { ...e.daPauta.teams, falta } } };
}

/** O resumo da página que nunca pede atenção (as Preferências): sem bolinha e sem nada a dizer. */
const SEM_ATENCAO: ResumoDaPagina = { n: 0, cor: 'ok', destaque: '', partes: [] };

/** A bolinha de cada página na coluna (quantos pedem atenção e o que é, na dica da coluna recolhida). O Sistema leva
    também a linha do topo, só com o que está errado. */
function resumosDasPaginas(e: EstadoDaConfiguracao, ilhas: Parameters<typeof ilhasRepetidas>[0] | null): Record<Exclude<IdDaPagina, 'atracoes' | 'teams' | 'padeiros'>, ResumoDaPagina> {
  const lendo: ResumoDaPagina = { n: 0, cor: 'ok', destaque: '', partes: [] };
  const { trello: comTrello, teams: comTeams } = instanciaDasPaginas();
  // Pessoas e papéis: quem espera o OK e as novidades da produção da arte
  const p = e.pessoas;
  const esperam = (p?.pessoas ?? []).filter((x) => x.grupo === 'esperando' || x.grupo === 'comOk').length;
  const novidades = p?.novidades.length ?? 0;
  const pessoas: ResumoDaPagina = e.falhaDasPessoas
    ? { n: 0, cor: 'falta', destaque: 'não consegui ler as pessoas', partes: [] }
    : !p
      ? lendo
      : {
          n: esperam + novidades,
          cor: esperam + novidades ? 'tem' : 'ok',
          destaque: [esperam && `${plural(esperam, 'pessoa espera', 'pessoas esperam')} o seu OK`, novidades && plural(novidades, 'novidade', 'novidades')].filter(Boolean).join(' · '),
          partes: [plural((p.pessoas ?? []).filter((x) => x.grupo === 'comPapel').length, 'pessoa', 'pessoas'), plural(p.papeis?.length ?? 0, 'papel', 'papéis')],
        };

  // Edição (#368, era a Pauta e escala): as ilhas repetidas e o cartão do Teams que não foi
  const repetidas = ilhasRepetidas(ilhas ?? []);
  const t = e.daPauta;
  // #437: sem o Teams, a Edição não cobra nem conta o cartão dele
  const teamsFalhou = comTeams && !!t && (t.teams.falta.length > 0 || (t.teams.ultimo !== null && !t.teams.ultimo.ok));
  const edicao: ResumoDaPagina = {
    n: repetidas.length + (teamsFalhou ? 1 : 0),
    cor: repetidas.length || teamsFalhou ? 'tem' : 'ok',
    destaque: [...repetidas.map((g) => `${rotuloDaIlha(g[0])} ${g.length === 2 ? 'duas vezes' : `${g.length} vezes`}`), teamsFalhou && (t!.teams.falta.length ? 'o cartão do Teams sem o endereço' : 'o último cartão do Teams não foi')].filter(Boolean).join(' · '),
    partes: [t && plural(t.turnos.salvo.length, 'turno da edição', 'turnos da edição'), ilhas && plural(ilhas.length, 'ilha', 'ilhas'), comTeams && t && plural(t.teams.horarios.length, 'horário do cartão', 'horários do cartão')].filter((x): x is string => !!x),
  };

  // Design (#368): os turnos e a escala do design não pedem atenção na coluna
  const design: ResumoDaPagina = { n: 0, cor: 'ok', destaque: '', partes: t ? [plural(t.turnosDaArte.salvo.length, 'turno do design', 'turnos do design')] : [] };

  // Filmes: as exceções (o ligado à mão não pede nada)
  const f = e.estadoFilmes;
  const fe = f?.excecoes.filter((l) => l.problema).length ?? 0;
  const filmes: ResumoDaPagina = !e.secoes
    ? lendo
    : {
        n: fe,
        cor: (comTrello && e.secoes.filmes.erro) || e.secoes.filmes.foraDoAr ? 'falta' : fe ? 'tem' : 'ok',
        destaque: e.secoes.filmes.foraDoAr ? 'o Trello não responde' : fe ? `${plural(fe, 'ligação pede', 'ligações pedem')} você` : '',
        partes: [f && plural(f.sessoes.length, 'sessão', 'sessões'), e.rascunhoFilmes?.praca && `os cards vão para a praça ${e.rascunhoFilmes.praca}`, f?.lista.nome && `lista ${f.lista.nome}`].filter((x): x is string => !!x),
      };

  // Trello e praças: as exceções das praças e do card
  const pe = e.estado?.excecoes.filter((l) => l.problema).length ?? 0;
  const ce = (e.estadoCard?.excecoes.filter((l) => l.problema).length ?? 0) + (e.estadoCard?.doFilme.some((l) => l.problema) ? 1 : 0);
  const fora = e.secoes?.pracas.foraDoAr;
  const trello: ResumoDaPagina = !e.secoes
    ? lendo
    : {
        n: pe + ce,
        // #436: sem o Trello nesta instância, a falta dele não acende a página
        cor: fora || (comTrello && e.secoes.pracas.erro) ? 'falta' : pe + ce ? 'tem' : 'ok',
        destaque: fora ? 'o Trello não responde' : pe + ce ? plural(pe + ce, 'exceção', 'exceções') : '',
        partes: [e.secoes.conexoes.quadro && `quadro ${e.secoes.conexoes.quadro.nome || e.secoes.conexoes.quadro.id}`, e.completo && plural(e.completo.pracas.length, 'praça', 'praças'), e.estadoCard && comTrello && plural(e.estadoCard.itens.length, 'campo do card', 'campos do card')].filter((x): x is string => !!x),
      };

  // Sistema: só chama atenção quando algo está errado
  const erros = e.secoes ? errosDoSistema(e.secoes) : [];
  const sistema: ResumoDaPagina = !e.secoes ? lendo : { n: erros.length, cor: erros.length ? 'falta' : 'ok', destaque: erros.join(' · '), partes: [] };

  return { preferencias: SEM_ATENCAO, pessoas, edicao, design, filmes, trello, sistema };
}
