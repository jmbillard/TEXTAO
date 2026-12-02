import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { desfazerEscalarNaPauta, escalarNaPauta, lerParaEscalar } from '../dados/armazenamento';
import { CaixinhaDoDesfazer, type Desfazivel } from './desfazer';
import { colunasDoDia, type ClaqueteParaEscolher, type LinhaDaPauta } from '../modelo/pauta';
import { comOsEscalados } from '../modelo/pautaNaSanfona';
import type { EscalaNaPauta } from '../modelo/escalaNaPauta';
import { semAcento } from '../modelo/vocabularios';
import { lerLugar, soltaNoEditor, useArrastar, type ItemArrastado, type LugarDeSoltar } from './arrastar';
import { BuscaNoMontar, ClaquetesDasProducoes, type Destino } from './ColunaDaPauta';
import { diaEscrito, useReleitura } from './pecasDaPauta';
import './montarPauta.css';

/* "Para escalar" na Pauta da edição (#424, ADR 0013): as Produções sem dia, só para quem monta a pauta. É a mesma lista
   "Das Produções" do Montar a pauta (ClaquetesDasProducoes, sem o "+": a Pauta não tem "Para distribuir"), com o mesmo
   arrastar (arrastar.ts: no mouse, o cartão inteiro; no dedo, a alça) e o mesmo "Pôr em…" (⇄, o caminho no celular e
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

export function ParaEscalarNaPauta({ dia, linhas, escala, escalados, busca, reler, children }: Props) {
  const [claquetes, setClaquetes] = useState<ClaqueteParaEscolher[] | null>(null);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  // as que acabaram de ser levadas saem da lista na hora, antes da releitura
  const levadas = useRef(new Set<string>());
  const ler = useCallback(() => {
    void lerParaEscalar().then(
      (cs) => {
        levadas.current.clear();
        setClaquetes(cs);
        setErro('');
      },
      (e: unknown) => setErro(e instanceof Error ? e.message : String(e)),
    );
  }, []);
  useEffect(() => ler(), [ler]);
  useReleitura(ler);
  const editores = useMemo(() => {
    const colunas = colunasDoDia(linhas.filter((l) => l.dia === dia));
    return (escalados ? comOsEscalados(colunas, escala, dia) : colunas).map((c) => c.editor).filter(Boolean);
  }, [linhas, escala, escalados, dia]);
  const destinos: Destino[] = editores.map((e) => ({ valor: soltaNoEditor(dia, e), grupo: diaEscrito(dia), rotulo: e }));
  // a caixinha do desfazer (a de todas as telas): "No rascunho · publique no Montar a pauta", com o Desfazer que devolve
  // a claquete ao "para escalar"
  const [caixinha, setCaixinha] = useState<Desfazivel | null>(null);
  const levar = async (c: ClaqueteParaEscolher, diaAlvo: string, editor: string) => {
    levadas.current.add(c.chave);
    setClaquetes((cs) => cs?.filter((x) => x.chave !== c.chave) ?? cs);
    setAviso('');
    try {
      // só no rascunho (decisão do usuário): a publicação não muda; a Pauta mostra a claquete "no rascunho"
      const r = await escalarNaPauta(c.claquete, diaAlvo, editor);
      reler();
      const fechar = () => setCaixinha((x) => (x?.id === r.demanda.id ? null : x));
      const desfazer = () => {
        setCaixinha((x) => (x ? { ...x, ocupado: true } : x));
        void desfazerEscalarNaPauta(diaAlvo, r.demanda.id).then(
          () => (fechar(), reler(), ler()),
          (e: unknown) => (fechar(), setAviso(e instanceof Error ? e.message : String(e))),
        );
      };
      setCaixinha({
        id: r.demanda.id,
        texto: (
          <>
            No rascunho · publique no <a href={`#/pauta/montar/${diaAlvo}`}>Montar a pauta</a>
          </>
        ),
        desfazer,
        fechar,
      });
    } catch (e) {
      setAviso(e instanceof Error ? e.message : String(e));
    } finally {
      ler();
    }
  };
  const { iniciar, arrastado, sobre } = useArrastar(
    (item: ItemArrastado, lugar: LugarDeSoltar) => item.tipo === 'producao' && lugar.tipo === 'editor',
    (item: ItemArrastado, lugar: LugarDeSoltar) => {
      const c = claquetes?.find((x) => x.chave === item.id);
      if (c && lugar.dia) void levar(c, lugar.dia, lugar.id);
    },
  );
  // o "Pôr em…" escolhe o mesmo lugar do arrastar (soltaNoEditor)
  const porEm = (c: ClaqueteParaEscolher, valor: string) => {
    const lugar = lerLugar(valor);
    if (lugar?.tipo === 'editor' && lugar.dia) void levar(c, lugar.dia, lugar.id);
  };
  const vistas = claquetes?.filter((c) => !levadas.current.has(c.chave)) ?? null;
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
