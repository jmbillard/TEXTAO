import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { conferirConfiguracao, lerConfiguracao, lerPessoas, mudarPessoas, salvarConfiguracao, temConector, type AcaoNasPessoas, type MudancasDaConfiguracao, type PessoasDaConfiguracao, type SecoesDaConfiguracao, type SecoesDaPauta } from '../dados/armazenamento';
import { desfazerAMao, estadoDasPracas, oQueMuda, pracasNovas, type ConferenciaDasPracas, type LigacoesDasPracas } from '../modelo/ligarPeloNome';
import { desfazerAMaoDoCard, estadoDoCard, ligarAMaoNoCard, oQueMudaNoCard, type LigacoesDoCard } from '../modelo/ligarOCard';
import { desfazerAMaoDosFilmes, estadoDosFilmes, ligarAMaoNosFilmes, oQueMudaNosFilmes, type LigacoesDosFilmes } from '../modelo/ligarOsFilmes';
import { letrasDeFabrica, type Praca } from '../modelo/pracas';
import type { TurnoDaEscala } from '../modelo/escala';
import { horariosArrumados, oQueMudaNosHorarios, type HorarioDoCartao } from '../modelo/horariosDoCartao';
import { comANova, type Escolha, type EscolhaNoCard, type Nova } from './TrelloEPracasDaConfiguracao';
import type { EscolhaNosFilmes } from './FilmesDaConfiguracao';
import { mudancasNosTurnos } from './PautaEEscalaDaConfiguracao';
import { podeMudarASecao, veASecao, veSecoesDaPauta } from '../modelo/paginasDaConfiguracao';
import { manterOMexido } from '../modelo/manterOMexido';
import { codigosArrumados, oQueMudaNosCodigos, type CodigoDeVersao } from '../modelo/codigosDeVersao';

/* O estado da Configuração (#218): o que o servidor mandou e os rascunhos de cada seção, que as páginas mostram e a
   barra "N mudanças" confere e salva juntos (as páginas mudaram, o fluxo de conferir antes de salvar não). Quem não é
   administrador recebe só os turnos e o cartão do Teams, e muda cada seção pela sua permissão (#373): os turnos da
   edição pela Escala da edição, os da arte pela escala da arte, o cartão do Teams pela pauta. As duas de turnos
   aparecem para quem tem uma das três; a que não é sua fica só para ler (#380). */

export type Conferencia = { estado: 'conferindo' } | { estado: 'pronta'; r: ConferenciaDasPracas; salvando?: boolean };

export function useEstadoDaConfiguracao({ avisar, admin, permissoes, celular }: { avisar: (t: string) => void; admin: boolean; permissoes: readonly string[]; celular: boolean }) {
  const pauta = veSecoesDaPauta(permissoes);
  /** As seções de turnos e do Teams que a pessoa vê (#380) e as que muda (#373); o administrador, todas. */
  const veSecao = useMemo(() => ({ turnos: admin || veASecao('turnos', permissoes), turnosDaArte: admin || veASecao('turnosDaArte', permissoes), turnosDePlantao: admin || veASecao('turnosDePlantao', permissoes), teams: temConector('teams') && (admin || veASecao('teams', permissoes)) }), [admin, permissoes]);
  const minhasSecoes = useMemo(() => ({ turnos: admin || podeMudarASecao('turnos', permissoes), turnosDaArte: admin || podeMudarASecao('turnosDaArte', permissoes), turnosDePlantao: admin || podeMudarASecao('turnosDePlantao', permissoes), teams: admin || podeMudarASecao('teams', permissoes) }), [admin, permissoes]);
  const [secoes, setSecoes] = useState<SecoesDaConfiguracao | null>(null);
  const [daPauta, setDaPauta] = useState<SecoesDaPauta | null>(null);
  const secao = secoes?.pracas ?? null;
  const [falha, setFalha] = useState('');
  const [rascunho, setRascunho] = useState<LigacoesDasPracas | null>(null);
  const [rascunhoCard, setRascunhoCard] = useState<LigacoesDoCard | null>(null);
  const [escolhaCard, setEscolhaCard] = useState<EscolhaNoCard | null>(null);
  const [rascunhoFilmes, setRascunhoFilmes] = useState<LigacoesDosFilmes | null>(null);
  const [escolhaFilmes, setEscolhaFilmes] = useState<EscolhaNosFilmes | null>(null);
  const [editando, setEditando] = useState<string | null>(null);
  const [escolha, setEscolha] = useState<Escolha | null>(null);
  const [conferencia, setConferencia] = useState<Conferencia | null>(null);
  const [nova, setNova] = useState<Nova | null>(null);
  // as praças salvas agora que o n8n ainda não conhece (o aviso fica até sair da tela)
  const [n8nPendente, setN8nPendente] = useState<string[]>([]);
  const [trocando, setTrocando] = useState<'quadro' | 'base' | null>(null);
  const [pessoas, setPessoas] = useState<PessoasDaConfiguracao | null>(null);
  const [falhaDasPessoas, setFalhaDasPessoas] = useState('');
  // os turnos da edição (#124), os da montagem da pauta: o rascunho, como o das praças
  const [rascunhoTurnos, setRascunhoTurnos] = useState<TurnoDaEscala[] | null>(null);
  // os turnos da arte (#175): o rascunho, como o dos turnos da edição
  const [rascunhoDaArte, setRascunhoDaArte] = useState<TurnoDaEscala[] | null>(null);
  // os turnos de plantão da arte (#384): o rascunho, como o dos turnos da arte
  const [rascunhoDePlantao, setRascunhoDePlantao] = useState<TurnoDaEscala[] | null>(null);
  // os horários do cartão da pauta no Teams (#135): o rascunho, como o dos turnos
  const [rascunhoTeams, setRascunhoTeams] = useState<HorarioDoCartao[] | null>(null);
  // o universo dos códigos de versão (#442): o rascunho, como o dos turnos; só o admin muda
  const [rascunhoVersoes, setRascunhoVersoes] = useState<CodigoDeVersao[] | null>(null);

  const fecharEscolha = useCallback(() => setEscolha(null), []);
  const fecharEscolhaCard = useCallback(() => setEscolhaCard(null), []);
  const fecharEscolhaFilmes = useCallback(() => setEscolhaFilmes(null), []);
  /** o último que o servidor mandou: a base para saber o que a pessoa mexeu */
  const recebido = useRef<SecoesDaConfiguracao | SecoesDaPauta | null>(null);
  /** As seções como o servidor mandou: os rascunhos voltam à proposta, ou, com `manter` (a releitura), seguem com o que
      a pessoa mexeu. Só a Pauta e escala, para quem tem só a pauta. */
  const receber = useCallback((s: SecoesDaConfiguracao | SecoesDaPauta, manter = false) => {
    const antes = manter ? recebido.current : null;
    recebido.current = s;
    const novo = <T,>(base: T | undefined, chegou: T) => (rascunho: T | null) => (base !== undefined && rascunho !== null ? manterOMexido(base, rascunho, chegou) : chegou);
    setDaPauta({ turnos: s.turnos, turnosDaArte: s.turnosDaArte, turnosDePlantao: s.turnosDePlantao, teams: s.teams, versoes: s.versoes });
    setRascunhoTurnos(novo(antes?.turnos.salvo, s.turnos.salvo));
    setRascunhoDaArte(novo(antes?.turnosDaArte.salvo, s.turnosDaArte.salvo));
    setRascunhoDePlantao(novo(antes?.turnosDePlantao.salvo, s.turnosDePlantao.salvo));
    setRascunhoTeams(novo(antes?.teams.horarios, s.teams.horarios));
    setRascunhoVersoes(novo(antes?.versoes.salvo, s.versoes.salvo));
    if (!('pracas' in s)) return;
    const completas = antes && 'pracas' in antes ? antes : null;
    setSecoes(s);
    setRascunho(novo(completas?.pracas.proposta, s.pracas.proposta));
    setRascunhoCard(novo(completas?.card.proposta, s.card.proposta));
    setRascunhoFilmes(novo(completas?.filmes.proposta, s.filmes.proposta));
  }, []);
  const carregar = useCallback(() => {
    if (!admin && !pauta) return;
    setFalha('');
    lerConfiguracao()
      .then((s) => receber(s, true))
      .catch((e) => setFalha(e instanceof Error ? e.message : String(e)));
  }, [receber, admin, pauta]);
  useEffect(carregar, [carregar]);
  // as Pessoas vêm à parte: abrir a Configuração olha a produção da arte de novo, sem segurar as outras seções
  useEffect(() => {
    if (!admin) return;
    lerPessoas()
      .then(setPessoas)
      .catch((e) => setFalhaDasPessoas(e instanceof Error ? e.message : String(e)));
  }, [admin]);
  /** Uma ação em Pessoas: vale na hora (sem a barra de salvar). */
  const mudarAsPessoas = async (a: AcaoNasPessoas, feito: string) => {
    try {
      setPessoas(await mudarPessoas(a));
      if (feito) avisar(feito);
      return true;
    } catch (e) {
      avisar(e instanceof Error ? e.message : String(e));
      return false;
    }
  };

  const quadro = secao?.quadro ?? null;
  // o rascunho com a praça nova (o que vai para a conferência)
  const completo = useMemo(() => rascunho && comANova(rascunho, nova, quadro), [rascunho, nova, quadro]);
  const novas = useMemo(() => (completo && secao ? pracasNovas(completo, secao.salvo) : []), [completo, secao]);
  const estado = useMemo(() => (completo && quadro ? estadoDasPracas(completo, quadro, novas) : null), [completo, quadro, novas]);
  // a praça nova conta como uma mudança só (mesmo sem sigla ainda: "Conferir" pede a sigla), com as das outras
  const mudancasDasOutras = useMemo(() => (rascunho && secao && quadro ? oQueMuda(rascunho, secao.salvo, quadro).length : 0), [rascunho, secao, quadro]);
  const mudouPracas = mudancasDasOutras + (nova ? 1 : 0);
  const estadoCard = useMemo(() => (rascunhoCard && quadro ? estadoDoCard(rascunhoCard, quadro) : null), [rascunhoCard, quadro]);
  const mudouCard = useMemo(() => (rascunhoCard && secoes && quadro ? oQueMudaNoCard(rascunhoCard, secoes.card.salvo, quadro).length : 0), [rascunhoCard, secoes, quadro]);
  // a praça dos filmes é uma das praças do rascunho (a nova junto)
  const estadoFilmes = useMemo(() => (rascunhoFilmes && quadro && completo ? estadoDosFilmes(rascunhoFilmes, quadro, completo.pracas) : null), [rascunhoFilmes, quadro, completo]);
  const mudouFilmes = useMemo(() => (rascunhoFilmes && secoes && quadro ? oQueMudaNosFilmes(rascunhoFilmes, secoes.filmes.salvo, quadro).length : 0), [rascunhoFilmes, secoes, quadro]);
  // os turnos não dependem do Trello: mudam mesmo sem o quadro (só não no celular)
  const mudouTurnos = useMemo(() => mudancasNosTurnos(rascunhoTurnos, daPauta?.turnos.salvo), [rascunhoTurnos, daPauta]);
  const mudouDaArte = useMemo(() => mudancasNosTurnos(rascunhoDaArte, daPauta?.turnosDaArte.salvo), [rascunhoDaArte, daPauta]);
  const mudouDePlantao = useMemo(() => mudancasNosTurnos(rascunhoDePlantao, daPauta?.turnosDePlantao.salvo), [rascunhoDePlantao, daPauta]);
  // os horários do cartão também não dependem do Trello
  const mudouTeams = useMemo(() => {
    if (!rascunhoTeams || !daPauta) return 0;
    const arrumados = horariosArrumados(rascunhoTeams);
    if (JSON.stringify(arrumados) === JSON.stringify(daPauta.teams.horarios)) return 0;
    return Math.max(1, oQueMudaNosHorarios(arrumados, daPauta.teams.horarios).length);
  }, [rascunhoTeams, daPauta]);
  const mudouVersoes = useMemo(() => {
    if (!rascunhoVersoes || !daPauta) return 0;
    const arrumados = codigosArrumados(rascunhoVersoes);
    if (JSON.stringify(arrumados) === JSON.stringify(daPauta.versoes.salvo)) return 0;
    return Math.max(1, oQueMudaNosCodigos(arrumados, daPauta.versoes.salvo).length);
  }, [rascunhoVersoes, daPauta]);
  // no celular, só consulta; cada seção, pela sua permissão (#373); os códigos de versão, só o admin (#442)
  const podeMudarSecao = { turnos: !celular && minhasSecoes.turnos, turnosDaArte: !celular && minhasSecoes.turnosDaArte, turnosDePlantao: !celular && minhasSecoes.turnosDePlantao, teams: !celular && minhasSecoes.teams, versoes: !celular && admin };
  const podeMudarTurnos = podeMudarSecao.turnos || podeMudarSecao.turnosDaArte || podeMudarSecao.turnosDePlantao || podeMudarSecao.teams || podeMudarSecao.versoes;
  const semTrello = mudouTurnos + mudouDaArte + mudouDePlantao + mudouTeams + mudouVersoes;
  const nMudancas = mudouPracas + mudouCard + mudouFilmes + semTrello;
  // no celular, só consulta: nada muda; com o Trello fora do ar (#79), Praças, Card e Filmes ficam travados
  const podeMudar = !celular && !!quadro && !secao?.foraDoAr;

  const mudarPraca = (sigla: string, m: Partial<Praca>) => setRascunho((r) => r && { ...r, pracas: r.pracas.map((p) => (p.sigla === sigla ? { ...p, ...m } : p)) });
  const tornarPadrao = (sigla: string) => setRascunho((r) => r && { ...r, pracas: r.pracas.map((p) => ({ ...p, padrao: p.sigla === sigla })) });
  const mover = (de: number, para: number) =>
    setRascunho((r) => {
      if (!r || de === para || para < 0 || para >= r.pracas.length) return r;
      const pracas = [...r.pracas];
      const [p] = pracas.splice(de, 1);
      pracas.splice(para, 0, p);
      return { ...r, pracas };
    });
  /** A praça nova: a sigla nova leva junto o que foi ligado à mão. */
  const mudarNova = (m: Partial<Nova>) => {
    if (!nova) return;
    const n = { ...nova, ...m };
    if (m.sigla !== undefined && n.palavrasSeguem) n.palavras = n.sigla ? [n.sigla] : [];
    if (m.palavras !== undefined) n.palavrasSeguem = false;
    // #560: as letras do selo seguem a sigla até alguém mexer nelas
    if (m.sigla !== undefined && n.letrasSeguem) n.letras = letrasDeFabrica(n.sigla);
    if (m.letras !== undefined) n.letrasSeguem = false;
    const deOutra = (sigla: string) => !!rascunho?.pracas.some((p) => p.sigla === sigla);
    if (m.sigla !== undefined && m.sigla !== nova.sigla && !deOutra(nova.sigla) && !deOutra(n.sigla))
      setRascunho((r) => r && { ...r, aMao: r.aMao.map((k) => (nova.sigla && k.startsWith(`${nova.sigla}.`) ? `${n.sigla}${k.slice(nova.sigla.length)}` : k)) });
    setNova(n);
  };
  const desistirDaNova = () => {
    // a sigla repetida (a conferência recusa) não leva junto o ligado à mão da praça que já tem essa sigla
    if (nova?.sigla && !rascunho?.pracas.some((p) => p.sigla === nova.sigla)) setRascunho((r) => r && { ...r, aMao: r.aMao.filter((k) => !k.startsWith(`${nova.sigla}.`)) });
    setNova(null);
  };
  /** Ligar à mão: o id escolhido, marcado como "ligado à mão". */
  const ligar = (e: Escolha, id: string) => {
    if (nova?.sigla && e.sigla === nova.sigla && e.ponta !== 'campo') setNova({ ...nova, [e.ponta]: id });
    setRascunho((r) => {
      if (!r) return r;
      const aMao = [...new Set([...r.aMao, e.chave])];
      if (e.ponta === 'campo') return { ...r, campoPraca: id, aMao };
      return { ...r, aMao, pracas: r.pracas.map((p) => (p.sigla === e.sigla ? { ...p, [e.ponta]: id } : p)) };
    });
    setEscolha(null);
  };
  /** Desfazer o ligado à mão: volta o que o nome acha (um só), ou fica vazio (vira exceção). */
  const desfazer = (chaves: string[]) => setRascunho((r) => (r && quadro ? desfazerAMao(r, quadro, chaves) : r));

  /** Ligar à mão no card: trocar um campo limpa as opções dele (o nome liga as do campo novo). */
  const ligarNoCard = (item: string, id: string) => {
    setRascunhoCard((r) => (r && quadro ? ligarAMaoNoCard(r, quadro, item, id) : r));
    setEscolhaCard(null);
  };
  /** Os campos copiados do card do filme: marcar ou desmarcar um. */
  const alternarDoFilme = (id: string) => setRascunhoCard((r) => r && { ...r, doFilme: r.doFilme.includes(id) ? r.doFilme.filter((x) => x !== id) : [...r.doFilme, id] });
  const desfazerNoCard = (chaves: string[]) => setRascunhoCard((r) => (r && quadro ? desfazerAMaoDoCard(r, quadro, chaves) : r));
  const ligarNosFilmes = (chave: string, id: string) => {
    setRascunhoFilmes((r) => r && ligarAMaoNosFilmes(r, chave, id));
    setEscolhaFilmes(null);
  };
  const desfazerNosFilmes = (chaves: string[]) => setRascunhoFilmes((r) => (r && quadro ? desfazerAMaoDosFilmes(r, quadro, chaves) : r));
  const mudarFilmes = (m: Partial<LigacoesDosFilmes>) => setRascunhoFilmes((r) => r && { ...r, ...m });
  /** Vai para conferir e salvar só a seção que mudou. */
  const oQueVai = (): MudancasDaConfiguracao => ({
    ...(mudouPracas && completo ? { pracas: completo } : {}),
    ...(mudouCard && rascunhoCard ? { card: rascunhoCard } : {}),
    ...(mudouFilmes && rascunhoFilmes ? { filmes: rascunhoFilmes } : {}),
    ...(mudouTurnos && rascunhoTurnos ? { turnos: rascunhoTurnos } : {}),
    ...(mudouDaArte && rascunhoDaArte ? { turnosDaArte: rascunhoDaArte } : {}),
    ...(mudouDePlantao && rascunhoDePlantao ? { turnosDePlantao: rascunhoDePlantao } : {}),
    ...(mudouTeams && rascunhoTeams ? { teams: rascunhoTeams } : {}),
    ...(mudouVersoes && rascunhoVersoes ? { versoes: rascunhoVersoes } : {}),
  });

  const conferir = async () => {
    if (nova && !nova.sigla) return avisar('Falta a sigla da praça nova.');
    setConferencia({ estado: 'conferindo' });
    try {
      setConferencia({ estado: 'pronta', r: await conferirConfiguracao(oQueVai()) });
    } catch (e) {
      setConferencia(null);
      avisar(e instanceof Error ? e.message : String(e));
    }
  };
  const salvar = async () => {
    if (conferencia?.estado !== 'pronta') return;
    setConferencia({ ...conferencia, salvando: true });
    try {
      const r = await salvarConfiguracao(oQueVai());
      if ('conferencia' in r) return setConferencia({ estado: 'pronta', r: r.conferencia });
      receber(r.secoes);
      setConferencia(null);
      setEditando(null);
      setNova(null);
      // a praça sem opção no Trello (#282) não muda nada no n8n
      const doTrello = novas.filter((sigla) => !completo?.pracas.find((p) => p.sigla === sigla)?.semOpcao);
      if (doTrello.length) setN8nPendente((p) => [...new Set([...p, ...doTrello])]);
      avisar('Salvo. Já vale.');
    } catch (e) {
      setConferencia({ ...conferencia, salvando: false });
      avisar(e instanceof Error ? e.message : String(e));
    }
  };
  /** A barra "Descartar": os rascunhos voltam ao que o servidor mandou. */
  const descartar = () => {
    setRascunho(secao?.proposta ?? null);
    setRascunhoCard(secoes?.card.proposta ?? null);
    setRascunhoFilmes(secoes?.filmes.proposta ?? null);
    setRascunhoTurnos(daPauta?.turnos.salvo ?? null);
    setRascunhoDaArte(daPauta?.turnosDaArte.salvo ?? null);
    setRascunhoDePlantao(daPauta?.turnosDePlantao.salvo ?? null);
    setRascunhoTeams(daPauta?.teams.horarios ?? null);
    setRascunhoVersoes(daPauta?.versoes.salvo ?? null);
    setEditando(null);
    setNova(null);
  };
  /** O quadro ou a base trocados: tudo ligado de novo pelo nome. */
  const trocou = (s: SecoesDaConfiguracao) => {
    receber(s);
    setTrocando(null);
    setNova(null);
    setEditando(null);
    const excecoes = s.pracas.estado?.excecoes.length ?? 0;
    avisar(trocando === 'quadro' ? `Quadro trocado: tudo ligado de novo pelo nome${excecoes ? '. Veja as exceções.' : '.'}` : 'Base trocada: as tabelas foram achadas de novo pelo nome.');
  };

  return {
    secoes,
    setSecoes,
    daPauta,
    secao,
    falha,
    carregar,
    quadro,
    completo,
    rascunho,
    novas,
    estado,
    nova,
    setNova,
    mudarNova,
    desistirDaNova,
    n8n: [...new Set([...n8nPendente, ...novas.filter((sigla) => !completo?.pracas.find((p) => p.sigla === sigla)?.semOpcao)])].filter(Boolean),
    editando,
    setEditando,
    mudarPraca,
    tornarPadrao,
    mover,
    escolha,
    setEscolha,
    fecharEscolha,
    ligar,
    desfazer,
    rascunhoCard,
    estadoCard,
    escolhaCard,
    setEscolhaCard,
    fecharEscolhaCard,
    ligarNoCard,
    alternarDoFilme,
    desfazerNoCard,
    rascunhoFilmes,
    estadoFilmes,
    escolhaFilmes,
    setEscolhaFilmes,
    fecharEscolhaFilmes,
    ligarNosFilmes,
    desfazerNosFilmes,
    mudarFilmes,
    rascunhoTurnos,
    setRascunhoTurnos,
    rascunhoDaArte,
    setRascunhoDaArte,
    rascunhoDePlantao,
    setRascunhoDePlantao,
    rascunhoTeams,
    setRascunhoTeams,
    rascunhoVersoes,
    setRascunhoVersoes,
    podeMudar,
    podeMudarTurnos,
    podeMudarSecao,
    minhasSecoes,
    veSecao,
    nMudancas,
    semTrello,
    conferencia,
    setConferencia,
    conferir,
    salvar,
    descartar,
    trocando,
    setTrocando,
    trocou,
    pessoas,
    setPessoas,
    falhaDasPessoas,
    mudarAsPessoas,
  };
}
export type EstadoDaConfiguracao = ReturnType<typeof useEstadoDaConfiguracao>;
