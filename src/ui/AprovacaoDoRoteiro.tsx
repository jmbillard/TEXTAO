import { useCallback, useEffect, useRef, useState } from 'react';
import { agirNaAprovacao, lerAprovacao } from '../dados/armazenamento';
import { ouvirMudancas } from '../dados/eventos';
import { fraseDaIda, NOME_DA_APROVACAO, type AcaoDaAprovacao, type AprovacaoDoRoteiro } from '../modelo/aprovacao';
import type { ClaqueteConferida } from '../modelo/enviar';
import type { Meta } from '../modelo/tipos';
import { BalaoDeEscolha } from './BalaoDeEscolha';
import { PerguntaDaLiberacao } from './Comparar';
import { BolinhaDeEstado } from './pecas';
import { haQuantoTempo, plural } from './util';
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

/** O estado da aprovação na página: o que o servidor disse, relido quando o roteiro muda, e o agir (mandar, aprovar,
    reprovar), que devolve o erro em texto. */
export function useAprovacao(id: string, inicial: { aprovacao: AprovacaoDoRoteiro | null; podeAprovar: boolean }, ligado: boolean, avisar?: (texto: string) => void, conferida?: () => ClaqueteConferida | null) {
  const [aprovacao, setAprovacao] = useState(inicial.aprovacao);
  const [podeAprovar, setPodeAprovar] = useState(inicial.podeAprovar);
  const [agindo, setAgindo] = useState<AcaoDaAprovacao | null>(null);
  const [erro, setErro] = useState('');
  const vivo = useRef(true);
  useEffect(() => {
    vivo.current = true;
    if (!ligado) return;
    const reler = () =>
      void lerAprovacao(id).then(
        (r) => {
          if (!vivo.current) return;
          setAprovacao(r.aprovacao);
          setPodeAprovar(r.podeAprovar);
        },
        () => {},
      );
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
      try {
        // #426: no aprovar, a claquete que o Enviar proporia (com as atrações e a pauta deste navegador)
        const r = await agirNaAprovacao(id, acao, motivo, acao === 'aprovar' ? (conferida?.() ?? null) : null, acao === 'aprovar' ? liberada : undefined);
        if (vivo.current) setAprovacao(r.aprovacao);
        // #426: aprovado, a Produção nasceu e o roteiro foi para a fila; o Trello que recusou vira o aviso
        if (acao === 'aprovar' && avisar) avisar(r.aviso ?? (r.producao ? (r.producao.nova ? 'Aprovado: a Produção entrou na Entrada da arte e no "para escalar" da Pauta.' : r.producao.ligada ? 'Aprovado: a claquete já estava no Trello, e o roteiro ficou ligado ao card que já existe.' : 'Aprovado: a versão nova foi para a fila, e o card continua onde está.') : 'Aprovado.'));
        return true;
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
  return { aprovacao, podeAprovar, agir, agindo, erro, limparErro: () => setErro('') };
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
        )}{' '}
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
export function FaixaDaAprovacao({ aprovacao: a, podeAprovar, agir, agindo, erro, comentariosAbertos, anterior }: { aprovacao: AprovacaoDoRoteiro | null; podeAprovar: boolean; agir: (acao: AcaoDaAprovacao, motivo?: string, liberada?: boolean) => Promise<boolean>; agindo: AcaoDaAprovacao | null; erro: string; comentariosAbertos: number; /** #433: na reaprovação, a letra e a versão do que já foi aprovado (de onde a nova parte) */ anterior?: Pick<Meta, 'letra' | 'versao' | 'v2De'> | null }) {
  const [reprovando, setReprovando] = useState<DOMRect | null>(null);
  const [perguntando, setPerguntando] = useState(false);
  const estado = a?.estado;
  // o estado que mudou (outra pessoa aprovou ou reprovou) fecha a pergunta
  useEffect(() => setPerguntando(false), [estado]);
  const botaoReprovar = useRef<HTMLButtonElement>(null);
  if (!a) return null;
  const decide = podeAprovar && a.estado === 'em-aprovacao';
  return (
    <div className="escrita-so-lendo escrita-aprovacao" data-aprovacao={a.estado} role="status">
      <BolinhaDeEstado estado={BOLINHA[a.estado]} tam="ficha" />
      <span className="escrita-aprovacao-texto">
        <b>{NOME_DA_APROVACAO[a.estado]}</b>
        <SobreOEstado a={a} />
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
      {decide && !(perguntando && anterior) && (
        <span className="escrita-aprovacao-acoes">
          <button type="button" ref={botaoReprovar} className="botao escrita-reprovar" disabled={!!agindo} aria-haspopup="dialog" aria-expanded={!!reprovando} onClick={() => setReprovando((r) => (r ? null : (botaoReprovar.current?.getBoundingClientRect() ?? null)))}>
            Reprovar
          </button>
          <button type="button" className="botao primario escrita-aprovar" disabled={!!agindo} onClick={() => (anterior ? (setReprovando(null), setPerguntando(true)) : void agir('aprovar'))}>
            {agindo === 'aprovar' ? 'Aprovando…' : 'Aprovar'}
          </button>
        </span>
      )}
      {decide && reprovando && <BalaoDeReprovar ancora={reprovando} comentariosAbertos={comentariosAbertos} agindo={agindo === 'reprovar'} reprovar={async (motivo) => (await agir('reprovar', motivo)) && setReprovando(null)} fechar={() => setReprovando(null)} />}
    </div>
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
      ancora={ancora}
      opcoes={[]}
      candidatos={[]}
      atuais={[]}
      escolher={() => {}}
      fechar={fechar}
      antes={
        <div className="escrita-reprovar-corpo">
          <label>
            <span>Motivo (se quiser)</span>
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
