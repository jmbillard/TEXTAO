import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { desfazerEscalarNaPauta, escalarNaPauta, lerParaEscalar, lerSemanaDaPauta } from '../dados/armazenamento';
import { useAoMudar } from './aoVivo';
import { CaixinhaDoDesfazer, type Desfazivel } from './desfazer';
import { colunasDoDia, segundaDaSemana, semanaVizinha, type ClaqueteParaEscolher, type LinhaDaPauta } from '../modelo/pauta';
import { comOsEscalados, noRascunhoPorDia } from '../modelo/pautaNaSanfona';
import type { EscalaNaPauta } from '../modelo/escalaNaPauta';
import { semAcento } from '../modelo/vocabularios';
import { lerLugar, soltaNoEditor, useArrastar, type ItemArrastado, type LugarDeSoltar } from './arrastar';
import { BuscaNoMontar, ClaquetesDasProducoes, type Destino } from './ColunaDaPauta';
import { diaEscrito, jaEstaNoDia, useReleitura, versoesDaClaqueteNaPauta } from './pecasDaPauta';
import './montarPauta.css';

/* "Para escalar" na Pauta da edição (#424, ADR 0013): as Produções sem dia, só para quem monta a pauta. É a mesma lista
   "Das Produções" do Montar a pauta (ClaquetesDasProducoes, sem o "+": a Pauta não tem "Para distribuir"), com o mesmo
   arrastar (arrastar.ts: no mouse, o cartão inteiro; no dedo, a alça) e o mesmo "Pôr em…" (o caminho no celular e
   pelo teclado). Recebe o bloco de cada editor do dia aberto da sanfona (EditorQueRecebe). Soltar leva a claquete para
   o dia e o editor, só no rascunho (decisão do usuário): a Pauta relê e a mostra "no rascunho" no bloco do editor, e a
   caixinha do desfazer diz "No rascunho · publique no Montar a pauta" e a devolve ao "para escalar". A lupa do topo
   filtra a lista. */

/** O arrastar do "para escalar", para o bloco do editor no dia aberto: o que está por cima e se há algo indo. */
const ArrasteNaPauta = createContext<{ sobre: string; indo: boolean; escalados: boolean } | null>(null);

/** Os escalados sem nada aparecem, vazios, para receber o "para escalar"? Só para quem monta a pauta e só sem o Teable
    (a escala é a do dia publicado; com o Teable, a da planilha traria quem não está na pauta). */
export const useRecebeNaPauta = () => !!useContext(ArrasteNaPauta)?.escalados;

/** O bloco do editor do dia aberto que recebe a claquete do "para escalar" (só para quem monta a pauta): o
    `data-solta` e o fundo tingido enquanto algo vem e quando está por cima. */
export function useEditorQueRecebe(dia: string, editor: string) {
  const arraste = useContext(ArrasteNaPauta);
  if (!arraste || !editor) return {};
  const valor = soltaNoEditor(dia, editor);
  return { 'data-solta': valor, className: `${arraste.indo ? ' recebe' : ''}${arraste.sobre === valor ? ' sobre' : ''}` };
}

interface Props {
  /** o dia aberto na sanfona: o "Pôr em…" oferece os editores dele */
  dia: string;
  linhas: readonly LinhaDaPauta[];
  /** a escala dos dias (os escalados sem nada também recebem, com `escalados`) */
  escala?: readonly EscalaNaPauta[];
  /** a pauta é só do PROMeiro (sem o Teable): os escalados sem nada aparecem vazios para receber */
  escalados: boolean;
  /** o termo da lupa do topo */
  busca: string;
  /** a Pauta relê depois de levar */
  reler: () => void;
  children: ReactNode;
}

/**
 * O "para escalar" lido e o levar (#424; #585: a Pauta e o Hoje de quem monta a pauta usam o mesmo): a lista, sem as
 * que acabaram de ser levadas; o levar ao dia e ao editor, só no rascunho, e a caixinha do desfazer, "No rascunho ·
 * publique no Montar a pauta" (o link abre o Montar no dia levado, #589), com o Desfazer que devolve a claquete.
 * `reler` relê a tela depois de levar e de desfazer. Relê a lista quando as Produções ou a pauta publicada mudam.
 */
export function useParaEscalar(reler: () => void, ligado = true) {
  const [claquetes, setClaquetes] = useState<ClaqueteParaEscolher[] | null>(null);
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
      (cs) => {
        if (esta !== ultimaLeitura.current) return;
        for (const chave of jaGravadas) levadas.current.delete(chave);
        setClaquetes(cs);
        setErro('');
      },
      (e: unknown) => setErro(e instanceof Error ? e.message : String(e)),
    );
  }, [ligado]);
  useEffect(() => ler(), [ler]);
  useReleitura(ler);
  useAoMudar(ligado ? { producoes: true, pautas: true } : null, ler);
  const [caixinha, setCaixinha] = useState<Desfazivel | null>(null);
  const levar = async (c: ClaqueteParaEscolher, diaAlvo: string, editor: string) => {
    levadas.current.set(c.chave, false);
    setClaquetes((cs) => cs?.filter((x) => x.chave !== c.chave) ?? cs);
    setAviso('');
    try {
      // só no rascunho (decisão do usuário): a publicação não muda; a Pauta mostra a claquete "no rascunho"
      const { demanda, jaNoDia, daLista } = await escalarNaPauta(c.claquete, diaAlvo, editor);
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
        void desfazerEscalarNaPauta(diaAlvo, demanda.id, daLista).then(
          () => (fechar(), reler(), ler()),
          (e: unknown) => (fechar(), setAviso(e instanceof Error ? e.message : String(e))),
        );
      };
      setCaixinha({
        id: demanda.id,
        texto: (
          <>
            No rascunho · publique no <a href={`#/pauta/montar/${diaAlvo}`}>Montar a pauta</a>
          </>
        ),
        desfazer,
        fechar,
      });
    } catch (e) {
      levadas.current.delete(c.chave);
      setAviso(e instanceof Error ? e.message : String(e));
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
  return { claquetes, vistas, erro, aviso, levar, porEm, caixinha, tirarOAviso };
}

/** Os editores do dia que recebem a claquete do "para escalar", como destinos do "Pôr em…": os do dia na pauta e, sem
    o Teable (`escalados`), também os escalados sem nada. */
export function destinosDoDia(dia: string, linhas: readonly LinhaDaPauta[], escala: readonly EscalaNaPauta[] | undefined, escalados: boolean): Destino[] {
  const colunas = colunasDoDia(linhas.filter((l) => l.dia === dia));
  const editores = (escalados ? comOsEscalados(colunas, escala, dia) : colunas).map((c) => c.editor).filter(Boolean);
  return editores.map((e) => ({ valor: soltaNoEditor(dia, e), grupo: diaEscrito(dia), rotulo: e }));
}

/** A pauta que o "para escalar" do Hoje olha (#585): a desta semana e a da próxima, juntas. */
type PautaDoHoje = { linhas: LinhaDaPauta[]; escala: EscalaNaPauta[]; escalados: boolean };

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
      (lidas) => setPauta({ linhas: [...new Map(lidas.flatMap((l) => l.linhas).map((l) => [l.id, l])).values()], escala: lidas.flatMap((l) => l.escala ?? []), escalados: lidas[0]?.origem === 'promeiro' }),
      // sem a pauta, a lista fica sem os editores e sem o rascunho; a próxima releitura tenta de novo
      () => {},
    );
  }, [hoje, ligado]);
  useEffect(() => lerPauta(), [lerPauta]);
  useReleitura(lerPauta);
  useAoMudar(ligado ? { producoes: true, pautas: true } : null, lerPauta);
  const escalar = useParaEscalar(lerPauta, ligado);
  const destinos = useMemo(() => (pauta ? destinosDoDia(hoje, pauta.linhas, pauta.escala, pauta.escalados) : []), [pauta, hoje]);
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

export function ParaEscalarNaPauta({ dia, linhas, escala, escalados, busca, reler, children }: Props) {
  const { vistas, erro, aviso, levar, porEm, caixinha, claquetes, tirarOAviso } = useParaEscalar(reler);
  useEffect(() => tirarOAviso(), [dia, tirarOAviso]);
  const destinos = useMemo(() => destinosDoDia(dia, linhas, escala, escalados), [dia, linhas, escala, escalados]);
  const { iniciar, arrastado, sobre } = useArrastar(
    (item: ItemArrastado, lugar: LugarDeSoltar) => item.tipo === 'producao' && lugar.tipo === 'editor',
    (item: ItemArrastado, lugar: LugarDeSoltar) => {
      const c = claquetes?.find((x) => x.chave === item.id);
      if (c && lugar.dia) void levar(c, lugar.dia, lugar.id);
    },
  );
  const arraste = useMemo(() => ({ sobre, indo: arrastado?.tipo === 'producao', escalados }), [sobre, arrastado, escalados]);
  return (
    <>
      {(!!vistas?.length || !!erro || !!aviso) && (
        <BuscaNoMontar.Provider value={semAcento(busca.trim())}>
          <div className="pauta-para-escalar">
            <ClaquetesDasProducoes claquetes={vistas} erro={erro} destinos={destinos} porEm={porEm} arraste={{ iniciar, arrastado, sobre }} rotulo="Para escalar" vazio="nenhuma Produção sem dia" />
            {aviso && (
              <p className="pauta-para-escalar-aviso" role="status">
                {aviso}
              </p>
            )}
          </div>
        </BuscaNoMontar.Provider>
      )}
      <ArrasteNaPauta.Provider value={arraste}>{children}</ArrasteNaPauta.Provider>
      <CaixinhaDoDesfazer caixinha={caixinha} />
    </>
  );
}
