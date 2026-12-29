import { useCallback, useEffect, useRef, useState, type ReactNode, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import type { Editor } from '@tiptap/core';
import { agirNaAprovacao, lerAprovacao } from '../dados/armazenamento';
import { mandarEConfirmar } from '../dados/semResposta';
import { ouvirMudancas } from '../dados/eventos';
import { marcarMudancas, quantasMudancas } from '../editor/mudancas';
import { fraseDaIda, NOME_DA_APROVACAO, type AcaoDaAprovacao, type AprovacaoDoRoteiro, type LeituraDoAprovador } from '../modelo/aprovacao';
import type { ClaqueteConferida } from '../modelo/enviar';
import { mudancaNaClaquete, trechosDoTextoGuardado } from '../modelo/mudancasNoTexto';
import { comoDuracao, duracaoDaChamada, tempoDaChamada } from '../modelo/tempoDaChamada';
import type { Meta, NoJSON } from '../modelo/tipos';
import { BalaoDeEscolha } from './BalaoDeEscolha';
import { PerguntaDaLiberacao } from './PerguntaDaLiberacao';
import { useVersaoDoEditor } from './EscritaNaFolha';
import { Icone } from './icones';
import { BolinhaDeEstado } from './pecas';
import { TempoEmNumero } from './ReguaDoTempo';
import { haQuantoTempo, plural, semMovimento } from './util';
import './aprovacao.css';

/* A aprovação do roteiro na página (#425, spec #421): a faixa no topo da folha de escrita, com o estado (na
   `BolinhaDeEstado`, nunca um ✓) e, para quem tem "aprovar roteiro", o Aprovar e o Reprovar. O Reprovar abre o
   `BalaoDeEscolha` sem a lista, com o motivo opcional: os comentários presos ao texto são os de sempre (#192) e vão
   junto. Nada é obrigatório. O "Mandar para aprovar" fica na barra do roteiro, no lugar do Enviar (TelaDeEscrita). A
   faixa é a mesma tira de estado da página (a `escrita-so-lendo`), no fundo levemente tingido do estado, sem faixa na
   borda. Ao vivo: o passo de outra pessoa (o aprovador, o colega que mandou, o texto mudado) chega pelo aviso "mudou".
   #433: na reaprovação (o texto mudou depois de aprovado), o Aprovar pergunta "já foi liberada para exibição?" com a
   `PerguntaDaLiberacao` da fila e do Enviar: não, é a V2; sim, a letra B. */

/** A bolinha de cada estado: em aprovação na cor da aprovação, para corrigir na da falta, aprovado na do ok. */
const BOLINHA = { 'em-aprovacao': 'aprovacao', 'para-corrigir': 'falta', aprovado: 'ok' } as const;

/** O estado que cada passo deixa. */
const DEPOIS_DE = { mandar: 'em-aprovacao', aprovar: 'aprovado', reprovar: 'para-corrigir' } as const;
const SEM_SABER = 'Sem conexão, ainda não sei se valeu. Aviso quando a internet voltar.';

/** O estado da aprovação na página: o que o servidor disse, relido quando o roteiro muda, e o agir (mandar, aprovar,
    reprovar), que devolve o erro em texto. O `agir` devolve 'tarde' quando valeu depois de a tela dizer que não sabia. */
export function useAprovacao(id: string, inicial: { aprovacao: AprovacaoDoRoteiro | null; podeAprovar: boolean }, ligado: boolean, avisar?: (texto: string) => void, conferida?: () => ClaqueteConferida | null) {
  const [aprovacao, setAprovacao] = useState(inicial.aprovacao);
  const [podeAprovar, setPodeAprovar] = useState(inicial.podeAprovar);
  const [agindo, setAgindo] = useState<AcaoDaAprovacao | null>(null);
  const [erro, setErro] = useState('');
  // #460: o que quem aprova leu antes desta volta (a folha marca o que mudou desde então)
  const [leitura, setLeitura] = useState<LeituraDoAprovador | null>(null);
  const vivo = useRef(true);
  const relerRef = useRef<() => void>(() => {});
  useEffect(() => {
    vivo.current = true;
    if (!ligado) return;
    const reler = () =>
      void lerAprovacao(id).then(
        (r) => {
          if (!vivo.current) return;
          setAprovacao(r.aprovacao);
          setPodeAprovar(r.podeAprovar);
          setLeitura(r.leitura ?? null);
        },
        () => {},
      );
    relerRef.current = reler;
    // quem aprova lê já ao abrir: a leitura não vem com o roteiro
    if (inicial.podeAprovar) reler();
    const parar = ouvirMudancas({ roteiros: id }, reler);
    return () => {
      vivo.current = false;
      parar();
    };
  }, [id, ligado]);
  const agir = useCallback(
    async (acao: AcaoDaAprovacao, motivo = '', liberada?: boolean) => {
      setAgindo(acao);
      setErro('');
      let lida: AprovacaoDoRoteiro | null = null;
      try {
        // #426: no aprovar, a claquete que o Enviar proporia (com as atrações e a pauta deste navegador)
        const { resposta, tarde } = await mandarEConfirmar(
          () => agirNaAprovacao(id, acao, motivo, acao === 'aprovar' ? (conferida?.() ?? null) : null, acao === 'aprovar' ? liberada : undefined),
          async () => {
            lida = (await lerAprovacao(id)).aprovacao;
            return lida?.estado === DEPOIS_DE[acao] || { motivo: 'A ligação com o servidor caiu, e nada mudou. Tente de novo.' };
          },
          () => avisar?.(SEM_SABER),
        );
        const r: Partial<Awaited<ReturnType<typeof agirNaAprovacao>>> = resposta ?? {};
        if (vivo.current) setAprovacao(resposta ? resposta.aprovacao : lida);
        // #426: aprovado, a Produção nasceu e o roteiro foi para a fila; o Trello que recusou vira o aviso
        if (acao === 'aprovar' && avisar) avisar(r.aviso ?? (r.producao ? (r.producao.nova ? 'Aprovado: a Produção entrou na Entrada da arte e no "para escalar" da Pauta.' : r.producao.ligada ? 'Aprovado: a claquete já estava no Trello, e o roteiro ficou ligado ao card que já existe.' : 'Aprovado: a versão nova foi para a fila, e o card continua onde está.') : 'Aprovado.'));
        return tarde ? 'tarde' : true;
      } catch (e) {
        const texto = e instanceof Error ? e.message : 'O servidor não respondeu.';
        // #433: sem a faixa (sendo escrito e nunca mandado), a recusa do mandar vai no aviso da tela
        if (acao === 'mandar' && avisar) avisar(texto);
        else if (vivo.current) setErro(texto);
        return false;
      } finally {
        if (vivo.current) setAgindo(null);
      }
    },
    [id, avisar, conferida],
  );
  /** P18: lê de novo (a folha que gravou o texto em aprovação: o "mudou depois de mandar" vem do servidor) */
  const reler = useCallback(() => relerRef.current(), []);
  return { aprovacao, podeAprovar, leitura, agir, agindo, erro, reler, limparErro: () => setErro('') };
}

/** "Rita mandou há 5 min · primeira ida", "Lia pediu para corrigir há 2 min", "aprovado por Lia há 1 min". */
function SobreOEstado({ a }: { a: AprovacaoDoRoteiro }) {
  if (a.estado === 'em-aprovacao')
    return (
      <>
        {a.mandou && (
          <>
            {' '}
            · {a.mandou.nome} {a.mudou ? 'mudou o texto' : 'mandou'} {haQuantoTempo(a.desde)}
          </>
        )}
        {/* P18 (teste de uso, 19/12/2026): a mudança depois de mandar fica à vista de quem escreve e de quem aprova */}
        {a.mudouDepoisDeMandar && <b className="escrita-aprovacao-mudou"> · mudou depois de mandar</b>}{' '}
        · {fraseDaIda(a)}
      </>
    );
  if (a.estado === 'para-corrigir') return <>{a.reprovou && <> · {a.reprovou.nome} pediu para corrigir {haQuantoTempo(a.desde)}</>}</>;
  return <>{a.aprovou && <> · por {a.aprovou.nome} {haQuantoTempo(a.desde)}</>}</>;
}

/**
 * A faixa da aprovação, no topo da folha: a bolinha e o nome do estado, quem e quando, o motivo da reprovação (quando
 * há) e, em aprovação e para quem aprova, o Reprovar e o Aprovar. Sendo escrito e nunca mandado, não aparece.
 */
export function FaixaDaAprovacao({
  aprovacao: a,
  podeAprovar,
  agir,
  agindo,
  erro,
  comentariosAbertos,
  anterior,
  cabecalho,
  naFolha = false,
  polegar = false,
}: {
  aprovacao: AprovacaoDoRoteiro | null;
  podeAprovar: boolean;
  agir: (acao: AcaoDaAprovacao, motivo?: string, liberada?: boolean) => Promise<boolean>;
  agindo: AcaoDaAprovacao | null;
  erro: string;
  comentariosAbertos: number;
  /** #433: na reaprovação, a letra e a versão do que já foi aprovado (de onde a nova parte) */
  anterior?: Pick<Meta, 'letra' | 'versao' | 'v2De'> | null;
  /** #460: o cabeçalho de quem aprova (o `CabecalhoDoAprovador`), na linha de baixo do estado */
  cabecalho?: ReactNode;
  /** #460: na Folha, a faixa fica à vista, presa no alto, por cima da mesa */
  naFolha?: boolean;
  /** #460: no celular, o Reprovar e o Aprovar descem para a barra do polegar, encostada no pé */
  polegar?: boolean;
}) {
  const [reprovando, setReprovando] = useState<DOMRect | null>(null);
  const [perguntando, setPerguntando] = useState(false);
  const estado = a?.estado;
  const [faixa, setFaixa] = useState<HTMLDivElement | null>(null);
  // na Folha do celular, a faixa de ferramentas para logo abaixo desta: a altura vai para a página (aprovacao.css)
  useLayoutEffect(() => {
    const pagina = faixa?.parentElement;
    if (!naFolha || !faixa || !pagina) return;
    const olho = new ResizeObserver(() => pagina.style.setProperty('--alto-da-faixa', `${faixa.offsetHeight}px`));
    olho.observe(faixa);
    return () => {
      olho.disconnect();
      pagina.style.removeProperty('--alto-da-faixa');
    };
  }, [faixa, naFolha]);
  // o estado que mudou (outra pessoa aprovou ou reprovou) fecha a pergunta
  useEffect(() => setPerguntando(false), [estado]);
  const botaoReprovar = useRef<HTMLButtonElement>(null);
  if (!a) return null;
  const decide = podeAprovar && a.estado === 'em-aprovacao';
  const reprovar = () => setReprovando((r) => (r ? null : (botaoReprovar.current?.getBoundingClientRect() ?? null)));
  const aprovar = () => (anterior ? (setReprovando(null), setPerguntando(true)) : void agir('aprovar'));
  const acoes = (
    <>
      <button type="button" ref={botaoReprovar} className="botao escrita-reprovar" disabled={!!agindo} aria-haspopup="dialog" aria-expanded={!!reprovando} onClick={reprovar}>
        Reprovar
      </button>
      <button type="button" className="botao primario escrita-aprovar" disabled={!!agindo} onClick={aprovar}>
        {agindo === 'aprovar' ? 'Aprovando…' : 'Aprovar'}
      </button>
    </>
  );
  const perguntaAberta = perguntando && !!anterior;
  return (
    <div ref={setFaixa} className={`escrita-so-lendo escrita-aprovacao${naFolha ? ' na-folha' : ''}`} data-aprovacao={a.estado} role="status">
      <BolinhaDeEstado estado={BOLINHA[a.estado]} tam="ficha" />
      <span className="escrita-aprovacao-texto">
        <b>{NOME_DA_APROVACAO[a.estado]}</b>
        <SobreOEstado a={a} />
        {cabecalho}
        {a.estado === 'para-corrigir' && a.reprovou?.motivo && <span className="escrita-aprovacao-motivo">“{a.reprovou.motivo}”</span>}
        {erro && (
          <span className="escrita-aprovacao-erro" role="alert">
            {erro}
          </span>
        )}
      </span>
      {decide && perguntando && anterior && (
        <span className="escrita-aprovacao-acoes escrita-aprovacao-pergunta">
          <PerguntaDaLiberacao anterior={anterior} ocupado={!!agindo} responder={(liberada) => void agir('aprovar', '', liberada)} cancelar={() => setPerguntando(false)} />
        </span>
      )}
      {decide && !perguntaAberta && !polegar && <span className="escrita-aprovacao-acoes">{acoes}</span>}
      {decide &&
        !perguntaAberta &&
        polegar &&
        createPortal(
          <div className="barra-do-polegar polegar-do-aprovador" role="toolbar" aria-label="Aprovar o roteiro">
            {acoes}
          </div>,
          document.body,
        )}
      {decide && reprovando && <BalaoDeReprovar ancora={reprovando} comentariosAbertos={comentariosAbertos} agindo={agindo === 'reprovar'} reprovar={async (motivo) => (await agir('reprovar', motivo)) && setReprovando(null)} fechar={() => setReprovando(null)} />}
    </div>
  );
}

/** A claquete na tela: a data ("6/12", "21/11/2026") não quebra no meio. */
function ClaqueteSemQuebrar({ claquete }: { claquete: string }) {
  return (
    <>
      {claquete.split(/(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)/).map((parte, i) =>
        i % 2 ? (
          <span key={i} className="claquete-data">
            {parte}
          </span>
        ) : (
          parte
        ),
      )}
    </>
  );
}

/** As mudanças desde a leitura, marcadas na folha (a extensão `MudancasDesdeALeitura`): os trechos lidos e a conta. */
function useMudancasNaFolha(editor: Editor | null, leitura: LeituraDoAprovador | null, pronto: boolean) {
  useVersaoDoEditor(editor);
  const lidos = leitura ? leitura.texto : null;
  // só com o texto já na folha: a transação antes de a sala entregar o texto atrapalharia a chegada dele
  useEffect(() => {
    if (editor && !editor.isDestroyed && pronto) marcarMudancas(editor.view, lidos === null ? null : trechosDoTextoGuardado(lidos));
  }, [editor, lidos, pronto]);
  return editor && !editor.isDestroyed ? quantasMudancas(editor.state) : 0;
}

/** Leva a folha à mudança `n` e a acende por um instante (as marcas do mesmo número, juntas). O aceso é uma animação
    do navegador, não uma classe: o ProseMirror desfaria a classe posta à mão no texto dele. */
function irAMudanca(n: number) {
  const marcas = [...document.querySelectorAll<HTMLElement>(`.folha-escrita [data-mudanca="${n}"]`)];
  const parado = semMovimento();
  marcas[0]?.scrollIntoView({ block: 'center', behavior: parado ? 'auto' : 'smooth' });
  if (parado) return;
  const cor = getComputedStyle(document.documentElement).getPropertyValue('--ultra').trim();
  for (const m of marcas)
    m.animate?.([{ outline: `2px solid ${cor}`, outlineOffset: '2px' }, { outline: `2px solid ${cor}`, outlineOffset: '2px', offset: 0.6 }, { outline: '2px solid transparent', outlineOffset: '2px' }], { duration: 1200, easing: 'ease-out' });
}

/**
 * #460: o cabeçalho da faixa para quem aprova: a claquete, a praça, a duração, o tempo do texto contra ela, o que mudou
 * na claquete desde a leitura ("mudou: duração 30'' → 45''") e, na volta, "N mudanças no texto" com as setas que levam
 * a cada uma (as marcas no texto são do plugin `editor/mudancas`).
 */
export function CabecalhoDoAprovador({ editor, pronto, meta, leitura }: { editor: Editor | null; /** o texto já chegou à folha */ pronto: boolean; meta: Pick<Meta, 'titulo' | 'praca' | 'duracaoAlvoSeg'>; leitura: LeituraDoAprovador | null }) {
  const total = useMudancasNaFolha(editor, leitura, pronto);
  const [vez, setVez] = useState(0);
  useEffect(() => setVez((v) => (v > total ? 0 : v)), [total]);
  const doc = editor && !editor.isDestroyed ? (editor.getJSON() as NoJSON) : null;
  const praca = meta.praca ?? '';
  const mudouNaClaquete = leitura?.claquete ? mudancaNaClaquete(leitura.claquete, { praca, duracaoAlvoSeg: meta.duracaoAlvoSeg ?? null }) : '';
  const andar = (passo: number) => {
    const k = vez ? ((vez - 1 + passo + total) % total) + 1 : passo > 0 ? 1 : total;
    setVez(k);
    irAMudanca(k);
  };
  return (
    <span className="faixa-cabecalho">
      <span className="faixa-dados">
        <b className="faixa-claquete">
          <ClaqueteSemQuebrar claquete={meta.titulo.trim() || 'sem claquete'} />
        </b>
        <span>{praca || 'sem praça'}</span>
        {/* com o tempo do texto ao lado ("8'' de 30''"), a duração não se repete */}
        {!(doc && meta.duracaoAlvoSeg) && <span>{meta.duracaoAlvoSeg ? comoDuracao(meta.duracaoAlvoSeg) : 'sem duração'}</span>}
        {doc && (
          <span className="faixa-tempo">
            <Icone nome="relogio" tam={13} traco={2} /> <TempoEmNumero segundos={tempoDaChamada(doc).segundos} duracao={duracaoDaChamada(meta.duracaoAlvoSeg ?? null, doc)} />
          </span>
        )}
        {mudouNaClaquete && <span className="faixa-troca">mudou: {mudouNaClaquete}</span>}
      </span>
      {total > 0 && (
        <span className="faixa-mudancas">
          <button type="button" className="botao-texto" onClick={() => andar(1)} title="Ir à próxima mudança">
            {plural(total, 'mudança', 'mudanças')} no texto{vez ? ` · ${vez} de ${total}` : ''}
          </button>
          <button type="button" className="botao-icone pequeno faixa-mudanca-anterior" aria-label="Mudança anterior" title="Mudança anterior" onClick={() => andar(-1)}>
            <Icone nome="voltar" tam={14} traco={2} />
          </button>
          <button type="button" className="botao-icone pequeno faixa-mudanca-seguinte" aria-label="Próxima mudança" title="Próxima mudança" onClick={() => andar(1)}>
            <Icone nome="direita" tam={14} traco={2} />
          </button>
        </span>
      )}
    </span>
  );
}

/** O Reprovar: o motivo geral, opcional, e o que vai junto (os comentários abertos no texto). */
function BalaoDeReprovar({ ancora, comentariosAbertos, agindo, reprovar, fechar }: { ancora: DOMRect; comentariosAbertos: number; agindo: boolean; reprovar: (motivo: string) => void; fechar: () => void }) {
  const [motivo, setMotivo] = useState('');
  return (
    <BalaoDeEscolha
      className="escrita-balao-reprovar"
      titulo="Reprovar"
      subtitulo="volta para os redatores"
      semLista
      busca={false}
      largura={340}
      noPeNoCelular
      ancora={ancora}
      opcoes={[]}
      candidatos={[]}
      atuais={[]}
      escolher={() => {}}
      fechar={fechar}
      antes={
        <div className="escrita-reprovar-corpo">
          <label>
            <span>Motivo (opcional)</span>
            <textarea autoFocus rows={3} value={motivo} maxLength={1000} placeholder="O que precisa mudar" onChange={(e) => setMotivo(e.target.value)} />
          </label>
          <p>{comentariosAbertos ? `${plural(comentariosAbertos, 'comentário aberto', 'comentários abertos')} no texto ${comentariosAbertos === 1 ? 'vai' : 'vão'} junto.` : 'Para apontar um trecho, comente no texto antes de reprovar.'}</p>
        </div>
      }
      pe={
        <div className="escrita-reprovar-pe">
          <button type="button" className="botao-texto" onClick={fechar}>
            Cancelar
          </button>
          <button type="button" className="botao primario escrita-reprovar-confirmar" disabled={agindo} onClick={() => reprovar(motivo)}>
            {agindo ? 'Reprovando…' : 'Reprovar'}
          </button>
        </div>
      }
    />
  );
}
