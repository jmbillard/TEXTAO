import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ouvirComentarios } from '../dados/comentarios';
import { apagarNoCard, comentarNoCard, comServidor, consumirConversa, conversaVista, editarNoCard, idDoAvisoDaConversa, lerConversa, type ConversaLida } from '../dados/conversaDoCard';
import { fiosDosComentarios } from '../modelo/comentarios';
import { novosDesde, podeMexerNoComentario, type ComentarioDoCard } from '../modelo/comentariosDoCard';
import { useLadoDoCardAberto } from './CardAberto';
import { CaixaDeComentario, ItemDoFio } from './ComentariosDaFolha';
import { Icone } from './icones';
import { BotaoDeVoltar } from './pecas';
import { BalaoDaPessoa, Bolinha } from './pecasDoCard';
import { plural, semMovimento } from './util';
import { Vagas } from './vagas';
import './comentarios.css';
import './conversaDoCard.css';
import { CLASSE_DO_MUDOU, CLASSE_FORA_DO_TEXTO, TEXTO_DO_MUDOU, TEXTO_FORA_DO_TEXTO } from '../modelo/arteNoTexto';

/* A conversa do card aberto universal (#246; a alternativa C do protótipo): o balão do cabeçalho (o ícone, o número e
   a etiqueta "N novos") abre o painel de conversa ao lado do card (360 px no computador; no tablet, a metade direita; no
   celular, a tela toda, com o voltar para o card). O fio é o da escrita (ItemDoFio e CaixaDeComentario): responder, a
   bolinha da pessoa com o balão do nome e da foto, a área de quem escreveu e quando, as menções com @. Cada pessoa edita
   ("editado") e apaga o próprio comentário a qualquer momento; o administrador também apaga o dos outros; o apagar tem
   a CaixinhaDoDesfazer do card. Fica só no PROMeiro (nada vai ao Trello).
   Os novos são os dos outros desde a última visita da pessoa ao card (por pessoa e por card). Com novidade, o balão dá
   uma sacudida ao abrir o card e a cada comentário novo que chega, e o painel abre sozinho; com o movimento reduzido, não
   sacode. O aviso do topo (a menção) leva ao card com o painel aberto. */

/** O comentário mais recente da lista (até onde a pessoa viu). */
const ultimoDe = (l: readonly ComentarioDoCard[]) => l.reduce<string | null>((m, c) => (!m || c.criadoEm > m ? c.criadoEm : m), null);

/** A conversa do card: a leitura, os novos, o painel aberto, a sacudida e as ações. */
export function useConversa(producao: string, avisar: (t: string) => void) {
  const [lida, setLida] = useState<ConversaLida | null>(null);
  // a visita de antes de abrir o card (os destacados no painel) e até onde a pessoa já viu (o número do balão)
  const [visitaInicial, setVisitaInicial] = useState<string | null>(null);
  const [vistoAte, setVistoAte] = useState<string | null>(null);
  // o aviso do topo pediu a conversa aberta
  const [aberto, setAberto] = useState(() => consumirConversa(producao));
  const [sacudidas, setSacudidas] = useState(0);
  const abertoAgora = useRef(aberto);
  abertoAgora.current = aberto;
  const primeira = useRef(true);
  const conhecidos = useRef<Set<string>>(new Set());

  const reler = useCallback(async () => {
    const l = await lerConversa(producao);
    setLida(l);
    const deOutros = l.comentarios.filter((c) => c.autor.email.toLowerCase() !== l.eu.toLowerCase());
    if (primeira.current) {
      primeira.current = false;
      setVisitaInicial(l.ultimaVisita);
      setVistoAte(l.ultimaVisita);
      conhecidos.current = new Set(l.comentarios.map((c) => c.id));
      // com novidade: a sacudida ao abrir o card, e o painel abre sozinho
      if (novosDesde(l.comentarios, l.ultimaVisita, l.eu).length) {
        setSacudidas((n) => n + 1);
        setAberto(true);
      }
      return;
    }
    // chegou comentário novo de outra pessoa: com o painel fechado, a sacudida
    const chegou = deOutros.some((c) => !conhecidos.current.has(c.id));
    conhecidos.current = new Set(l.comentarios.map((c) => c.id));
    if (chegou && !abertoAgora.current) setSacudidas((n) => n + 1);
    if (chegou && abertoAgora.current) void conversaVista(producao).then(() => setVistoAte(ultimoDe(l.comentarios)), () => {});
  }, [producao]);

  useEffect(() => {
    if (!comServidor()) return;
    let vivo = true;
    void reler().catch((e: Error) => vivo && avisar(`Não deu para ler a conversa: ${e.message}`));
    const parar = ouvirComentarios((e) => {
      if (e.tipo === 'reconectou' || (e.tipo === 'comentarios' && e.id === idDoAvisoDaConversa(producao))) void reler().catch(() => {});
    });
    return () => {
      vivo = false;
      parar();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [producao, reler]);

  // o painel aberto: a visita fica marcada (e os avisos do topo neste card somem)
  const ultimo = lida ? ultimoDe(lida.comentarios) : null;
  useEffect(() => {
    if (!aberto || !lida) return;
    void conversaVista(producao).then(() => setVistoAte((v) => (ultimo && (!v || ultimo > v) ? ultimo : v)), () => {});
  }, [aberto, !!lida, producao]); // eslint-disable-line react-hooks/exhaustive-deps

  const comentarios = lida?.comentarios ?? [];
  const novos = lida ? novosDesde(comentarios, aberto ? (ultimo ?? vistoAte) : vistoAte, lida.eu) : [];
  const destacados = useMemo(() => new Set(lida ? novosDesde(lida.comentarios, visitaInicial, lida.eu) : []), [lida, visitaInicial]);

  const trocar = (f: (l: ComentarioDoCard[]) => ComentarioDoCard[]) => setLida((l) => l && { ...l, comentarios: f(l.comentarios) });
  return {
    lida,
    comentarios,
    novos: novos.length,
    destacados,
    visitaInicial,
    aberto,
    abrir: () => setAberto(true),
    fechar: () => setAberto(false),
    alternar: () => setAberto((a) => !a),
    sacudidas,
    async comentar(texto: string, fio?: string) {
      const c = await comentarNoCard(producao, texto, fio);
      conhecidos.current.add(c.id);
      trocar((l) => [...l.filter((x) => x.id !== c.id), c]);
    },
    async editar(id: string, texto: string) {
      const c = await editarNoCard(producao, id, texto);
      trocar((l) => l.map((x) => (x.id === id ? c : x)));
    },
    /** Apaga na hora (as respostas saem junto); recusado, volta e diz o motivo. */
    apagar(c: ComentarioDoCard) {
      const antes = comentarios;
      trocar((l) => l.filter((x) => x.id !== c.id && x.fio !== c.id));
      void apagarNoCard(producao, c.id).catch((e: Error) => {
        setLida((l) => l && { ...l, comentarios: antes });
        avisar(`Não apagou o comentário: ${e.message}`);
      });
    },
    /** O desfazer do apagar: volta o comentário (e as respostas, na releitura). */
    voltar(c: ComentarioDoCard) {
      trocar((l) => [...l.filter((x) => x.id !== c.id), c].sort((a, b) => a.criadoEm.localeCompare(b.criadoEm)));
      void apagarNoCard(producao, c.id, true).then(
        () => reler(),
        (e: Error) => avisar(`Não devolveu o comentário: ${e.message}`),
      );
    },
  };
}
export type Conversa = ReturnType<typeof useConversa>;

/** O balão do cabeçalho do card: o ícone e o número; com novidade, a etiqueta "N novos" (não é a bolinha da etapa) e a
    sacudida (uma a cada vez que `sacudidas` cresce; com o movimento reduzido, não sacode). */
export function BotaoDaConversa({ conversa }: { conversa: Conversa }) {
  const botao = useRef<HTMLButtonElement>(null);
  const { comentarios, novos, sacudidas, aberto, alternar } = conversa;
  useLayoutEffect(() => {
    const b = botao.current;
    if (!sacudidas || !b || semMovimento() || typeof b.animate !== 'function') return;
    b.animate(
      [{ transform: 'none' }, { transform: 'rotate(-9deg)' }, { transform: 'rotate(8deg)' }, { transform: 'rotate(-6deg)' }, { transform: 'rotate(4deg)' }, { transform: 'rotate(-2deg)' }, { transform: 'none' }],
      { duration: 620, easing: 'ease-in-out', delay: 260 },
    );
  }, [sacudidas]);
  if (!comServidor()) return null;
  const n = comentarios.length;
  return (
    <button
      ref={botao}
      type="button"
      className={`cu-conversa cu-botao-icone${novos ? ' com-novos' : ''}${aberto ? ' aberta' : ''}`}
      aria-expanded={aberto}
      aria-label={`Conversa: ${plural(n, 'comentário', 'comentários')}${novos ? `, ${plural(novos, 'novo', 'novos')} para você` : ''}`}
      title={aberto ? 'Fechar a conversa' : 'Conversa'}
      data-sacudidas={sacudidas}
      onClick={alternar}
    >
      <Icone nome="comentario" tam={17} traco={1.9} />
      <span className="cu-conversa-n">{n}</span>
      {novos > 0 && <EtiquetaDeNovo texto={plural(novos, 'novo', 'novos')} />}
    </button>
  );
}

/** A bolinha da pessoa no fio, que abre o balão do nome e da foto (o mesmo das pessoas do card). */
function BolinhaDoFio({ c }: { c: ComentarioDoCard }) {
  const [aberto, setAberto] = useState(false);
  const botao = useRef<HTMLButtonElement>(null);
  const p = { nome: c.autor.nome, email: c.autor.email, papel: c.papel };
  return (
    <span
      className="conversa-bolinha"
      onKeyDown={(e) => {
        // o Esc fecha primeiro o balão, depois o painel
        if (e.key !== 'Escape' || !aberto) return;
        e.preventDefault();
        e.stopPropagation();
        setAberto(false);
      }}
    >
      <button ref={botao} type="button" className="conversa-pessoa" aria-label={`${c.autor.nome}: o balão da pessoa`} aria-expanded={aberto} onClick={() => setAberto((v) => !v)}>
        <Bolinha p={p} />
      </button>
      {aberto && botao.current && <BalaoDaPessoa p={p} ancora={botao.current.getBoundingClientRect()} fechar={() => setAberto(false)} />}
    </span>
  );
}

/**
 * O painel de conversa, ao lado do card (no `CardAberto`, pela camada dele). O cabeçalho (o título, quantos, os novos e
 * o fechar; no celular, o voltar para o card), a linha dos novos desde a última visita, os fios e, embaixo, a caixa de
 * escrever com "fica só no PROMeiro".
 */
export function PainelDaConversa({ conversa, apagado, avisar }: { conversa: Conversa; apagado: (c: ComentarioDoCard) => void; avisar: (t: string) => void }) {
  const { camada, mostrar } = useLadoDoCardAberto();
  const { aberto, lida, comentarios, destacados, fechar } = conversa;
  const [respondendo, setRespondendo] = useState<string | null>(null);
  const [editando, setEditando] = useState<string | null>(null);
  const lista = useRef<HTMLDivElement>(null);
  useEffect(() => {
    mostrar(aberto);
    return () => mostrar(false);
  }, [aberto, mostrar]);
  // ao abrir, o primeiro novo à vista (ou o fim da conversa)
  useLayoutEffect(() => {
    if (!aberto || !lida) return;
    const l = lista.current;
    const novo = l?.querySelector<HTMLElement>('.conversa-fio.novo, .conversa-resposta.novo');
    if (novo) novo.scrollIntoView({ block: 'nearest' });
    else if (l) l.scrollTop = l.scrollHeight;
  }, [aberto, !!lida]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!aberto || !camada) return null;
  const eu = lida?.eu.toLowerCase() ?? '';
  const pessoas = lida?.pessoas ?? [];
  const fios = fiosDosComentarios(comentarios);
  const nDestacados = destacados.size;
  const fecharComEsc = (e: React.KeyboardEvent) => {
    // o balão da pessoa (em outro lugar da página, pelo portal) trata o Esc dele
    if (e.key !== 'Escape' || e.defaultPrevented || !e.currentTarget.contains(e.target as Node)) return;
    e.preventDefault();
    e.stopPropagation();
    fechar();
  };
  const item = (c: ComentarioDoCard) => {
    const meu = c.autor.email.toLowerCase() === eu;
    const podeEditar = podeMexerNoComentario({ acao: 'editar', autor: meu, admin: false });
    const podeApagar = podeMexerNoComentario({ acao: 'apagar', autor: meu, admin: !!lida?.admin });
    return (
      <ItemDoFio
        c={c}
        pessoas={pessoas}
        avatar={<BolinhaDoFio c={c} />}
        editado={!!c.editadoEm}
        acoes={
          (podeEditar || podeApagar) && editando !== c.id ? (
            <span className="conversa-acoes">
              {podeEditar && (
                <button type="button" className="botao-texto" aria-label="Editar o comentário" title="Editar" onClick={() => setEditando(c.id)}>
                  <Icone nome="lapis" tam={13} traco={1.9} />
                </button>
              )}
              {podeApagar && (
                <button type="button" className="botao-texto" aria-label="Apagar o comentário" title="Apagar" onClick={() => (conversa.apagar(c), apagado(c))}>
                  <Icone nome="lixo" tam={13} traco={1.9} />
                </button>
              )}
            </span>
          ) : undefined
        }
        editando={
          editando === c.id ? (
            <CaixaDeComentario
              pessoas={pessoas}
              rotulo="Guardar"
              dica="O comentário…"
              inicial={c.texto}
              foco
              enviar={async (t) => {
                await conversa.editar(c.id, t);
                setEditando(null);
              }}
              cancelar={() => setEditando(null)}
              avisar={avisar}
            />
          ) : undefined
        }
      />
    );
  };
  return createPortal(
    <aside className="conversa-do-card" aria-label="Conversa do card" onKeyDown={fecharComEsc}>
      <header className="conversa-cabeca">
        <BotaoDeVoltar rotulo="Card" voltar={fechar} className="conversa-voltar" />
        <h3>Conversa</h3>
        <span className="conversa-quantos">{plural(comentarios.length, 'comentário', 'comentários')}</span>
        <button type="button" className="card-aberto-fechar conversa-fechar" aria-label="Fechar a conversa" title="Fechar a conversa (Esc)" onClick={fechar}>
          <Icone nome="fechar" tam={18} traco={1.8} />
        </button>
        <p className="conversa-sub">da arte e da edição · fica só no PROMeiro</p>
      </header>
      <div className="conversa-lista" ref={lista}>
        {lida && (
          <p className={`conversa-desde${nDestacados ? ' tem' : ''}`}>
            {nDestacados ? (
              <>
                <EtiquetaDeNovo texto={plural(nDestacados, 'novo', 'novos')} /> desde a sua última visita
              </>
            ) : conversa.visitaInicial ? (
              'nada novo desde a sua última visita'
            ) : comentarios.length ? (
              'a primeira vez que você abre a conversa'
            ) : (
              'ninguém comentou ainda'
            )}
          </p>
        )}
        {!lida && <p className="conversa-lendo">Lendo a conversa…</p>}
        {/* o comentário que chega, o apagado e o que volta pelo desfazer abrem e fecham a vaga (#261) */}
        <Vagas itens={fios} chave={(f) => f.id}>
          {(f) => (
          <article className={`conversa-fio${destacados.has(f.id) ? ' novo' : ''}`} data-comentario={f.id}>
            {item(f)}
            <Vagas itens={f.respostas} chave={(r) => r.id}>
              {(r) => (
                <div className={`conversa-resposta${destacados.has(r.id) ? ' novo' : ''}`} data-comentario={r.id}>
                  {item(r)}
                </div>
              )}
            </Vagas>
            {lida?.escreve &&
              (respondendo === f.id ? (
                <div className="conversa-responder-caixa">
                  <CaixaDeComentario
                    pessoas={pessoas}
                    rotulo="Responder"
                    dica="Responder… (@ para chamar alguém)"
                    foco
                    enviar={async (t) => {
                      await conversa.comentar(t, f.id);
                      setRespondendo(null);
                    }}
                    cancelar={() => setRespondendo(null)}
                    avisar={avisar}
                  />
                </div>
              ) : (
                <button type="button" className="botao-texto conversa-responder" onClick={() => setRespondendo(f.id)}>
                  responder
                </button>
              ))}
          </article>
          )}
        </Vagas>
      </div>
      <footer className="conversa-pe">
        {lida?.escreve ? (
          // #266: a conversa abre com o foco no campo, para escrever direto
          <CaixaDeComentario pessoas={pessoas} rotulo="Comentar" dica="Comentar… (@ para chamar alguém)" enviar={(t) => conversa.comentar(t)} avisar={avisar} foco />
        ) : (
          lida && <p className="conversa-so-le">Você só lê a conversa.</p>
        )}
        <p className="conversa-so-aqui">fica só no PROMeiro</p>
      </footer>
    </aside>,
    camada,
  );
}

/** A etiqueta dos novos (#246): a tinta cheia, como um balãozinho de mensagem ("2 novos"). A mesma no balão da conversa,
    na linha dos novos do painel e no Pedido avulso que acabou de chegar à Entrada (#211). */
export function EtiquetaDeNovo({ texto, titulo, className = '' }: { texto: string; titulo?: string; className?: string }) {
  return (
    <span className={`cu-conversa-novos${className ? ` ${className}` : ''}`} title={titulo}>
      {texto}
    </span>
  );
}


/**
 * A marca "mudou" (#271, #364): a `EtiquetaDeNovo` com "mudou", a novidade (não um alerta). Uma peça só no Hoje e na
 * arte que mudou no Trello ou no card: o de onde, quem, quando e o nome de antes vão no `title` (a dica).
 */
export function EtiquetaMudou({ titulo, className = '' }: { titulo?: string; className?: string }) {
  return <EtiquetaDeNovo texto={TEXTO_DO_MUDOU} titulo={titulo} className={`${className ? `${className} ` : ''}${CLASSE_DO_MUDOU}`} />;
}

/**
 * A etiqueta "fora do texto" (#372): a mesma peça da `EtiquetaMudou` (o balãozinho), no tom tingido das etiquetas (não
 * é novidade nem erro): a arte do pedido que não está no texto do roteiro (o QR Code, a proposta da arte, incluídos
 * pelo "+ arte"). Some quando a arte é marcada no texto.
 */
export function EtiquetaForaDoTexto({ className = '' }: { className?: string }) {
  return <EtiquetaDeNovo texto={TEXTO_FORA_DO_TEXTO} titulo="A arte não está no texto do roteiro" className={`${className ? `${className} ` : ''}${CLASSE_FORA_DO_TEXTO}`} />;
}
