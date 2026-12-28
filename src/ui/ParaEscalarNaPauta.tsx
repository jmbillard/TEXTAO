import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { desfazerEscalarNaPauta, escalarNaPauta, lerParaEscalar, lerSemanaDaPauta, type LugarNaPauta } from '../dados/armazenamento';
import { useAoMudar } from './aoVivo';
import { CaixinhaDoDesfazer, type Desfazivel } from './desfazer';
import { colunasDoDia, segundaDaSemana, semanaVizinha, type ClaqueteParaEscolher, type LinhaDaPauta } from '../modelo/pauta';
import { semEditorPorDia } from '../modelo/diaDaPauta';
import { comOsEscalados, noRascunhoPorDia, turnosDoDia } from '../modelo/pautaNaSanfona';
import type { TurnoDaEscala } from '../modelo/escala';
import type { EscalaNaPauta } from '../modelo/escalaNaPauta';
import { semAcento } from '../modelo/vocabularios';
import { lerLugar, soltaNoEditor, useArrastar } from './arrastar';
import { BuscaNoMontar, type Destino } from './ColunaDaPauta';
import { useFaixaDaSanfona } from './SanfonaDaSemana';
import { SUAVE } from './cena';
import { msDoToken } from './msDoToken';
import { semMovimento } from './util';
import { diaCurto, ListaParaEscalar, type ClaqueteDaLista } from './ListaParaEscalar';
import { ClaqueteSemDiaAberta, diaEscrito, jaEstaNoDia, useReleitura, versoesDaClaqueteNaPauta, type AbrirClaquete } from './pecasDaPauta';

/* "Para escalar" na Pauta (#424, ADR 0013), só para quem monta a pauta: numa lista só, as claquetes que têm dia e estão
   sem editor e as Produções sem dia (ListaParaEscalar.tsx), com o arrastar (arrastar.ts: no mouse, o cartão inteiro; no
   dedo, a alça) e o "Pôr em…" (o caminho no celular e pelo teclado). Recebe o bloco de cada editor, no dia aberto e na
   espiada. Soltar leva a claquete para o dia e o editor, só no rascunho (decisão do usuário): a Pauta relê e a mostra "no
   rascunho" no bloco do editor, e a caixinha do desfazer a devolve para onde estava. A lupa do topo filtra a lista. */

/** O arrastar do "para escalar", para o bloco do editor no dia aberto: o que está por cima e se há algo indo. */
const ArrasteNaPauta = createContext<{ sobre: string; indo: boolean; escalados: boolean } | null>(null);

/** Os escalados sem nada aparecem, vazios, para receber o "para escalar"? Só para quem monta a pauta e só sem o Teable
    (a escala é a do dia publicado; com o Teable, a da planilha traria quem não está na pauta). */
export const useRecebeNaPauta = () => !!useContext(ArrasteNaPauta)?.escalados;

/** O bloco do editor do dia aberto que recebe a claquete do "para escalar" (só para quem monta a pauta): o
    lugar de soltar e se algo vem ou está por cima (as opções do `BlocoDaPessoa`). */
export function useEditorQueRecebe(dia: string, editor: string) {
  const arraste = useContext(ArrasteNaPauta);
  if (!arraste || !editor) return {};
  const solta = soltaNoEditor(dia, editor);
  return { solta, recebe: arraste.sobre === solta ? ('sobre' as const) : arraste.indo ? ('indo' as const) : undefined };
}

/**
 * O "para escalar" lido e o levar (#424; #585: a Pauta e o Hoje de quem monta a pauta usam o mesmo): a lista, sem as
 * que acabaram de ser levadas; o levar ao dia e ao editor, só no rascunho, e a caixinha do desfazer, "No rascunho ·
 * publique no Montar a pauta" (o link abre o Montar no dia levado, #589), com o Desfazer que devolve a claquete.
 * `reler` relê a tela depois de levar e de desfazer. Relê a lista quando as Produções ou a pauta publicada mudam.
 */
export function useParaEscalar(reler: () => void, ligado = true) {
  const [claquetes, setClaquetes] = useState<ClaqueteParaEscolher[] | null>(null);
  const [comDia, setComDia] = useState<LinhaDaPauta[]>([]);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  // as levadas (a chave; true depois de gravada) saem da lista na hora. A gravada só volta a valer o que o servidor diz
  // numa releitura pedida depois da gravação: a pedida antes, ou com a gravação a caminho, ainda a traz
  const levadas = useRef(new Map<string, boolean>());
  const ultimaLeitura = useRef(0);
  const ler = useCallback(() => {
    if (!ligado) return;
    const esta = ++ultimaLeitura.current;
    const jaGravadas = [...levadas.current].filter(([, gravada]) => gravada).map(([chave]) => chave);
    void lerParaEscalar().then(
      ({ claquetes: cs, comDia: linhas }) => {
        if (esta !== ultimaLeitura.current) return;
        for (const chave of jaGravadas) levadas.current.delete(chave);
        setClaquetes(cs);
        setComDia(linhas);
        setErro('');
      },
      (e: unknown) => setErro(e instanceof Error ? e.message : String(e)),
    );
  }, [ligado]);
  // depois do pedido da semana, que é o que a tela espera
  useEffect(() => {
    const t = setTimeout(ler, 0);
    return () => clearTimeout(t);
  }, [ler]);
  useReleitura(ler);
  useAoMudar(ligado ? { producoes: true, pautas: true } : null, ler);
  const [caixinha, setCaixinha] = useState<Desfazivel | null>(null);
  /** @param c com `de`, a que já tem dia muda de lugar */
  const levar = async (c: { chave: string; claquete: string; de?: LugarNaPauta }, diaAlvo: string, editor: string) => {
    levadas.current.set(c.chave, false);
    setClaquetes((cs) => cs?.filter((x) => x.chave !== c.chave) ?? cs);
    setComDia((ls) => ls.filter((l) => l.id !== c.chave));
    setAviso('');
    try {
      // só no rascunho (decisão do usuário): a publicação não muda; a Pauta mostra a claquete "no rascunho"
      const { demanda, jaNoDia, daLista, volta, editor: com } = await escalarNaPauta(c.claquete, diaAlvo, editor, c.de);
      levadas.current.set(c.chave, true);
      reler();
      // já estava no dia: nada foi gravado, então não há o que desfazer, só o aviso
      if (jaNoDia) {
        const id = `ja-${c.chave}-${Date.now()}`;
        setCaixinha({ id, texto: jaEstaNoDia(jaNoDia.editor), fechar: () => setCaixinha((x) => (x?.id === id ? null : x)) });
      }
      if (!demanda) return;
      const fechar = () => setCaixinha((x) => (x?.id === demanda.id ? null : x));
      const desfazer = () => {
        setCaixinha((x) => (x ? { ...x, ocupado: true } : x));
        void desfazerEscalarNaPauta(diaAlvo, demanda.id, { daLista, volta, editor: com }).then(
          () => (fechar(), reler(), ler()),
          (e: unknown) => (fechar(), setAviso(e instanceof Error ? e.message : String(e)), reler(), ler()),
        );
      };
      const deOutroDia = c.de && c.de.dia !== diaAlvo ? c.de.dia : '';
      setCaixinha({
        id: demanda.id,
        texto: (
          <>
            {deOutroDia && `De ${diaCurto(deOutroDia)} para ${diaCurto(diaAlvo)}. `}No rascunho · publique {deOutroDia && 'os dois dias '}no <a href={`#/pauta/montar/${diaAlvo}`}>Montar a pauta</a>
          </>
        ),
        desfazer,
        fechar,
      });
    } catch (e) {
      levadas.current.delete(c.chave);
      setAviso(e instanceof Error ? e.message : String(e));
      // o servidor recusou porque alguém mexeu antes: a pauta à vista também está velha
      reler();
    } finally {
      ler();
    }
  };
  // o "Pôr em…" escolhe o mesmo lugar do arrastar (soltaNoEditor)
  const porEm = (c: ClaqueteParaEscolher, valor: string) => {
    const lugar = lerLugar(valor);
    if (lugar?.tipo === 'editor' && lugar.dia) void levar(c, lugar.dia, lugar.id);
  };
  const vistas = claquetes?.filter((c) => !levadas.current.has(c.chave)) ?? null;
  // o aviso sem o que desfazer é do dia em que se escolheu
  const tirarOAviso = useCallback(() => setCaixinha((x) => (x?.desfazer ? x : null)), []);
  const comDiaVistas = useMemo(() => comDia.filter((l) => !levadas.current.has(l.id)), [comDia]);
  return { claquetes, vistas, comDia: comDiaVistas, erro, aviso, levar, porEm, caixinha, tirarOAviso };
}

const CHAVE_DO_LUGAR = 'pauta.para-escalar.altura';
/** A altura da lista que quase enche a caixa fechada, para quem abre a Pauta pela primeira vez (px). */
const LUGAR_DE_FABRICA = { celular: 324, tablet: 200, computador: 148 };
function lugaresLembrados(): Partial<Record<keyof typeof LUGAR_DE_FABRICA, number>> {
  try {
    return JSON.parse(localStorage.getItem(CHAVE_DO_LUGAR) ?? '{}');
  } catch {
    return {};
  }
}

/** O lugar do Para escalar, em cima da semana, que não espera por ele: enquanto a lista não chega, fica guardado na altura
    da última vez (0 sem lista), e a diferença, quando há, vai num movimento só. */
function useLugarDoParaEscalar(chegou: boolean, temLista: boolean, semBusca: boolean) {
  const faixa = useFaixaDaSanfona();
  const caixa = useRef<HTMLDivElement>(null);
  const [lembrados] = useState(lugaresLembrados);
  const aoAbrir = lembrados[faixa] ?? LUGAR_DE_FABRICA[faixa];
  const guardado = chegou ? 0 : aoAbrir;
  const esperava = useRef(!chegou);
  // a altura para a próxima vez: a da lista sem a busca, medida antes do movimento e nunca no meio dele
  useLayoutEffect(() => {
    if (!chegou || !semBusca) return;
    const el = caixa.current;
    const lembrar = () => !el?.getAnimations().length && localStorage.setItem(CHAVE_DO_LUGAR, JSON.stringify({ ...lugaresLembrados(), [faixa]: el?.offsetHeight ?? 0 }));
    lembrar();
    if (!el) return;
    const o = new ResizeObserver(lembrar);
    o.observe(el);
    return () => o.disconnect();
  }, [chegou, semBusca, temLista, faixa]);
  useLayoutEffect(() => {
    if (!chegou || !esperava.current) return;
    esperava.current = false;
    const el = caixa.current;
    const altura = el?.offsetHeight ?? 0;
    if (el && !semMovimento() && Math.abs(altura - aoAbrir) >= 1) el.animate([{ height: `${aoAbrir}px`, overflow: 'clip' }, { height: `${altura}px`, overflow: 'clip' }], { duration: msDoToken('--medio'), easing: SUAVE });
  }, [chegou, aoAbrir]);
  return { caixa, guardado };
}

/** Os editores do dia que recebem a claquete do "para escalar", como destinos do "Pôr em…": os do dia na pauta e, sem
    o Teable (`escalados`), também os escalados sem nada. Ao lado de cada nome, o dia; com os `turnos` da escala, o
    turno de cada um (o Hoje, onde o dia é sempre o de hoje, como no Montar). */
export function destinosDoDia(dia: string, linhas: readonly LinhaDaPauta[], escala: readonly EscalaNaPauta[] | undefined, escalados: boolean, turnos?: readonly TurnoDaEscala[]): Destino[] {
  const doDia = colunasDoDia(linhas.filter((l) => l.dia === dia));
  const colunas = (escalados ? comOsEscalados(doDia, escala, dia) : doDia).filter((c) => c.editor);
  const turnoDe = turnos && new Map(turnosDoDia(colunas, { dia, escala, turnos, voce: null }).flatMap((t) => t.editores.map((c) => [c.editor, t.nome] as const)));
  return colunas.map((c) => ({ valor: soltaNoEditor(dia, c.editor), grupo: turnoDe ? (turnoDe.get(c.editor) ?? '') : diaEscrito(dia), rotulo: c.editor }));
}

/** A pauta que o "para escalar" do Hoje olha (#585): a desta semana e a da próxima, juntas. */
type PautaDoHoje = { linhas: LinhaDaPauta[]; escala: EscalaNaPauta[]; turnos: readonly TurnoDaEscala[]; escalados: boolean };

/**
 * O "para escalar" no Hoje de quem monta a pauta (#585): a lista e o levar de `useParaEscalar`, o "Pôr em…" com os
 * editores de hoje, e as claquetes que esperam publicar, por dia (as levadas ficam no rascunho até alguém publicar no
 * Montar). Lê a pauta desta semana e da próxima; relê com a lista. Desligado, não lê nada.
 */
export function useParaEscalarNoHoje(hoje: string, ligado: boolean) {
  const [pauta, setPauta] = useState<PautaDoHoje | null>(null);
  const lerPauta = useCallback(() => {
    if (!ligado) return;
    const segunda = segundaDaSemana(hoje, hoje);
    void Promise.all([segunda, semanaVizinha(segunda, 1)].map((s) => lerSemanaDaPauta(s))).then(
      (lidas) => setPauta({ linhas: [...new Map(lidas.flatMap((l) => l.linhas).map((l) => [l.id, l])).values()], escala: lidas.flatMap((l) => l.escala ?? []), turnos: lidas[0]?.turnos ?? [], escalados: lidas[0]?.origem === 'promeiro' }),
      // sem a pauta, a lista fica sem os editores e sem o rascunho; a próxima releitura tenta de novo
      () => {},
    );
  }, [hoje, ligado]);
  useEffect(() => lerPauta(), [lerPauta]);
  useReleitura(lerPauta);
  useAoMudar(ligado ? { producoes: true, pautas: true } : null, lerPauta);
  const escalar = useParaEscalar(lerPauta, ligado);
  const destinos = useMemo(() => (pauta ? destinosDoDia(hoje, pauta.linhas, pauta.escala, pauta.escalados, pauta.turnos) : []), [pauta, hoje]);
  const noRascunho = useMemo(() => (pauta ? noRascunhoPorDia(pauta.linhas, hoje) : []), [pauta, hoje]);
  const versoesNoRascunho = useCallback(
    (dia: string, claquete: string) => {
      const linha = pauta?.linhas.find((l) => l.noRascunho && l.dia === dia && l.texto === claquete);
      return linha && versoesDaClaqueteNaPauta(linha);
    },
    [pauta],
  );
  return { ...escalar, destinos, noRascunho, versoesNoRascunho };
}

/** Uma semana lida, com o que a lista precisa dela: os editores de cada dia. */
export interface SemanaParaEscalar {
  dias: readonly string[];
  linhas: readonly LinhaDaPauta[];
  escala?: readonly EscalaNaPauta[];
  origem: string;
}

interface Props {
  /** o dia aberto na sanfona: o "Pôr em…" da claquete sem dia oferece os editores dele */
  dia: string;
  hoje: string;
  lidas: readonly SemanaParaEscalar[];
  escalar: ReturnType<typeof useParaEscalar>;
  /** o termo da lupa do topo */
  busca: string;
  abrir: AbrirClaquete;
  /** a claquete sem dia com o card aberto (a chave dela), e abrir ou fechar */
  semDia: ClaqueteSemDia | null;
  mudarSemDia: (c: ClaqueteSemDia | null) => void;
  /** quantas da lista batem com a busca */
  achou: (n: number) => void;
  children: ReactNode;
}

/** A claquete sem dia aberta no card: a chave dela na lista e o cartão de onde veio. */
export interface ClaqueteSemDia {
  chave: string;
  origem: HTMLElement | null;
}

const diaSemEditor = (d: string, hoje: string) => `${diaCurto(d)} ${d < hoje ? 'passou sem' : 'ainda não tem'} editor na pauta.`;

export function ParaEscalarNaPauta({ dia, hoje, lidas, escalar, busca, abrir, semDia, mudarSemDia, achou, children }: Props) {
  const { vistas, comDia, erro, aviso, levar, caixinha, claquetes, tirarOAviso } = escalar;
  useEffect(() => tirarOAviso(), [dia, tirarOAviso]);
  const escalados = lidas[0]?.origem === 'promeiro';
  const editoresDe = useCallback(
    (d: string): Destino[] => {
      const s = lidas.find((x) => x.dias.includes(d));
      return s ? destinosDoDia(d, s.linhas, s.escala, escalados).map((x) => ({ ...x, grupo: diaCurto(d) })) : [];
    },
    [lidas, escalados],
  );
  const lista = useMemo((): ClaqueteDaLista[] => [...semEditorPorDia(comDia, hoje, dia).map((linha) => ({ chave: linha.id, linha })), ...(vistas ?? []).map((c) => ({ chave: c.chave, semDia: c }))], [comDia, vistas, hoje, dia]);
  const chegou = vistas !== null || !!erro;
  const temLista = lista.length > 0 || !!erro || !!aviso;
  const lugar = useLugarDoParaEscalar(chegou, temLista, !busca.trim());
  const soltar = (chave: string, alvo: string, editor: string) => {
    const linha = comDia.find((l) => l.id === chave);
    if (linha) return void levar({ chave, claquete: linha.texto, de: { dia: linha.dia, editor: linha.editor } }, alvo, editor);
    const c = claquetes?.find((x) => x.chave === chave);
    if (c) void levar(c, alvo, editor);
  };
  const { iniciar, arrastado, sobre, recusado } = useArrastar(
    (item, lugar) => item.tipo === 'producao' && lugar.tipo === 'editor',
    (item, lugar) => lugar.dia && soltar(item.id, lugar.dia, lugar.id),
    false,
    (_, embaixo) => {
      const d = embaixo?.closest<HTMLElement>('[data-coluna-dia]')?.dataset.colunaDia;
      if (!d) return '';
      if (!editoresDe(d).length) return diaSemEditor(d, hoje);
      return embaixo?.closest('[data-equipe="design"]') ? 'A claquete vai para um editor: solte na coluna Edição.' : 'A claquete vai para um editor: solte em cima dele.';
    },
  );
  const arraste = useMemo(() => ({ sobre, indo: arrastado?.tipo === 'producao', escalados }), [sobre, arrastado, escalados]);
  const daAcao = useRef({ soltar });
  daAcao.current = { soltar };
  const porEm = useCallback((c: ClaqueteDaLista, valor: string) => {
    const lugar = lerLugar(valor);
    if (lugar?.tipo === 'editor' && lugar.dia) daAcao.current.soltar(c.chave, lugar.dia, lugar.id);
  }, []);
  const destinos = useCallback((c: ClaqueteDaLista) => editoresDe(c.linha?.dia ?? dia), [editoresDe, dia]);
  const semDestino = useCallback((c: ClaqueteDaLista) => diaSemEditor(c.linha?.dia ?? dia, hoje), [dia, hoje]);
  const abrirDaLista = useCallback((c: ClaqueteDaLista, origem: HTMLElement) => (c.linha ? abrir(c.linha, origem, { rosto: 'editor' }) : mudarSemDia({ chave: c.chave, origem })), [abrir, mudarSemDia]);
  // aberta, a que outra pessoa pôs num dia sai da lista, e o card continua
  const ultimaAberta = useRef<ClaqueteParaEscolher | undefined>(undefined);
  const achada = semDia ? claquetes?.find((c) => c.chave === semDia.chave) : undefined;
  if (achada) ultimaAberta.current = achada;
  const semDiaAberta = semDia && ultimaAberta.current?.chave === semDia.chave ? ultimaAberta.current : undefined;
  return (
    <>
      {semDia && semDiaAberta && <ClaqueteSemDiaAberta key={semDia.chave} claquete={semDiaAberta} origem={semDia.origem} hoje={hoje} fechar={() => mudarSemDia(null)} />}
      {lugar.guardado > 0 && (
        <div className="pauta-para-escalar" style={{ height: lugar.guardado }} aria-busy="true">
          <section className="coluna-caixa coluna-producoes" aria-label="Para escalar">
            <h2 className="coluna-rotulo">Para escalar</h2>
          </section>
        </div>
      )}
      {chegou && temLista && (
        <BuscaNoMontar.Provider value={semAcento(busca.trim())}>
          <div className="pauta-para-escalar" ref={lugar.caixa}>
            <ListaParaEscalar claquetes={lista} erro={erro} destinos={destinos} semDestino={semDestino} porEm={porEm} abrir={abrirDaLista} achou={achou} iniciar={iniciar} arrastado={arrastado} />
            {aviso && (
              <p className="pauta-para-escalar-aviso" role="status">
                {aviso}
              </p>
            )}
          </div>
        </BuscaNoMontar.Provider>
      )}
      <ArrasteNaPauta.Provider value={arraste}>{children}</ArrasteNaPauta.Provider>
      {recusado &&
        createPortal(
          <div className="avisos" role="status">
            <div className="aviso">{recusado}</div>
          </div>,
          document.body,
        )}
      <CaixinhaDoDesfazer caixinha={caixinha} />
    </>
  );
}
