import { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { TituloDaPagina } from './TituloDaPagina';
import { useAoMudar } from './aoVivo';
import { DE_ONDE, SufixoDasVersoes } from './CodigoDasVersoes';
import { noMontar, desfazerADistribuicao, desfazerAPublicacao, devolverADemanda, distribuirNoDia, escalarNoDia, escolherAClaquete, gravarRascunhoDoDia, jaDistribuida, lerAsClaquetesDoMontar, lerRascunhoDoDia, levarParaAPosicao, marcarAusencia, marcarPendencia, moverADemanda, publicarODia, repetirAEscala, motivoDaClaquete, type ClaquetesDoMontar } from '../dados/armazenamento';
import { useApelidos } from '../dados/apelidos';
import { iniciais } from '../dados/cores';
import { demandaNoPadrao, horarioEntendido, horarioNoPadrao, lerDemanda, lerHorario, situacaoNoDia, type DiaDaEscala, type PosicaoDaEscala, type SituacaoNoDia, type TurnoDaEscala } from '../modelo/escala';
import { nomeComparavel } from '../modelo/ligarPeloNome';
import { acrescentarDemanda, escalarNa, lugarDaDemanda, moverDemanda, semEscala, tirarDemanda, type ClaqueteDistribuida } from '../modelo/distribuir';
import type { DemandaParaDistribuir } from '../modelo/ausencias';
import { useArrastar, type ItemArrastado, type LugarDeSoltar } from './arrastar';
import { Alca, BuscaNoMontar, ClaquetesDasProducoes, DeForaDoDia, EscolherDestino, ParaDistribuir, SemEscala, SoParaLer, TravaDaClaquete, VersoesNoMontar, batemNaBusca, motivoEscrito, useForaDaBusca, type Arraste, type Destino } from './ColunaDaPauta';
import { BuscaDaTela, useBuscaDaTela } from './BuscaDaTela';
import { semAcento } from '../modelo/vocabularios';
import { chaveNoDia, cruzarComAProducao, diaEmSaoPaulo, diaVizinho, infoNoPadrao, linhaDaPauta, type ClaqueteParaEscolher } from '../modelo/pauta';
import { CampoDaIlha } from './CampoDaIlha';
import type { Ilha } from '../modelo/ilhas';
import { Icone } from './icones';
import { CaixinhaDoDesfazer } from './desfazer';
import { BotaoDeIncluir, BotaoDeVoltar, CartaoDeAviso, FalhaDaLeitura, Marca, NadaNaBusca, RelativoAMao } from './pecas';
import { ConferirODia, DiaPublicado, FaixaDaPublicacao } from './ConferirPauta';
import { AusenciasDoDia } from './AusenciasDaPauta';
import { ColarDaPlanilha, type ColadoParaAplicar } from './ColarDaPlanilha';
import { LadoALado } from './LadoALado';
import { DiaVazio, textoDoRepetido } from './DiaVazio';
import type { DeOndeRepetir } from '../modelo/repetir';
import { DIAS_DA_SEMANA, jaEstaNoDia, partes, versoesDaClaqueteNaPauta } from './pecasDaPauta';
import { MARCA_TODAS, pracasRegistradas, semPracaNoFim } from '../modelo/pracas';
import { nomeNaTela, type VersoesDaChamada } from '../modelo/versoesDoRoteiro';
import { campoDoElemento, MarcasDosOutros, QuemMaisEsta, useSalaDoDia } from './JuntosNoDia';
import { juntarODia } from '../modelo/juntarODia';
import type { Pessoa } from '../modelo/tipos';
import './pauta.css';
import './montarPauta.css';
import { ParadoNaTroca } from './LugarGuardado';
import { useSentidoDaTroca, VoltarParaHoje } from './topoDaAgenda';
import { useGestoDaSemana } from './gestoDaSemana';
import { dataPorExtenso } from './util';
import { useDeslize } from './movimentoDasProducoes';
import { useColunaQueCabe } from './colunaQueCabe';
import { TextoDaBolinha } from './TextoDaBolinha';

/* Montar a pauta (#123): a tela em que a coordenação monta o rascunho do dia, numa grade parecida com a planilha
   (a alternativa A do protótipo aprovado). Abas com os dias da semana, cada uma com o estado do dia (vazio ou
   rascunho); um bloco por turno; em cada posição, o editor (da lista dos cadastrados, com a situação de cada um no dia),
   o horário (escrito de qualquer jeito, gravado no padrão) e as demandas. As demandas são só claquetes escolhidas das
   Produções (#199, ADR 0008): não há linha livre. Cada claquete mostra o que o PROMeiro entendeu (a atração, a data e o
   código das versões no fim) e pode levar infos para o editor, texto, abertas pelo "+ info" (Enter cria outra,
   Backspace na vazia apaga; a que o PROMeiro não leria como info grava com "OBS:" na frente). O rascunho é gravado
   sozinho no SQLite do PROMeiro, só a coordenação vê; nada vai ao Teable.
   Conferir e publicar (#127): "Conferir e publicar" leva à conferência (ConferirPauta.tsx), em que cada pendência tem
   o "Corrigir", que volta à grade com o foco no campo, e o "está certo"; publicar mostra a tela "publicada". Na grade,
   a faixa da publicação diz se o dia está publicado ou alterado, com o Desfazer e o histórico.
   Os avisos e o recado do dia (#125): cada posição tem os seus avisos (⚑), linhas à parte das demandas, abertas pelo
   "+ aviso" (Enter cria outra, Backspace na vazia apaga); o recado do dia, para todos, fica num campo próprio, acima da
   grade. Os dois são gravados com o rascunho e, publicados, aparecem na Pauta como os avisos de hoje.
   A coluna lateral (#126, a alternativa B do protótipo): ao lado da grade (em cima, no tablet em pé; embaixo, no
   celular), as caixas "Das Produções" (as claquetes que dá para escolher, #199), "Para distribuir", "N de fora" (o que o
   Teable tem no dia e a Pauta não mostra), "Sem escala" (quem não está em nenhuma posição nem ausente) e "Ausentes" (as
   ausências do dia). A claquete das Produções arrasta para um editor ou para "Para distribuir", tem o "+" e o "Pôr em…". Arrasta-se a claquete da lista para uma posição, a demanda de uma
   posição para outra (ou de volta para a lista) e a pessoa para uma posição ou para um turno (uma posição nova); no
   celular e pelo teclado, o "Mover para…" e o "Escalar na…". Cada uma dessas ações vai ao servidor, que grava o dia;
   a tela já mostra o resultado antes da resposta e fica com o que o servidor gravou.
   Distribuir (#151): o botão em "Para distribuir" põe a lista inteira nos editores escalados do rascunho (o servidor
   escolhe pela continuidade, pela carga e pelo sorteio, src/modelo/distribuir.ts); cada claquete distribuída fica com
   o fundo levemente tingido e o motivo na dica, e a caixinha embaixo diz quantas foram, com o Desfazer, que devolve
   todas de uma vez. Nada é publicado.
   Colar da planilha (#130): o "⎘ Colar da planilha" abre o diálogo (ColarDaPlanilha.tsx); aplicar troca (ou junta)
   as posições do rascunho, grava, marca as ausências lidas e lê o dia de novo.

   O dia vazio (#129, DiaVazio.tsx) oferece Repetir a escala de outro dia, Colar da planilha (o mesmo diálogo) ou Começar do
   zero; a posição que o Repetir deixou vaga diz o motivo, até ganhar editor.
   A semana lado a lado (#133, LadoALado.tsx): acima da grade, as diferenças entre o dia montado e a foto da planilha.

   Duas pessoas ao mesmo tempo (#131, JuntosNoDia.tsx): a tela entra na sala do dia (a mesma sala de colaboração do
   editor de roteiros). No topo, quem mais está no dia; na grade, o campo em que a outra pessoa está, com a cor dela.
   Ninguém trava nada. A gravação leva a base (o dia como a tela o leu por último) e o servidor junta o que mudou
   desde ela com o que a outra gravou; o dia que volta (da gravação, de uma ação da coluna ou relido porque a sala
   avisou a versão nova) é juntado com o que está na tela (src/modelo/juntarODia.ts): o que a pessoa ainda está
   digitando fica, o que a outra fez aparece. A versão do dia só cresce: um dia lido antes de outro mais novo não volta
   a tela para trás.

   A pauta e a Escala da edição (#373): quem tem uma só entra e mexe só na sua parte; a outra fica para ler. Sem a
   pauta, as claquetes ficam como as de outra praça (só para ler, com o motivo), sem a coluna das Produções, sem o
   recado, os avisos e a publicação; sem a Escala da edição, as posições (o editor, a ilha e o horário), o "+ posição",
   o Repetir, o "Sem escala" e as ausências ficam só para ler. O Colar da planilha traz as duas: pede as duas. */

interface Props {
  /** o dia (AAAA-MM-DD); '' é amanhã */
  dia: string;
  irPara: (dia: string) => void;
  voltar: () => void;
  /** quem está na tela, para a sala do dia (#131) */
  pessoa?: Pessoa;
  /** a barra do topo do app (#209): o logo, os caminhos, a lupa e o perfil */
  topo?: React.ReactNode;
}

const GRAVAR_DEPOIS_MS = 600;
const novoId = (prefixo: string) => `${prefixo}-${(crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36)).slice(0, 24)}`;
/** Uma info nova (#199), vazia, para digitar; a vazia não é gravada. */
const infoVazia = () => ({ id: novoId('d'), texto: '' });
const avisoVazio = () => ({ id: novoId('a'), texto: '' });
/** A demanda é uma claquete (a escolhida das Produções); o resto é info (ou a tarefa de um rascunho de antes do #199). */
const ehClaquete = (texto: string, dia: string) => lerDemanda(texto, dia).tipo === 'claquete';

/** "sexta, 27 de novembro": o dia por extenso de todas as telas (util.ts). */
const diaEscrito = dataPorExtenso;
/** "hoje", "amanhã", "ontem" ou ''. */
function perto(iso: string, hoje: string) {
  return iso === hoje ? 'hoje' : iso === diaVizinho(hoje, 1) ? 'amanhã' : iso === diaVizinho(hoje, -1) ? 'ontem' : '';
}
const minutosEscritos = (min: number) => `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, '0') : ''}`;
const nomeDoTurno = (turnos: readonly TurnoDaEscala[], id: string) => turnos.find((t) => t.id === id)?.nome.toLowerCase() ?? id;
const textoDaSituacao = (s: SituacaoNoDia, turnos: readonly TurnoDaEscala[]) => (s.tipo === 'livre' ? 'livre' : `já na ${s.turnos.map((t) => nomeDoTurno(turnos, t)).join(' e na ')}`);

/** Onde o foco vai depois de desenhar: um campo de uma posição (e, nas demandas, a linha). */
type Foco = { posicao: string; campo: 'editor' | 'ilha' | 'horario' | 'demanda' | 'aviso'; demanda?: string; aviso?: string; fim?: boolean } | null;

/** O dia como a tela o leu por último do servidor (#131): a base da gravação seguinte e a versão dele. */
type BaseDoDia = { dia: string; posicoes: PosicaoDaEscala[]; recado: string; versao: number };

export function MontarPauta({ dia, irPara, voltar, pessoa, topo }: Props) {
  const [hoje] = useState(() => diaEmSaoPaulo());
  // o que a pessoa pode aqui (#373): a pauta, a escala ou as duas
  const [pode] = useState(noMontar);
  const [dados, setDados] = useState<DiaDaEscala | null>(null);
  // a troca de dia: o pedido (`dia`) ainda não chegou, e o da tela está de saída. Ninguém mexe nele até lá: a mudança
  // iria para o dia errado (o ref é para o que age depois, fora da renderização)
  const [lido, setLido] = useState<string | null>(null);
  const trocando = !!dados && lido !== dia && dados.dia !== dia;
  const parado = useRef(trocando);
  parado.current = trocando;
  const pedido = useRef(dia);
  pedido.current = dia;
  const [posicoes, setPosicoes] = useState<PosicaoDaEscala[]>([]);
  // o recado do dia (#125); os dois refs são o que há de mais novo, para a gravação levar os dois juntos
  const [recado, setRecado] = useState('');
  const posicoesAgora = useRef<PosicaoDaEscala[]>([]);
  const recadoAgora = useRef('');
  const [falha, setFalha] = useState('');
  const [gravacao, setGravacao] = useState<'gravado' | 'esperando' | 'gravando' | 'erro'>('gravado');
  const [erroAoGravar, setErroAoGravar] = useState('');
  const [foco, setFoco] = useState<Foco>(null);
  const grade = useRef<HTMLDivElement>(null);
  // a tela: a grade, a conferência ou a pauta recém-publicada (#127)
  const [vista, setVista] = useState<'montar' | 'conferir' | 'publicada'>('montar');
  const [busca, setBusca] = useBuscaDaTela();
  const [publicando, setPublicando] = useState(false);
  const [erroAoPublicar, setErroAoPublicar] = useState('');
  // a coluna lateral (#126): quem está fora (da caixa "Ausentes"), com o dia dessa leitura, e o erro da última ação dela
  const [fora, setFora] = useState<{ dia: string; nomes: string[] | null } | null>(null);
  const avisarFora = useCallback((dia: string, nomes: string[] | null) => setFora({ dia, nomes }), []);
  const [erroDaColuna, setErroDaColuna] = useState('');
  // as claquetes escolhidas com a gravação a caminho (o id na tela → o dia e quem é a mesma)
  const aCaminho = useRef(new Map<string, EscolhaACaminho>());
  // colar da planilha (#130): o diálogo aberto, o que foi aplicado e a releitura da caixa "Ausentes" depois de marcar
  const [colando, setColando] = useState(false);
  useEffect(() => setColando(false), [dia]);
  const [colado, setColado] = useState('');
  const [leituraDoFora, setLeituraDoFora] = useState(0);
  // depois de Repetir (#129): o que veio e quem ficou de fora; sai ao trocar de dia
  const [repetido, setRepetido] = useState('');
  useEffect(() => setRepetido(''), [dia]);
  // depois de Distribuir (#151): as claquetes distribuídas (o motivo de cada uma, na dica) e a caixinha do desfazer;
  // saem ao trocar de dia
  const [distribuicao, setDistribuicao] = useState<{ dia: string; itens: ClaqueteDistribuida[]; caixinha: boolean; vez?: number } | null>(null);
  useEffect(() => setDistribuicao(null), [dia]);
  // depois do "Mover para…" (#163): a claquete movida, para onde foi e de onde veio (a posição e a seguinte, ou a
  // lista com de quem era), para a caixinha do Desfazer; sai ao trocar de dia
  const [movida, setMovida] = useState<{ vez: number; dia: string; id: string; texto: string; para: string; de: { lista: string } | { posicao: string; antesDe: string | null } } | null>(null);
  useEffect(() => setMovida(null), [dia]);
  // a escolhida que já estava no dia (outra pessoa a pôs): o aviso na caixinha; sai ao trocar de dia
  const [jaPosta, setJaPosta] = useState<{ vez: number; dia: string; texto: string } | null>(null);
  useEffect(() => setJaPosta(null), [dia]);

  // o que falta gravar: o dia e as posições de agora (a gravação usa estes, não os da renderização velha)
  const pendente = useRef<{ dia: string; posicoes: PosicaoDaEscala[]; recado: string } | null>(null);
  const prazo = useRef<ReturnType<typeof setTimeout> | null>(null);
  const emCurso = useRef<Promise<void> | null>(null);
  const base = useRef<BaseDoDia | null>(null);
  const pagina = useRef<HTMLElement>(null);
  // a caixa "Ausentes" lê de novo quando a sala avisa que o dia mudou (#131)
  const [releitura, setReleitura] = useState(0);

  /**
   * O dia que voltou do servidor (#131), juntado com o que está na tela: o que mudou na tela desde a base fica, o resto
   * vem do servidor; o dia vira a nova base. O dia mais velho que a base não mexe nas posições.
   */
  const chegou = useCallback((doServidorSo: DiaDaEscala) => {
    const b = base.current;
    if (!b || b.dia !== doServidorSo.dia || (doServidorSo.versao ?? 0) < b.versao) return false;
    // o dia lido antes de a escolha gravar não a tem: ela fica na tela, onde está, até a resposta dela
    const d = { ...doServidorSo, posicoes: comAsEscolhasNaGrade(doServidorSo, posicoesAgora.current, aCaminho.current) };
    const juntado = juntarODia(b, { posicoes: posicoesAgora.current, recado: recadoAgora.current }, { posicoes: d.posicoes, recado: d.recado ?? '' }, d.dia, { ilhas: d.ilhas });
    base.current = { dia: d.dia, posicoes: d.posicoes, recado: d.recado ?? '', versao: d.versao ?? 0 };
    // a linha vazia da tela só fica onde não chegou nada, ou se a pessoa está nela
    const focada = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.demanda : undefined;
    const doServidor = new Set(d.posicoes.flatMap((p) => p.demandas.map((x) => x.id)));
    posicoesAgora.current = juntado.posicoes.map((p) => ({ ...p, demandas: p.demandas.filter((x) => x.texto.trim() || doServidor.has(x.id) || x.id === focada) }));
    setPosicoes(posicoesAgora.current);
    recadoAgora.current = juntado.recado;
    setRecado(juntado.recado);
    setDados((x) => (x?.dia === d.dia ? { ...x, estado: d.estado, semana: d.semana, turnos: d.turnos, ocupadas: d.ocupadas, publicacao: d.publicacao, historico: d.historico, dispensadas: d.dispensadas, gravadoEm: d.gravadoEm, gravadoPor: d.gravadoPor, paraDistribuir: comAsEscolhasNaLista(d, posicoesAgora.current, x.paraDistribuir ?? [], aCaminho.current), pracasDasClaquetes: d.pracasDasClaquetes, versao: d.versao } : x));
    return true;
  }, []);

  const gravarAgora = useCallback(async () => {
    if (prazo.current) clearTimeout(prazo.current);
    prazo.current = null;
    // uma gravação por vez: a seguinte espera a de agora e leva o que houver de mais novo
    while (emCurso.current) await emCurso.current;
    const p = pendente.current;
    if (!p) return;
    pendente.current = null;
    setGravacao('gravando');
    // a base e a tela vão juntas, as de agora: o dia que chegou depois de a mudança ficar pendente já está nas duas
    // (mandar a tela de antes com a base de agora desfaria o que a outra pessoa fez, #131)
    const b = base.current?.dia === p.dia ? base.current : null;
    emCurso.current = gravarRascunhoDoDia(p.dia, b ? posicoesAgora.current : p.posicoes, b ? recadoAgora.current : p.recado, b ? { posicoes: b.posicoes, recado: b.recado } : undefined)
      .then((d) => {
        // o dia gravado (com o que outra pessoa gravou nesse meio-tempo) juntado com o que está na tela: o que a pessoa
        // digitou depois de mandar fica (#131)
        if (!chegou(d)) setDados((antes) => (antes?.dia === d.dia ? { ...antes, estado: d.estado, semana: d.semana, gravadoEm: d.gravadoEm, gravadoPor: d.gravadoPor } : antes));
        setErroAoGravar('');
        setGravacao(pendente.current ? 'esperando' : 'gravado');
      })
      .catch((e) => {
        // não perde o que foi digitado: volta a ficar pendente, para a próxima mudança (ou o "tentar de novo")
        pendente.current ??= p;
        setErroAoGravar(e instanceof Error ? e.message : String(e));
        setGravacao('erro');
      })
      .finally(() => (emCurso.current = null));
    await emCurso.current;
  }, [chegou]);

  /** Grava o que há de mais novo (as posições e o recado) daqui a pouco, ou na hora, com `agora`. */
  const gravarDepois = useCallback(
    (dia: string, agora: boolean) => {
      pendente.current = { dia, posicoes: posicoesAgora.current, recado: recadoAgora.current };
      setGravacao('esperando');
      if (prazo.current) clearTimeout(prazo.current);
      prazo.current = setTimeout(() => void gravarAgora(), agora ? 0 : GRAVAR_DEPOIS_MS);
    },
    [gravarAgora],
  );
  /** Muda as posições do dia e grava daqui a pouco (ou na hora, com `agora`). */
  const mudar = useCallback(
    (f: (ps: PosicaoDaEscala[]) => PosicaoDaEscala[], agora = false) => {
      if (!dados || parado.current) return;
      posicoesAgora.current = f(posicoesAgora.current);
      setPosicoes(posicoesAgora.current);
      gravarDepois(dados.dia, agora);
    },
    [dados, gravarDepois],
  );
  /** Muda o recado do dia e grava daqui a pouco. */
  const mudarRecado = (texto: string) => {
    if (!dados || parado.current) return;
    recadoAgora.current = texto;
    setRecado(texto);
    gravarDepois(dados.dia, false);
  };

  /** O dia como veio do servidor, na tela: as posições, o recado e o resto. */
  const mostrar = useCallback((d: DiaDaEscala) => {
    setDados(d);
    base.current = { dia: d.dia, posicoes: d.posicoes, recado: d.recado ?? '', versao: d.versao ?? 0 };
    posicoesAgora.current = d.posicoes;
    setPosicoes(posicoesAgora.current);
    recadoAgora.current = d.recado ?? '';
    setRecado(recadoAgora.current);
    setGravacao('gravado');
  }, []);
  // o dia: o que falta gravar do outro vai antes; depois, lê
  const carregar = useCallback(() => {
    let vivo = true;
    const vale = () => vivo && pedido.current === dia;
    setFalha('');
    void gravarAgora()
      .then(() => lerRascunhoDoDia(dia))
      .then((d) => {
        if (!vale()) return;
        // o mesmo dia, com uma mudança feita enquanto ele era lido (ou já gravada depois): junta, em vez de desfazer
        const b = base.current;
        if (b?.dia === d.dia && (pendente.current || emCurso.current || (d.versao ?? 0) < b.versao)) chegou(d);
        else mostrar(d);
        setLido(dia);
        setVista('montar');
      })
      .catch((e) => {
        if (!vale()) return;
        setFalha(e instanceof Error ? e.message : String(e));
        setVista('montar');
      });
    return () => {
      vivo = false;
    };
  }, [dia, chegou, gravarAgora, mostrar]);
  useEffect(() => carregar(), [carregar]);

  /* ---------- duas pessoas ao mesmo tempo (#131) ---------- */
  // uma releitura por vez; a versão que chegar no meio dela pede outra no fim
  const relendo = useRef(false);
  const relerDeNovo = useRef(false);
  /** A sala avisou uma versão nova: o que falta gravar vai antes (a gravação já volta com o dia juntado); senão, lê. */
  const versaoNova = useCallback(
    async (versao: number) => {
      const b = base.current;
      if (!b || versao <= b.versao) return;
      if (relendo.current) {
        relerDeNovo.current = true;
        return;
      }
      relendo.current = true;
      try {
        do {
          relerDeNovo.current = false;
          if (pendente.current) await gravarAgora();
          else {
            while (emCurso.current) await emCurso.current;
            chegou(await lerRascunhoDoDia(b.dia));
          }
        } while (relerDeNovo.current);
        setReleitura((n) => n + 1);
      } catch {
        // sem rede agora: a próxima gravação ou o próximo aviso da sala acertam
      } finally {
        relendo.current = false;
      }
    },
    [chegou, gravarAgora],
  );
  const { outros, estarEm } = useSalaDoDia(dados?.dia ?? null, pessoa, (v) => void versaoNova(v));
  // ao sair da tela (ou fechar a aba), o que falta vai na hora
  useEffect(() => {
    const sair = () => void gravarAgora();
    window.addEventListener('pagehide', sair);
    return () => {
      window.removeEventListener('pagehide', sair);
      sair();
    };
  }, [gravarAgora]);

  // o foco pedido, depois de desenhar (a linha nova, a posição nova, a linha de cima depois de apagar)
  useLayoutEffect(() => {
    if (!foco) return;
    const sel = `[data-posicao="${foco.posicao}"][data-campo="${foco.campo}"]${foco.demanda ? `[data-demanda="${foco.demanda}"]` : ''}${foco.aviso ? `[data-aviso="${foco.aviso}"]` : ''}`;
    const el = grade.current?.querySelector<HTMLInputElement>(sel);
    if (el) {
      el.focus();
      // a claquete escolhida (#199) não é campo: só ganha o foco
      if (foco.fim !== false && typeof el.setSelectionRange === 'function') el.setSelectionRange(el.value.length, el.value.length);
    }
    setFoco(null);
  }, [foco]);

  const turnos = dados?.turnos ?? [];
  const editores = dados?.editores ?? [];
  const daPosicao = (id: string, f: (p: PosicaoDaEscala) => PosicaoDaEscala) => mudar((ps) => ps.map((p) => (p.id === id ? f(p) : p)));
  const novaPosicao = (turno: TurnoDaEscala) => {
    const p: PosicaoDaEscala = { id: novoId('p'), turno: turno.id, editor: '', ilha: '', horario: turno.horario, demandas: [], avisos: [] };
    // a posição nova entra depois da última do turno (a ordem da grade é a dos turnos)
    mudar((ps) => {
      const ultima = ps.map((x) => x.turno).lastIndexOf(turno.id);
      const onde = ultima >= 0 ? ultima + 1 : ps.length;
      return [...ps.slice(0, onde), p, ...ps.slice(onde)];
    }, true);
    setFoco({ posicao: p.id, campo: 'editor' });
  };
  const tirarPosicao = (id: string) => mudar((ps) => ps.filter((p) => p.id !== id), true);
  /** Repetir (#129): a escala de outro dia no dia vazio (ou nos vazios da semana); o que falta gravar vai antes. */
  const repetir = async (de: DeOndeRepetir) => {
    if (!dados || parado.current) return;
    await gravarAgora();
    const d = await repetirAEscala(dados.dia, de);
    if (base.current?.dia !== d.dia) return;
    mostrar(d);
    setRepetido(d.repetido?.length ? textoDoRepetido(d.repetido, de) : '');
  };
  /** Começar do zero: uma posição vazia em cada turno, com o foco no editor da primeira. */
  const doZero = () => {
    const novas = turnos.map((t): PosicaoDaEscala => ({ id: novoId('p'), turno: t.id, editor: '', ilha: '', horario: t.horario, demandas: [], avisos: [] }));
    if (!novas.length) return;
    mudar((ps) => [...ps, ...novas], true);
    setFoco({ posicao: novas[0].id, campo: 'editor' });
  };

  /* ---------- a coluna lateral (#126) ---------- */
  // as ações da coluna vão ao servidor uma de cada vez, na ordem; só a resposta da última vale para a tela
  const filaDaColuna = useRef<Promise<unknown>>(Promise.resolve());
  const ultimaDaColuna = useRef(0);
  /**
   * Uma ação da coluna: grava antes o que falta, mostra já o resultado (`local`, nas posições sem as linhas vazias;
   * `lista`, em "Para distribuir") e vai ao servidor; fica com o dia que ele gravou (ou volta ao de antes, no erro).
   * Com outra ação feita enquanto esta ia, a resposta desta é velha (não tem a outra): a tela espera a da última.
   */
  const naColuna = async (local: ((ps: PosicaoDaEscala[]) => PosicaoDaEscala[] | null) | null, lista: ((l: DemandaParaDistribuir[]) => DemandaParaDistribuir[]) | null, servidor: (dia: string) => Promise<DiaDaEscala>) => {
    if (!dados || parado.current) return false;
    const dia = dados.dia;
    setErroDaColuna('');
    setJaPosta(null);
    await gravarAgora();
    const antes = { posicoes: posicoesAgora.current, lista: dados.paraDistribuir ?? [], base: base.current };
    // o outro dia já chegou à tela enquanto isto gravava: a ação vale no dia dela, só no servidor
    const naTela = () => base.current?.dia === dia;
    const novas = naTela() && local?.(posicoesAgora.current.map((p) => ({ ...p, demandas: p.demandas.filter((d) => d.texto.trim()) })));
    if (novas) {
      posicoesAgora.current = novas;
      setPosicoes(posicoesAgora.current);
      // o resultado mostrado antes da resposta também vai para a base (#131): não é mudança da pessoa, e o dia que o
      // servidor gravar fica no lugar dele (a posição nova que o servidor cria tem outro id)
      const b = base.current;
      const naBase = b?.dia === dia ? local?.(b.posicoes) : null;
      if (b && naBase) base.current = { ...b, posicoes: naBase };
    }
    if (lista) setDados((d) => (d?.dia === dia ? { ...d, paraDistribuir: lista(d.paraDistribuir ?? []) } : d));
    const esta = ++ultimaDaColuna.current;
    const resposta = filaDaColuna.current.then(() => servidor(dia));
    filaDaColuna.current = resposta.catch(() => undefined);
    try {
      const d = await resposta;
      if (esta !== ultimaDaColuna.current) return true;
      // o dia que o servidor gravou, juntado com a tela: quem digitou enquanto isso fica com o que digitou (#131)
      chegou(d);
      return true;
    } catch (e) {
      if (esta === ultimaDaColuna.current) {
        if (naTela() && base.current?.versao === antes.base?.versao) base.current = antes.base;
        if (!pendente.current && naTela()) {
          posicoesAgora.current = antes.posicoes;
          setPosicoes(antes.posicoes);
        }
        setDados((d) => (d?.dia === dia ? { ...d, paraDistribuir: antes.lista } : d));
      }
      setErroDaColuna(e instanceof Error ? e.message : String(e));
      return false;
    }
  };
  const listaDoDia = dados?.paraDistribuir ?? [];
  const escalar = (editor: string, alvo: { posicao: string } | { turno: string }) => {
    const t = 'turno' in alvo ? turnos.find((x) => x.id === alvo.turno) : null;
    // o mesmo id na tela e na base (o resultado mostrado antes da resposta vai para as duas)
    const idNovo = novoId('p');
    const local = (ps: PosicaoDaEscala[]) =>
      'posicao' in alvo ? escalarNa(ps, editor, alvo) : t ? escalarNa(ps, editor, { turno: t.id, nova: { id: idNovo, turno: t.id, editor: '', ilha: '', horario: t.horario, demandas: [], avisos: [] } }) : null;
    void naColuna(local, null, (dia) => escalarNoDia(dia, editor, 'turno' in alvo ? { ...alvo, id: idNovo } : alvo));
  };
  const levar = (id: string, posicao: string, antesDe: string | null) => {
    const item = listaDoDia.find((d) => d.id === id);
    if (!item) return Promise.resolve(false);
    setChegou(id);
    return naColuna((ps) => acrescentarDemanda(ps, posicao, { id: item.id, texto: item.texto }, antesDe), (l) => l.filter((d) => d.id !== id), (dia) => levarParaAPosicao(dia, id, posicao, antesDe));
  };
  const mover = (id: string, posicao: string, antesDe: string | null) => (setChegou(id), naColuna((ps) => moverDemanda(ps, id, posicao, antesDe), null, (dia) => moverADemanda(dia, id, posicao, antesDe)));
  const devolver = (id: string) => {
    const tirada = tirarDemanda(posicoesAgora.current, id);
    if (!tirada) return Promise.resolve(false);
    return naColuna((ps) => tirarDemanda(ps, id)?.posicoes ?? null, (l) => [...l, { id, texto: tirada.demanda.texto, deQuem: tirada.de }], (dia) => devolverADemanda(dia, id));
  };
  const tirarDaLista = (id: string) => void naColuna(null, (l) => l.filter((d) => d.id !== id), (dia) => jaDistribuida(dia, id).then(() => lerRascunhoDoDia(dia)));
  /* ---------- as claquetes das Produções (#199) ---------- */
  // a lista das claquetes e o "de fora" do dia; lida de novo quando o dia muda (a versão), um pouco depois
  const [escolha, setEscolha] = useState<{ dia: string; lido: ClaquetesDoMontar | null; erro: string } | null>(null);
  // as que a pessoa escolheu ("dia chave") saem da lista na hora. A gravada fica fora até chegar uma releitura pedida
  // depois da gravação: a pedida antes, ou com a gravação a caminho, ainda a traz
  const [escolhidas, setEscolhidas] = useState<ReadonlySet<string>>(new Set());
  const gravadas = useRef(new Set<string>());
  const escolhaLida = useRef('');
  // a claquete que acabou de chegar a uma posição (escolhida, levada ou movida): o sopro do laranja (m-chegou)
  const [recemChegada, setChegou] = useState<string | null>(null);
  useEffect(() => {
    if (!recemChegada) return;
    const t = setTimeout(() => setChegou(null), 1200);
    return () => clearTimeout(t);
  }, [recemChegada]);
  const versaoDoDia = dados?.versao ?? 0;
  const diaDosDados = dados?.dia ?? '';
  // ao vivo (#344): as claquetes das Produções (a lista de onde se escolhe) releem quando uma Produção ou um Roteiro
  // muda no servidor; a grade em si já é a da sala do dia (#131)
  const [aoVivo, setAoVivo] = useState(0);
  useAoMudar({ producoes: true, roteiros: true }, () => setAoVivo((n) => n + 1));
  useEffect(() => {
    if (!diaDosDados || !pode.pauta) return;
    let vivo = true;
    const ler = () => {
      const jaGravadas = [...gravadas.current];
      void lerAsClaquetesDoMontar(diaDosDados).then(
        (lido) => {
          if (!vivo) return;
          setEscolha({ dia: diaDosDados, lido, erro: '' });
          for (const marca of jaGravadas) gravadas.current.delete(marca);
          setEscolhidas((x) => new Set([...x].filter((marca) => !jaGravadas.includes(marca))));
        },
        (e) => vivo && setEscolha((x) => ({ dia: diaDosDados, lido: x?.dia === diaDosDados ? x.lido : null, erro: e instanceof Error ? e.message : String(e) })),
      );
    };
    const t = setTimeout(ler, escolhaLida.current === diaDosDados ? 700 : 0);
    escolhaLida.current = diaDosDados;
    return () => {
      vivo = false;
      clearTimeout(t);
    };
  }, [diaDosDados, versaoDoDia, aoVivo, pode.pauta]);
  const escolhaDoDia = escolha?.dia === diaDosDados ? escolha : null;
  const claquetesDoDia = escolhaDoDia?.lido ? escolhaDoDia.lido.claquetes.filter((c) => !escolhidas.has(`${diaDosDados} ${c.chave}`)) : null;
  // as versões do que está escrito no dia: o mesmo cruzamento da linha da Pauta com as Produções
  const producoesDoDia = escolhaDoDia?.lido?.producoesDoDia;
  const apelidos = useApelidos();
  // guardadas por texto até mudar o dia, as Produções ou os apelidos: a tela redesenha a cada tecla
  const versoesDoTexto = useMemo(() => {
    const pracas = pracasRegistradas();
    const semPraca = (chave: string) => semPracaNoFim(chave, pracas, [MARCA_TODAS]);
    const producoes = producoesDoDia ?? [];
    const guardadas = new Map<string, VersoesDaChamada>();
    return (texto: string) => {
      let versoes = guardadas.get(texto);
      if (!versoes) {
        const linha = linhaDaPauta({ id: '', claquete: texto, data: diaDosDados });
        versoes = linha ? versoesDaClaqueteNaPauta(cruzarComAProducao([linha], producoes, semPraca)[0]) : { lista: [], de: null };
        guardadas.set(texto, versoes);
      }
      return versoes;
    };
  }, [diaDosDados, producoesDoDia, apelidos]);
  /**
   * Escolhe a claquete das Produções: em "Para distribuir" ou, com `posicao`, direto nela (antes de `antesDe`). A tela
   * mostra já, com o id que o servidor vai guardar, e a tira da lista; o servidor confere que ela casa.
   */
  const escolherClaquete = (c: ClaqueteParaEscolher, onde: { posicao: string; antesDe: string | null } | null) => {
    if (parado.current) return Promise.resolve(false);
    const id = novoId('d');
    const marca = `${diaDosDados} ${c.chave}`;
    // a chave do texto como o servidor o grava: a Produção "28/12 AH" fica no dia como "28/12 (AH)"
    const chaveDe = chaveNoDia(producoesDoDia ?? [], diaDosDados, (k) => semPracaNoFim(k, pracasRegistradas(), [MARCA_TODAS]));
    const chave = chaveDe(demandaNoPadrao(c.claquete, diaDosDados));
    const ehAMesma = (texto: string) => chaveDe(texto) === chave;
    aCaminho.current.set(id, { dia: diaDosDados, mesma: ehAMesma });
    setEscolhidas((x) => new Set([...x, marca]));
    // a que a tela já mostra no dia (a lista de onde se escolheu é de antes) não aparece de novo: o servidor diz com quem
    const mesma = (x: { texto: string }) => ehAMesma(x.texto);
    const naGrade = posicoesAgora.current.some((p) => p.demandas.some(mesma));
    if (onde && !naGrade) setChegou(id);
    return naColuna(
      onde && !naGrade ? (ps) => acrescentarDemanda(ps, onde.posicao, { id, texto: c.claquete }, onde.antesDe) : null,
      naGrade ? null : onde ? (l) => l.filter((x) => !mesma(x)) : (l) => (l.some(mesma) ? l : [...l, { id, texto: c.claquete, deQuem: '' }]),
      async (dia) => {
        try {
          const d = await escolherAClaquete(dia, c.claquete, onde ? { posicao: onde.posicao, antesDe: onde.antesDe, id } : { id });
          if (d.jaNoDia) {
            setJaPosta({ vez: Date.now(), dia, texto: jaEstaNoDia(d.jaNoDia.editor) });
            // uma caixinha por vez
            setMovida(null);
            setDistribuicao((x) => x && { ...x, caixinha: false });
          }
          return d;
        } finally {
          // antes de o dia da resposta chegar à tela
          aCaminho.current.delete(id);
        }
      },
    ).then((ok) => {
      if (ok) gravadas.current.add(marca);
      else setEscolhidas((x) => new Set([...x].filter((k) => k !== marca)));
      return ok;
    });
  };
  const porEm = (c: ClaqueteParaEscolher, valor: string) => {
    const d = lerDestino(valor);
    void escolherClaquete(c, d.tipo === 'posicao' ? { posicao: d.id, antesDe: null } : null);
  };
  /**
   * Distribuir (#151): o servidor põe a lista nos editores escalados (ele tem o histórico) e grava o dia de uma vez; a
   * tela fica com o dia gravado, o motivo de cada claquete e a caixinha com o Desfazer.
   */
  const distribuir = () =>
    // as de outras praças (#212) ficam na lista: o servidor só distribui as que a pessoa pode mexer
    void naColuna(null, (l) => l.filter((d) => trava(d.texto)), (dia) =>
      distribuirNoDia(dia).then((d) => {
        if (d.distribuidas?.length) {
          setDistribuicao({ dia, itens: d.distribuidas, caixinha: true, vez: Date.now() });
          setMovida(null);
        }
        return d;
      }),
    );
  /** Desfazer o Distribuir: as claquetes saem de onde estão agora e voltam todas para "Para distribuir". */
  const desfazerADistribuicaoDoDia = () => {
    if (!distribuicao || distribuicao.dia !== dados?.dia) return;
    const { itens } = distribuicao;
    const ids = new Set(itens.map((d) => d.id));
    setDistribuicao(null);
    void naColuna(
      (ps) => ps.map((p) => ({ ...p, demandas: p.demandas.filter((d) => !ids.has(d.id)) })),
      (l) => [...l, ...itens.map(({ id, texto, deQuem }) => ({ id, texto, deQuem }))],
      (dia) => desfazerADistribuicao(dia, itens),
    );
  };

  const { arrastado, sobre, iniciar } = useArrastar(
    (item, lugar) =>
      item.tipo === 'pessoa' ? lugar.tipo !== 'lista' : item.tipo === 'lista' ? lugar.tipo === 'posicao' : item.tipo === 'producao' ? lugar.tipo !== 'turno' : lugar.tipo === 'lista' || (lugar.tipo === 'posicao' && lugar.antesDe !== item.id),
    (item: ItemArrastado, lugar: LugarDeSoltar) => {
      if (item.tipo === 'producao') {
        const c = claquetesDoDia?.find((x) => x.chave === item.id);
        if (c) void escolherClaquete(c, lugar.tipo === 'posicao' ? { posicao: lugar.id, antesDe: lugar.antesDe } : null);
      } else if (item.tipo === 'pessoa') escalar(item.id, lugar.tipo === 'turno' ? { turno: lugar.id } : { posicao: lugar.id });
      else if (item.tipo === 'lista') void levar(item.id, lugar.id, lugar.antesDe);
      else if (lugar.tipo === 'lista') void devolver(item.id);
      else void mover(item.id, lugar.id, lugar.antesDe);
    },
    trocando,
  );
  /** Os destinos de uma demanda: as posições do dia, por turno (sem a dela) e, para a demanda, a volta à lista. */
  const destinosDaDemanda = (fora: string | null, comLista: boolean): Destino[] => [
    ...turnos.flatMap((t) => posicoes.filter((p) => p.turno === t.id && p.id !== fora).map((p) => ({ valor: `posicao:${p.id}`, grupo: t.nome, rotulo: `${t.nome}: ${p.editor.trim() || 'vaga'}` }))),
    ...(comLista ? [{ valor: 'lista', grupo: 'Coluna', rotulo: 'Para distribuir' }] : []),
  ];
  /** Os destinos de quem está sem escala: as vagas de cada turno e uma posição nova nele. */
  const destinosDaPessoa: Destino[] = turnos.flatMap((t) => [
    ...posicoes.filter((p) => p.turno === t.id && !p.editor.trim()).map((p, i, vagas) => ({ valor: `posicao:${p.id}`, grupo: t.nome, rotulo: `${t.nome}: vaga${vagas.length > 1 ? ` ${i + 1}` : ''}` })),
    { valor: `turno:${t.id}`, grupo: t.nome, rotulo: `${t.nome}: nova posição` },
  ]);
  /** O destino escolhido no "Escalar na…" ou no "Mover para…": "posicao:id", "turno:id" ou "lista". */
  const lerDestino = (valor: string) => {
    const [tipo, id = ''] = valor.split(':');
    return { tipo, id };
  };
  const escalarPeloMenu = (editor: string, valor: string) => {
    const d = lerDestino(valor);
    escalar(editor, d.tipo === 'turno' ? { turno: d.id } : { posicao: d.id });
  };
  /**
   * O "Mover para…": move como o arrastar e abre a caixinha com o Desfazer (#163), que guarda de onde a claquete
   * veio (a posição e a demanda seguinte, ou a lista com de quem era). Só uma caixinha por vez: a do Distribuir fecha.
   */
  const moverPeloMenu = (tipo: 'lista' | 'demanda', id: string, valor: string) => {
    if (!dados) return;
    const d = lerDestino(valor);
    const item = tipo === 'lista' ? listaDoDia.find((x) => x.id === id) : null;
    const lugar = tipo === 'demanda' ? lugarDaDemanda(posicoesAgora.current, id) : null;
    const texto = item?.texto ?? posicoesAgora.current.flatMap((p) => p.demandas).find((x) => x.id === id)?.texto ?? '';
    const alvo = posicoesAgora.current.find((p) => p.id === d.id);
    const para = d.tipo === 'lista' ? 'Para distribuir' : alvo?.editor.trim() || 'a vaga';
    const de = item ? { lista: item.deQuem } : lugar;
    const dia = dados.dia;
    const feito = tipo === 'lista' ? levar(id, d.id, null) : d.tipo === 'lista' ? devolver(id) : mover(id, d.id, null);
    // a caixinha só depois de o servidor gravar: se não deu, não há o que desfazer
    void feito.then((ok) => {
      if (!ok || !de || !texto.trim()) return;
      setMovida({ vez: Date.now(), dia, id, texto: texto.trim(), para, de });
      setDistribuicao((x) => x && { ...x, caixinha: false });
    });
  };
  /** Desfazer o "Mover para…" (#163): a claquete volta para onde estava (a lista, no fim, com de quem era). */
  const desfazerAMovida = () => {
    if (!movida || movida.dia !== dados?.dia) return;
    const { id, texto, de } = movida;
    setMovida(null);
    if ('lista' in de) void naColuna((ps) => tirarDemanda(ps, id)?.posicoes ?? null, (l) => [...l, { id, texto, deQuem: de.lista }], (dia) => desfazerADistribuicao(dia, [{ id, deQuem: de.lista }]));
    else if (listaDoDia.some((x) => x.id === id)) void levar(id, de.posicao, de.antesDe);
    else void mover(id, de.posicao, de.antesDe);
  };
  // só com o "Ausentes" deste dia lido: antes disso, quem está fora apareceria como sem escala (e daria para escalar)
  const foraNoDia = dados && fora?.dia === dados.dia ? fora.nomes : null;
  const pessoasSemEscala = foraNoDia && semEscala(editores, posicoes, foraNoDia);
  // o Distribuir (#151) só serve com alguém escalado (e não fora) para receber
  const foraComparavel = new Set((foraNoDia ?? []).map(nomeComparavel));
  // o Produtor só mexe nas claquetes da praça dele (#212): as de outras praças ficam só para ler, com o motivo
  const pracasDasClaquetes = dados?.pracasDasClaquetes;
  // sem a pauta (#373), todas as claquetes ficam só para ler, como as de outra praça
  const trava = useCallback((texto: string) => (pode.pauta ? motivoDaClaquete(pracasDasClaquetes?.[texto.trim()]) : 'só para quem monta a pauta'), [pracasDasClaquetes, pode.pauta]);
  const porQueNaoDistribuir = !posicoes.some((p) => p.editor.trim() && !foraComparavel.has(nomeComparavel(p.editor)))
    ? 'Ninguém escalado no dia para receber: escale alguém numa posição primeiro.'
    : listaDoDia.length && listaDoDia.every((d) => trava(d.texto))
      ? 'Nenhuma claquete da lista é da sua praça: as de outras praças ficam para quem é delas.'
      : '';
  // o motivo de cada claquete distribuída, na dica dela (#151): só enquanto ela está na posição em que o Distribuir a pôs
  const motivos = new Map(distribuicao && distribuicao.dia === dados?.dia ? distribuicao.itens.map((d) => [`${d.posicao}|${d.id}`, d.motivo]) : []);

  /** Aplica o colado: as posições vão para o rascunho (gravado na hora), as ausências são marcadas e o dia é lido de novo. */
  const aplicarOColado = async (r: ColadoParaAplicar) => {
    if (!dados || parado.current) return;
    const dia = dados.dia;
    posicoesAgora.current = r.posicoes;
    setPosicoes(posicoesAgora.current);
    gravarDepois(dia, true);
    await gravarAgora();
    if (pendente.current) throw new Error('Não consegui gravar o rascunho; nada foi marcado.');
    for (const a of r.ausencias) await marcarAusencia(dia, a);
    setColando(false);
    setColado(`Colado da planilha: ${r.resumo}.`);
    setLeituraDoFora((n) => n + 1);
    carregar();
  };

  // o dia do seletor é o pedido: as setas andam a partir dele, também com o anterior ainda na tela ('' é amanhã)
  const doSeletor = trocando ? dia || diaVizinho(hoje, 1) : (dados?.dia ?? '');
  /** Troca de dia: o campo aberto acaba antes, e o que ele acerta ao sair (o horário no padrão) ainda é do dia dele. */
  const trocarPara = (novo: string) => {
    if (pagina.current?.contains(document.activeElement) && document.activeElement instanceof HTMLElement && document.activeElement.matches('input, textarea')) document.activeElement.blur();
    irPara(novo);
  };
  // ← e → trocam de semana, fora dos campos
  const segunda = dados?.semana[0]?.dia ?? '';
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (!segunda || e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement | null)?.closest('input, textarea, select, [role="listbox"]')) return;
      if (e.key === 'ArrowLeft') irPara(diaVizinho(doSeletor, -7));
      if (e.key === 'ArrowRight') irPara(diaVizinho(doSeletor, 7));
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [segunda, doSeletor, irPara]);
  // o gesto de lado (dois dedos no trackpad, o dedo no celular) passa a semana, como as setas (#230)
  useGestoDaSemana(pagina, (n) => trocarPara(diaVizinho(doSeletor, 7 * n)), { ligado: !!segunda && vista === 'montar' && !colando, sinal: '.montar-aba' });

  /** O que o servidor diz da publicação, sem mexer nas posições da tela. */
  const daPublicacao = (d: DiaDaEscala) => setDados((antes) => (antes?.dia === d.dia ? { ...antes, estado: d.estado, semana: d.semana, publicacao: d.publicacao, historico: d.historico, dispensadas: d.dispensadas } : antes));
  const conferir = async () => {
    setErroAoPublicar('');
    await gravarAgora();
    if (parado.current) return;
    setVista('conferir');
    window.scrollTo(0, 0);
  };
  const publicar = async () => {
    if (!dados || parado.current) return;
    setPublicando(true);
    setErroAoPublicar('');
    try {
      // publica o que está gravado: o que falta gravar vai antes
      await gravarAgora();
      daPublicacao(await publicarODia(dados.dia));
      setVista('publicada');
      window.scrollTo(0, 0);
    } catch (e) {
      setErroAoPublicar(e instanceof Error ? e.message : String(e));
    } finally {
      setPublicando(false);
    }
  };
  const desfazer = async () => {
    if (!dados || parado.current) return;
    try {
      daPublicacao(await desfazerAPublicacao(dados.dia));
      setVista('montar');
    } catch (e) {
      setErroAoGravar(e instanceof Error ? e.message : String(e));
      setGravacao('erro');
    }
  };
  const marcar = (chave: string, certo: boolean) => {
    if (!dados || parado.current) return;
    marcarPendencia(dados.dia, chave, certo).then(daPublicacao, (e) => setErroAoPublicar(e instanceof Error ? e.message : String(e)));
  };

  const atual = dados;
  const rel = perto(doSeletor, hoje);
  // na troca, o estado do dia pedido é o da aba dele (a da semana na tela)
  const estadoDoDia = trocando ? dados.semana.find((s) => s.dia === doSeletor)?.estado : dados?.estado;
  const corpo = useRef<HTMLDivElement>(null);
  // a coluna lateral cabe na janela, de onde começa até o pé (#332)
  const coluna = useRef<HTMLElement>(null);
  const diaLido = atual && fora?.dia === atual.dia && (!pode.pauta || escolha?.dia === atual.dia) ? atual.dia : null;
  useColunaQueCabe(coluna, corpo, atual && vista === 'montar' && !falha ? `${atual.dia} ${diaLido}` : null);
  // a altura do dia novo só vale com a coluna dele lida e medida
  const [diaMedido, setDiaMedido] = useState<string | null>(null);
  useLayoutEffect(() => setDiaMedido(diaLido), [diaLido]);
  // a busca (#171): a lupa das outras telas; as claquetes que não batem esmaecem
  const termo = semAcento(busca.trim());
  const nAchadas = termo && atual ? batemNaBusca(termo, [...posicoes.flatMap((p) => p.demandas.map((d) => d.texto)), ...listaDoDia.map((d) => d.texto)]) : 0;
  // o estado da gravação: no topo próprio do Montar ou, com a barra do topo do app (#209), na cabeça do dia
  const estadoDaGravacao = (
    <span className="montar-estado" role="status">
      {atual && gravacao === 'erro' ? (
        <span className="montar-erro">
          Não consegui gravar: {erroAoGravar}{' '}
          <button type="button" className="botao-texto" onClick={() => void gravarAgora()}>
            tentar de novo
          </button>
        </span>
      ) : atual && gravacao !== 'gravado' ? (
        'gravando…'
      ) : atual?.estado === 'rascunho' ? (
        <>
          <span className="ponto" aria-hidden="true" /> rascunho guardado · só a coordenação vê
        </>
      ) : atual?.estado === 'publicado' ? (
        <>
          <span className="ponto" aria-hidden="true" /> publicada
        </>
      ) : atual?.estado === 'alterado' ? (
        'alterada depois de publicar'
      ) : null}
    </span>
  );
  return (
    <BuscaNoMontar.Provider value={termo}>
    <TravaDaClaquete.Provider value={trava}>
    <VersoesNoMontar.Provider value={versoesDoTexto}>
    <div className="pagina pauta montar-pauta">
      {/* a barra do topo do app (#209), a de todas as telas, com a lupa; sem ela, a volta para a Pauta */}
      {topo ?? (
        <header className="cad-topo">
          <button className="voltar-cad" onClick={voltar}>
            <Icone nome="voltar" tam={16} /> Pauta da edição
          </button>
          <Marca />
          {estadoDaGravacao}
        </header>
      )}
      <main
        className="pauta-pagina montar-pagina"
        ref={pagina}
        // o campo em que a pessoa está vai para a sala, para a outra ver (#131)
        onFocus={(e) => estarEm(campoDoElemento(e.target))}
        onBlur={(e) => {
          if (!(e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget))) estarEm(null);
        }}
      >
        <MarcasDosOutros outros={outros} dentro={pagina} versao={posicoes} />
        {atual && vista === 'conferir' ? (
          <ConferirODia dados={atual} posicoes={posicoes} recado={recado} hoje={hoje} publicando={publicando} erro={erroAoPublicar} voltar={() => setVista('montar')} corrigir={(alvo) => (setVista('montar'), setFoco(alvo))} marcar={marcar} publicar={() => void publicar()} />
        ) : atual && vista === 'publicada' ? (
          <DiaPublicado dados={atual} posicoes={posicoes} recado={recado} voltar={() => setVista('montar')} desfazer={() => void desfazer()} irPara={irPara} />
        ) : (
        <>
        <div className="pauta-cabeca montar-cabeca">
          <div>
            <TituloDaPagina>Montar a pauta</TituloDaPagina>
            {atual && (
              <p className="pauta-sub">
                {diaEscrito(doSeletor)}
                {rel && (
                  <>
                    {' · '}
                    <RelativoAMao rel={rel} className="montar-rel" />
                  </>
                )}
                {estadoDoDia && (
                  <>
                    {' · '}
                    {estadoDoDia === 'vazio' ? 'vazio' : <span className={`montar-${estadoDoDia}`}>{estadoDoDia}</span>}
                  </>
                )}
              </p>
            )}
            <QuemMaisEsta outros={outros} />
            {topo && estadoDaGravacao}
          </div>
          <div className="montar-acoes">
            {/* a volta para a Pauta, onde o Montar mora (#286), como no protótipo */}
            {topo && <BotaoDeVoltar rotulo="Pauta da edição" voltar={voltar} className="montar-voltar" />}
            {/* #630 (A-S2): no dia vazio, o colar mora só nas opções do dia vazio. O botão que não vale no dia guarda o
                lugar: as abas embaixo não andam na troca */}
            {pode.colar && (
              <button type="button" className={`botao${!atual || (posicoes.length === 0 && pode.escala && atual.repetir) ? ' montar-fora' : ''}`} disabled={trocando} onClick={() => (setColado(''), setColando(true))}>
                ⎘ Colar da planilha
              </button>
            )}
            {pode.pauta && (
              <button type="button" className={`botao primario${posicoes.length ? '' : ' montar-fora'}`} disabled={trocando} onClick={() => void conferir()}>
                Conferir e publicar →
              </button>
            )}
            {/* a busca do dia: a lupa é a da barra do topo, no lugar de todas (#209) */}
            {atual && <BuscaDaTela valor={busca} mudar={setBusca} ativa={vista === 'montar' && !colando} dica="Buscar claquete" rotulo="Buscar no dia" />}
          </div>
        </div>
        {atual && <AbasDaSemana semana={atual.semana} dia={doSeletor} hoje={hoje} irPara={irPara} />}
        {atual && !!termo && (nAchadas ? <p className="montar-achadas">{nAchadas === 1 ? '1 claquete' : `${nAchadas} claquetes`} com “{busca.trim()}”</p> : <NadaNaBusca termo={busca} onde="neste dia" className="montar-achadas" />)}
        {atual && !(falha && trocando) && (
          <ParadoNaTroca trocando={trocando} vez={atual.dia}>
            <FaixaDaPublicacao dados={atual} desfazer={pode.pauta ? () => void desfazer() : undefined} />
          </ParadoNaTroca>
        )}
        {/* a semana lado a lado com a planilha (#133): as diferenças com a foto do mesmo dia */}
        {atual && !(falha && trocando) && <LadoALado trocando={trocando} dados={atual} posicoes={posicoes} foraNoDia={foraNoDia ?? []} />}
        {falha ? (
          <FalhaDaLeitura className="pauta-falha" tentar={() => carregar()}>
            {falha}
          </FalhaDaLeitura>
        ) : !atual ? (
          <p className="pauta-lendo">Lendo o rascunho…</p>
        ) : (
          <ParadoNaTroca trocando={trocando} vez={atual.dia} esperando={diaMedido !== atual.dia}>
          {(pode.pauta || !!recado.trim()) && <RecadoDoDia texto={recado} mudar={mudarRecado} soLer={!pode.pauta} />}
          {colado && (
            <p className="colar-feito" role="status">
              {colado}
              <button type="button" className="botao-texto" onClick={() => setColado('')}>
                ok
              </button>
            </p>
          )}
          {colando && <ColarDaPlanilha dados={atual} posicoes={posicoes} jaFora={foraNoDia ?? []} novoId={novoId} fechar={() => setColando(false)} aplicar={aplicarOColado} />}
          <div ref={corpo} className={`montar-corpo${arrastado ? ` arrastando-${arrastado.tipo}` : ''}`}>
          {/* a coluna lateral (#126): para distribuir, sem escala e ausentes (as ausências, #128) */}
          <aside ref={coluna} className="montar-coluna" aria-label="Coluna lateral">
            {erroDaColuna && (
              <p className="aus-erro" role="alert">
                {erroDaColuna}
              </p>
            )}
            {/* as claquetes das Produções (#199): só elas entram no dia, sem linha livre */}
            {pode.pauta && <>
            <ClaquetesDasProducoes claquetes={claquetesDoDia} erro={escolhaDoDia?.lido ? '' : (escolhaDoDia?.erro ?? '')} escolher={(c) => void escolherClaquete(c, null)} destinos={destinosDaDemanda(null, true)} porEm={porEm} arraste={{ iniciar, arrastado, sobre }} />
            <ParaDistribuir dia={atual.dia} itens={listaDoDia} tirar={tirarDaLista} destinos={destinosDaDemanda(null, false)} mover={(id, v) => moverPeloMenu('lista', id, v)} arraste={{ iniciar, arrastado, sobre }} distribuir={distribuir} porQueNao={porQueNaoDistribuir} />
            {/* "N de fora" (#199): o que o Teable tem no dia e a Pauta não mostra, para conferir */}
            <DeForaDoDia deFora={escolhaDoDia?.lido ? escolhaDoDia.lido.deFora : undefined} erro={escolhaDoDia?.lido?.erroDeFora ?? ''} />
            </>}
            <SemEscala pessoas={pessoasSemEscala} destinos={destinosDaPessoa} escalar={pode.escala ? escalarPeloMenu : undefined} arraste={{ iniciar, arrastado, sobre }} />
            <AusenciasDoDia key={leituraDoFora} releitura={releitura} dia={atual.dia} turnos={turnos} editores={editores} antes={gravarAgora} mudou={() => void carregar()} foraNoDia={avisarFora} soLer={!pode.escala} />
          </aside>
          <div className="montar-grade" ref={grade}>
            <DeslizeDaGrade key={atual.dia} grade={grade} posicoes={posicoes} />
            {repetido && (
              <p className="repetido" role="status">
                {repetido}
              </p>
            )}
            {!posicoes.length && !pode.escala && <p className="montar-vazio">Nada montado para {diaEscrito(atual.dia).split(',')[0]} ainda: as posições são de quem tem a Escala da edição.</p>}
            {!posicoes.length && pode.escala && (atual.repetir ? <DiaVazio dados={atual} repetir={repetir} doZero={doZero} colar={pode.colar ? () => (setColado(''), setColando(true)) : undefined} /> : <p className="montar-vazio">Nada montado para {diaEscrito(atual.dia).split(',')[0]} ainda. Comece por uma posição num turno.</p>)}
            {turnos.map((t) => {
              const doTurno = posicoes.filter((p) => p.turno === t.id);
              return (
                <section key={t.id} className={`montar-turno${sobre === `turno:${t.id}` ? ' sobre' : ''}`} aria-label={t.nome} data-solta={`turno:${t.id}`}>
                  <div className="montar-turno-cab">
                    <h2>{t.nome}</h2>
                    <span className="montar-turno-h">
                      {t.horario} · {doTurno.length} {doTurno.length === 1 ? 'posição' : 'posições'}
                    </span>
                    <span className="espaco" />
                    {pode.escala && (
                      <BotaoDeIncluir onClick={() => novaPosicao(t)}>
                        + posição
                      </BotaoDeIncluir>
                    )}
                  </div>
                  {doTurno.length > 0 && (
                    <div className="montar-celulas">
                      {doTurno.map((p) => (
                        <CelulaDaPosicao
                          key={p.id}
                          p={p}
                          dia={atual.dia}
                          posicoes={posicoes}
                          turnos={turnos}
                          editores={editores}
                          ilhas={atual.ilhas}
                          costume={atual.costume}
                          mudar={(f) => daPosicao(p.id, f)}
                          tirar={() => tirarPosicao(p.id)}
                          focar={setFoco}
                          motivos={motivos}
                          chegou={recemChegada}
                          pode={pode}
                          arraste={{ iniciar, sobre, arrastado, destinos: destinosDaDemanda(p.id, true), mover: (id, v) => moverPeloMenu('demanda', id, v) }}
                        />
                      ))}
                    </div>
                  )}
                  {arrastado?.tipo === 'pessoa' && <p className="montar-solte">solte aqui: uma posição nova na {t.nome.toLowerCase()}</p>}
                </section>
              );
            })}
            {/* uma caixinha por vez: o aviso de quem já está no dia, a do Mover para… ou a do Distribuir */}
            <CaixinhaDoDesfazer
              caixinha={
                jaPosta && jaPosta.dia === atual.dia
                  ? { id: `ja-${jaPosta.vez}`, texto: jaPosta.texto, fechar: () => setJaPosta(null) }
                  : movida && movida.dia === atual.dia
                    ? { id: movida.vez, texto: <><b className="mono">{nomeNaTela(movida.texto)}<SufixoDaDemanda texto={movida.texto} /></b> foi para {movida.para}</>, desfazer: desfazerAMovida, fechar: () => setMovida(null) }
                    : distribuicao?.caixinha && distribuicao.dia === atual.dia
                      ? {
                          id: `distribuicao-${distribuicao.vez ?? distribuicao.dia}`,
                          texto: <><b>{distribuicao.itens.length}</b> {distribuicao.itens.length === 1 ? 'claquete distribuída' : 'claquetes distribuídas'} · confira e arraste o que quiser</>,
                          desfazer: desfazerADistribuicaoDoDia,
                          fechar: () => setDistribuicao((x) => x && { ...x, caixinha: false }),
                        }
                      : null
              }
            />
            <p className="montar-teclas">
              {pode.pauta && <span><Alca /> arraste uma claquete das Produções para um editor</span>}
              <span><kbd>Tab</kbd> próximo campo</span>
              {pode.pauta && (
                <>
                  <span><kbd>Enter</kbd> outra info</span>
                  <span><kbd>↑</kbd> <kbd>↓</kbd> entre as infos</span>
                  <span><kbd>⌫</kbd> na info vazia apaga</span>
                </>
              )}
            </p>
          </div>
          </div>
          </ParadoNaTroca>
        )}
        </>
        )}
      </main>
    </div>
    </VersoesNoMontar.Provider>
    </TravaDaClaquete.Provider>
    </BuscaNoMontar.Provider>
  );
}

/** Uma escolha com a gravação a caminho; `mesma` diz se um texto do dia é ela (a regra do servidor, `chaveNoDia`). */
type EscolhaACaminho = { dia: string; mesma: (texto: string) => boolean };

/**
 * As posições do servidor com as escolhas a caminho que a tela já mostra nelas e ele ainda não gravou. A que ele já tem
 * numa posição fica onde está lá.
 */
function comAsEscolhasNaGrade(d: DiaDaEscala, naTela: readonly PosicaoDaEscala[], aCaminho: ReadonlyMap<string, EscolhaACaminho>): PosicaoDaEscala[] {
  let posicoes = d.posicoes;
  for (const [id, escolha] of aCaminho) {
    if (escolha.dia !== d.dia || posicoes.some((p) => p.demandas.some((x) => x.id === id || escolha.mesma(x.texto)))) continue;
    for (const p of naTela) {
      const i = p.demandas.findIndex((x) => x.id === id);
      if (i >= 0) posicoes = acrescentarDemanda(posicoes, p.id, p.demandas[i], p.demandas[i + 1]?.id ?? null) ?? posicoes;
    }
  }
  return posicoes;
}

/**
 * "Para distribuir" do servidor (`d` já com as escolhas na grade) com as escolhas a caminho que a tela mostra nela. A que
 * está indo para uma posição sai da lista: o servidor a leva para lá.
 */
function comAsEscolhasNaLista(d: DiaDaEscala, naTela: readonly PosicaoDaEscala[], lista: readonly DemandaParaDistribuir[], aCaminho: ReadonlyMap<string, EscolhaACaminho>): DemandaParaDistribuir[] {
  let nova = d.paraDistribuir ?? [];
  for (const [id, escolha] of aCaminho) {
    if (escolha.dia !== d.dia) continue;
    const mesma = (x: { id: string; texto: string }) => x.id === id || escolha.mesma(x.texto);
    if (naTela.some((p) => p.demandas.some((x) => x.id === id))) nova = nova.filter((x) => !mesma(x));
    else {
      const minha = lista.find((x) => x.id === id);
      if (minha && !nova.some(mesma) && !d.posicoes.some((p) => p.demandas.some(mesma))) nova = [...nova, minha];
    }
  }
  return nova;
}

/** O recado do dia (#125): um aviso para todos naquele dia, sem posição, num campo próprio acima da grade. */
/** O deslize da grade (#261): a claquete que muda de posição (o arrasto, o Mover para…, o Distribuir) desliza até a nova, as
    vizinhas abrem e fecham o espaço deslizando, e as posições que mudam de lugar (a de cima cresceu) deslizam junto,
    sem a claquete andar em dobro. O dia novo remonta (key): é a troca de dia, não desliza. */
function DeslizeDaGrade({ grade, posicoes }: { grade: React.RefObject<HTMLDivElement | null>; posicoes: readonly PosicaoDaEscala[] }) {
  // a claquete antes da posição: o deslize dela mede a posição ainda sem o deslize da posição (o desconto)
  useDeslize(grade, '.montar-demanda', 'data-demanda-id', posicoes.map((p) => `${p.id}:${p.demandas.map((d) => d.id).join(',')}`).join('|'), { dentro: { seletor: '.montar-celula', atributo: 'data-posicao-id' } });
  useDeslize(grade, '.montar-celula', 'data-posicao-id', posicoes.map((p) => `${p.turno}:${p.id}:${p.demandas.length}`).join('|'));
  return null;
}

function RecadoDoDia({ texto, mudar, soLer }: { texto: string; mudar: (t: string) => void; soLer: boolean }) {
  return (
    <CartaoDeAviso como="label" className="montar-recado" rotulo="Recado do dia">
      <textarea
        className="montar-recado-in"
        data-campo="recado"
        value={texto}
        rows={Math.min(4, Math.max(1, texto.split('\n').length))}
        maxLength={500}
        placeholder="um recado para todos neste dia (aparece na Pauta, como aviso)"
        readOnly={soLer}
        onChange={(e) => mudar(e.target.value)}
      />
    </CartaoDeAviso>
  );
}

/** As abas com os dias da `semana` na tela, cada uma com o estado do dia, e a troca de semana. O `dia` é o pedido: a aba dele
    acende na hora. */
function AbasDaSemana({ semana, dia, hoje, irPara }: { semana: DiaDaEscala['semana']; dia: string; hoje: string; irPara: (dia: string) => void }) {
  const abas = useRef<HTMLElement>(null);
  const sentido = useSentidoDaTroca(dia);
  // no celular as abas rolam para o lado: a do dia aparece (sem mexer na rolagem da página)
  useLayoutEffect(() => {
    const nav = abas.current;
    const aba = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (nav && aba && nav.scrollWidth > nav.clientWidth) nav.scrollLeft += aba.getBoundingClientRect().left - nav.getBoundingClientRect().left - (nav.clientWidth - aba.offsetWidth) / 2;
  }, [dia]);
  return (
    <nav className="montar-abas" aria-label="Dias da semana" ref={abas}>
      {/* o "voltar para hoje" da agenda (#171): aparece quando a semana à vista não tem o dia de hoje */}
      <VoltarParaHoje ver={!semana.some((s) => s.dia === hoje)} sentido={sentido} voltar={() => irPara(hoje)} abreVaga />
      <button type="button" className="botao-icone" aria-label="Semana anterior" title="Semana anterior (←)" onClick={() => irPara(diaVizinho(dia, -7))}>
        <Icone nome="voltar" tam={15} traco={2.2} />
      </button>
      {semana.map((s) => {
        const p = partes(s.dia);
        const rel = perto(s.dia, hoje);
        return (
          <button key={s.dia} type="button" className="montar-aba" aria-current={s.dia === dia ? 'page' : undefined} data-estado={s.estado} title={`${diaEscrito(s.dia)}: ${s.estado}`} onClick={() => irPara(s.dia)}>
            <span className={`est est-${s.estado}`} aria-hidden="true" />
            {DIAS_DA_SEMANA[p.semana].toUpperCase()} <span className="n">{p.dia}/{p.mes + 1}</span>
            {rel && <i>{rel}</i>}
            <span className="montar-sr">, {s.estado}</span>
          </button>
        );
      })}
      <button type="button" className="botao-icone" aria-label="Próxima semana" title="Próxima semana (→)" onClick={() => irPara(diaVizinho(dia, 7))}>
        <Icone nome="direita" tam={15} traco={2.2} />
      </button>
    </nav>
  );
}

interface PropsDaCelula {
  p: PosicaoDaEscala;
  dia: string;
  posicoes: PosicaoDaEscala[];
  turnos: readonly TurnoDaEscala[];
  editores: readonly string[];
  ilhas: readonly Ilha[];
  costume: Readonly<Record<string, string>>;
  mudar: (f: (p: PosicaoDaEscala) => PosicaoDaEscala) => void;
  tirar: () => void;
  focar: (f: Foco) => void;
  /** o motivo de cada demanda que o Distribuir pôs (#151), pela posição e pelo id ("posicao|id") */
  motivos: ReadonlyMap<string, string>;
  /** a claquete que acabou de chegar (#199): o sopro do laranja */
  chegou: string | null;
  /** a pauta (as claquetes e os avisos) e a escala (o editor, a ilha, o horário e tirar a posição), #373 */
  pode: { pauta: boolean; escala: boolean };
  /** o arrastar (#126): quem arrasta, onde está, e o "Mover para…" das demandas (#163: em qualquer largura) */
  arraste: Arraste & { destinos: readonly Destino[]; mover: (id: string, destino: string) => void };
}

/** Uma posição: o editor, o horário e as demandas, cada campo com o que o PROMeiro entendeu embaixo. */
function CelulaDaPosicao({ p, dia, posicoes, turnos, editores, ilhas, costume, mudar, tirar, focar, motivos, chegou, pode, arraste }: PropsDaCelula) {
  const trava = useContext(TravaDaClaquete);
  // a claquete de cada demanda (a info é da claquete de cima, #199), para travar as infos da de outra praça (#212)
  const travadas = new Map<string, string | null>();
  let travaDeCima: string | null = null;
  for (const d of p.demandas) {
    if (ehClaquete(d.texto, dia)) travaDeCima = trava(d.texto);
    travadas.set(d.id, travaDeCima);
  }
  const travaDaPosicao = p.demandas.map((d) => (ehClaquete(d.texto, dia) ? travadas.get(d.id) : null)).find(Boolean) ?? null;
  const horario = lerHorario(p.horario);
  const situacao = p.editor.trim() ? situacaoNoDia(p.editor, posicoes, p.id) : null;
  const naLista = !p.editor.trim() || editores.some((e) => nomeComparavel(e) === nomeComparavel(p.editor));
  const linha = (id: string, texto: string) => mudar((x) => ({ ...x, demandas: x.demandas.map((d) => (d.id === id ? { ...d, texto } : d)) }));

  /** As infos da posição (#199): as demandas que não são claquete; as setas andam só entre elas. */
  const infoAntes = (i: number) => p.demandas.slice(0, i).map((d, j) => [d, j] as const).filter(([d]) => !ehClaquete(d.texto, dia)).at(-1)?.[0];
  const infoDepois = (i: number) => p.demandas.slice(i + 1).find((d) => !ehClaquete(d.texto, dia));
  /** Abre uma info nova logo depois da claquete `i` e das infos que ela já tem. */
  const novaInfo = (i: number) => {
    const nova = infoVazia();
    mudar((x) => {
      let j = i + 1;
      while (j < x.demandas.length && !ehClaquete(x.demandas[j].texto, dia)) j++;
      return { ...x, demandas: [...x.demandas.slice(0, j), nova, ...x.demandas.slice(j)] };
    });
    focar({ posicao: p.id, campo: 'demanda', demanda: nova.id });
  };
  const teclaNaInfo = (e: React.KeyboardEvent<HTMLInputElement>, i: number) => {
    const d = p.demandas[i];
    if (e.key === 'Enter') {
      // Enter abre outra info logo abaixo (a de agora vai para o padrão)
      e.preventDefault();
      const nova = infoVazia();
      mudar((x) => {
        const ds = x.demandas.map((y) => (y.id === d.id ? { ...y, texto: infoNoPadrao(y.texto) } : y));
        return { ...x, demandas: [...ds.slice(0, i + 1), nova, ...ds.slice(i + 1)] };
      });
      focar({ posicao: p.id, campo: 'demanda', demanda: nova.id });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const antes = infoAntes(i);
      focar(antes ? { posicao: p.id, campo: 'demanda', demanda: antes.id } : { posicao: p.id, campo: 'horario' });
    } else if (e.key === 'ArrowDown' && (infoDepois(i) || p.avisos.length)) {
      e.preventDefault();
      const depois = infoDepois(i);
      focar(depois ? { posicao: p.id, campo: 'demanda', demanda: depois.id } : { posicao: p.id, campo: 'aviso', aviso: p.avisos[0].id });
    } else if (e.key === 'Backspace' && !e.currentTarget.value) {
      // Backspace na info vazia a apaga; o foco vai à info de cima (ou à de baixo)
      e.preventDefault();
      const vai = infoAntes(i) ?? infoDepois(i);
      mudar((x) => ({ ...x, demandas: x.demandas.filter((y) => y.id !== d.id) }));
      if (vai) focar({ posicao: p.id, campo: 'demanda', demanda: vai.id });
    }
  };

  /** Os avisos da posição (#125): Enter cria outro, as setas andam (de cima, as demandas), Backspace na vazia apaga. */
  const textoDoAviso = (id: string, texto: string) => mudar((x) => ({ ...x, avisos: x.avisos.map((a) => (a.id === id ? { ...a, texto } : a)) }));
  const novoAviso = (depois = p.avisos.length - 1) => {
    const novo = avisoVazio();
    mudar((x) => ({ ...x, avisos: [...x.avisos.slice(0, depois + 1), novo, ...x.avisos.slice(depois + 1)] }));
    focar({ posicao: p.id, campo: 'aviso', aviso: novo.id });
  };
  const teclaNoAviso = (e: React.KeyboardEvent<HTMLInputElement>, i: number) => {
    const a = p.avisos[i];
    if (e.key === 'Enter') {
      e.preventDefault();
      novoAviso(i);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const ultimaInfo = infoAntes(p.demandas.length);
      focar(i > 0 ? { posicao: p.id, campo: 'aviso', aviso: p.avisos[i - 1].id } : ultimaInfo ? { posicao: p.id, campo: 'demanda', demanda: ultimaInfo.id } : { posicao: p.id, campo: 'horario' });
    } else if (e.key === 'ArrowDown' && i < p.avisos.length - 1) {
      e.preventDefault();
      focar({ posicao: p.id, campo: 'aviso', aviso: p.avisos[i + 1].id });
    } else if (e.key === 'Backspace' && !e.currentTarget.value) {
      // a vazia sai; o foco vai ao aviso de cima (ou ao de baixo; sem nenhum, à última demanda)
      e.preventDefault();
      const vai = p.avisos[i - 1] ?? p.avisos[i + 1];
      mudar((x) => ({ ...x, avisos: x.avisos.filter((y) => y.id !== a.id) }));
      const ultimaInfo = infoAntes(p.demandas.length);
      focar(vai ? { posicao: p.id, campo: 'aviso', aviso: vai.id } : ultimaInfo ? { posicao: p.id, campo: 'demanda', demanda: ultimaInfo.id } : { posicao: p.id, campo: 'horario' });
    }
  };

  return (
    <div className={`montar-celula${arraste.sobre.split(':')[1] === p.id && /^(posicao|demanda):/.test(arraste.sobre) ? ' sobre' : ''}`} data-posicao-id={p.id} data-solta={`posicao:${p.id}`}>
      <div className="montar-celula-topo">
        {/* a vaga que o Repetir deixou (#129) perde o motivo quando ganha editor */}
        <CampoDoEditor p={p} posicoes={posicoes} turnos={turnos} editores={editores} soLer={!pode.escala} mudar={(editor) => mudar(({ vaga, ...x }) => (editor.trim() ? { ...x, editor } : { ...x, editor, ...(vaga ? { vaga } : {}) }))} depois={() => focar({ posicao: p.id, campo: 'ilha' })} />
        {/* fora do Tab: do editor, o Tab vai direto ao horário */}
        {/* a posição com claquete de outra praça (#212) não sai: tirar levaria a claquete junto */}
        {pode.escala && <button type="button" tabIndex={-1} className="botao-icone pequeno montar-tirar" title={travaDaPosicao ? `Tem claquete de outra praça. ${motivoEscrito(travaDaPosicao)}.` : 'Tirar esta posição'} aria-label="Tirar esta posição" disabled={!!travaDaPosicao} onClick={tirar}>
          <Icone nome="lixo" tam={13} />
        </button>}
      </div>
      <div className="montar-sob">
        {situacao?.tipo === 'escalado' && <span className="montar-alerta">{textoDaSituacao(situacao, turnos)}</span>}
        {!naLista && <span className="montar-tag" title="Não está nos Cadastros: fica pendente, para um administrador cadastrar ou ligar a quem já existe">nome novo</span>}
        {p.vaga && !p.editor.trim() && (
          <span className="montar-vaga">
            <b>vaga</b> · {p.vaga}
          </span>
        )}
      </div>
      <CampoDaIlha
        p={p}
        posicoes={posicoes}
        turnos={turnos}
        ilhas={ilhas}
        costume={costume}
        mudar={(ilha) => mudar((x) => ({ ...x, ilha }))}
        depois={() => focar({ posicao: p.id, campo: 'horario' })}
        antes={() => focar({ posicao: p.id, campo: 'editor' })}
        soLer={!pode.escala}
      />
      <input
        className="montar-in hora"
        data-posicao={p.id}
        data-campo="horario"
        value={p.horario}
        placeholder="horário"
        spellCheck={false}
        autoComplete="off"
        aria-label="Horário"
        readOnly={!pode.escala}
        onChange={(e) => mudar((x) => ({ ...x, horario: e.target.value }))}
        onBlur={(e) => pode.escala && horarioNoPadrao(e.target.value) !== e.target.value && mudar((x) => ({ ...x, horario: horarioNoPadrao(x.horario) }))}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === 'ArrowDown') {
            e.preventDefault();
            const primeira = infoDepois(-1);
            if (primeira) focar({ posicao: p.id, campo: 'demanda', demanda: primeira.id });
            else if (p.avisos.length) focar({ posicao: p.id, campo: 'aviso', aviso: p.avisos[0].id });
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            focar({ posicao: p.id, campo: 'ilha' });
          }
        }}
      />
      <div className="montar-sob">
        {horario &&
          (horarioEntendido(horario) ? (
            <span className="montar-leve">
              {minutosEscritos(horario.minutos)}
              {horario.viraODia && ' · vira o dia'}
              {horario.padrao !== p.horario.trim() && (
                <>
                  {' · grava '}
                  <b>{horario.padrao}</b>
                </>
              )}
            </span>
          ) : (
            <span className="montar-alerta">{horario.erro}</span>
          ))}
      </div>
      <ul className="montar-demandas" aria-label="Claquetes">
        {p.demandas.map((d, i) =>
          ehClaquete(d.texto, dia) ? (
            <LinhaDaClaquete key={d.id} posicao={p.id} id={d.id} texto={d.texto} dia={dia} motivo={motivos.get(`${p.id}|${d.id}`)} travada={travadas.get(d.id) ?? null} chegou={chegou === d.id} maisInfo={() => novaInfo(i)} arraste={arraste} />
          ) : (
            <LinhaDaInfo key={d.id} posicao={p.id} id={d.id} texto={d.texto} travada={!!travadas.get(d.id)} mudar={(t) => linha(d.id, t)} tecla={(e) => teclaNaInfo(e, i)} arraste={arraste} />
          ),
        )}
        {!p.demandas.length && (
          <li className="montar-solte" data-vazio>
            {arraste.arrastado?.tipo === 'producao' || arraste.arrastado?.tipo === 'lista' || arraste.arrastado?.tipo === 'demanda' ? 'solte aqui' : pode.pauta ? 'escolha uma claquete das Produções' : 'sem claquete'}
          </li>
        )}
      </ul>
      {p.avisos.length > 0 && (
        <ul className="montar-avisos" aria-label="Avisos">
          {p.avisos.map((a, i) => (
            <li key={a.id} className="montar-aviso">
              <span className="montar-aviso-marca" aria-hidden="true">
                ⚑
              </span>
              <input
                className="montar-in"
                data-posicao={p.id}
                data-campo="aviso"
                data-aviso={a.id}
                value={a.texto}
                placeholder="aviso para o editor, Enter"
                autoComplete="off"
                aria-label="Aviso"
                maxLength={200}
                readOnly={!pode.pauta}
                onChange={(e) => textoDoAviso(a.id, e.target.value)}
                onKeyDown={pode.pauta ? (e) => teclaNoAviso(e, i) : undefined}
              />
            </li>
          ))}
        </ul>
      )}
      {pode.pauta && (
        <BotaoDeIncluir className="montar-mais-aviso" onClick={() => novoAviso()}>
          + aviso
        </BotaoDeIncluir>
      )}
    </div>
  );
}

/**
 * Uma claquete da posição (#199): a escolhida das Produções, que não se edita (não há linha livre), com o que o PROMeiro
 * entendeu embaixo (a atração, a data e as versões). Arrasta, tem o "Mover para…" e o "+ info", que abre uma info
 * para o editor logo depois dela.
 */
function LinhaDaClaquete({ posicao, id, texto, dia, motivo, travada, chegou, maisInfo, arraste }: { posicao: string; id: string; texto: string; dia: string; motivo?: string; travada: string | null; chegou: boolean; maisInfo: () => void; arraste: PropsDaCelula['arraste'] }) {
  const l = lerDemanda(texto, dia);
  const indo = arraste.arrastado?.tipo === 'demanda' && arraste.arrastado.id === id;
  const fora = useForaDaBusca(texto);
  return (
    <li
      className={`montar-demanda t-claquete${travada ? ' travada' : ' arrastavel'}${chegou ? ' m-chegou' : ''}${indo ? ' indo' : ''}${arraste.sobre === `demanda:${posicao}:${id}` ? ' sobre' : ''}${motivo ? ' distribuida' : ''}${fora ? ' fora-da-busca' : ''}`}
      // a demanda que o Distribuir pôs (#151): o fundo levemente tingido e o motivo na dica
      title={motivo ? `Distribuída: ${motivo}` : undefined}
      data-solta={`demanda:${posicao}:${id}`}
      data-demanda-id={id}
      // a claquete de outra praça (#212) fica só para ler: sem arrastar, sem o Mover para… e sem o "+ info"
      onPointerDown={travada ? undefined : arraste.iniciar({ tipo: 'demanda', id })}>
      {!travada && <Alca />}
      {!travada && <EscolherDestino className="mover-menu montar-mover" soIcone titulo={`Mover ${texto.trim()} para…`} destinos={arraste.destinos} escolher={(v) => arraste.mover(id, v)} />}
      {/* o foco do "Corrigir" da conferência cai aqui: a claquete não é campo */}
      <span className="montar-claquete" tabIndex={0} data-posicao={posicao} data-campo="demanda" data-demanda={id}>
        {texto}
      </span>
      <span className="montar-leitura">
        {l.tipo === 'claquete' && l.data ? (
          <span className="montar-data">
            {l.atracao} · {DIAS_DA_SEMANA[partes(l.data).semana]} {partes(l.data).dia}/{partes(l.data).mes + 1}
            {/* o código das versões colado no fim do que o PROMeiro entendeu, se a pessoa liga (#152) */}
            <SufixoDaDemanda texto={texto} />
          </span>
        ) : (
          <>
            <span className="montar-alerta">sem data</span>
            {l.tipo === 'claquete' && <SufixoDaDemanda texto={texto} />}
          </>
        )}
        {travada ? (
          <SoParaLer motivo={travada} />
        ) : (
          <BotaoDeIncluir className="montar-mais-info" onClick={maisInfo}>
            + info
          </BotaoDeIncluir>
        )}
      </span>
    </li>
  );
}

/**
 * Uma info para o editor (#199), presa à claquete de cima: texto, como o aviso. O que o PROMeiro não leria como info
 * (iria como tarefa, que fica fora da Pauta) grava com "OBS:" na frente, e a linha diz isso antes. A tarefa de um
 * rascunho de antes do #199 aparece aqui também, e some com Backspace.
 */
function LinhaDaInfo({ posicao, id, texto, travada, mudar, tecla, arraste }: { posicao: string; id: string; texto: string; travada: boolean; mudar: (t: string) => void; tecla: (e: React.KeyboardEvent<HTMLInputElement>) => void; arraste: PropsDaCelula['arraste'] }) {
  const ao = useRef(texto);
  const padrao = infoNoPadrao(texto);
  const fora = useForaDaBusca(texto);
  return (
    <li className={`montar-demanda t-info${fora ? ' fora-da-busca' : ''}${arraste.sobre === `demanda:${posicao}:${id}` ? ' sobre' : ''}`} data-solta={`demanda:${posicao}:${id}`} data-demanda-id={id}>
      <span className="montar-info-marca" aria-hidden="true">
        info
      </span>
      <input
        className="montar-in"
        data-posicao={posicao}
        data-campo="demanda"
        data-demanda={id}
        value={texto}
        placeholder="info para o editor, Enter"
        autoComplete="off"
        aria-label="Info para o editor"
        maxLength={200}
        // a info da claquete de outra praça (#212) só se lê
        readOnly={travada}
        onFocus={() => (ao.current = texto)}
        onChange={(e) => mudar(e.target.value)}
        // ao sair, a info que a pessoa mudou vai para o padrão (a que o PROMeiro não leria como info ganha "OBS:")
        onBlur={(e) => !travada && e.target.value !== ao.current && padrao !== e.target.value && mudar(padrao)}
        onKeyDown={travada ? undefined : tecla}
      />
      {texto.trim() && padrao !== texto.trim().replace(/\s+/g, ' ') && (
        <span className="montar-leitura">
          <span className="montar-grava">
            grava <b>{padrao}</b>
          </span>
        </span>
      )}
    </li>
  );
}

/** As opções da lista dos editores: os cadastrados que casam com o que foi escrito, os livres primeiro. */
function opcoesDoEditor(escrito: string, p: PosicaoDaEscala, posicoes: readonly PosicaoDaEscala[], editores: readonly string[]) {
  const q = nomeComparavel(escrito);
  const casa = (nome: string) => !q || nomeComparavel(nome).startsWith(q) || nomeComparavel(nome).split(' ').some((w) => w.startsWith(q));
  return editores
    .filter(casa)
    .map((nome) => ({ nome, situacao: situacaoNoDia(nome, posicoes, p.id) }))
    .sort((a, b) => Number(a.situacao.tipo !== 'livre') - Number(b.situacao.tipo !== 'livre'));
}

/**
 * O editor da posição: o campo com a lista dos cadastrados (a situação de cada um no dia), pelo teclado. O nome que não
 * está na lista ganha, no fim dela, o "usar como nome novo" (#132): fica como foi escrito, publica assim e aparece nos
 * Cadastros como pendente, para um administrador cadastrar ou ligar a quem já existe.
 */
function CampoDoEditor({ p, posicoes, turnos, editores, mudar, depois, soLer = false }: { p: PosicaoDaEscala; posicoes: PosicaoDaEscala[]; turnos: readonly TurnoDaEscala[]; editores: readonly string[]; mudar: (editor: string) => void; depois: () => void; soLer?: boolean }) {
  const [aberta, setAberta] = useState(false);
  // filtrar: a pessoa digitou desde que entrou no campo (antes disso, a lista mostra todos)
  const [filtrar, setFiltrar] = useState(false);
  const [ativo, setAtivo] = useState(0);
  const opcoes = aberta ? opcoesDoEditor(filtrar ? p.editor : '', p, posicoes, editores) : [];
  const escrito = p.editor.trim().replace(/\s+/g, ' ');
  const nomeNovo = aberta && filtrar && !!escrito && !editores.some((e) => nomeComparavel(e) === nomeComparavel(escrito));
  // a última opção, depois dos cadastrados, é o nome novo
  const total = opcoes.length + (nomeNovo ? 1 : 0);
  const i = Math.min(ativo, Math.max(0, total - 1));
  const noNomeNovo = nomeNovo && i === opcoes.length;
  const escolher = (nome: string) => {
    mudar(nome);
    setAberta(false);
    setFiltrar(false);
  };
  const lista = `editores-${p.id}`;
  return (
    <div className="montar-campo">
      <input
        className={`montar-in editor${p.editor ? '' : ' sem-editor'}`}
        data-posicao={p.id}
        data-campo="editor"
        value={p.editor}
        placeholder="sem editor"
        spellCheck={false}
        autoComplete="off"
        aria-label="Editor"
        role="combobox"
        aria-expanded={aberta && total > 0}
        aria-controls={lista}
        aria-autocomplete="list"
        readOnly={soLer}
        onFocus={() => !soLer && (setAberta(true), setFiltrar(false), setAtivo(0))}
        onBlur={() => !soLer && (setAberta(false), p.editor !== p.editor.trim().replace(/\s+/g, ' ') && mudar(p.editor.trim().replace(/\s+/g, ' ')))}
        onChange={(e) => (mudar(e.target.value), setAberta(true), setFiltrar(true), setAtivo(0))}
        onKeyDown={(e) => {
          if (soLer) return;
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            if (!aberta) return setAberta(true);
            setAtivo(Math.max(0, Math.min(total - 1, i + (e.key === 'ArrowDown' ? 1 : -1))));
          } else if (e.key === 'Escape') {
            setAberta(false);
          } else if (e.key === 'Enter') {
            e.preventDefault();
            if (aberta && total && (filtrar || !p.editor)) escolher(noNomeNovo ? escrito : opcoes[i].nome);
            depois();
          } else if (e.key === 'Tab' && !e.shiftKey && aberta && filtrar && escrito && total && (noNomeNovo || nomeComparavel(opcoes[i].nome) !== nomeComparavel(p.editor))) {
            // Tab completa com a opção da lista (e segue para o horário); no nome novo, fica o escrito
            escolher(noNomeNovo ? escrito : opcoes[i].nome);
          }
        }}
      />
      {aberta && total > 0 && (
        <div className="menu montar-lista" id={lista} role="listbox" aria-label="Editores cadastrados">
          {opcoes.map((o, k) => (
            <div
              key={o.nome}
              role="option"
              aria-selected={k === i}
              className={`menu-item${k === i ? ' ativo' : ''}`}
              // sem tirar o foco do campo
              onMouseDown={(e) => (e.preventDefault(), escolher(o.nome))}
            >
              <span className="pauta-avatar"><TextoDaBolinha texto={iniciais(o.nome)} /></span>
              <span className="menu-texto">
                <strong>{o.nome}</strong>
                <small className={o.situacao.tipo === 'livre' ? '' : 'escalado'}>{textoDaSituacao(o.situacao, turnos)}</small>
              </span>
            </div>
          ))}
          {nomeNovo && (
            <div
              role="option"
              aria-selected={noNomeNovo}
              className={`menu-item montar-nome-novo${noNomeNovo ? ' ativo' : ''}`}
              onMouseDown={(e) => (e.preventDefault(), escolher(escrito))}
            >
              <span className="pauta-avatar"><TextoDaBolinha texto="+" /></span>
              <span className="menu-texto">
                <strong>usar “{escrito}” como nome novo</strong>
                <small>fica pendente nos Cadastros</small>
              </span>
            </div>
          )}
          <p className="montar-lista-pe">
            <kbd>↑</kbd> <kbd>↓</kbd> escolhe · <kbd>Enter</kbd> ou <kbd>Tab</kbd> confirma · <kbd>Esc</kbd> fecha
          </p>
        </div>
      )}
    </div>
  );
}


/** O código das versões da claquete escrita na grade: o da linha dela na Pauta. */
function SufixoDaDemanda({ texto }: { texto: string }) {
  const { lista, de } = useContext(VersoesNoMontar)(texto);
  return <SufixoDasVersoes versoes={lista} de={de && de !== 'planilha' ? DE_ONDE[de] : 'da claquete'} />;
}
