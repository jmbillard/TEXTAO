/* A proposta do Montar a pauta. A lógica (o rascunho, a gravação, a sala do dia, o arrastar, publicar) é a do
   src/ui/MontarPauta.tsx, copiada; muda o desenho e a troca de dia. Fica em três faixas: a página (o título e a volta
   para a Pauta), o seletor (a semana e os sete dias, que não mudam de altura) e o dia, onde mora tudo o que o seletor
   troca. Enquanto o dia novo não chega, o de antes fica esmaecido no lugar: nada encolhe nem pula. */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { pecaNova } from '../../base/PecaNova';
import { acrescentarDemanda, desfazerADistribuicao, desfazerAPublicacao, devolverADemanda, diaEmSaoPaulo, diaVizinho, distribuirNoDia, escalarNa, escalarNoDia, escolherAClaquete, gravarRascunhoDoDia, jaDistribuida, juntarODia, lerAsClaquetesDoMontar, lerRascunhoDoDia, levarParaAPosicao, lugarDaDemanda, marcarAusencia, marcarPendencia, motivoDaClaquete, moverADemanda, moverDemanda, noMontar, nomeComparavel, primeiroNome, publicarODia, repetirAEscala, semAcento, semEscala, tirarDemanda } from '../../base/montar';
import type { ClaquetesDoMontar } from '../../../src/dados/armazenamento';
import type { DemandaParaDistribuir } from '../../../src/modelo/ausencias';
import type { ClaqueteDistribuida } from '../../../src/modelo/distribuir';
import type { DiaDaEscala, PosicaoDaEscala, TurnoDaEscala } from '../../../src/modelo/escala';
import type { ClaqueteParaEscolher } from '../../../src/modelo/pauta';
import type { DeOndeRepetir } from '../../../src/modelo/repetir';
import type { Pessoa } from '../../../src/modelo/tipos';
import { useAoMudar } from '../../../src/ui/aoVivo';
import { useArrastar, type ItemArrastado, type LugarDeSoltar } from '../../../src/ui/arrastar';
import { BuscaDaTela, useBuscaDaTela } from '../../../src/ui/BuscaDaTela';
import { ColarDaPlanilha, type ColadoParaAplicar } from '../../../src/ui/ColarDaPlanilha';
import { useCodigoDasVersoes } from '../../../src/ui/CodigoDasVersoes';
import { BuscaNoMontar, TravaDaClaquete, batemNaBusca, type Destino } from '../../../src/ui/ColunaDaPauta';
import { useColunaQueCabe } from '../../../src/ui/colunaQueCabe';
import { CaixinhaDoDesfazer } from '../../../src/ui/desfazer';
import { DiaVazio, textoDoRepetido } from '../../../src/ui/DiaVazio';
import { useGestoDaSemana } from '../../../src/ui/gestoDaSemana';
import { campoDoElemento, MarcasDosOutros, QuemMaisEsta, useSalaDoDia } from '../../../src/ui/JuntosNoDia';
import { LadoALado } from '../../../src/ui/LadoALado';
import { useDeslize } from '../../../src/ui/movimentoDasProducoes';
import { BotaoDeIncluir, BotaoDeVoltar, CartaoDeAviso, Conta, FalhaDaLeitura, NadaNaBusca } from '../../../src/ui/pecas';
import { TituloDaPagina } from '../../../src/ui/TituloDaPagina';
import { SUAVE, TROCA_ENTRA_MS } from '../../../src/ui/topoDaAgenda';
import { dataPorExtenso, semMovimento } from '../../../src/ui/util';
import { lerVersoesConhecidas } from '../../../src/modelo/pauta';
import { AusentesNovo, DeForaNovo, EmProducao, ParaDistribuirNovo, SemEscalaNovo } from './ColunaDoDia';
import { ConferirNovo, PublicadaNovo } from './ConferirNovo';
import { EstadoDoDiaNaBarra } from './EstadoDoDia';
import { PosicaoDoDia, type Foco } from './PosicaoDoDia';
import { SeletorDeDias } from './SeletorDeDias';
import './montarNovo.css';

interface Props {
  /** o dia (AAAA-MM-DD); '' é amanhã */
  dia: string;
  irPara: (dia: string) => void;
  voltar: () => void;
  pessoa?: Pessoa;
  topo?: React.ReactNode;
}

const GRAVAR_DEPOIS_MS = 600;
const novoId = (prefixo: string) => `${prefixo}-${(crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36)).slice(0, 24)}`;
/** A claquete sem o código das versões, para comparar: "Manhã Modelo 26/12 (AH)" e "manha modelo 26/12" são a mesma. */
const chaveDoNome = (texto: string, dia: string) => nomeComparavel(lerVersoesConhecidas(texto, dia).semVersao);
/** O dia como a tela o leu por último do servidor (#131): a base da gravação seguinte e a versão dele. */
type BaseDoDia = { dia: string; posicoes: PosicaoDaEscala[]; recado: string; versao: number };

/** Os primeiros nomes de mais de uma pessoa: a pílula delas leva a inicial do último nome. */
function primeirosNomesRepetidos(nomes: readonly string[]) {
  const pessoas = [...new Set(nomes.map((n) => n.trim()).filter(Boolean))].map((n) => primeiroNome(n));
  return new Set(pessoas.filter((n, i) => pessoas.indexOf(n) !== i));
}

export const MontarNovo = pecaNova('Montar a pauta', function MontarNovo({ dia: pedido, irPara, voltar, pessoa, topo }: Props) {
  const [hoje] = useState(() => diaEmSaoPaulo());
  const dia = pedido || diaVizinho(hoje, 1);
  // o que a pessoa pode aqui (#373): a pauta, a escala ou as duas
  const [pode] = useState(noMontar);
  const [dados, setDados] = useState<DiaDaEscala | null>(null);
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
  const [fora, setFora] = useState<{ dia: string; nomes: string[] } | null>(null);
  const avisarFora = useCallback((dia: string, nomes: string[]) => setFora({ dia, nomes }), []);
  const [erroDaColuna, setErroDaColuna] = useState('');
  // colar da planilha (#130): o diálogo aberto, o que foi aplicado e a releitura da caixa "Ausentes" depois de marcar
  const [colando, setColando] = useState(false);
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
  const chegou = useCallback((d: DiaDaEscala) => {
    const b = base.current;
    if (!b || b.dia !== d.dia || (d.versao ?? 0) < b.versao) return false;
    const juntado = juntarODia(b, { posicoes: posicoesAgora.current, recado: recadoAgora.current }, { posicoes: d.posicoes, recado: d.recado ?? '' }, d.dia, { ilhas: d.ilhas });
    base.current = { dia: d.dia, posicoes: d.posicoes, recado: d.recado ?? '', versao: d.versao ?? 0 };
    // a linha vazia da tela só fica onde não chegou nada, ou se a pessoa está nela
    const focada = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.demanda : undefined;
    const doServidor = new Set(d.posicoes.flatMap((p) => p.demandas.map((x) => x.id)));
    posicoesAgora.current = juntado.posicoes.map((p) => ({ ...p, demandas: p.demandas.filter((x) => x.texto.trim() || doServidor.has(x.id) || x.id === focada) }));
    setPosicoes(posicoesAgora.current);
    recadoAgora.current = juntado.recado;
    setRecado(juntado.recado);
    setDados((x) => (x?.dia === d.dia ? { ...x, estado: d.estado, semana: d.semana, turnos: d.turnos, ocupadas: d.ocupadas, publicacao: d.publicacao, historico: d.historico, dispensadas: d.dispensadas, gravadoEm: d.gravadoEm, gravadoPor: d.gravadoPor, paraDistribuir: d.paraDistribuir, pracasDasClaquetes: d.pracasDasClaquetes, versao: d.versao } : x));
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
      if (!dados) return;
      posicoesAgora.current = f(posicoesAgora.current);
      setPosicoes(posicoesAgora.current);
      gravarDepois(dados.dia, agora);
    },
    [dados, gravarDepois],
  );
  /** Muda o recado do dia e grava daqui a pouco. */
  const mudarRecado = (texto: string) => {
    if (!dados) return;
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
    setFalha('');
    setVista('montar');
    void gravarAgora()
      .then(() => lerRascunhoDoDia(dia))
      .then((d) => vivo && mostrar(d))
      .catch((e) => vivo && setFalha(e instanceof Error ? e.message : String(e)));
    return () => {
      vivo = false;
    };
  }, [dia, gravarAgora, mostrar]);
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
  // a posição tirada, para a caixinha do Desfazer: volta inteira, no lugar em que estava
  const [tirada, setTirada] = useState<{ vez: number; dia: string; onde: number; p: PosicaoDaEscala } | null>(null);
  useEffect(() => setTirada(null), [dia]);
  const tirarPosicao = (id: string) => {
    const onde = posicoesAgora.current.findIndex((p) => p.id === id);
    if (!dados || onde < 0) return;
    setApagado(null);
    setTirada({ vez: Date.now(), dia: dados.dia, onde, p: posicoesAgora.current[onde] });
    setMovida(null);
    setDistribuicao((x) => x && { ...x, caixinha: false });
    mudar((ps) => ps.filter((p) => p.id !== id), true);
  };
  const devolverPosicao = () => {
    if (!tirada || tirada.dia !== dados?.dia) return;
    setTirada(null);
    mudar((ps) => [...ps.slice(0, tirada.onde), tirada.p, ...ps.slice(tirada.onde)], true);
  };
  // a info ou o aviso apagado: com texto, volta pelo Desfazer
  const [apagado, setApagado] = useState<{ vez: number; dia: string; posicao: string; lista: 'demandas' | 'avisos'; onde: number; item: { id: string; texto: string } } | null>(null);
  useEffect(() => setApagado(null), [dia]);
  const apagarDaPosicao = (posicao: string, lista: 'demandas' | 'avisos', id: string) => {
    const itens = posicoesAgora.current.find((p) => p.id === posicao)?.[lista] ?? [];
    const onde = itens.findIndex((x) => x.id === id);
    if (!dados || onde < 0) return;
    if (itens[onde].texto.trim()) {
      setTirada(null);
      setMovida(null);
      setApagado({ vez: Date.now(), dia: dados.dia, posicao, lista, onde, item: itens[onde] });
    }
    daPosicao(posicao, (p) => ({ ...p, [lista]: p[lista].filter((x) => x.id !== id) }));
  };
  const devolverApagado = () => {
    if (!apagado || apagado.dia !== dados?.dia) return;
    const { posicao, lista, onde, item } = apagado;
    setApagado(null);
    daPosicao(posicao, (p) => ({ ...p, [lista]: [...p[lista].slice(0, onde), item, ...p[lista].slice(onde)] }));
  };
  /** Repetir (#129): a escala de outro dia no dia vazio (ou nos vazios da semana); o que falta gravar vai antes. */
  const repetir = async (de: DeOndeRepetir) => {
    if (!dados) return;
    await gravarAgora();
    const d = await repetirAEscala(dados.dia, de);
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
    if (!dados) return false;
    const dia = dados.dia;
    setErroDaColuna('');
    await gravarAgora();
    const antes = { posicoes: posicoesAgora.current, lista: dados.paraDistribuir ?? [], base: base.current };
    const novas = local?.(posicoesAgora.current.map((p) => ({ ...p, demandas: p.demandas.filter((d) => d.texto.trim()) })));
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
        if (base.current?.dia === dia && base.current.versao === antes.base?.versao) base.current = antes.base;
        if (!pendente.current) {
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
  // as escolhidas que ainda não voltaram do servidor: fora da lista desde o clique
  const [escolhidas, setEscolhidas] = useState<ReadonlySet<string>>(new Set());
  const indo = useRef(new Set<string>());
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
    const t = setTimeout(
      () =>
        void lerAsClaquetesDoMontar(diaDosDados).then(
          (lido) => vivo && setEscolha({ dia: diaDosDados, lido, erro: '' }),
          (e) => vivo && setEscolha((x) => ({ dia: diaDosDados, lido: x?.dia === diaDosDados ? x.lido : null, erro: e instanceof Error ? e.message : String(e) })),
        ),
      escolhaLida.current === diaDosDados ? 700 : 0,
    );
    escolhaLida.current = diaDosDados;
    return () => {
      vivo = false;
      clearTimeout(t);
    };
  }, [diaDosDados, versaoDoDia, aoVivo, pode.pauta]);
  const escolhaDoDia = escolha?.dia === diaDosDados ? escolha : null;
  // a que já está no dia da tela nunca aparece na lista, mesmo que a leitura seja de antes de ela entrar (o servidor lento)
  const noDia = new Set([...posicoes.flatMap((p) => p.demandas), ...listaDoDia].map((d) => chaveDoNome(d.texto, diaDosDados)));
  const claquetesDoDia = escolhaDoDia?.lido ? escolhaDoDia.lido.claquetes.filter((c) => !escolhidas.has(c.chave) && !noDia.has(chaveDoNome(c.claquete, diaDosDados))) : null;
  /** A etapa, a praça e o Trello da claquete que já está no dia. `doDia` é do servidor de mentira: o de verdade cruza a
      claquete com a Produção e ainda não manda. */
  const doServidor = escolhaDoDia?.lido as (ClaquetesDoMontar & { doDia?: ClaqueteParaEscolher[] }) | null | undefined;
  const producaoDe = (texto: string) => [...(doServidor?.claquetes ?? []), ...(doServidor?.doDia ?? [])].find((c) => chaveDoNome(c.claquete, diaDosDados) === chaveDoNome(texto, diaDosDados));
  /**
   * Escolhe a claquete das Produções: em "Para distribuir" ou, com `posicao`, direto nela (antes de `antesDe`). A tela
   * mostra já, com o id que o servidor vai guardar, e a tira da lista; o servidor confere que ela casa.
   */
  const escolherClaquete = (escolhida: ClaqueteParaEscolher, onde: { posicao: string; antesDe: string | null } | null) => {
    if (indo.current.has(escolhida.chave)) return Promise.resolve(false);
    indo.current.add(escolhida.chave);
    const c = daLista(escolhida);
    const id = novoId('d');
    setEscolhidas((x) => new Set([...x, c.chave]));
    if (onde) setChegou(id);
    return naColuna(
      onde ? (ps) => acrescentarDemanda(ps, onde.posicao, { id, texto: c.claquete }, onde.antesDe) : null,
      onde ? null : (l) => [...l, { id, texto: c.claquete, deQuem: '' }],
      (dia) => escolherAClaquete(dia, c.claquete, onde ? { posicao: onde.posicao, antesDe: onde.antesDe, id } : { id }),
    ).then((ok) => {
      indo.current.delete(c.chave);
      setEscolhidas(new Set(indo.current));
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
  );
  /** Os destinos de uma demanda: as posições do dia, por turno (sem a dela) e, para a demanda, a volta à lista. */
  const destinosDaDemanda = (fora: string | null, comLista: boolean): Destino[] => [
    ...turnos.flatMap((t) => posicoes.filter((p) => p.turno === t.id && p.id !== fora).map((p) => ({ valor: `posicao:${p.id}`, grupo: t.nome, rotulo: p.editor.trim() || 'sem editor' }))),
    ...(comLista ? [{ valor: 'lista', grupo: '', rotulo: 'Para distribuir' }] : []),
  ];
  /** Os destinos de quem está sem escala: as vagas de cada turno e uma posição nova nele. */
  const destinosDaPessoa: Destino[] = turnos.flatMap((t) => [
    ...posicoes.filter((p) => p.turno === t.id && !p.editor.trim()).map((p, i, vagas) => ({ valor: `posicao:${p.id}`, grupo: t.nome, rotulo: `sem editor${vagas.length > 1 ? ` ${i + 1}` : ''}` })),
    { valor: `turno:${t.id}`, grupo: t.nome, rotulo: 'posição nova' },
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
      setTirada(null);
      setApagado(null);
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
    if (!dados) return;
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

  // ← e → trocam de semana, fora dos campos; o gesto de lado também (#230)
  const naSemana = useCallback((n: number) => irPara(diaVizinho(dia, 7 * n)), [dia, irPara]);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (vista !== 'montar' || e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement | null)?.closest('input, textarea, select, [role="listbox"], [role="dialog"]')) return;
      if (e.key === 'ArrowLeft') naSemana(-1);
      if (e.key === 'ArrowRight') naSemana(1);
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [vista, naSemana]);
  useGestoDaSemana(pagina, naSemana, { ligado: vista === 'montar' && !colando, sinal: '.pr-dias-miolo' });

  /** O que o servidor diz da publicação, sem mexer nas posições da tela. */
  const daPublicacao = (d: DiaDaEscala) => setDados((antes) => (antes?.dia === d.dia ? { ...antes, estado: d.estado, semana: d.semana, publicacao: d.publicacao, historico: d.historico, dispensadas: d.dispensadas } : antes));
  const conferir = async () => {
    setErroAoPublicar('');
    await gravarAgora();
    setVista('conferir');
    window.scrollTo(0, 0);
  };
  const publicar = async () => {
    if (!dados) return;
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
    if (!dados) return;
    try {
      daPublicacao(await desfazerAPublicacao(dados.dia));
      setVista('montar');
    } catch (e) {
      setErroAoGravar(e instanceof Error ? e.message : String(e));
      setGravacao('erro');
    }
  };
  const marcar = (chave: string, certo: boolean) => {
    if (!dados) return;
    marcarPendencia(dados.dia, chave, certo).then(daPublicacao, (e) => setErroAoPublicar(e instanceof Error ? e.message : String(e)));
  };

  // o dia na tela: o pedido ou, enquanto ele não chega, o de antes, esmaecido e parado
  const atual = dados;
  const lendo = !!dados && dados.dia !== dia;
  const corpo = useRef<HTMLDivElement>(null);
  const oDia = useRef<HTMLDivElement>(null);
  const coluna = useRef<HTMLElement>(null);
  useColunaQueCabe(coluna, corpo, atual && vista === 'montar' && !falha ? atual.dia : null, { pe: 16 });
  const diaNaTela = useRef<string | null>(null);
  const diaAtual = atual?.dia ?? null;
  useLayoutEffect(() => {
    const antes = diaNaTela.current;
    diaNaTela.current = diaAtual;
    const el = oDia.current;
    if (!el || !antes || !diaAtual || antes === diaAtual || typeof el.animate !== 'function') return;
    const lado = diaAtual > antes ? 1 : -1;
    const a = el.animate(semMovimento() ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: `translateX(${10 * lado}px)` }, { opacity: 1, transform: 'none' }], { duration: TROCA_ENTRA_MS, easing: SUAVE });
    return () => a.cancel();
  }, [diaAtual]);
  // o recado do dia: vazio, é só o "+ recado do dia"; aberto (ou escrito), o cartão
  const [comRecado, setComRecado] = useState(false);
  useEffect(() => setComRecado(false), [diaAtual]);
  const caixaDoRecado = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (comRecado) caixaDoRecado.current?.focus();
  }, [comRecado]);
  const termo = semAcento(busca.trim());
  const nAchadas = termo && atual ? batemNaBusca(termo, [...posicoes.flatMap((p) => p.demandas.map((d) => d.texto)), ...listaDoDia.map((d) => d.texto)]) : 0;
  // as claquetes das Produções com o código das versões no nome, como no resto do app (a chave acha a original)
  const comCodigo = useCodigoDasVersoes();
  const claquetesNaTela = claquetesDoDia?.map((c) => {
    const { versoes } = c as ClaqueteParaEscolher & { versoes?: string };
    return comCodigo && versoes ? { ...c, claquete: `${c.claquete} (${versoes})` } : c;
  }) ?? null;
  const daLista = (c: ClaqueteParaEscolher) => ({ ...c, claquete: claquetesNaTela?.find((x) => x.chave === c.chave)?.claquete ?? c.claquete });
  const xaras = primeirosNomesRepetidos([...editores, ...posicoes.map((p) => p.editor)]);
  const abrirOColar = () => (setColado(''), setColando(true));
  const arraste = { iniciar, arrastado, sobre };
  const vazio = !posicoes.length;

  if (atual && !lendo && vista !== 'montar')
    return (
      <div className="pagina pauta montar-pauta">
        {topo}
        <main className="pauta-pagina montar-pagina" ref={pagina}>
          {vista === 'conferir' ? (
            <ConferirNovo dados={atual} posicoes={posicoes} recado={recado} hoje={hoje} publicando={publicando} erro={erroAoPublicar} voltar={() => setVista('montar')} corrigir={(alvo) => (setVista('montar'), setFoco(alvo))} marcar={marcar} publicar={() => void publicar()} />
          ) : (
            <PublicadaNovo dados={atual} posicoes={posicoes} recado={recado} voltar={() => setVista('montar')} desfazer={() => void desfazer()} irPara={irPara} />
          )}
        </main>
      </div>
    );
  return (
    <BuscaNoMontar.Provider value={termo}>
      <TravaDaClaquete.Provider value={trava}>
        <div className="pagina pauta montar-pauta">
          {topo}
          <main
            className="pauta-pagina montar-pagina"
            ref={pagina}
            onFocus={(e) => estarEm(campoDoElemento(e.target))}
            onBlur={(e) => {
              if (!(e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget))) estarEm(null);
            }}
          >
            <MarcasDosOutros outros={outros} dentro={pagina} versao={posicoes} />
            <div className="pr-cabeca">
              <TituloDaPagina>Montar a pauta</TituloDaPagina>
              <BotaoDeVoltar rotulo="Pauta da edição" voltar={voltar} className="pr-voltar" />
              <BuscaDaTela valor={busca} mudar={setBusca} ativa={!!atual && !colando} dica="Buscar claquete" rotulo="Buscar no dia" />
            </div>
            <SeletorDeDias dia={dia} hoje={hoje} semana={dados?.semana ?? null} irPara={irPara} />
            <div ref={oDia} className={`pr-o-dia${lendo && !falha ? ' pr-lendo-outro' : ''}`} aria-busy={lendo} inert={lendo && !falha}>
              {falha ? (
                <FalhaDaLeitura className="pauta-falha" tentar={() => carregar()}>
                  {falha}
                </FalhaDaLeitura>
              ) : !atual ? (
                <p className="pr-lendo">Lendo o rascunho…</p>
              ) : (
                <>
                  <div className="pr-barra">
                    <div className="pr-barra-lado">
                      {pode.pauta && !recado.trim() && !comRecado && (
                        <BotaoDeIncluir title="Um recado para todos os editores do dia, no alto da Pauta" onClick={() => setComRecado(true)}>
                          + recado
                        </BotaoDeIncluir>
                      )}
                      {!pode.pauta && !vazio && <span className="pr-so-ler">As claquetes e os avisos são só para ler</span>}
                      <QuemMaisEsta outros={outros} />
                    </div>
                    {/* no dia vazio, o colar mora só nas opções do dia vazio (#630) */}
                    <div className="pr-barra-acoes">
                      <EstadoDoDiaNaBarra dados={atual} gravacao={gravacao} erro={erroAoGravar} tentar={() => void gravarAgora()} desfazer={pode.pauta ? () => void desfazer() : undefined} />
                      {pode.colar && !(vazio && pode.escala && atual.repetir) && (
                        <button type="button" className="botao" onClick={abrirOColar}>
                          Colar da planilha
                        </button>
                      )}
                      {pode.pauta && !vazio && (
                        <button type="button" className="botao primario" onClick={() => void conferir()}>
                          Conferir e publicar <span aria-hidden="true">→</span>
                        </button>
                      )}
                    </div>
                  </div>
                  {!!termo && (nAchadas ? <p className="montar-achadas">{nAchadas === 1 ? '1 claquete' : `${nAchadas} claquetes`} com “{busca.trim()}”</p> : <NadaNaBusca termo={busca} onde="neste dia" className="montar-achadas" />)}
                  <LadoALado dados={atual} posicoes={posicoes} foraNoDia={foraNoDia ?? []} />
                  {(!!recado.trim() || comRecado) && (
                    <CartaoDeAviso como="label" className="pr-recado" rotulo="Recado do dia">
                      <textarea ref={caixaDoRecado} className="pr-escreve" data-campo="recado" value={recado} rows={1} maxLength={500} placeholder="para todos os editores do dia" readOnly={!pode.pauta} onChange={(e) => mudarRecado(e.target.value)} onBlur={(e) => !e.target.value.trim() && setComRecado(false)} />
                    </CartaoDeAviso>
                  )}
                  {colado && (
                    <p className="colar-feito" role="status">
                      {colado}
                      <button type="button" className="botao-texto" onClick={() => setColado('')}>
                        ok
                      </button>
                    </p>
                  )}
                  {colando && <ColarDaPlanilha dados={atual} posicoes={posicoes} jaFora={foraNoDia ?? []} novoId={novoId} fechar={() => setColando(false)} aplicar={aplicarOColado} />}
                  {erroDaColuna && (
                    <p className="aus-erro" role="alert">
                      {erroDaColuna}
                    </p>
                  )}
                  {repetido && (
                    <p className="repetido" role="status">
                      {repetido}
                    </p>
                  )}
                  <div ref={corpo} className="pr-montar">
                    <aside ref={coluna} className="pr-coluna" aria-label="O que falta pôr no dia">
                      {pode.pauta && (
                        <>
                          <ParaDistribuirNovo dia={atual.dia} itens={listaDoDia} producaoDe={producaoDe} tirar={tirarDaLista} destinos={destinosDaDemanda(null, false)} mover={(id, v) => moverPeloMenu('lista', id, v)} arraste={arraste} distribuir={distribuir} porQueNao={porQueNaoDistribuir} />
                          <EmProducao claquetes={claquetesNaTela} erro={escolhaDoDia?.lido ? '' : (escolhaDoDia?.erro ?? '')} escolher={(c) => void escolherClaquete(c, null)} destinos={destinosDaDemanda(null, true)} porEm={porEm} arraste={arraste} />
                        </>
                      )}
                      <SemEscalaNovo pessoas={pessoasSemEscala} xaras={xaras} destinos={destinosDaPessoa} escalar={pode.escala ? escalarPeloMenu : undefined} arraste={arraste} />
                      <AusentesNovo key={leituraDoFora} releitura={releitura} dia={atual.dia} turnos={turnos} editores={editores} xaras={xaras} antes={gravarAgora} mudou={() => void carregar()} foraNoDia={avisarFora} soLer={!pode.escala} />
                      {pode.pauta && <DeForaNovo deFora={escolhaDoDia?.lido ? escolhaDoDia.lido.deFora : undefined} erro={escolhaDoDia?.lido?.erroDeFora ?? ''} />}
                    </aside>
                    <div className="pr-turnos" ref={grade}>
                      <DeslizeDaGrade key={atual.dia} grade={grade} posicoes={posicoes} />
                      {vazio && !pode.escala && <p className="montar-vazio">Nada montado para {dataPorExtenso(atual.dia).split(',')[0]} ainda: as posições são de quem tem a Escala da edição.</p>}
                      {vazio && pode.escala && atual.repetir && <DiaVazio dados={atual} repetir={repetir} doZero={doZero} colar={pode.colar ? abrirOColar : undefined} />}
                      {turnos.map((t) => {
                        const doTurno = posicoes.filter((p) => p.turno === t.id);
                        const nome = t.nome.toLowerCase();
                        return (
                          <section key={t.id} className="pr-cartao pr-turno" data-recebe={sobre === `turno:${t.id}` ? 'sobre' : arrastado?.tipo === 'pessoa' ? 'indo' : undefined} aria-label={t.nome} data-solta={`turno:${t.id}`}>
                            <header className="pr-cartao-cabeca">
                              <h3 className="pr-cartao-titulo">{t.nome}</h3>
                              {doTurno.length > 0 && <Conta n={doTurno.length} rotulo={`${doTurno.length} ${doTurno.length === 1 ? 'posição' : 'posições'}`} />}
                              <span className="pr-cartao-acao">
                                {arrastado?.tipo === 'pessoa' ? (
                                  <span className="pr-cartao-nota">solte aqui: uma posição nova, {t.horario}</span>
                                ) : (
                                  pode.escala && (
                                    <BotaoDeIncluir title={`Uma posição nova na ${nome}, ${t.horario}`} aria-label={`Nova posição na ${nome}, ${t.horario}`} onClick={() => novaPosicao(t)}>
                                      + posição
                                    </BotaoDeIncluir>
                                  )
                                )}
                              </span>
                            </header>
                            {doTurno.length > 0 && (
                              <ul className={`pr-itens pr-lado-a-lado${doTurno.length === 1 ? ' pr-so-uma' : ''}`} data-colunas={doTurno.length === 2 || doTurno.length === 4 ? 2 : Math.min(3, doTurno.length)}>
                                {doTurno.map((p) => (
                                  <li key={p.id} data-posicao-id={p.id}>
                                    <PosicaoDoDia
                                      p={p}
                                      dia={atual.dia}
                                      posicoes={posicoes}
                                      turnos={turnos}
                                      editores={editores}
                                      xaras={xaras}
                                      ilhas={atual.ilhas}
                                      costume={atual.costume}
                                      mudar={(f) => daPosicao(p.id, f)}
                                      tirar={() => tirarPosicao(p.id)}
                                      apagar={(lista, id) => apagarDaPosicao(p.id, lista, id)}
                                      focar={setFoco}
                                      motivos={motivos}
                                      chegou={recemChegada}
                                      pode={pode}
                                      arraste={{ ...arraste, destinos: destinosDaDemanda(p.id, true), mover: (id, v) => moverPeloMenu('demanda', id, v) }}
                                    />
                                  </li>
                                ))}
                              </ul>
                            )}
                          </section>
                        );
                      })}
                      <CaixinhaDoDesfazer
                        caixinha={
                          apagado && apagado.dia === atual.dia
                            ? { id: `apagado-${apagado.vez}`, texto: apagado.lista === 'avisos' ? 'Aviso apagado' : 'Info apagada', desfazer: devolverApagado, fechar: () => setApagado(null) }
                            : tirada && tirada.dia === atual.dia
                            ? { id: `tirada-${tirada.vez}`, texto: <>A posição de <b>{tirada.p.editor.trim() || 'ninguém'}</b> saiu{tirada.p.demandas.length > 0 && ' com as claquetes'}</>, desfazer: devolverPosicao, fechar: () => setTirada(null) }
                            : movida && movida.dia === atual.dia
                            ? { id: movida.vez, texto: <><b className="mono">{movida.texto}</b> foi para {movida.para}</>, desfazer: desfazerAMovida, fechar: () => setMovida(null) }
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
                    </div>
                  </div>
                </>
              )}
            </div>
          </main>
        </div>
      </TravaDaClaquete.Provider>
    </BuscaNoMontar.Provider>
  );
});

/** O deslize da grade (#261): a claquete que muda de posição desliza até a nova, e as posições que mudam de lugar também. */
function DeslizeDaGrade({ grade, posicoes }: { grade: React.RefObject<HTMLDivElement | null>; posicoes: readonly PosicaoDaEscala[] }) {
  useDeslize(grade, '.pr-mexe', 'data-demanda-id', posicoes.map((p) => `${p.id}:${p.demandas.map((d) => d.id).join(',')}`).join('|'), { dentro: { seletor: '.pr-itens > li', atributo: 'data-posicao-id' } });
  useDeslize(grade, '.pr-itens > li', 'data-posicao-id', posicoes.map((p) => `${p.turno}:${p.id}:${p.demandas.length}`).join('|'));
  return null;
}
