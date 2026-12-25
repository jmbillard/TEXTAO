import { useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { armazenamento, mudarPrioridade, pode, type AlvoDaPrioridade } from '../dados/armazenamento';
import { COM_PRIORIDADE, SEM_PRIORIDADE } from '../modelo/prioridade';
import { CorpoQueAbre } from './ArtesQueRecolhem';
import { CaixinhaDoDesfazer, type Desfazivel } from './desfazer';
import { SEGURAR_MS, gestoNaLista } from './gestoNaLista';
import { MenuDeContexto, type ItemDoMenu } from './MenuDeContexto';
import { MarcaTexto } from './pecas';
import { passadas } from './passadaDoGrifo';
import { semMovimento } from './util';
import { useEstiloVisual } from './EstiloVisual';
import './grifoDaPrioridade.css';

/* A prioridade na claquete (#247), a peça única: o grifo (o marca-texto) no título, em todo lugar onde a claquete
   aparece (a Fila, a agenda da fila e o card resumido, as Produções, a Pauta, o card aberto, a revisão e as buscas).
   Nenhum texto nem pílula de prioridade: só o grifo. Para quem tem a permissão de atribuir arte e mudar a prioridade
   (na praça), o clique direito no título (no toque, segurar o dedo nele) abre o menu "Com prioridade" / "Sem
   prioridade"; a mudança vale na hora em todas as peças da mesma claquete na tela, vai ao servidor (o PROMeiro grava,
   a linha do tempo ganha a frase e o card no Trello o campo Prioridade) e a CaixinhaDoDesfazer oferece voltar. */

/** A fase do marca-texto: passando (a animação de entrada), parado (já passou antes) ou apagando (ao contrário). */
type FaseDoGrifo = 'passando' | 'parado' | 'apagando';

/** O que acontece no menu e na caixinha fica neles (veja o fim da peça). */
const parar = (e: { stopPropagation: () => void }) => e.stopPropagation();

/** O evento da janela quando uma prioridade muda: a tela que conta as prioridades (a Fila) relê o andamento. */
export const PRIORIDADE_MUDOU = 'promeiro:prioridade';

/* A prioridade mudada nesta aba, por alvo, até a tela reler: o que a peça mostra enquanto o dado da tela é o mesmo de
   quando mudou (`base`); quando a tela relê e o dado muda, vale o dado. */
const mudadas = new Map<string, { valor: boolean; base: boolean }>();
const ouvintes = new Set<() => void>();
const avisar = () => ouvintes.forEach((f) => f());
const ouvir = (f: () => void) => (ouvintes.add(f), () => void ouvintes.delete(f));
const chaveDoAlvo = (alvo: AlvoDaPrioridade) => ('roteiro' in alvo ? `r:${alvo.roteiro}` : `p:${[...alvo.producoes].sort().join(',')}`);

/** A prioridade que a peça mostra: a mudada aqui (enquanto a tela não relê) ou a da tela. */
export function usePrioridadeNaTela(alvo: AlvoDaPrioridade, alta: boolean): boolean {
  const chave = chaveDoAlvo(alvo);
  const m = useSyncExternalStore(ouvir, () => mudadas.get(chave));
  return m && m.base === alta ? m.valor : alta;
}

/**
 * O título com a prioridade: o grifo quando tem, e o menu do clique direito (ou do segurar) para quem pode mudar.
 * @param alvo o Roteiro ou as Produções da claquete
 * @param alta a prioridade que a tela leu
 * @param praca a praça da claquete (a permissão vale nela)
 * @param traco a forma do pincel (`tracoDe`)
 * @param nome a claquete, para o menu e a caixinha (ou o apelido, o título do filme, "a Produção")
 * @param ehClaquete o `nome` é a claquete: na caixinha da falha, vai na mono (#638)
 * @param depois o que vem no título depois do texto grifado (as versões), fora do grifo, também no clique direito
 * @param itens os outros itens do menu da peça onde ela está (o apelido), depois dos da prioridade
 */
export function GrifoDaPrioridade({ alvo, alta: daTela, praca, traco, nome, ehClaquete, depois, itens = [], children }: { alvo: AlvoDaPrioridade; alta: boolean; praca?: string | null; traco: number; nome: string; ehClaquete: boolean; depois?: ReactNode; itens?: ItemDoMenu[]; children: ReactNode }) {
  const alta = usePrioridadeNaTela(alvo, daTela);
  // no Careta (#265), sem o grifo: a prioridade vira a etiqueta "Alta", logo depois do título
  const etiqueta = useEstiloVisual() === 'careta' && alta ? <span className="etiqueta-prioridade">Alta</span> : null;
  const podeMudar = armazenamento.tipo === 'servidor' && pode('producoes', praca || null);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const fecharMenu = useCallback(() => setMenu(null), []);
  // o lugar do menu e da caixinha no corpo da página só existe depois do primeiro menu (a caixinha desce depois de fechar)
  const usou = useRef(false);
  if (menu) usou.current = true;
  const [caixinha, setCaixinha] = useState<{ id: number; texto: ReactNode; com: boolean } | null>(null);
  // o segurar do dedo: o menu abre parado por SEGURAR_MS; o toque que vem depois não abre o card
  const dedo = useRef<{ x: number; y: number; t: number; afastou: number; segurar?: ReturnType<typeof setTimeout>; abriu: boolean } | null>(null);
  useEffect(() => () => clearTimeout(dedo.current?.segurar), []);

  const chave = chaveDoAlvo(alvo);
  // a passada do grifo (#247): ao aparecer, uma vez e em cascata curta (passadaDoGrifo.ts); ao ligar, passa já; ao
  // desligar, apaga ao contrário e só então sai. Com o movimento reduzido, o CSS não anima e o desligar tira na hora
  const corpoQueAbre = useContext(CorpoQueAbre);
  const [{ fase, atraso }, setPassada] = useState<{ fase: FaseDoGrifo | null; atraso: number }>(() => {
    if (!alta) return { fase: null, atraso: 0 };
    if (corpoQueAbre?.current) passadas.chegouEscondida(chave, performance.now());
    const p = passadas.aoAparecer(chave, performance.now());
    return { fase: p.anima ? 'passando' : 'parado', atraso: p.atrasoMs };
  });
  const antes = useRef(alta);
  useEffect(() => {
    if (antes.current === alta) return;
    antes.current = alta;
    if (alta) setPassada({ fase: 'passando', atraso: passadas.aoLigar(chave, performance.now()).atrasoMs });
    else setPassada({ fase: semMovimento() ? null : 'apagando', atraso: 0 });
  }, [alta, chave]);
  const enviar = async (com: boolean, desfazendo: boolean) => {
    const antes = alta;
    mudadas.set(chave, { valor: com, base: daTela });
    avisar();
    try {
      const r = await mudarPrioridade(alvo, com);
      window.dispatchEvent(new Event(PRIORIDADE_MUDOU));
      const frase = (
        <>
          {com ? 'Com prioridade' : 'Sem prioridade'}: <b>{nome}</b>
          {r.aviso ? <span className="grifo-aviso"> · {r.aviso}</span> : null}
        </>
      );
      if (desfazendo) setCaixinha(r.aviso ? { id: Date.now(), texto: frase, com: antes } : null);
      else setCaixinha({ id: Date.now(), texto: frase, com: antes });
    } catch (e) {
      mudadas.set(chave, { valor: antes, base: daTela });
      avisar();
      setCaixinha({ id: Date.now(), texto: <>Não mudou a prioridade de <b className={ehClaquete ? 'mono' : undefined}>{nome}</b>: {e instanceof Error ? e.message : 'o servidor não respondeu.'}</>, com: antes });
    }
  };
  const escolher = (com: boolean) => {
    if (com === alta) return;
    void enviar(com, false);
  };
  const desfazivel: Desfazivel | null = caixinha && {
    id: caixinha.id,
    texto: caixinha.texto,
    desfazer: () => void enviar(caixinha.com, true),
    fechar: () => setCaixinha(null),
  };

  const opcoes: ItemDoMenu[] = [
    // a opção da prioridade grifada no próprio menu, com o mesmo marca-texto
    { nome: COM_PRIORIDADE, texto: <MarcaTexto traco={traco}>{COM_PRIORIDADE}</MarcaTexto>, icone: 'sirene', fazer: () => escolher(true), marcado: alta },
    { nome: SEM_PRIORIDADE, icone: 'borracha', fazer: () => escolher(false), marcado: !alta },
    ...itens,
  ];
  const texto =
    fase !== null ? (
      <MarcaTexto traco={traco} className={fase} style={fase === 'passando' && atraso ? ({ '--atraso': `${atraso}ms` } as CSSProperties) : undefined} onAnimationEnd={() => fase === 'apagando' && setPassada((x) => (x.fase === 'apagando' ? { fase: null, atraso: 0 } : x))}>
        {children}
      </MarcaTexto>
    ) : (
      children
    );
  if (!podeMudar)
    return (
      <span className="grifo-prioridade" data-prioridade={alta ? 'com' : 'sem'} data-passada={fase ?? undefined}>
        {texto}
        {depois}
        {etiqueta}
      </span>
    );
  return (
    <>
      <span
        className="grifo-prioridade pode-mudar"
        // #502: segurar o dedo aqui abre o menu da prioridade, não a Dica
        data-segurar=""
        data-prioridade={alta ? 'com' : 'sem'} data-passada={fase ?? undefined}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          // o segurar já abriu (no Android, o sistema também manda o clique direito)
          if (dedo.current?.abriu) return;
          setMenu({ x: e.clientX, y: e.clientY });
        }}
        onPointerDown={(e) => {
          if (e.pointerType !== 'touch') return;
          clearTimeout(dedo.current?.segurar);
          const d = { x: e.clientX, y: e.clientY, t: e.timeStamp, afastou: 0, abriu: false } as NonNullable<typeof dedo.current>;
          d.segurar = setTimeout(() => {
            if (dedo.current !== d || gestoNaLista(SEGURAR_MS, d.afastou) !== 'segurar') return;
            d.abriu = true;
            setMenu({ x: d.x, y: d.y });
          }, SEGURAR_MS);
          dedo.current = d;
        }}
        onPointerMove={(e) => {
          const d = dedo.current;
          if (!d || e.pointerType !== 'touch') return;
          d.afastou = Math.max(d.afastou, Math.hypot(e.clientX - d.x, e.clientY - d.y));
          if (gestoNaLista(e.timeStamp - d.t, d.afastou) === 'arrasto') clearTimeout(d.segurar);
        }}
        onPointerUp={() => clearTimeout(dedo.current?.segurar)}
        onPointerCancel={() => clearTimeout(dedo.current?.segurar)}
        onClickCapture={(e) => {
          // o toque que abriu o menu não abre o card nem o campo do apelido
          if (!dedo.current?.abriu) return;
          e.preventDefault();
          e.stopPropagation();
          dedo.current = null;
        }}
      >
        {texto}
        {depois}
        {etiqueta}
      </span>
      {/* o menu e a caixinha vão para o corpo da página, mas no React continuam dentro do título: o clique neles não
          sobe para o botão onde a peça está (abrir o card, o campo do apelido) */}
      {(menu || caixinha || usou.current) && createPortal(
        <div className="grifo-prioridade-fora" onClick={parar} onContextMenu={parar} onPointerDown={parar} onPointerUp={parar} onMouseDown={parar} onMouseUp={parar} onKeyDown={parar}>
          {menu && <MenuDeContexto x={menu.x} y={menu.y} rotulo={`A prioridade de ${nome}`} itens={opcoes} fechar={fecharMenu} />}
          <CaixinhaDoDesfazer caixinha={desfazivel} />
        </div>,
        document.body,
      )}
    </>
  );
}
