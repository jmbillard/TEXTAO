import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { desfazerADistribuicao, desfazerAPublicacao, devolverADemanda, distribuirNoDia, escalarNoDia, escolherAClaquete, gravarRascunhoDoDia, jaDistribuida, lerAsClaquetesDoMontar, lerRascunhoDoDia, levarParaAPosicao, marcarAusencia, marcarPendencia, motivoDaClaquete, moverADemanda, noMontar, publicarODia, repetirAEscala, type ClaquetesDoMontar, type DaProducao } from '../dados/armazenamento';
import { useApelidos } from '../dados/apelidos';
import { quemPodeFaltar, type DemandaParaDistribuir } from '../modelo/ausencias';
import { xarasDe } from '../modelo/cardResumido';
import { acrescentarDemanda, escalarNa, lugarDaDemanda, moverDemanda, semAsClaquetes, semEscala, tirarDemanda, type ClaqueteDistribuida } from '../modelo/distribuir';
import { horarioNaTela, demandaNoPadrao, quantasClaquetes, type DiaDaEscala, type PosicaoDaEscala, type TurnoDaEscala } from '../modelo/escala';
import { juntarODia } from '../modelo/juntarODia';
import { nomeComparavel } from '../modelo/ligarPeloNome';
import { chaveNoDia, cruzarComAProducao, diaDaPautaAgora, diaVizinho, linhaDaPauta, type ClaqueteParaEscolher } from '../modelo/pauta';
import { chaveSemPraca, pracasRegistradas } from '../modelo/pracas';
import type { DeOndeRepetir } from '../modelo/repetir';
import type { Pessoa } from '../modelo/tipos';
import type { VersoesDaChamada } from '../modelo/versoesDoRoteiro';
import { semAcento } from '../modelo/vocabularios';
import { useAcoesFixas } from './acoesFixas';
import { useAoMudar, useRelerComARede } from './aoVivo';
import { NomeDaClaquete } from './Apelido';
import { useArrastar, type ItemArrastado, type LugarDeSoltar } from './arrastar';
import { AusenciasDoDia } from './AusenciasDaPauta';
import { BuscaDaTela, useBuscaDaTela } from './BuscaDaTela';
import { CartaoComFios } from './CartaoComFios';
import { ColarDaPlanilha, type ColadoParaAplicar } from './ColarDaPlanilha';
import { bateNaBusca, BuscaNoMontar, ClaquetesDasProducoes, DeForaDoDia, ParaDistribuir, SemEscala, TravaDaClaquete, VersoesNoMontar, type Destino } from './ColunaDaPauta';
import { useColunaQueCabe } from './colunaQueCabe';
import { ConferirODia, DiaPublicado } from './ConferirPauta';
import { CaixinhaDoDesfazer } from './desfazer';
import { DiaVazio, textoDoRepetido } from './DiaVazio';
import { EstadoDoDia, type Gravacao } from './EstadoDoDia';
import { useGestoDaSemana } from './gestoDaSemana';
import { campoDoElemento, MarcasDosOutros, QuemMaisEsta, useSalaDoDia } from './JuntosNoDia';
import { LadoALado } from './LadoALado';
import { ParadoNaTroca } from './LugarGuardado';
import { useDeslize } from './movimentoDasProducoes';
import { msDoToken } from './msDoToken';
import { BotaoDeIncluir, BotaoDeVoltar, CartaoDeAviso, FalhaDaLeitura, NadaNaBusca } from './pecas';
import { jaEstaNoDia, versoesDaClaqueteNaPauta } from './pecasDaPauta';
import { novoId, PosicaoDoDia, type Foco, type ListaDaPosicao } from './PosicaoDoDia';
import { SeletorDeDias } from './SeletorDeDias';
import { TituloDaPagina } from './TituloDaPagina';
import { avisarDaAcao, esperarPor, esquecerODia, guardarODia, juntarOGuardado, largarODia, usarODia } from '../dados/pautaPorGravar';
import { dataPorExtenso, plural } from './util';
import './pauta.css';
import './montarPauta.css';

/* Montar a pauta (#123): a tela em que quem monta a pauta faz o rascunho do dia. Em cima, a página: a volta para a Pauta e
   o título com o estado do dia e os botões. Embaixo, o seletor (SeletorDeDias.tsx), que não muda de altura, e o dia, com
   tudo o que o seletor troca: a coluna do que falta pôr (ColunaDaPauta.tsx) e um cartão por turno, com as posições
   (PosicaoDoDia.tsx). O rascunho é gravado sozinho no SQLite do PROMeiro; nada vai ao Teable.
   Trocar de dia: enquanto o novo não chega, o de antes fica no lugar, esmaecido e sem aceitar edição. O que falta gravar
   vai antes, para o dia em que foi feito; se não der para gravar, a tela não mostra o novo e oferece tentar de novo.
   Conferir e publicar (#127): "Conferir e publicar" leva à conferência (ConferirPauta.tsx), em que cada pendência tem
   o "Corrigir", que volta à grade com o foco no campo, e o "está certo"; publicar mostra o dia publicado. As
   publicações, com o Desfazer da última, ficam no balão do estado (EstadoDoDia.tsx).
   Os avisos e o recado do dia (#125) são gravados com o rascunho e, publicados, aparecem na Pauta como os avisos de hoje.
   Vazio, o recado é o "+ recado".
   A coluna (#126): arrasta-se a claquete da lista para uma posição, a demanda de uma posição para outra (ou de volta
   para a lista) e a pessoa para uma posição ou para um turno (uma posição nova); no celular e pelo teclado, o "Mover
   para…" e o "Escalar na…". Cada uma dessas ações vai ao servidor, que grava o dia; a tela já mostra o resultado antes
   da resposta e fica com o que o servidor gravou.
   Distribuir (#151): o servidor escolhe pela continuidade, pela carga e pelo sorteio (src/modelo/distribuir.ts); cada
   claquete distribuída fica com o fundo levemente tingido e o motivo na dica, e a caixinha embaixo devolve todas de uma vez.
   Colar da planilha (#130): aplicar troca (ou junta) as posições do rascunho, grava, marca as ausências lidas e lê o
   dia de novo. O dia vazio (#129, DiaVazio.tsx) oferece repetir a escala de outro dia, colar ou começar do zero. A
   semana lado a lado (#133, LadoALado.tsx): as diferenças entre o dia montado e a foto da planilha, quando há foto.

   Duas pessoas ao mesmo tempo (#131, JuntosNoDia.tsx): a tela entra na sala do dia (a mesma sala de colaboração do
   editor de roteiros). Ninguém trava nada. A gravação leva a base (o dia como a tela o leu por último) e o servidor
   junta o que mudou desde ela com o que a outra gravou; o dia que volta (da gravação, de uma ação da coluna ou relido
   porque a sala avisou a versão nova) é juntado com o que está na tela (src/modelo/juntarODia.ts): o que a pessoa ainda
   está digitando fica, o que a outra fez aparece. A versão do dia só cresce: um dia lido antes de outro mais novo não
   volta a tela para trás.

   A pauta e a Escala da edição (#373): quem tem uma só entra e mexe só na sua parte; a outra fica para ler. O Colar da
   planilha traz as duas: pede as duas. */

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

/* Quem não mudou não se redesenha a cada tecla digitada numa posição ou no recado. */
const Posicao = memo(PosicaoDoDia);
const GrupoParaDistribuir = memo(ParaDistribuir);
const GrupoEmProducao = memo(ClaquetesDasProducoes);
const GrupoSemEscala = memo(SemEscala);
const GrupoAusentes = memo(AusenciasDoDia);
const GrupoDeFora = memo(DeForaDoDia);
const Seletor = memo(SeletorDeDias);
const SEM_NADA: readonly never[] = [];
/** A coluna gruda a 2 px do alto e deixa 16 px livres no pé. */
const FOLGAS_DA_COLUNA = { pe: 16 };
const DICA_DO_RECADO = 'para todos os editores do dia';

const GRAVAR_DEPOIS_MS = 600;
/** O dia como a tela o leu por último do servidor (#131): a base da gravação seguinte e a versão dele. */
type BaseDoDia = { dia: string; posicoes: PosicaoDaEscala[]; recado: string; versao: number };

export function MontarPauta({ dia: pedido, irPara, voltar, pessoa, topo }: Props) {
  const [hoje] = useState(() => diaDaPautaAgora());
  const dia = pedido || diaVizinho(hoje, 1);
  // o que a pessoa pode aqui (#373): a pauta, a escala ou as duas
  const [pode] = useState(noMontar);
  const [dados, setDados] = useState<DiaDaEscala | null>(null);
  // a troca de dia: o do seletor (`dia`) ainda não chegou, e o da tela está de saída. Ninguém mexe nele até lá: a mudança
  // iria para o dia errado (os refs são para o que age depois, fora da renderização)
  const trocando = !!dados && dados.dia !== dia;
  const parado = useRef(trocando);
  parado.current = trocando;
  const diaPedido = useRef(dia);
  diaPedido.current = dia;
  const [posicoes, setPosicoes] = useState<PosicaoDaEscala[]>([]);
  // o recado do dia (#125); os dois refs são o que há de mais novo, para a gravação levar os dois juntos
  const [recado, setRecado] = useState('');
  const posicoesAgora = useRef<PosicaoDaEscala[]>([]);
  const recadoAgora = useRef('');
  const [falha, setFalha] = useState('');
  const [gravacao, setGravacao] = useState<Gravacao>('gravado');
  const [erroAoGravar, setErroAoGravar] = useState('');
  const [foco, setFoco] = useState<Foco>(null);
  const grade = useRef<HTMLDivElement>(null);
  // a tela: a grade, a conferência ou a pauta recém-publicada (#127)
  const [vista, setVista] = useState<'montar' | 'conferir' | 'publicada'>('montar');
  const [busca, setBusca] = useBuscaDaTela();
  const [publicando, setPublicando] = useState(false);
  const [erroAoPublicar, setErroAoPublicar] = useState('');
  // pedir outro dia volta à grade na hora, com o de antes esmaecido; a releitura do mesmo dia não muda a tela
  useEffect(() => {
    setVista('montar');
    setPublicando(false);
    setErroAoPublicar('');
    setErroDaColuna('');
  }, [dia]);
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
  // a tela ainda está aberta: o que falhar depois dela vai para a caixinha do App (dados/pautaPorGravar.ts)
  const montada = useRef(true);
  /** O dia da tela com a base dele, para guardar o que falta gravar. */
  const paraGuardar = () => {
    const b = base.current;
    return b && { dia: b.dia, posicoes: posicoesAgora.current, recado: recadoAgora.current, base: { posicoes: b.posicoes, recado: b.recado } };
  };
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
        if (!pendente.current) esquecerODia(p.dia);
        setErroAoGravar('');
        setGravacao(pendente.current ? 'esperando' : 'gravado');
      })
      .catch((e) => {
        // não perde o que foi digitado: volta a ficar pendente, para a próxima mudança (ou o "tentar de novo")
        pendente.current ??= p;
        const falta = paraGuardar();
        if (falta?.dia === p.dia) guardarODia(falta, true);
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
      // o dia da tela já é outro, ou está de saída: a mudança iria para o errado
      if (!dados || parado.current || base.current?.dia !== dados.dia) return;
      posicoesAgora.current = f(posicoesAgora.current);
      setPosicoes(posicoesAgora.current);
      gravarDepois(dados.dia, agora);
    },
    [dados, gravarDepois],
  );
  /** Muda o recado do dia e grava daqui a pouco. */
  const mudarRecado = (texto: string) => {
    if (!dados || parado.current || base.current?.dia !== dados.dia) return;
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
  // as escolhidas já gravadas ("dia chave"), e o dia da última leitura das claquetes
  const gravadas = useRef(new Set<string>());
  const escolhaLida = useRef('');
  // as claquetes do dia que acabou de chegar são pedidas já, sem esperar a grade se desenhar
  const adiantadas = useRef<{ dia: string; jaGravadas: string[]; leitura: Promise<ClaquetesDoMontar> } | null>(null);
  const adiantarAsClaquetes = useCallback(
    (dia: string) => {
      // a releitura do mesmo dia segue o ritmo do efeito que as lê
      if (!pode.pauta || escolhaLida.current === dia) return;
      const leitura = lerAsClaquetesDoMontar(dia);
      // quem a usa mostra o erro; a que ninguém usou (o dia mudou antes) se perde
      leitura.catch(() => {});
      adiantadas.current = { dia, jaGravadas: [...gravadas.current], leitura };
    },
    [pode.pauta],
  );
  // o dia: o que falta gravar do outro vai antes; depois, lê (e junta o que ficou por gravar dele, de quem saiu da tela)
  const carregar = useCallback(() => {
    let vivo = true;
    const vale = () => vivo && diaPedido.current === dia;
    setFalha('');
    setFalhaDaReleitura('');
    void gravarAgora()
      .then(async () => {
        // o que não gravou é do dia de antes: a tela não passa para o novo por cima dele
        const falta = pendente.current;
        if (falta && falta.dia !== dia) throw new Error(`Não consegui gravar ${dataPorExtenso(falta.dia)}. O que você mudou está guardado aqui: tente de novo antes de trocar de dia.`);
        if (!montada.current) return null;
        const guardado = await usarODia(dia);
        const d = await lerRascunhoDoDia(dia);
        if (vale()) adiantarAsClaquetes(d.dia);
        return { guardado, d };
      })
      .then((lido) => {
        if (!lido || !vale()) return;
        const { guardado, d } = lido;
        // o mesmo dia, com uma mudança feita enquanto ele era lido (ou já gravada depois): junta, em vez de desfazer
        const b = base.current;
        if (b?.dia === d.dia && (pendente.current || emCurso.current || (d.versao ?? 0) < b.versao)) chegou(d);
        else {
          mostrar(d);
          if (guardado && b?.dia !== dia) {
            const juntado = juntarOGuardado(d, guardado);
            if (!juntado.falta) return esquecerODia(dia);
            posicoesAgora.current = juntado.posicoes;
            setPosicoes(juntado.posicoes);
            recadoAgora.current = juntado.recado;
            setRecado(juntado.recado);
            gravarDepois(dia, true);
          }
        }
      })
      .catch((e) => {
        if (!vale()) return;
        const porque = e instanceof Error ? e.message : String(e);
        // o dia já está na tela: a releitura que falhou não o tira de lá
        if (base.current?.dia === dia) return setFalhaDaReleitura(porque);
        setFalha(porque);
      });
    return () => {
      vivo = false;
    };
  }, [dia, chegou, gravarAgora, gravarDepois, mostrar, adiantarAsClaquetes]);
  useEffect(() => carregar(), [carregar]);

  /* ---------- duas pessoas ao mesmo tempo (#131) ---------- */
  // uma releitura por vez; a versão que chegar no meio dela pede outra no fim
  const relendo = useRef(false);
  const relerDeNovo = useRef(false);
  const [semLer, setSemLer] = useState(false);
  // o dia da tela que não deu para ler de novo ao abrir (sai na próxima leitura que chegar)
  const [falhaDaReleitura, setFalhaDaReleitura] = useState('');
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
        // a gravação que falhou deixa a mudança pendente, e o dia por ler
        setSemLer(!!pendente.current);
        setFalhaDaReleitura('');
        setReleitura((n) => n + 1);
      } catch {
        // sem rede agora: a volta da rede, a próxima gravação ou o próximo aviso da sala acertam
        setSemLer(true);
      } finally {
        relendo.current = false;
      }
    },
    [chegou, gravarAgora],
  );
  useRelerComARede(semLer || !!erroAoGravar || !!falhaDaReleitura || !!falha, () => void (falha ? carregar() : versaoNova(Infinity)));
  const { outros, estarEm } = useSalaDoDia(dados?.dia ?? null, pessoa, (v) => void versaoNova(v));
  // ao sair da tela (ou fechar a aba), o que falta vai na hora
  useEffect(() => {
    montada.current = true;
    const sair = () => {
      const falta = (pendente.current || emCurso.current) && paraGuardar();
      if (falta) guardarODia(falta, false);
      return gravarAgora();
    };
    const fecharAPagina = () => void sair();
    window.addEventListener('pagehide', fecharAPagina);
    return () => {
      window.removeEventListener('pagehide', fecharAPagina);
      montada.current = false;
      esperarPor(sair());
      largarODia();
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
      if (typeof el.setSelectionRange === 'function') el.setSelectionRange(el.value.length, el.value.length);
    }
    setFoco(null);
  }, [foco]);

  const turnos: readonly TurnoDaEscala[] = dados?.turnos ?? SEM_NADA;
  const editores: readonly string[] = dados?.editores ?? SEM_NADA;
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
  // uma caixinha por vez: abrir uma fecha as outras
  const fecharAsCaixinhas = () => {
    setTirada(null);
    setApagado(null);
    setMovida(null);
    setJaPosta(null);
    setDistribuicao((x) => x && { ...x, caixinha: false });
  };
  // a posição tirada, para a caixinha do Desfazer: volta inteira, no lugar em que estava
  const [tirada, setTirada] = useState<{ vez: number; dia: string; onde: number; p: PosicaoDaEscala } | null>(null);
  useEffect(() => setTirada(null), [dia]);
  const tirarPosicao = (id: string) => {
    const onde = posicoesAgora.current.findIndex((p) => p.id === id);
    if (!dados || onde < 0) return;
    fecharAsCaixinhas();
    setTirada({ vez: Date.now(), dia: dados.dia, onde, p: posicoesAgora.current[onde] });
    mudar((ps) => ps.filter((p) => p.id !== id), true);
  };
  const devolverPosicao = () => {
    if (!tirada || tirada.dia !== dados?.dia) return;
    setTirada(null);
    // a claquete dela que nesse meio-tempo foi para outra posição, ou para "Para distribuir", fica onde está
    mudar((ps) => {
      const chaveDe = lerChaves();
      const noDia = new Set([...ps.flatMap((p) => p.demandas), ...listaDoDia].map((d) => chaveDe(d.texto)));
      return [...ps.slice(0, tirada.onde), semAsClaquetes(tirada.p, (texto) => noDia.has(chaveDe(texto))), ...ps.slice(tirada.onde)];
    }, true);
  };
  // a info ou o aviso apagado: com texto, volta pelo Desfazer
  const [apagado, setApagado] = useState<{ vez: number; dia: string; posicao: string; lista: ListaDaPosicao; onde: number; item: { id: string; texto: string } } | null>(null);
  useEffect(() => setApagado(null), [dia]);
  const apagarDaPosicao = (posicao: string, lista: ListaDaPosicao, id: string) => {
    const itens = posicoesAgora.current.find((p) => p.id === posicao)?.[lista] ?? [];
    const onde = itens.findIndex((x) => x.id === id);
    if (!dados || onde < 0) return;
    if (itens[onde].texto.trim()) {
      fecharAsCaixinhas();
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
    if (!dados || parado.current) return;
    await gravarAgora();
    if (pendente.current) throw new Error('Não consegui gravar o que mudou; nada foi repetido.');
    const d = await repetirAEscala(dados.dia, de);
    if (diaPedido.current !== d.dia) return;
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
    // a tela pode ter ido para outro dia enquanto gravava: a ação vai para o dia dela, sem mexer na tela
    const naTela = base.current?.dia === dia;
    const novas = naTela && local?.(posicoesAgora.current.map((p) => ({ ...p, demandas: p.demandas.filter((d) => d.texto.trim()) })));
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
      if (esta === ultimaDaColuna.current && base.current?.dia === dia) {
        const volta = naTela && !pendente.current;
        // a base volta com a tela: o que o servidor gravou nesse meio não pode parecer tirado pela pessoa
        if (volta || base.current.versao === antes.base?.versao) base.current = antes.base;
        if (volta) {
          posicoesAgora.current = antes.posicoes;
          setPosicoes(antes.posicoes);
        }
        setDados((d) => (d?.dia === dia ? { ...d, paraDistribuir: antes.lista } : d));
        // sem resposta, a ação pode ter gravado: o dia do servidor é que diz
        void versaoNova(Infinity);
      }
      // a tela pode já estar em outro dia: o erro diz de qual é
      const porque = e instanceof Error ? e.message : String(e);
      if (!montada.current) avisarDaAcao({ dia, porque });
      setErroDaColuna(diaPedido.current === dia ? porque : `${dataPorExtenso(dia)}: ${porque}`);
      return false;
    }
  };
  const listaDoDia: readonly DemandaParaDistribuir[] = dados?.paraDistribuir ?? SEM_NADA;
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
  // a claquete que acabou de chegar a uma posição (escolhida, levada ou movida): o sopro do laranja (m-chegou)
  const [recemChegada, setChegou] = useState<string | null>(null);
  useEffect(() => {
    if (!recemChegada) return;
    const t = setTimeout(() => setChegou(null), msDoToken('--tempo-do-realce'));
    return () => clearTimeout(t);
  }, [recemChegada]);
  const versaoDoDia = dados?.versao ?? 0;
  const diaDosDados = dados?.dia ?? '';
  // ao vivo (#344): as claquetes das Produções (a lista de onde se escolhe) releem quando uma Produção ou um Roteiro
  // muda no servidor; a grade em si já é a da sala do dia (#131)
  const [aoVivo, setAoVivo] = useState(0);
  useAoMudar({ producoes: true, roteiros: true }, () => {
    // a adiantada foi pedida antes desta mudança
    adiantadas.current = null;
    setAoVivo((n) => n + 1);
  });
  useEffect(() => {
    if (!diaDosDados || !pode.pauta) return;
    let vivo = true;
    // só a primeira leitura do dia usa a adiantada: a releitura vem de uma mudança, que ela pode não ter
    const primeira = escolhaLida.current !== diaDosDados;
    const ler = () => {
      const adiantada = primeira && adiantadas.current?.dia === diaDosDados ? adiantadas.current : null;
      adiantadas.current = null;
      const jaGravadas = adiantada?.jaGravadas ?? [...gravadas.current];
      void (adiantada?.leitura ?? lerAsClaquetesDoMontar(diaDosDados)).then(
        (lido) => {
          if (!vivo) return;
          setEscolha({ dia: diaDosDados, lido, erro: '' });
          for (const marca of jaGravadas) gravadas.current.delete(marca);
          setEscolhidas((x) => new Set([...x].filter((marca) => !jaGravadas.includes(marca))));
        },
        (e) => vivo && setEscolha((x) => ({ dia: diaDosDados, lido: x?.dia === diaDosDados ? x.lido : null, erro: e instanceof Error ? e.message : String(e) })),
      );
    };
    const t = setTimeout(ler, primeira ? 0 : 700);
    escolhaLida.current = diaDosDados;
    return () => {
      vivo = false;
      clearTimeout(t);
    };
  }, [diaDosDados, versaoDoDia, aoVivo, pode.pauta]);
  const escolhaDoDia = escolha?.dia === diaDosDados ? escolha : null;
  const lidoDoDia = escolhaDoDia?.lido ?? null;
  const claquetesDoDia = useMemo(() => lidoDoDia && lidoDoDia.claquetes.filter((c) => !escolhidas.has(`${diaDosDados} ${c.chave}`)), [lidoDoDia, escolhidas, diaDosDados]);
  // o que a Produção diz de cada uma em "Para distribuir": o do servidor e, até ele reler, o da lista de onde saiu
  const [escolhidasAgora, setEscolhidasAgora] = useState<Readonly<Record<string, DaProducao>>>({});
  const producoesDaLista = useMemo(() => ({ ...escolhidasAgora, ...lidoDoDia?.paraDistribuir }), [escolhidasAgora, lidoDoDia]);
  // as versões do que está escrito no dia: o mesmo cruzamento da linha da Pauta com as Produções
  const producoesDoDia = lidoDoDia?.producoesDoDia;
  const apelidos = useApelidos();
  // guardadas por texto até mudar o dia, as Produções ou os apelidos: a tela redesenha a cada tecla
  const versoesDoTexto = useMemo(() => {
    const pracas = pracasRegistradas();
    const semPraca = (chave: string) => chaveSemPraca(chave, pracas);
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
  /** Quem dá a chave de um texto do dia, a mesma com que o servidor recusa a claquete repetida. */
  const lerChaves = () => chaveNoDia(producoesDoDia ?? [], diaDosDados, (k) => chaveSemPraca(k, pracasRegistradas()));
  /**
   * Escolhe a claquete das Produções: em "Para distribuir" ou, com `posicao`, direto nela (antes de `antesDe`). A tela
   * mostra já, com o id que o servidor vai guardar, e a tira da lista; o servidor confere que ela casa.
   */
  const escolherClaquete = (c: ClaqueteParaEscolher, onde: { posicao: string; antesDe: string | null } | null) => {
    if (parado.current) return Promise.resolve(false);
    const id = novoId('d');
    const marca = `${diaDosDados} ${c.chave}`;
    // a chave do texto como o servidor o grava: a Produção "28/12 AH" fica no dia como "28/12 (AH)"
    const chaveDe = lerChaves();
    const chave = chaveDe(demandaNoPadrao(c.claquete, diaDosDados));
    const ehAMesma = (texto: string) => chaveDe(texto) === chave;
    aCaminho.current.set(id, { dia: diaDosDados, mesma: ehAMesma });
    setEscolhidas((x) => new Set([...x, marca]));
    setEscolhidasAgora((x) => ({ ...x, [id]: { etapa: c.etapa, pracas: c.pracas } }));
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
            fecharAsCaixinhas();
            setJaPosta({ vez: Date.now(), dia, texto: jaEstaNoDia(d.jaNoDia.editor) });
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
          fecharAsCaixinhas();
          setDistribuicao({ dia, itens: d.distribuidas, caixinha: true, vez: Date.now() });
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
  // o editor, o turno e a ilha de cada posição: a mesma lista enquanto nenhum deles muda (digitar uma info não muda)
  const chaveDaEscala = JSON.stringify(posicoes.map((p) => [p.id, p.turno, p.editor, p.ilha]));
  const escala = useMemo(() => posicoes, [chaveDaEscala]); // eslint-disable-line react-hooks/exhaustive-deps
  /** Para onde uma claquete pode ir: as posições do dia, por turno (sem a dela, `fora`) e, com `comLista`, a volta à lista. */
  const destinos = useMemo(() => {
    const para = (fora: string | null, comLista: boolean): Destino[] => [
      ...turnos.flatMap((t) => escala.filter((p) => p.turno === t.id && p.id !== fora).map((p) => ({ valor: `posicao:${p.id}`, grupo: t.nome, rotulo: p.editor.trim() || 'sem editor' }))),
      ...(comLista ? [{ valor: 'lista', grupo: '', rotulo: 'Para distribuir' }] : []),
    ];
    return { daLista: para(null, false), daProducao: para(null, true), daPosicao: new Map(escala.map((p) => [p.id, para(p.id, true)])) };
  }, [escala, turnos]);
  /** Os destinos de quem está sem escala: as posições sem editor de cada turno e uma posição nova nele. */
  const destinosDaPessoa = useMemo(
    (): Destino[] =>
      turnos.flatMap((t) => [
        ...escala.filter((p) => p.turno === t.id && !p.editor.trim()).map((p, i, vagas) => ({ valor: `posicao:${p.id}`, grupo: t.nome, rotulo: `sem editor${vagas.length > 1 ? ` ${i + 1}` : ''}` })),
        { valor: `turno:${t.id}`, grupo: t.nome, rotulo: 'posição nova' },
      ]),
    [escala, turnos],
  );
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
      fecharAsCaixinhas();
      setMovida({ vez: Date.now(), dia, id, texto: texto.trim(), para, de });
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
  const pessoasSemEscala = useMemo(() => foraNoDia && semEscala(editores, escala, foraNoDia), [editores, escala, foraNoDia]);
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
  const motivos = useMemo(() => new Map(distribuicao?.dia === diaDosDados ? distribuicao.itens.map((d) => [`${d.posicao}|${d.id}`, d.motivo]) : []), [distribuicao, diaDosDados]);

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

  // ← e → trocam de semana, fora dos campos; o gesto de lado (dois dedos no trackpad, o dedo no celular) também (#230)
  /** Troca de dia: o campo aberto acaba antes, e o que ele acerta ao sair (o horário no padrão) ainda é do dia dele. */
  const trocarPara = useCallback(
    (novo: string) => {
      const foco = document.activeElement;
      if (foco instanceof HTMLElement && pagina.current?.contains(foco) && foco.matches('input, textarea')) foco.blur();
      irPara(novo);
    },
    [irPara],
  );
  // as setas andam a partir do dia do seletor, também com o anterior ainda na tela
  const naSemana = useCallback((n: number) => trocarPara(diaVizinho(dia, 7 * n)), [dia, trocarPara]);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (vista !== 'montar' || e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement | null)?.closest('input, textarea, select, [role="listbox"], [role="dialog"]')) return;
      if (e.key === 'ArrowLeft') naSemana(-1);
      if (e.key === 'ArrowRight') naSemana(1);
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [vista, naSemana]);
  useGestoDaSemana(pagina, naSemana, { ligado: vista === 'montar' && !colando, sinal: '.seletor-de-dias-miolo' });

  /** O que o servidor diz da publicação, sem mexer nas posições da tela. */
  const daPublicacao = (d: DiaDaEscala) => setDados((antes) => (antes?.dia === d.dia ? { ...antes, estado: d.estado, semana: d.semana, publicacao: d.publicacao, historico: d.historico, dispensadas: d.dispensadas, noTeable: d.noTeable } : antes));
  const conferir = async () => {
    setErroAoPublicar('');
    await gravarAgora();
    if (diaPedido.current !== dados?.dia) return;
    setVista('conferir');
    window.scrollTo(0, 0);
  };
  const publicar = async () => {
    if (!dados || parado.current) return;
    // a resposta vale para o dia que a pediu: a pessoa pode já estar em outro
    const doPedido = dados.dia;
    const aindaNele = () => diaPedido.current === doPedido;
    setPublicando(true);
    setErroAoPublicar('');
    try {
      // publica o que está gravado: o que falta gravar vai antes
      await gravarAgora();
      if (pendente.current) throw new Error('Não consegui gravar o rascunho; nada foi publicado.');
      daPublicacao(await publicarODia(doPedido));
      if (!aindaNele()) return;
      setVista('publicada');
      window.scrollTo(0, 0);
    } catch (e) {
      const porque = e instanceof Error ? e.message : String(e);
      if (!montada.current) avisarDaAcao({ dia: doPedido, porque: `Não consegui publicar: ${porque}` });
      if (aindaNele()) setErroAoPublicar(porque);
      else setErroDaColuna(`Não consegui publicar ${dataPorExtenso(doPedido)}: ${porque}`);
    } finally {
      if (aindaNele()) setPublicando(false);
    }
  };
  const desfazer = async () => {
    if (!dados || parado.current) return;
    const doPedido = dados.dia;
    try {
      daPublicacao(await desfazerAPublicacao(doPedido));
      if (diaPedido.current === doPedido) setVista('montar');
    } catch (e) {
      const porque = e instanceof Error ? e.message : String(e);
      if (!montada.current) avisarDaAcao({ dia: doPedido, porque: `Não consegui desfazer a publicação: ${porque}` });
      setErroDaColuna(`Não consegui desfazer a publicação de ${dataPorExtenso(doPedido)}: ${porque}`);
      if (diaPedido.current === doPedido) setVista('montar');
    }
  };
  const marcar = (chave: string, certo: boolean) => {
    if (!dados || parado.current) return;
    const doPedido = dados.dia;
    marcarPendencia(doPedido, chave, certo).then(daPublicacao, (e) => {
      const porque = e instanceof Error ? e.message : String(e);
      if (!montada.current) avisarDaAcao({ dia: doPedido, porque });
      setErroAoPublicar(porque);
    });
  };

  // o dia na tela: o do seletor ou, enquanto ele não chega, o de antes, esmaecido e parado (o ParadoNaTroca)
  const atual = dados;
  const vazio = !posicoes.length;
  const corpo = useRef<HTMLDivElement>(null);
  // a coluna lateral cabe na janela, de onde começa até o pé (#332)
  const coluna = useRef<HTMLElement>(null);
  const diaLido = atual && fora?.dia === atual.dia && (!pode.pauta || escolha?.dia === atual.dia) ? atual.dia : null;
  useColunaQueCabe(coluna, corpo, atual && vista === 'montar' && !falha ? `${atual.dia} ${diaLido}` : null, FOLGAS_DA_COLUNA);
  // a altura do dia novo só vale com a coluna dele lida e medida
  const [diaMedido, setDiaMedido] = useState<string | null>(null);
  useLayoutEffect(() => setDiaMedido(diaLido), [diaLido]);
  // a busca (#171): a lupa das outras telas; as claquetes que não batem esmaecem
  const termo = semAcento(busca.trim());
  const nAchadas = termo && atual ? [...posicoes.flatMap((p) => p.demandas), ...listaDoDia].filter((d) => bateNaBusca(termo, d.texto, versoesDoTexto(d.texto))).length : 0;
  // o recado do dia (#125): vazio, é só o "+ recado"; aberto (ou escrito), o cartão
  const [comRecado, setComRecado] = useState(false);
  useEffect(() => setComRecado(false), [diaDosDados]);
  const xaras = useMemo(() => xarasDe([...editores, ...escala.map((p) => p.editor)]), [editores, escala]);
  const podemFaltar = useMemo(() => quemPodeFaltar(editores, escala.map((p) => p.editor)), [editores, escala]);
  const arraste = useMemo(() => ({ iniciar, arrastado, sobre }), [iniciar, arrastado, sobre]);
  const abrirOColar = () => (setColado(''), setColando(true));
  const acoes = useAcoesFixas({ mudar: daPosicao, tirar: tirarPosicao, apagar: apagarDaPosicao, focar: setFoco, mover: (id: string, v: string) => moverPeloMenu('demanda', id, v) });
  const acoesDaColuna = useAcoesFixas({
    tirar: tirarDaLista,
    mover: (id: string, v: string) => moverPeloMenu('lista', id, v),
    distribuir,
    escolher: (c: ClaqueteParaEscolher) => void escolherClaquete(c, null),
    porEm,
    escalar: escalarPeloMenu,
    mudou: () => void carregar(),
    irPara: trocarPara,
  });
  const naConferencia = atual && !trocando && vista !== 'montar';
  // no dia vazio, o colar mora só nas opções do dia vazio (#630, A-S2)
  const colarNoTopo = atual && pode.colar && !(vazio && pode.escala && atual.repetir);
  // uma caixinha por vez: o que se apagou, a posição tirada, o aviso de quem já está no dia, a do Mover para… ou a do Distribuir
  const caixinha = () => {
    const doDia = <T extends { dia: string }>(x: T | null) => (x && x.dia === atual?.dia ? x : null);
    const [a, t, j, m, d] = [doDia(apagado), doDia(tirada), doDia(jaPosta), doDia(movida), doDia(distribuicao)];
    if (a) return { id: `apagado-${a.vez}`, texto: a.lista === 'avisos' ? 'Aviso apagado' : 'Info apagada', desfazer: devolverApagado, fechar: () => setApagado(null) };
    if (t) return { id: `tirada-${t.vez}`, texto: <>A posição de <b>{t.p.editor.trim() || 'ninguém'}</b> saiu{t.p.demandas.length > 0 && ' com as claquetes'}</>, desfazer: devolverPosicao, fechar: () => setTirada(null) };
    if (j) return { id: `ja-${j.vez}`, texto: j.texto, fechar: () => setJaPosta(null) };
    if (m) return { id: m.vez, texto: <><b className="mono"><NomeDaClaquete naPauta nome={m.texto} versoes={versoesDoTexto(m.texto)} /></b> foi para {m.para}</>, desfazer: desfazerAMovida, fechar: () => setMovida(null) };
    if (d?.caixinha) return { id: `distribuicao-${d.vez ?? d.dia}`, texto: <><b>{d.itens.length}</b> {d.itens.length === 1 ? 'claquete distribuída' : 'claquetes distribuídas'} · confira e arraste o que quiser</>, desfazer: desfazerADistribuicaoDoDia, fechar: () => setDistribuicao((x) => x && { ...x, caixinha: false }) };
    return null;
  };
  return (
    <BuscaNoMontar.Provider value={termo}>
    <TravaDaClaquete.Provider value={trava}>
    <VersoesNoMontar.Provider value={versoesDoTexto}>
    <div className="pagina pauta montar-pauta">
      {topo}
      <main
        className="pauta-pagina montar-pagina"
        ref={pagina}
        // o campo em que a pessoa está vai para a sala, para a outra ver (#131)
        onFocus={(e) => estarEm(campoDoElemento(e.target))}
        onBlur={(e) => {
          if (!(e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget))) estarEm(null);
        }}
      >
        {naConferencia ? (
          vista === 'conferir' ? (
            <ConferirODia dados={atual} posicoes={posicoes} xaras={xaras} recado={recado} hoje={hoje} publicando={publicando} erro={erroAoPublicar} voltar={() => setVista('montar')} corrigir={(alvo) => (setVista('montar'), setFoco(alvo))} marcar={marcar} publicar={() => void publicar()} />
          ) : (
            <DiaPublicado dados={atual} posicoes={posicoes} xaras={xaras} recado={recado} voltar={() => setVista('montar')} desfazer={() => void desfazer()} irPara={irPara} />
          )
        ) : (
          <>
            <MarcasDosOutros outros={outros} dentro={pagina} versao={posicoes} />
            <BotaoDeVoltar rotulo="Pauta" voltar={voltar} />
            <div className="montar-cabeca">
              <TituloDaPagina>Montar a pauta</TituloDaPagina>
              {/* o lugar fica guardado sem nada dentro (o dia vazio, a primeira leitura): o seletor não sobe nem desce */}
              <div className={`montar-acoes${pode.pauta ? '' : ' sem-publicar'}`} inert={trocando}>
                {atual && (
                  <>
                    {pode.pauta && !recado.trim() && !comRecado && (
                      <BotaoDeIncluir className="montar-mais-recado" title="Um recado para todos os editores do dia, no alto da Pauta" onClick={() => setComRecado(true)}>
                        + recado
                      </BotaoDeIncluir>
                    )}
                    <EstadoDoDia key={atual.dia} dados={atual} gravacao={gravacao} desfazer={pode.pauta ? () => void desfazer() : undefined} />
                    <QuemMaisEsta outros={outros} />
                    {colarNoTopo && (
                      <button type="button" className="botao" onClick={abrirOColar}>
                        Colar da planilha
                      </button>
                    )}
                    {pode.pauta && !vazio && (
                      <button type="button" className="botao primario" onClick={() => void conferir()}>
                        Conferir e publicar <span aria-hidden="true">→</span>
                      </button>
                    )}
                  </>
                )}
              </div>
              {/* a busca do dia: a lupa é a da barra do topo, no lugar de todas (#209) */}
              <BuscaDaTela valor={busca} mudar={setBusca} ativa={!!atual && !colando} dica="Buscar claquete" rotulo="Buscar no dia" />
            </div>
            <Seletor dia={dia} hoje={hoje} semana={dados?.semana ?? SEM_NADA} irPara={acoesDaColuna.irPara} />
            {falha ? (
              <FalhaDaLeitura className="pauta-falha" tentar={() => carregar()}>
                {falha}
              </FalhaDaLeitura>
            ) : !atual ? (
              <p className="pauta-lendo">Lendo o rascunho…</p>
            ) : (
              <div className="montar-dia">
                {gravacao === 'erro' && (
                  <p className="montar-erro" role="alert">
                    Não consegui gravar: {erroAoGravar}{' '}
                    <button type="button" className="botao-texto" onClick={() => void gravarAgora()}>
                      tentar de novo
                    </button>
                  </p>
                )}
                {atual.noTeable?.ligada && atual.noTeable.erro && (
                  <p className="montar-erro" role="alert">
                    {atual.noTeable.erro}
                  </p>
                )}
                {!pode.pauta && !vazio && <p className="montar-so-ler">As claquetes e os avisos são só para ler.</p>}
                {!!termo && (nAchadas ? <p className="montar-achadas">{plural(nAchadas, 'claquete', 'claquetes')} com “{busca.trim()}”</p> : <NadaNaBusca termo={busca} onde="neste dia" className="montar-achadas" />)}
                {/* a semana lado a lado com a planilha (#133): as diferenças com a foto do mesmo dia, quando há foto */}
                <LadoALado trocando={trocando} dados={atual} posicoes={posicoes} foraNoDia={foraNoDia ?? []} />
                <ParadoNaTroca trocando={trocando} vez={atual.dia} esperando={diaMedido !== atual.dia}>
                  {(!!recado.trim() || comRecado) && <RecadoDoDia texto={recado} mudar={mudarRecado} soLer={!pode.pauta} aberto={comRecado} fechar={() => setComRecado(false)} />}
                  {colado && (
                    <p className="colar-feito" role="status">
                      {colado}
                      <button type="button" className="botao-texto" onClick={() => setColado('')}>
                        ok
                      </button>
                    </p>
                  )}
                  {colando && <ColarDaPlanilha dados={atual} posicoes={posicoes} jaFora={foraNoDia ?? []} novoId={novoId} fechar={() => setColando(false)} aplicar={aplicarOColado} />}
                  {(erroDaColuna || falhaDaReleitura) && (
                    <p className="montar-erro" role="alert">
                      {erroDaColuna || falhaDaReleitura}
                    </p>
                  )}
                  {repetido && (
                    <p className="repetido" role="status">
                      {repetido}
                    </p>
                  )}
                  <div ref={corpo} className="montar-corpo">
                    <aside ref={coluna} className="montar-coluna" aria-label="O que falta pôr no dia">
                      {/* a chave é o dia lido: na troca, o que anda é o dia inteiro, e não a vaga de cada linha da coluna */}
                      {pode.pauta && (
                        <>
                          <GrupoParaDistribuir key={`distribuir ${atual.dia}`} dia={atual.dia} itens={listaDoDia} producoes={producoesDaLista} tirar={acoesDaColuna.tirar} destinos={destinos.daLista} mover={acoesDaColuna.mover} arraste={arraste} distribuir={acoesDaColuna.distribuir} porQueNao={porQueNaoDistribuir} />
                          {/* as claquetes das Produções (#199): só elas entram no dia, sem linha livre */}
                          <GrupoEmProducao key={`producao ${lidoDoDia ? atual.dia : ''}`} claquetes={claquetesDoDia} erro={lidoDoDia ? '' : (escolhaDoDia?.erro ?? '')} escolher={acoesDaColuna.escolher} destinos={destinos.daProducao} porEm={acoesDaColuna.porEm} arraste={arraste} />
                        </>
                      )}
                      <GrupoSemEscala key={`escala ${pessoasSemEscala ? atual.dia : ''}`} pessoas={pessoasSemEscala} xaras={xaras} destinos={destinosDaPessoa} escalar={pode.escala ? acoesDaColuna.escalar : undefined} arraste={arraste} />
                      <GrupoAusentes key={leituraDoFora} releitura={releitura} dia={atual.dia} turnos={turnos} editores={podemFaltar} xaras={xaras} antes={gravarAgora} mudou={acoesDaColuna.mudou} foraNoDia={avisarFora} soLer={!pode.escala} />
                      {pode.pauta && <GrupoDeFora key={`fora ${atual.dia}`} deFora={lidoDoDia ? lidoDoDia.deFora : undefined} erro={lidoDoDia?.erroDeFora ?? ''} />}
                    </aside>
                    <div className="montar-grade" ref={grade}>
                      <DeslizeDaGrade key={atual.dia} grade={grade} posicoes={posicoes} />
                      {vazio && !pode.escala && <p className="montar-vazio">Nada montado para {dataPorExtenso(atual.dia).split(',')[0]} ainda: as posições são de quem tem a Escala da edição.</p>}
                      {vazio && pode.escala && atual.repetir && <DiaVazio dados={atual} repetir={repetir} doZero={doZero} colar={pode.colar ? abrirOColar : undefined} />}
                      {vazio && pode.escala && !atual.repetir && <p className="montar-vazio">Nada montado para {dataPorExtenso(atual.dia).split(',')[0]} ainda. Comece por uma posição num turno.</p>}
                      {turnos.map((t) => {
                        const doTurno = posicoes.filter((p) => p.turno === t.id);
                        const claquetes = quantasClaquetes(doTurno, atual.dia);
                        const recebe = sobre === `turno:${t.id}` ? 'sobre' : arrastado?.tipo === 'pessoa' ? 'indo' : undefined;
                        return (
                          <CartaoComFios
                            key={t.id}
                            titulo={t.nome}
                            n={doTurno.length ? claquetes : undefined}
                            rotulo={plural(claquetes, 'claquete', 'claquetes')}
                            className="montar-turno"
                            lista="montar-celulas"
                            solta={`turno:${t.id}`}
                            recebe={recebe}
                            acao={
                              arrastado?.tipo === 'pessoa' ? (
                                `solte aqui: uma posição nova, ${horarioNaTela(t.horario)}`
                              ) : (
                                pode.escala && (
                                  <BotaoDeIncluir title={`Uma posição nova na ${t.nome.toLowerCase()}, ${horarioNaTela(t.horario)}`} aria-label={`Nova posição na ${t.nome.toLowerCase()}, ${horarioNaTela(t.horario)}`} onClick={() => novaPosicao(t)}>
                                    + posição
                                  </BotaoDeIncluir>
                                )
                              )
                            }
                          >
                            {doTurno.length > 0 &&
                              doTurno.map((p) => <Posicao key={p.id} p={p} dia={atual.dia} escala={escala} turnos={turnos} editores={editores} xaras={xaras} ilhas={atual.ilhas} costume={atual.costume} acoes={acoes} motivos={motivos} chegou={recemChegada} pode={pode} arraste={arraste} destinos={destinos.daPosicao.get(p.id) ?? SEM_NADA} />)}
                          </CartaoComFios>
                        );
                      })}
                      <CaixinhaDoDesfazer caixinha={caixinha()} />
                    </div>
                  </div>
                </ParadoNaTroca>
              </div>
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

/** O recado do dia (#125): um aviso para todos naquele dia, sem posição. Cresce com o texto; vazio, some ao sair dele. */
function RecadoDoDia({ texto, mudar, soLer, aberto, fechar }: { texto: string; mudar: (t: string) => void; soLer: boolean; /** aberto pelo "+ recado": o foco entra nele */ aberto: boolean; fechar: () => void }) {
  return (
    <CartaoDeAviso como="label" className="montar-recado" rotulo="Recado do dia">
      <span className="campo-que-quebra" data-texto={texto || DICA_DO_RECADO}>
        <textarea data-campo="recado" value={texto} rows={1} maxLength={500} placeholder={DICA_DO_RECADO} readOnly={soLer} autoFocus={aberto} onChange={(e) => mudar(e.target.value)} onBlur={(e) => !e.target.value.trim() && fechar()} />
      </span>
    </CartaoDeAviso>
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

/** O deslize da grade (#261): a claquete que muda de posição (o arrasto, o Mover para…, o Distribuir) desliza até a nova, as
    vizinhas abrem e fecham o espaço deslizando, e as posições que mudam de lugar (a de cima cresceu) deslizam junto,
    sem a claquete andar em dobro. O dia novo remonta (key): é a troca de dia, não desliza. */
function DeslizeDaGrade({ grade, posicoes }: { grade: React.RefObject<HTMLDivElement | null>; posicoes: readonly PosicaoDaEscala[] }) {
  // a claquete antes da posição: o deslize dela mede a posição ainda sem o deslize da posição (o desconto)
  useDeslize(grade, '.montar-demanda', 'data-demanda-id', posicoes.map((p) => `${p.id}:${p.demandas.map((d) => d.id).join(',')}`).join('|'), { dentro: { seletor: '.montar-celula', atributo: 'data-posicao-id' } });
  useDeslize(grade, '.montar-celula', 'data-posicao-id', posicoes.map((p) => `${p.turno}:${p.id}:${p.demandas.length}`).join('|'));
  return null;
}
