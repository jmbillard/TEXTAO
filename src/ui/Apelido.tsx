import { useEffect, useState } from 'react';
import { apelidoDaProducao, apelidoDoRoteiro, doAlvo, mudarApelido, mudarVersoes, useApelidos, versoesAMaoDaProducao, versoesAMaoDoRoteiro } from '../dados/apelidos';
import type { CardDaProducao } from '../modelo/producoesPorPraca';
import { semPracaNoFim } from '../modelo/pracas';
import { naPauta } from '../modelo/vocabularios';
import { codigoAMao, nomeNaTela, sufixoDasVersoes, versoesDaChamada, type ConflitoDasVersoes, type FonteDasVersoes, type VersoesDaChamada } from '../modelo/versoesDoRoteiro';
import type { AlvoDoApelido, Resumo } from '../dados/armazenamento';
import { codigoDasVersoes, type Versao } from '../modelo/pauta';
import { DE_ONDE, dicaDasVersoes, SufixoDasVersoes, useCodigoDasVersoes } from './CodigoDasVersoes';
import { marcaDepoisDoNome } from '../modelo/letraEVersao';
import './apelido.css';

/* O apelido da claquete e as versões que ela sabe (#120, #152), na ficha da revisão, no editor, na ficha da Pauta e na
   Produção aberta da tela de produções (#154). O apelido é um por claquete, com ou sem roteiro no PROMeiro, e vale só
   dentro dele: o Trello e o Teable continuam com a claquete original, que fica guardada (e o campo Claquete da ficha
   continua sendo ela). As versões que valem (#334): as feitas à mão no apelido (ou o código digitado no apelido), senão
   as da planilha da edição, senão as das artes do roteiro. O nome da claquete não dá versão. */

/** O texto do aviso discreto do conflito, com os dois códigos: o roteiro diz uma coisa, o que vale diz outra. */
const textoDoConflito = (c: ConflitoDasVersoes, de: FonteDasVersoes | null) =>
  `o roteiro diz ${c.doRoteiro}, ${c.daClaquete ? `${de === 'planilha' ? 'a planilha diz' : 'as versões à mão dizem'} ${c.daClaquete}` : 'a planilha não diz a versão'}`;

/** A claquete como a planilha da edição a escreve (#334): a que o servidor achou na pauta pela chave e, sem ela, a da
    pauta que o navegador conhece (o vocabulário). '' sem a linha na planilha. */
export const planilhaDaClaquete = (claquete: string, doServidor?: string): string => doServidor || (claquete ? naPauta(claquete).claquete : '');

/** As versões que a claquete do roteiro sabe, como a agenda mostra: as feitas à mão no apelido, as da planilha ou as
    lidas do roteiro, pela mesma regra do servidor (versoesDaChamada), na hora em que o apelido muda. */
export function versoesDoResumo(r: Pick<Resumo, 'id' | 'meta' | 'versoesLidas' | 'versoesDaChamada' | 'planilha'>): VersoesDaChamada {
  if (!r.versoesLidas && r.versoesDaChamada) return r.versoesDaChamada;
  const claquete = r.meta.claquete ?? '';
  return versoesDaChamada({ lidas: r.versoesLidas ?? [], claquete, planilha: planilhaDaClaquete(claquete, r.planilha), apelido: apelidoDoRoteiro(r.id), mao: versoesAMaoDoRoteiro(r.id), dia: r.meta.dataExibicao ?? '' });
}

/** As versões que a claquete da Produção sabe, como o card da tela de produções mostra (#121, #154): pela mesma regra do
    servidor, com as versões lidas do roteiro que vêm no card, na hora em que o apelido da claquete muda. */
export function versoesDoCard(c: Pick<CardDaProducao, 'id' | 'claquete' | 'exibe' | 'versoesLidas' | 'versoesDaChamada' | 'planilha'>): VersoesDaChamada | undefined {
  if (!c.versoesLidas) return c.versoesDaChamada;
  return versoesDaChamada({ lidas: c.versoesLidas, claquete: semPracaNoFim(c.claquete ?? ''), planilha: planilhaDaClaquete(c.claquete ?? '', c.planilha), apelido: apelidoDaProducao(c.id), mao: versoesAMaoDaProducao(c.id), dia: c.exibe ?? '' });
}

/** O nome da claquete com o sufixo das versões que ela sabe (#152), colado no fim: o código uma vez só, no padrão, com a
    dica do significado e de onde veio. Com a opção desligada, só o nome. */
export function NomeDaClaquete({ nome, versoes, marca = '' }: { nome: string; versoes?: VersoesDaChamada; marca?: string }) {
  return (
    <>
      {nomeNaTela(nome)}
      <SufixoDaClaquete versoes={versoes} />
      <MarcaDaLetraEVersao marca={marca} nome={nome} />
    </>
  );
}

/** A letra e a versão do roteiro depois do nome (#156, #166): só o que não é o início ("B", "V2", "B V2"; nada na A
    V1) e não de novo, se o nome já diz. É outra coisa que o código das versões da chamada, que vem antes.
    @param marca a de `marcaDaLetraEVersao` ('' na A V1) */
export function MarcaDaLetraEVersao({ marca, nome }: { marca: string; nome: string }) {
  const mostrar = marcaDepoisDoNome(marca, nome);
  if (!mostrar) return null;
  return (
    <span className="marca-letra-versao" title={`Letra e versão do roteiro: ${mostrar}`}>
      {' '}
      {mostrar}
    </span>
  );
}

/** Só o sufixo das versões que a claquete sabe (#152), para o nome que a tela já escreve (com o marca-texto, a
    digitação): o código e a dica de onde veio. */
export function SufixoDaClaquete({ versoes }: { versoes?: VersoesDaChamada }) {
  return <SufixoDasVersoes versoes={versoes?.lista ?? []} de={versoes?.de ? DE_ONDE[versoes.de] : undefined} />;
}

/** O aviso discreto, no card da agenda e no da tela de produções (#121), quando o roteiro diz outra versão; só com o
    código das versões ligado (#152). Não é etiqueta: o código fica no fim do nome. */
export function ConflitoDoCard({ versoes }: { versoes?: VersoesDaChamada }) {
  const ligado = useCodigoDasVersoes();
  if (!ligado || !versoes?.conflito) return null;
  return <span className="conflito-versoes conflito-do-card">{textoDoConflito(versoes.conflito, versoes.de)}</span>;
}

/** "dar as versões" à mão (#152, #154) fica escondido até a coordenação esclarecer o assunto (#156): as fichas só mostram
    as versões que a claquete sabe (e o aviso do conflito), sem editar nem usar as do roteiro; as já dadas à mão ainda
    voltam ao inicial. O código continua no fim do nome, pela opção do perfil. */
const DAR_AS_VERSOES = false;

/**
 * O apelido editável da claquete e as versões que a claquete sabe: o código e de onde veio, editável à mão (as vazias
 * voltam ao valor inicial) e, num conflito com o roteiro, a opção de usar as dele (as duas escondidas por enquanto,
 * DAR_AS_VERSOES). Sem `podeMudar` (fora do servidor, o roteiro de exemplo), só mostra.
 * @param alvo o roteiro, a Produção ou a claquete (a da pauta, sem roteiro): dá a chave da claquete (#154)
 * @param claquete a claquete original, como a tela a conhece
 * @param versoes as versões lidas do roteiro (vazia sem roteiro)
 * @param dia AAAA-MM-DD, a exibição: o dia das etiquetas sem data na claquete
 * @param planilha a claquete como a planilha da edição a escreve (#334), quando quem chama já sabe; senão, a do vocabulário
 * @param pedidoDoLapis no card da agenda (#156), o apelido se dá pelo lápis e pelo menu de contexto, sem o link de
 *   texto, e as versões não aparecem (o código fica no nome): cada pedido novo (maior que zero) abre o campo do apelido
 */
export function ApelidoDaClaquete({ alvo, claquete, versoes, podeMudar, dia = '', planilha, pedidoDoLapis }: { alvo: AlvoDoApelido; claquete: string; versoes: readonly Versao[]; podeMudar: boolean; dia?: string; planilha?: string; pedidoDoLapis?: number }) {
  useApelidos();
  const { apelido, mao: aMao } = doAlvo(alvo);
  const [editando, setEditando] = useState<string | null>(null);
  const peloLapis = pedidoDoLapis !== undefined;
  useEffect(() => {
    if (pedidoDoLapis && podeMudar) setEditando(apelido || claquete);
    // só o pedido novo abre o campo: o apelido que muda enquanto ele está aberto não o reescreve
  }, [pedidoDoLapis]); // eslint-disable-line react-hooks/exhaustive-deps
  const [editandoVersoes, setEditandoVersoes] = useState<string | null>(null);
  const [erro, setErro] = useState('');
  const valem = versoesDaChamada({ lidas: versoes, claquete, planilha: planilhaDaClaquete(claquete, planilha), apelido, mao: aMao, dia });
  const conflito = valem.conflito;
  const guardar = async (mudar: () => Promise<void>, fechar: () => void, oQue: string) => {
    setErro('');
    try {
      await mudar();
      fechar();
    } catch (e) {
      setErro(`Não guardou ${oQue}: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`);
    }
  };
  const guardarNome = (novo: string) => guardar(() => mudarApelido(alvo, novo), () => setEditando(null), 'o apelido');
  const guardarVersoes = (novo: string) => {
    const lido = codigoAMao(novo);
    if ('recusa' in lido) return void setErro(lido.recusa);
    void guardar(() => mudarVersoes(alvo, lido.codigo), () => setEditandoVersoes(null), 'as versões');
  };
  const comVersoes = !peloLapis && (valem.lista.length > 0 || (DAR_AS_VERSOES && podeMudar));
  // pelo lápis, sem apelido e sem as versões, não há o que mostrar até o campo abrir
  if (!claquete.trim() || (!apelido && editando === null && !comVersoes && (peloLapis || !podeMudar))) return null;
  const tecla = (fechar: () => void) => (e: React.KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    fechar();
  };
  return (
    <div className="apelido-claquete">
      {editando !== null ? (
        <form
          className="apelido-linha"
          onSubmit={(e) => {
            e.preventDefault();
            void guardarNome(editando);
          }}
        >
          <input
            autoFocus
            value={editando}
            aria-label="Apelido da claquete"
            placeholder={claquete}
            autoComplete="off"
            spellCheck={false}
            maxLength={200}
            onChange={(e) => setEditando(e.target.value)}
            onKeyDown={tecla(() => setEditando(null))}
          />
          <button type="submit" className="apelido-botao">guardar</button>
          <button type="button" className="apelido-botao" onClick={() => setEditando(null)}>cancelar</button>
        </form>
      ) : apelido ? (
        <span className="apelido-linha">
          <small>apelido</small>
          <b className="apelido-nome" title={`No Trello e no Teable continua a claquete: ${claquete}`}>{apelido}</b>
          {podeMudar && (
            <>
              <button type="button" className="apelido-botao" aria-label="Editar o apelido" onClick={() => setEditando(apelido)}>editar</button>
              <button type="button" className="apelido-botao" onClick={() => void guardarNome('')}>voltar ao original</button>
            </>
          )}
        </span>
      ) : (
        podeMudar &&
        !peloLapis && (
          <span className="apelido-linha">
            <button type="button" className="apelido-botao" title="O nome que o PROMeiro mostra; o Trello e o Teable continuam com a claquete" onClick={() => setEditando(claquete)}>
              dar um apelido
            </button>
          </span>
        )
      )}
      {editandoVersoes !== null ? (
        <form
          className="apelido-linha"
          onSubmit={(e) => {
            e.preventDefault();
            guardarVersoes(editandoVersoes);
          }}
        >
          <small>versões</small>
          <input
            autoFocus
            className="apelido-versoes-campo"
            value={editandoVersoes}
            aria-label="Código das versões"
            placeholder="AH, PN, MNT…"
            autoComplete="off"
            spellCheck={false}
            maxLength={10}
            onChange={(e) => setEditandoVersoes(e.target.value)}
            onKeyDown={tecla(() => setEditandoVersoes(null))}
          />
          <button type="submit" className="apelido-botao">guardar</button>
          <button type="button" className="apelido-botao" onClick={() => setEditandoVersoes(null)}>cancelar</button>
        </form>
      ) : (
        comVersoes && (
          <span className="apelido-linha">
            <small>versões</small>
            {valem.lista.length ? (
              <>
                <b className="apelido-versoes" title={dicaDasVersoes(valem.lista)}>
                  {sufixoDasVersoes(valem.lista)}
                </b>
                {valem.de && <span className="apelido-de">{DE_ONDE[valem.de]}</span>}
              </>
            ) : (
              <span className="apelido-de">a planilha e o roteiro não dizem</span>
            )}
            {podeMudar && (
              <>
                {DAR_AS_VERSOES && (
                  <button type="button" className="apelido-botao" aria-label="Editar as versões" onClick={() => setEditandoVersoes(aMao || codigoDasVersoes(valem.lista).slice(1, -1))}>
                    {valem.lista.length ? 'editar' : 'dar as versões'}
                  </button>
                )}
                {aMao && (
                  <button type="button" className="apelido-botao" title="A planilha da edição ou, sem ela, as artes do roteiro" onClick={() => guardarVersoes('')}>
                    voltar ao inicial
                  </button>
                )}
              </>
            )}
            {conflito && (
              <span className="conflito-versoes">
                {textoDoConflito(conflito, valem.de)}
                {podeMudar && DAR_AS_VERSOES && (
                  <button type="button" className="apelido-botao" onClick={() => guardarVersoes(conflito.doRoteiro)}>
                    usar {conflito.doRoteiro} do roteiro
                  </button>
                )}
              </span>
            )}
          </span>
        )
      )}
      {erro && <span className="apelido-erro" role="alert">{erro}</span>}
    </div>
  );
}

