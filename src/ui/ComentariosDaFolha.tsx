import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Editor } from '@tiptap/react';
import { TextSelection } from '@tiptap/pm/state';
import { apagarMensagem, comentar, decidirSugestao, editarMensagem, lerComentarios, marcarVisto, ouvirComentarios, refazerAncoras, resolverComentario, responder, type ComentariosLidos } from '../dados/comentarios';
import { aplicarSugestao } from '../editor/sugestoes';
import { textoCorrido } from '../editor/comentarios';
import { ancorasGuardadas, ancorasRefeitas, ancoraDaSelecao, ancoraDoTrechoDoCursor, ativarComentario, definirAncoras, definirFechados, faixasDosComentarios, numerosDosComentarios } from '../editor/comentarios';
import { acharAncora, fiosDosComentarios, podeResolver, type Ancora, type Comentario, type Fio, type Quem } from '../modelo/comentarios';
import type { Pessoa } from '../modelo/tipos';
import { CaixinhaDoDesfazer, type Desfazivel } from './desfazer';
import { Icone } from './icones';
import { TELA_DE_CELULAR } from './util';
import { useMedia } from './useMedia';
import { CaixaDeComentario, MensagemDoFio } from './FioDoComentario';
import './areas.css';
import './comentarios.css';

/* Os comentários da folha de escrita (#192): os balões na margem direita, cada um à altura do trecho comentado, com o
   fio (autor, papel e hora de cada um), o responder e o resolver (com a CaixinhaDoDesfazer). Comentar é selecionar um
   trecho e apertar Comentar ou Ctrl+Alt+M: toda pessoa que lê o roteiro comenta, também quem só lê o texto, porque o
   comentário fica fora do documento (no servidor) e o trecho é achado pela âncora por citação. Chegam ao vivo pelo
   aviso da fila. Os que citam a pessoa (ou que chegaram no roteiro dela) levam a bolinha de aviso até ela mexer neles; ao
   abrir o roteiro, o aviso some da lista e do topo. Na tela estreita, só o balão aberto aparece, por cima da folha; no
   celular, ele é uma folha de baixo. */

/** O id do comentário que está sendo escrito (ainda sem id do servidor). */
const NOVO = 'novo';
/** Quanto a folha espera, depois da última tecla, para guardar as âncoras refeitas. */
const ANCORAS_MS = 1500;

/** Os comentários que a pessoa fechou neste roteiro, neste navegador (19/12/2026): o id e quantas mensagens o fio tinha
    ao fechar. A resposta que chega depois traz o balão de volta. */
const chaveDosFechados = (id: string) => `promeiro.comentarios.fechados.${id}`;
function lerFechados(id: string): Record<string, number> {
  try {
    const x = JSON.parse(localStorage.getItem(chaveDosFechados(id)) ?? '{}');
    return x && typeof x === 'object' ? x : {};
  } catch {
    return {};
  }
}
const mensagensDoFio = (f: Fio) => 1 + f.respostas.length;

interface Props {
  id: string;
  editor: Editor | null;
  eu?: Pessoa;
  avisar: (texto: string) => void;
  /** cresce a cada pedido de comentar (o botão Comentar da barra) */
  pedido: number;
  /** quantos comentários abertos há (para a barra) */
  contar?: (n: number) => void;
  /** quantas sugestões da revisão (#196) esperam a decisão (para o Enviar) */
  contarSugestoes?: (n: number) => void;
  /** quem escreve guarda as âncoras refeitas quando o texto muda; o envio lido pela Pauta (#197) não é o texto vivo */
  guardarAncoras?: boolean;
}

/** P22 (teste de uso, 19/12/2026): o workspace da folha (a Dock põe o atributo na raiz da página). */
function useWorkspace(): string {
  const ler = () => (typeof document !== 'undefined' ? (document.documentElement.dataset.prWorkspace ?? '') : '');
  const [na, setNa] = useState(ler);
  useEffect(() => {
    const o = new MutationObserver(() => setNa(ler()));
    o.observe(document.documentElement, { attributes: true, attributeFilter: ['data-pr-workspace'] });
    setNa(ler());
    return () => o.disconnect();
  }, []);
  return na;
}
/** As linhas (na tela) de um pedaço do texto: onde o trecho comentado está (P22). */
function linhasDaFaixa(editor: Editor, de: number, ate: number): DOMRect[] {
  const a = editor.view.domAtPos(de);
  const b = editor.view.domAtPos(ate);
  const r = document.createRange();
  r.setStart(a.node, a.offset);
  r.setEnd(b.node, b.offset);
  return [...r.getClientRects()].filter((x) => x.width > 0 && x.height > 0);
}
/** A largura do cartão resumido da Revisão (P22). */
const LARGURA_DO_RESUMO = 240;

export function ComentariosDaFolha({ id, editor, eu, avisar, pedido, contar, contarSugestoes, guardarAncoras = true }: Props) {
  const [lidos, setLidos] = useState<ComentariosLidos | null>(null);
  const [novo, setNovo] = useState<{ ancora: Ancora } | null>(null);
  const [ativo, setAtivo] = useState<string | null>(null);
  // 19/12/2026: fechar um comentário (o × ou o Esc) tira o balão dele da página; o trecho fica com a bolinha amarela,
  // e o clique nele abre o balão no mesmo lugar
  const [fechados, setFechados] = useState<Record<string, number>>(() => lerFechados(id));
  useEffect(() => setFechados(lerFechados(id)), [id]);
  // os balões com aviso em que a pessoa já mexeu aqui: a bolinha some
  const [mexidos, setMexidos] = useState<Set<string>>(() => new Set());
  const [caixinha, setCaixinha] = useState<Desfazivel | null>(null);
  const [, redesenhar] = useState(0);
  // no celular, o balão aberto é a folha de baixo: vai para o corpo da página, fora da folha que anima (o transform dela
  // prenderia o position: fixed)
  const celular = useMedia(TELA_DE_CELULAR);
  // P22: na Revisão, todos os comentários ficam à vista na margem, resumidos à primeira linha; o clique abre o inteiro
  const workspace = useWorkspace();
  const naRevisao = workspace === 'revisao' && !celular;
  const avisarRef = useRef(avisar);
  avisarRef.current = avisar;

  // ler, e de novo a cada aviso ao vivo deste roteiro (e quando a conexão volta)
  const ler = useCallback(() => {
    void lerComentarios(id).then(setLidos, () => {});
  }, [id]);
  useEffect(() => {
    ler();
    return ouvirComentarios((a) => {
      if (a.tipo === 'reconectou' || (a.tipo === 'comentarios' && a.id === id)) ler();
    });
  }, [id, ler]);
  // a pessoa está vendo o roteiro: os avisos dela nele somem da lista e do topo (no roteiro, a bolinha fica até ela mexer)
  const novos = lidos?.novos ?? {};
  const chaveDosNovos = Object.keys(novos).sort().join(',');
  useEffect(() => {
    if (chaveDosNovos) void marcarVisto(id).catch(() => {});
  }, [id, chaveDosNovos]);
  // a hora de cada comentário anda sozinha
  useEffect(() => {
    const t = setInterval(() => redesenhar((n) => n + 1), 60_000);
    return () => clearInterval(t);
  }, []);

  const fios = useMemo(() => fiosDosComentarios(lidos?.comentarios ?? []).filter((f) => !f.resolvido && f.ancora), [lidos]);
  // as sugestões da revisão (#196) moram junto (os mesmos balões, a mesma âncora e o mesmo aviso), mas contam à parte
  const nSugestoes = fios.filter((f) => f.sugestao).length;
  // os fechados: sem o balão enquanto nenhuma mensagem nova chegar no fio (e fora o aberto agora)
  const escondidos = useMemo(() => new Set(fios.filter((f) => f.id in fechados && fechados[f.id] >= mensagensDoFio(f)).map((f) => f.id)), [fios, fechados]);
  const chaveDosEscondidos = [...escondidos].sort().join(',');
  useEffect(() => {
    if (editor && !editor.isDestroyed) definirFechados(editor.view, chaveDosEscondidos ? chaveDosEscondidos.split(',') : []);
  }, [editor, chaveDosEscondidos]);
  /** Fecha o balão aberto e o tira da página (a bolinha amarela fica no trecho). */
  const fecharOBalao = (c: string | null) => {
    setAtivo(null);
    const f = c ? fios.find((x) => x.id === c) : null;
    if (!f) return;
    const n = { ...fechados, [f.id]: mensagensDoFio(f) };
    setFechados(n);
    try {
      // só os que ainda estão abertos no roteiro (o resolvido sai)
      localStorage.setItem(chaveDosFechados(id), JSON.stringify(Object.fromEntries(Object.entries(n).filter(([k]) => fios.some((x) => x.id === k)))));
    } catch {
      /* sem o armazenamento do navegador, fica só nesta visita */
    }
  };
  // o Esc fecha pelo mesmo caminho, com os fios de agora
  const fecharAgora = useRef(fecharOBalao);
  fecharAgora.current = fecharOBalao;
  useEffect(() => contar?.(fios.length - nSugestoes), [fios.length, nSugestoes, contar]);
  useEffect(() => contarSugestoes?.(nSugestoes), [nSugestoes, contarSugestoes]);

  // as âncoras no texto: as dos abertos e a do que está sendo escrito
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    definirAncoras(editor.view, [...fios.map((f) => ({ id: f.id, ancora: f.ancora!, ...(f.sugestao ? { sugerido: f.sugestao.texto } : {}) })), ...(novo ? [{ id: NOVO, ancora: novo.ancora }] : [])]);
  }, [editor, fios, novo]);
  useEffect(() => {
    if (editor && !editor.isDestroyed) ativarComentario(editor.view, novo ? NOVO : ativo);
  }, [editor, ativo, novo]);

  // a cada mudança do texto os balões acompanham o trecho; quem escreve guarda as âncoras refeitas
  const escreve = !!lidos?.escreve;
  useEffect(() => {
    if (!editor) return;
    let prazo: ReturnType<typeof setTimeout> | undefined;
    const mudou = () => redesenhar((n) => n + 1);
    const guardar = () => {
      clearTimeout(prazo);
      if (!escreve || !guardarAncoras) return;
      prazo = setTimeout(() => {
        if (editor.isDestroyed) return;
        const refeitas = ancorasRefeitas(editor.state);
        delete refeitas[NOVO];
        const ids = Object.keys(refeitas);
        if (ids.length)
          void refazerAncoras(id, refeitas).then(
            () => !editor.isDestroyed && ancorasGuardadas(editor.view, ids),
            () => {},
          );
      }, ANCORAS_MS);
    };
    editor.on('transaction', mudou);
    editor.on('update', guardar);
    window.addEventListener('resize', mudou);
    // a folha também muda de largura sem a janela mudar (a lista das artes que recolhe): a quebra das linhas muda junto
    const ro = typeof ResizeObserver === 'function' && !editor.isDestroyed ? new ResizeObserver(mudou) : null;
    ro?.observe(editor.view.dom);
    return () => {
      ro?.disconnect();
      clearTimeout(prazo);
      editor.off('transaction', mudou);
      editor.off('update', guardar);
      window.removeEventListener('resize', mudou);
    };
  }, [editor, escreve, guardarAncoras, id]);

  // o clique no trecho grifado abre o balão dele
  useEffect(() => {
    const dom = editor && !editor.isDestroyed ? editor.view.dom : null;
    if (!dom) return;
    const clique = (e: MouseEvent) => {
      const alvo = (e.target as HTMLElement).closest?.('[data-comentario]');
      const c = alvo?.getAttribute('data-comentario');
      if (c && c !== NOVO) abrir(c);
    };
    // 19/12/2026 (a análise de UI): pelo teclado também; as setas (e o Home, o End, o Page) que levam o cursor para dentro
    // do trecho grifado abrem o balão dele. Digitar não abre: o balão não aparece no meio da escrita
    const NAVEGA = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown']);
    const tecla = (e: KeyboardEvent) => {
      if (!NAVEGA.has(e.key) || !editor || editor.isDestroyed || !editor.state.selection.empty) return;
      const { node } = editor.view.domAtPos(editor.state.selection.from);
      const el = node instanceof Element ? node : node.parentElement;
      const c = el?.closest?.('[data-comentario]')?.getAttribute('data-comentario');
      if (c && c !== NOVO && c !== ativo) abrir(c);
    };
    dom.addEventListener('click', clique);
    dom.addEventListener('keyup', tecla);
    return () => {
      dom.removeEventListener('click', clique);
      dom.removeEventListener('keyup', tecla);
    };
  });

  const abrir = (c: string | null) => {
    setAtivo(c);
    if (c) setMexidos((m) => (m.has(c) ? m : new Set(m).add(c)));
  };

  // comentar: o botão da barra e o Ctrl+Alt+M
  const comecar = useCallback(() => {
    if (!editor || editor.isDestroyed) return;
    // P32 (teste de uso, 19/12/2026): sem seleção, o trecho inteiro do cursor (no vazio, o de cima com texto)
    const s = ancoraDaSelecao(editor.view) ?? ancoraDoTrechoDoCursor(editor.view);
    if (!s) return avisarRef.current('Escreva algum texto para comentar.');
    setAtivo(null);
    setNovo({ ancora: s.ancora });
  }, [editor]);
  // P20: no modo comentar da Dock, o clique em cima de um trecho (ou no branco perto dele) comenta o trecho inteiro;
  // o comentário fica preso ao texto dele e anda junto quando o texto muda
  useEffect(() => {
    const pedido = (e: Event) => {
      const pos = (e as CustomEvent<{ pos: number }>).detail?.pos;
      if (!editor || editor.isDestroyed || typeof pos !== 'number') return;
      editor.view.dispatch(editor.state.tr.setSelection(TextSelection.near(editor.state.doc.resolve(Math.min(pos, editor.state.doc.content.size)))));
      comecar();
    };
    addEventListener('pr-comentar-trecho', pedido);
    return () => removeEventListener('pr-comentar-trecho', pedido);
  }, [editor, comecar]);
  const ultimoPedido = useRef(pedido);
  useEffect(() => {
    if (pedido === ultimoPedido.current) return;
    ultimoPedido.current = pedido;
    comecar();
  }, [pedido, comecar]);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.altKey && e.code === 'KeyM') {
        e.preventDefault();
        comecar();
      }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [comecar]);
  // o Esc fecha o balão aberto
  useEffect(() => {
    if (!ativo) return;
    // e devolve o foco ao texto, quando ele estava no balão (19/12/2026)
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const noBalao = !!(document.activeElement as HTMLElement | null)?.closest?.('.balao-comentario');
      fecharAgora.current(ativo);
      if (noBalao && editor && !editor.isDestroyed) editor.view.focus();
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [ativo]);

  // P23 (teste de uso, 19/12/2026): trocar de workspace fecha o balão aberto (antes, ele atravessava a troca)
  const workspaceAntes = useRef(workspace);
  useEffect(() => {
    if (workspaceAntes.current === workspace) return;
    workspaceAntes.current = workspace;
    setAtivo(null);
  }, [workspace]);
  // P23: o clique fora do balão aberto (no texto, na Dock, nas listas) o fecha; o comentário que está sendo escrito
  // fica, para não perder o que já foi digitado
  useEffect(() => {
    if (!ativo) return;
    const fora = (e: PointerEvent) => {
      const alvo = e.target as Element | null;
      if (!alvo?.closest || alvo.closest('.balao-comentario, [data-comentario], [role="menu"], [role="listbox"], [role="dialog"], .desfazer')) return;
      setAtivo(null);
    };
    document.addEventListener('pointerdown', fora, true);
    return () => document.removeEventListener('pointerdown', fora, true);
  }, [ativo]);

  const juntar = (c: Comentario) =>
    setLidos((l) =>
      l
        ? {
            ...l,
            comentarios: [...l.comentarios.filter((x) => x.id !== c.id), c],
          }
        : l,
    );
  // P5 (teste de uso, 19/12/2026): o balão novo que sai (enviado ou cancelado) devolve o cursor ao texto, onde estava;
  // antes, o foco caía no corpo da página e a próxima tecla não ia a lugar nenhum
  const voltarAoTexto = () =>
    requestAnimationFrame(() => {
      if (editor && !editor.isDestroyed && (!document.activeElement || document.activeElement === document.body)) editor.commands.focus();
    });
  const enviarNovo = async (texto: string) => {
    if (!novo) return;
    const c = await comentar(id, texto, novo.ancora);
    juntar(c);
    setNovo(null);
    abrir(c.id);
    voltarAoTexto();
  };
  const enviarResposta = async (fio: string, texto: string) => juntar(await responder(id, fio, texto));
  // P7 (teste de uso, 19/12/2026): quem escreveu corrige e apaga a própria mensagem (o apagar com o desfazer)
  const editarUma = async (c: Comentario, texto: string) => juntar(await editarMensagem(id, c.id, texto));
  const apagarUma = (c: Comentario) => {
    void apagarMensagem(id, c.id).then(
      () => {
        ler();
        setCaixinha({
          id: Date.now(),
          texto: 'Mensagem apagada.',
          desfazer: () => {
            setCaixinha((x) => x && { ...x, ocupado: true });
            apagarMensagem(id, c.id, true).then(
              () => {
                ler();
                setCaixinha(null);
              },
              (e: Error) => {
                setCaixinha((x) => x && { ...x, ocupado: false });
                avisarRef.current(e.message || 'Não consegui desfazer.');
              },
            );
          },
          fechar: () => setCaixinha(null),
        });
      },
      (e: Error) => avisarRef.current(e.message || 'Não consegui apagar a mensagem.'),
    );
  };
  const item = (c: Comentario, novoParaMim: boolean | undefined, aberto: boolean) => (
    <MensagemDoFio key={c.id} c={c} pessoas={lidos?.pessoas ?? []} novo={novoParaMim} eu={eu?.email} pode={aberto} editar={(t) => editarUma(c, t)} apagar={() => apagarUma(c)} avisar={avisar} />
  );
  const resolver = (f: Fio) => {
    void resolverComentario(id, f.id).then(
      (c) => {
        juntar(c);
        setAtivo(null);
        const vez = Date.now();
        setCaixinha({
          id: vez,
          texto: 'Comentário resolvido.',
          desfazer: () => {
            setCaixinha((x) => x && { ...x, ocupado: true });
            resolverComentario(id, f.id, true).then(
              (r) => {
                juntar(r);
                setCaixinha(null);
                abrir(r.id);
              },
              (e: Error) => {
                setCaixinha((x) => x && { ...x, ocupado: false });
                avisarRef.current(e.message || 'Não consegui desfazer.');
              },
            );
          },
          fechar: () => setCaixinha(null),
        });
      },
      (e: Error) => avisarRef.current(e.message || 'Não consegui resolver o comentário.'),
    );
  };

  /* A sugestão da revisão (#196): aceitar troca o trecho pelo sugerido no texto (só o meio que muda, com as marcas), e
     o próximo Enviar já leva o certo; recusar deixa como está. As duas com o desfazer. */
  const decidir = (f: Fio, acao: 'aceitar' | 'recusar') => {
    if (!editor || editor.isDestroyed || !f.sugestao || !f.ancora) return;
    const sugerido = f.sugestao.texto;
    const ancora = f.ancora;
    if (acao === 'aceitar' && !acharAncora(textoCorrido(editor.state.doc).texto, ancora)) return avisarRef.current('O trecho dessa sugestão saiu do texto: dá para recusar.');
    void decidirSugestao(id, f.id, acao).then(
      (c) => {
        let feita: Ancora | null = null;
        let original = '';
        if (acao === 'aceitar' && !editor.isDestroyed) {
          const { texto } = textoCorrido(editor.state.doc);
          const a = acharAncora(texto, ancora);
          original = a ? texto.slice(a.de, a.ate) : ancora.trecho;
          feita = aplicarSugestao(editor.view, ancora, sugerido);
        }
        juntar(c);
        setAtivo(null);
        setCaixinha({
          id: Date.now(),
          texto: acao === 'aceitar' ? 'Sugestão aceita: o texto mudou.' : 'Sugestão recusada.',
          desfazer: () => {
            setCaixinha((x) => x && { ...x, ocupado: true });
            resolverComentario(id, f.id, true).then(
              (r) => {
                // a aceita volta: o texto sugerido sai e o de antes volta ao lugar
                if (feita && !editor.isDestroyed) aplicarSugestao(editor.view, feita, original);
                juntar(r);
                setCaixinha(null);
                abrir(r.id);
              },
              (e: Error) => {
                setCaixinha((x) => x && { ...x, ocupado: false });
                avisarRef.current(e.message || 'Não consegui desfazer.');
              },
            );
          },
          fechar: () => setCaixinha(null),
        });
      },
      (e: Error) => {
        avisarRef.current(e.message || 'Não consegui decidir a sugestão.');
        ler();
      },
    );
  };

  // onde cada balão fica: à altura do trecho; empilhados sem se cobrir, com o aberto no lugar dele
  const coluna = useRef<HTMLElement>(null);
  const baloes = useRef(new Map<string, HTMLElement>());
  const [tops, setTops] = useState<Record<string, number>>({});
  // os balões que já estão no lugar: só eles deslizam quando o lugar muda (o que chega aparece direto no lugar dele)
  const postos = useRef(new Set<string>());
  useEffect(() => {
    postos.current = new Set(Object.keys(tops));
  });
  const faixas = editor && !editor.isDestroyed ? faixasDosComentarios(editor.state) : new Map();
  const comTrecho = [...fios.filter((f) => faixas.has(f.id)).map((f) => f.id), ...(novo && faixas.has(NOVO) ? [NOVO] : [])];
  // o preso num ponto da folha (o pino, do app de mesa): não tem trecho no texto, mas também não saiu dele
  const presos = fios.filter((f) => !!f.ancora?.pino);
  const semTrecho = fios.filter((f) => !faixas.has(f.id) && !f.ancora?.pino);
  const aberto = novo ? NOVO : ativo;
  useLayoutEffect(() => {
    const col = coluna.current;
    if (!editor || editor.isDestroyed || !col) return;
    const topo = col.getBoundingClientRect().top;
    const desejado = (c: string) => {
      const f = faixas.get(c);
      try {
        return f ? editor.view.coordsAtPos(f.de).top - topo : 0;
      } catch {
        return 0;
      }
    };
    const ordem = comTrecho
      .map((c) => ({
        c,
        d: desejado(c),
        h: baloes.current.get(c)?.offsetHeight ?? 0,
      }))
      .sort((a, b) => a.d - b.d);
    const novosTops: Record<string, number> = {};
    if (naRevisao) {
      // P22: cada um à altura do trecho, encostado na direita da folha; se cobriria o próprio trecho, desce para
      // baixo da última linha dele; e um não cobre o outro (o de baixo desce)
      const direita = col.getBoundingClientRect().right;
      let fundo = -Infinity;
      for (const o of ordem) {
        const f = faixas.get(o.c);
        const largo = o.c === aberto ? Math.min(360, col.clientWidth) : LARGURA_DO_RESUMO;
        let top = o.d;
        try {
          if (f) {
            const linhas = linhasDaFaixa(editor, f.de, f.ate);
            if (linhas.some((r) => r.right > direita - largo - 8)) top = Math.max(top, Math.max(...linhas.map((r) => r.bottom)) - topo + 6);
          }
        } catch {
          // a posição saiu do texto: fica a altura do começo
        }
        top = Math.max(top, fundo + 6);
        novosTops[o.c] = top;
        fundo = top + (o.h || 44);
      }
    }
    // só o aberto, logo abaixo da última linha do trecho (19/12/2026, Jean: o balão pode cobrir o texto, mas nunca o
    // trecho que ele comenta)
    const a = naRevisao ? undefined : ordem.find((o) => o.c === aberto);
    if (a) {
      const f = faixas.get(a.c);
      let embaixo = a.d + 30;
      try {
        if (f) embaixo = Math.max(embaixo, editor.view.coordsAtPos(f.ate).bottom - topo + 8);
      } catch {
        // a posição saiu do texto: fica a de baixo da primeira linha
      }
      novosTops[a.c] = embaixo;
    }
    const igual = Object.keys(novosTops).length === Object.keys(tops).length && Object.entries(novosTops).every(([c, t]) => Math.abs((tops[c] ?? -1e9) - t) < 0.5);
    if (!igual) setTops(novosTops);
  });
  // P23 (teste de uso, 19/12/2026): o balão que abre fora da vista (o Ctrl+Alt+M no pé da tela) rola até ficar à vista
  const rolado = useRef<string | null>(null);
  useEffect(() => {
    if (!aberto || celular) {
      rolado.current = null;
      return;
    }
    if (rolado.current === aberto || tops[aberto] === undefined) return;
    rolado.current = aberto;
    const el = baloes.current.get(aberto);
    requestAnimationFrame(() => el?.isConnected && el.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
  }, [aberto, tops, celular]);

  const pessoas = lidos?.pessoas ?? [];
  const quem = (c: string) => (c === NOVO ? null : (fios.find((f) => f.id === c) ?? null));
  // 19/12/2026: todo comentário é numerado, na ordem do texto (o número vai no balão e na bolinha do fechado)
  const numeros = editor && !editor.isDestroyed ? numerosDosComentarios(editor.state) : new Map<string, number>();
  const mostrar = naRevisao ? comTrecho : comTrecho.filter((c) => c === aberto);

  const colunaDosBaloes = (
    <aside ref={coluna} className="comentarios-da-folha estreita" aria-label="Comentários">
      {mostrar.map((c) => {
        const f = quem(c);
        const ref = (el: HTMLElement | null) => {
          if (el) baloes.current.set(c, el);
          else baloes.current.delete(c);
        };
        // até saber onde fica, transparente (não escondido: a caixa do comentário novo já recebe o foco)
        const estilo = {
          top: `${tops[c] ?? 0}px`,
          ...(tops[c] === undefined ? { opacity: 0 } : postos.current.has(c) ? {} : { transition: 'none' }),
        };
        if (!f)
          return (
            <article key={c} ref={ref} className="balao-comentario ativo escrevendo" style={estilo} aria-label="Comentário novo">
              <p className="balao-trecho">“{novo!.ancora.trecho}”</p>
              <CaixaDeComentario pessoas={pessoas} rotulo="Comentar" dica="Comente… use @ para chamar alguém" foco enviar={enviarNovo} cancelar={() => (setNovo(null), voltarAoTexto())} avisar={avisar} />
            </article>
          );
        return (
          <BalaoDoFio
            key={c}
            ref={ref}
            fio={f}
            numero={numeros.get(c)}
            estilo={estilo}
            aberto={aberto === c}
            novo={!!novos[c] && !mexidos.has(c)}
            pessoas={pessoas}
            resolve={podeResolver({
              autorDoComentario: f.autor.email === eu?.email,
              escreve,
            })}
            abrir={() => abrir(c)}
            fechar={() => fecharOBalao(c)}
            responder={(t) => enviarResposta(c, t)}
            resolver={() => resolver(f)}
            decide={escreve && guardarAncoras}
            decidir={(acao) => decidir(f, acao)}
            avisar={avisar}
            item={item}
            resumo={naRevisao && aberto !== c}
          />
        );
      })}
    </aside>
  );
  return (
    <>
      {celular && typeof document !== 'undefined' ? createPortal(colunaDosBaloes, document.body) : colunaDosBaloes}
      {presos.length > 0 && (
        <section className="comentarios-sem-trecho comentarios-presos" aria-label="Comentários presos num ponto da folha">
          <h3>Presos num ponto da folha</h3>
          {presos.map((f) => (
            <BalaoDoFio
              key={f.id}
              fio={f}
              aberto={ativo === f.id}
              novo={!!novos[f.id] && !mexidos.has(f.id)}
              pessoas={pessoas}
              resolve={podeResolver({
                autorDoComentario: f.autor.email === eu?.email,
                escreve,
              })}
              abrir={() => abrir(f.id)}
              fechar={() => setAtivo(null)}
              responder={(t) => enviarResposta(f.id, t)}
              resolver={() => resolver(f)}
              decide={false}
              decidir={(acao) => decidir(f, acao)}
              avisar={avisar}
              item={item}
            />
          ))}
        </section>
      )}
      {semTrecho.length > 0 && (
        <section className="comentarios-sem-trecho" aria-label="Comentários cujo trecho saiu do texto">
          <h3>O trecho destes comentários saiu do texto</h3>
          {semTrecho.map((f) => (
            <BalaoDoFio
              key={f.id}
              fio={f}
              aberto={ativo === f.id}
              novo={!!novos[f.id] && !mexidos.has(f.id)}
              pessoas={pessoas}
              resolve={podeResolver({
                autorDoComentario: f.autor.email === eu?.email,
                escreve,
              })}
              abrir={() => abrir(f.id)}
              fechar={() => setAtivo(null)}
              responder={(t) => enviarResposta(f.id, t)}
              resolver={() => resolver(f)}
              decide={escreve && guardarAncoras}
              decidir={(acao) => decidir(f, acao)}
              semTrecho
              avisar={avisar}
              citacao
              item={item}
            />
          ))}
        </section>
      )}
      <CaixinhaDoDesfazer caixinha={caixinha} />
    </>
  );
}

interface PropsDoBalao {
  fio: Fio;
  /** o número do comentário na folha (a ordem no texto); sem ele, sem a marca */
  numero?: number;
  estilo?: React.CSSProperties;
  aberto: boolean;
  novo: boolean;
  pessoas: Quem[];
  resolve: boolean;
  abrir: () => void;
  fechar: () => void;
  responder: (texto: string) => Promise<void>;
  resolver: () => void;
  avisar: (t: string) => void;
  /** o trecho entre aspas no topo (o comentário cujo trecho saiu do texto) */
  citacao?: boolean;
  /** a sugestão da revisão (#196): quem escreve aceita ou recusa; sem o trecho no texto, só recusa */
  decide?: boolean;
  decidir?: (acao: 'aceitar' | 'recusar') => void;
  semTrecho?: boolean;
  ref?: React.Ref<HTMLElement>;
  /** P22: na Revisão, o fechado é o cartão resumido (o número, quem e a primeira linha); o clique abre o inteiro */
  resumo?: boolean;
  /** cada mensagem do fio (P7: a da pessoa se corrige e se apaga quando o balão está aberto) */
  item: (c: Comentario, novo: boolean | undefined, aberto: boolean) => React.ReactNode;
}

/** O balão de um fio: o comentário e as respostas; aberto, o responder e o resolver. */
function BalaoDoFio({ fio, numero, estilo, aberto, novo, pessoas, resolve, abrir, fechar, responder, resolver, avisar, citacao, decide, decidir, semTrecho, ref, item, resumo }: PropsDoBalao) {
  const n = fio.respostas.length;
  const sugestao = !!fio.sugestao;
  return (
    <article
      ref={ref}
      className={`balao-comentario${sugestao ? ' balao-sugestao' : ''}${aberto ? ' ativo' : ''}${novo ? ' novo' : ''}${resumo ? ' resumo' : ''}`}
      style={estilo}
      data-fio={fio.id}
      aria-label={`${sugestao ? 'Sugestão' : 'Comentário'} de ${fio.autor.nome}`}
      onClick={() => !aberto && abrir()}
    >
      {/* 19/12/2026: fechado, o número é o botão de abrir (o teclado alcança o comentário) */}
      {numero !== undefined &&
        (aberto ? (
          <span className="comentario-numero" aria-label={`Comentário ${numero}`}>
            {numero}
          </span>
        ) : (
          <button type="button" className="comentario-numero" aria-label={`Abrir o comentário ${numero}`} onClick={(e) => (e.stopPropagation(), abrir())}>
            {numero}
          </button>
        ))}
      {aberto && (
        <button type="button" className="balao-fechar" aria-label="Fechar o comentário" onClick={(e) => (e.stopPropagation(), fechar())}>
          <Icone nome="fechar" tam={13} traco={2} />
        </button>
      )}
      {citacao && fio.ancora && !sugestao && <p className="balao-trecho">“{fio.ancora.trecho}”</p>}
      {item(fio, novo, aberto)}
      {resumo ? (
        n > 0 && <p className="balao-resumo-respostas">{n === 1 ? '1 resposta' : `${n} respostas`}</p>
      ) : aberto || n <= 1 ? (
        fio.respostas.map((r) => item(r, undefined, aberto))
      ) : (
        <button type="button" className="botao-texto balao-respostas" onClick={abrir}>
          {n} respostas
        </button>
      )}
      {/* a sugestão: aceitar e recusar à vista, também com o balão fechado, para quem escreve */}
      {sugestao && decide && decidir && (
        <div className="sugestao-decidir" onClick={(e) => e.stopPropagation()}>
          <button type="button" className="botao primario sugestao-aceitar" disabled={semTrecho} title={semTrecho ? 'O trecho saiu do texto' : undefined} onClick={() => decidir('aceitar')}>
            Aceitar
          </button>
          <button type="button" className="botao sugestao-recusar" onClick={() => decidir('recusar')}>
            Recusar
          </button>
        </div>
      )}
      {aberto && (
        <>
          <CaixaDeComentario pessoas={pessoas} rotulo="Responder" dica="Responder…" enviar={responder} avisar={avisar} />
          {resolve && !sugestao && (
            <button type="button" className="botao-texto balao-resolver" onClick={resolver}>
              <i className="anel" aria-hidden="true" /> Resolver
            </button>
          )}
        </>
      )}
    </article>
  );
}
