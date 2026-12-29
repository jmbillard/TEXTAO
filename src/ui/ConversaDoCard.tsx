import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ouvirComentarios } from '../dados/comentarios';
import { apagarNoCard, comentarNoCard, comServidor, consumirConversa, conversaVista, editarNoCard, idDoAvisoDaConversa, lerConversa, type ConversaLida } from '../dados/conversaDoCard';
import { fiosDosComentarios } from '../modelo/comentarios';
import { novosDesde, podeMexerNoComentario, type ComentarioDoCard } from '../modelo/comentariosDoCard';
import { useLadoDoCardAberto } from './CardAberto';
import { useTelaDeTablet } from './faixa';
import { useTecladoNaTela } from './tecladoNaTela';
import { ACEITAR_NA_CONVERSA, imagensDaConversa } from '../modelo/arquivosDaConversa';
import { useAnexarNaJanela } from './AnexosDoCard';
import { ArquivosDoComentario, ArquivosParaMandar, useArquivosParaMandar, type ArquivosNoCard } from './ArquivosDaConversa';
import { BotaoDoGravador, GravadorDeVoz, useGravadorDeVoz } from './MensagemDeVoz';
import { ImagemEmTelaCheia } from './ImagemEmTelaCheia';
import { CaixaDeComentario, ItemDoFio } from './FioDoComentario';
import { Icone } from './icones';
import { AvisoDeSoltar, BotaoDeVoltar, useSeletorDeArquivos } from './pecas';
import { BalaoDaPessoa, Bolinha } from './pecasDoCard';
import { plural, semMovimento } from './util';
import { Vagas } from './vagas';
import './comentarios.css';
import './caixaQueSobe.css';
import './conversaDoCard.css';
import { CLASSE_DO_MUDOU, TEXTO_DO_MUDOU } from '../modelo/arteNoTexto';

/* A conversa do card aberto universal (#246; a alternativa C do protótipo): o balão do cabeçalho (o ícone, o número e
   a etiqueta "N novos") abre o painel de conversa ao lado do card (360 px no computador; no tablet e na janela estreita,
   #459, a gaveta no topo do card, no formato da linha do tempo; no
   celular, a tela toda, com o voltar para o card). O fio é o da escrita (ItemDoFio e CaixaDeComentario): responder, a
   bolinha da pessoa com o balão do nome e da foto, a área de quem escreveu e quando, as menções com @. Cada pessoa edita
   ("editado") e apaga o próprio comentário a qualquer momento; o administrador também apaga o dos outros; o apagar tem
   a CaixinhaDoDesfazer do card (nada vai ao Trello).
   Os novos são os dos outros desde a última visita da pessoa ao card (por pessoa e por card). Com novidade, o balão dá
   uma sacudida ao abrir o card e a cada comentário novo que chega, e o painel abre sozinho; com o movimento reduzido, não
   sacode. O aviso do topo (a menção) leva ao card com o painel aberto.
   #526: a imagem vai junto do comentário, pelo clipe ao lado do campo (no celular, a câmera também), pelo colar e pelo
   soltar. Com a conversa aberta, o colar e o soltar são dela (não dos anexos do card); o colar no campo de comentar
   também. A imagem aparece em miniatura no comentário, e o texto pode faltar. #527: qualquer arquivo entra; o que não é
   imagem vira o cartão para baixar. #529: o microfone ao lado do clipe grava a mensagem de voz, que espera com o player
   em cima do campo e vai como os outros arquivos. #530: cada arquivo do comentário tem o "pôr no card" (`noCard`), que
   leva a cópia aos anexos do card; o que já está lá aparece marcado. */

/** O comentário mais recente da lista (até onde a pessoa viu). */
const ultimoDe = (l: readonly ComentarioDoCard[]) => l.reduce<string | null>((m, c) => [m ?? '', c.criadoEm, c.chegouEm ?? ''].sort().at(-1)!, null);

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
    // chegou comentário novo de outra pessoa (não o que veio de outro card ao juntar, #608): com o painel fechado, a sacudida
    const chegou = deOutros.some((c) => c.chegouEm === undefined && !conhecidos.current.has(c.id));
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
    producao,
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
    async comentar(texto: string, fio?: string, arquivos: readonly string[] = []) {
      const c = await comentarNoCard(producao, texto, fio, arquivos);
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

const GESTOS = ['wheel', 'touchmove', 'keydown', 'pointerdown'] as const;

/** O pé da lista parado no lugar: quando ela encolhe ou cresce (o teclado, o campo que cresce, o girar), o que estava
    logo acima do campo continua logo acima dele; no fim, a conversa segue no fim, também com o comentário que chega. */
function useFundoDaListaParado(l: HTMLElement | null, ativo: boolean) {
  useEffect(() => {
    if (!ativo || !l) return;
    const ehOFim = () => l.scrollHeight - l.clientHeight - l.scrollTop <= 2;
    let noFim = ehOFim();
    let altura = l.clientHeight;
    /* sai do fim só quem rola para cima com a roda, o dedo, o teclado ou a barra: a rolagem que o navegador ajusta
       sozinho (o texto que quebra de outro jeito ao girar, a lista que muda de lugar) não tira a conversa do fim */
    let pessoaAte = 0;
    const mexeu = () => {
      pessoaAte = performance.now() + 800;
    };
    const rolou = () => {
      if (ehOFim()) noFim = true;
      else if (performance.now() < pessoaAte) noFim = false;
    };
    const mudou = () => {
      if (noFim) l.scrollTop = l.scrollHeight;
      else l.scrollTop += altura - l.clientHeight;
      altura = l.clientHeight;
    };
    const medir = new ResizeObserver(mudou);
    const acompanhar = () => {
      medir.disconnect();
      medir.observe(l);
      for (const filho of l.children) medir.observe(filho);
    };
    const filhos = new MutationObserver(acompanhar);
    acompanhar();
    filhos.observe(l, { childList: true });
    l.addEventListener('scroll', rolou, { passive: true });
    for (const tipo of GESTOS) l.addEventListener(tipo, mexeu, { passive: true });
    return () => {
      l.removeEventListener('scroll', rolou);
      for (const tipo of GESTOS) l.removeEventListener(tipo, mexeu);
      filhos.disconnect();
      medir.disconnect();
    };
  }, [l, ativo]);
}

/**
 * O painel de conversa, ao lado do card (no `CardAberto`, pela camada dele). O cabeçalho (o título, quantos, os novos e
 * o fechar; no celular, o voltar para o card), a linha dos novos desde a última visita, os fios e, embaixo, a caixa de
 * escrever (duas linhas e o botão de enviar com o ícone, #468). `noCard` (#530): o que já está nos anexos do card e o
 * pôr no card de cada arquivo.
 */
export function PainelDaConversa({ conversa, apagado, avisar, noCard }: { conversa: Conversa; apagado: (c: ComentarioDoCard) => void; avisar: (t: string) => void; noCard?: ArquivosNoCard }) {
  const { camada, mostrar } = useLadoDoCardAberto();
  /* #459: na largura do tablet (também a janela estreita do computador), a Conversa é a gaveta, no formato da linha do
     tempo (o mesmo cartão da `CaixaQueSobe`, com os mesmos recuos), dentro do card e presa no topo dele, em vez do painel
     ao lado por cima de metade da tela */
  const naGaveta = useTelaDeTablet();
  const destino = naGaveta ? (camada?.querySelector<HTMLElement>(':scope > .card-aberto') ?? camada) : camada;
  const { aberto, lida, comentarios, destacados, fechar } = conversa;
  const [respondendo, setRespondendo] = useState<string | null>(null);
  const [editando, setEditando] = useState<string | null>(null);
  // a imagem aberta em tela cheia (#528); ao fechar, o foco volta para a miniatura dela
  const [vendo, setVendo] = useState<string | null>(null);
  const fecharAImagem = useCallback(() => setVendo(null), []);
  const lista = useRef<HTMLDivElement | null>(null);
  // a lista também como estado, para o `useFundoDaListaParado` seguir a lista
  const [elLista, setElLista] = useState<HTMLDivElement | null>(null);
  const pegarLista = useCallback((el: HTMLDivElement | null) => {
    lista.current = el;
    setElLista(el);
  }, []);
  const pe = useRef<HTMLElement>(null);
  const paraMandar = useArquivosParaMandar(conversa.producao, avisar);
  // #529: a mensagem de voz gravada entra como os outros arquivos, com a duração
  const gravador = useGravadorDeVoz((arquivo, duracao) => paraMandar.incluir([arquivo], duracao));
  const recebe = aberto && !!lida?.escreve;
  const seletor = useSeletorDeArquivos(recebe ? paraMandar.incluir : undefined, false, ACEITAR_NA_CONVERSA);
  const soltando = useAnexarNaJanela(recebe, paraMandar.incluir, { primeiro: true, campos: () => pe.current });
  useEffect(() => {
    mostrar(aberto);
    return () => mostrar(false);
  }, [aberto, mostrar]);
  /* o teclado do celular: a conversa fica na parte da tela que ele deixa (conversaDoCard.css), e o que estava logo acima
     do campo continua logo acima dele quando a lista encolhe (o teclado que abre, o campo que cresce) */
  useTecladoNaTela(aberto);
  useFundoDaListaParado(elLista, aberto && !!lida);
  // ao abrir, o primeiro novo à vista (ou o fim da conversa)
  useLayoutEffect(() => {
    if (!aberto || !lida) return;
    const l = elLista;
    const novo = l?.querySelector<HTMLElement>('.conversa-fio.novo, .conversa-resposta.novo');
    if (novo) novo.scrollIntoView({ block: 'nearest' });
    else if (l) l.scrollTop = l.scrollHeight;
  }, [aberto, !!lida, elLista]); // eslint-disable-line react-hooks/exhaustive-deps
  /* #547: girar o celular troca a gaveta pelo painel, e um portal que muda de destino recria tudo (o campo perde o texto e
     o cursor). O painel fica num ponto só, que muda de lugar na página: o campo é o mesmo, e o foco volta a ele. */
  const [ponto] = useState(() => Object.assign(document.createElement('div'), { className: 'conversa-ponto' }));
  const [preso, setPreso] = useState(false);
  useLayoutEffect(() => {
    if (!aberto || !destino) return;
    const comFoco = ponto.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null;
    // mudar de lugar zera a rolagem da lista: o fim segue no fim, o resto fica onde estava
    const l = lista.current;
    const noFim = !!l && l.scrollHeight - l.clientHeight - l.scrollTop <= 2;
    const rolada = l?.scrollTop ?? 0;
    destino.append(ponto);
    if (l) l.scrollTop = noFim ? l.scrollHeight : rolada;
    comFoco?.focus({ preventScroll: true });
    setPreso(true);
  }, [aberto, destino, ponto]);
  useLayoutEffect(
    () => () => {
      ponto.remove();
      setPreso(false);
    },
    [aberto, ponto],
  );
  if (!aberto || !destino || !preso) return null;
  const eu = lida?.eu.toLowerCase() ?? '';
  const pessoas = lida?.pessoas ?? [];
  const fios = fiosDosComentarios(comentarios);
  const imagens = imagensDaConversa(fios.flatMap((f): ComentarioDoCard[] => [f, ...f.respostas]));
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
        anexo={c.arquivos?.length ? <ArquivosDoComentario arquivos={c.arquivos} abrir={setVendo} noCard={noCard} /> : undefined}
        acoes={
          (podeEditar || podeApagar) && editando !== c.id ? (
            <span className="conversa-acoes">
              {podeEditar && (
                <button type="button" className="botao-texto" aria-label="Editar o comentário" onClick={() => setEditando(c.id)}>
                  <Icone nome="lapis" tam={13} />
                </button>
              )}
              {podeApagar && (
                <button type="button" className="botao-texto" aria-label="Apagar o comentário" onClick={() => (conversa.apagar(c), apagado(c))}>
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
              vazioVale={!!c.arquivos?.length}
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
  return (
    <>
      {createPortal(
        <aside className={`conversa-do-card${naGaveta ? ' na-gaveta cartao caixa-que-sobe-cartao' : ''}`} aria-label="Conversa do card" onKeyDown={fecharComEsc}>
          <header className="conversa-cabeca">
            <BotaoDeVoltar rotulo="Card" voltar={fechar} className="conversa-voltar" />
            <h3>Conversa</h3>
            <span className="conversa-quantos">{plural(comentarios.length, 'comentário', 'comentários')}</span>
            <button type="button" className="card-aberto-fechar conversa-fechar" aria-label="Fechar a conversa" title="Fechar a conversa (Esc)" onClick={fechar}>
              <Icone nome="fechar" tam={18} traco={1.8} />
            </button>
          </header>
          <div className="conversa-lista" ref={pegarLista}>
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
                        rascunho={`${conversa.producao}|${f.id}`}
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
          <footer className="conversa-pe" ref={pe}>
            {lida?.escreve ? (
              // #266: a conversa abre com o foco no campo, para escrever direto
              <CaixaDeComentario
                pessoas={pessoas}
                rotulo="Comentar"
                dica="Comentar…"
                rascunho={String(conversa.producao)}
                enviar={async (t) => {
                  await conversa.comentar(t, undefined, paraMandar.ids);
                  paraMandar.limpar();
                }}
                avisar={avisar}
                foco
                mensagem
                vazioVale={paraMandar.ids.length > 0}
                esperando={paraMandar.subindo || gravador.estado !== 'parado'}
                acimaDoCampo={
                  <>
                    <GravadorDeVoz estado={gravador.estado} tempo={gravador.tempo} aviso={gravador.aviso} fecharAviso={gravador.fecharAviso} />
                    <ArquivosParaMandar lista={paraMandar.lista} tirar={paraMandar.tirar} />
                  </>
                }
                antesDoCampo={
                  <>
                    <button type="button" className="caixa-de-comentario-clipe" aria-label="Mandar um arquivo" title="Mandar um arquivo (ou cole, ou solte aqui)" onClick={seletor.abrir}>
                      <Icone nome="clipe" tam={18} traco={1.8} />
                    </button>
                    <BotaoDoGravador estado={gravador.estado} alternar={gravador.alternar} />
                  </>
                }
              />
            ) : (
              lida && <p className="conversa-so-le">Você só lê a conversa.</p>
            )}
            {seletor.elemento}
          </footer>
          {soltando && createPortal(<AvisoDeSoltar texto="Vai para a conversa do card" />, document.body)}
        </aside>,
        ponto,
      )}
      {/* fora do painel: a gaveta do tablet e o painel do computador trocam de lugar ao girar o celular, e a tela cheia fica */}
      {vendo && <ImagemEmTelaCheia imagens={imagens} aberta={vendo} origem={() => lista.current?.querySelector<HTMLElement>(`[data-arquivo="${vendo}"]`)} fechar={fecharAImagem} />}
    </>
  );
}

/** A etiqueta dos novos (#246): a tinta cheia, o retângulo simples sem ponta de balão (#469) ("2 novos"). A mesma no balão da conversa,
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
