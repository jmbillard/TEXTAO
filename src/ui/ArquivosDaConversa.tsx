import { useEffect, useRef, useState } from 'react';
import { subirArquivoDaConversa } from '../dados/conversaDoCard';
import { extensao, nomeDaColada, tamanhoEscrito } from '../modelo/anexosDoCard';
import { ARQUIVOS_POR_COMENTARIO, abreNaPagina, mimeNaConversa, recusaDoArquivoDaConversa, tipoNaConversa, type ArquivoDaConversa } from '../modelo/arquivosDaConversa';
import { MiniaturaDoArquivo } from './AnexosDoCard';
import { Dobra } from './ArtesQueRecolhem';
import { Icone } from './icones';
import { PlayerDeVoz } from './MensagemDeVoz';
import { BolinhaDeEstado } from './pecas';
import './conversaDoCard.css';

/* Os arquivos da conversa do card (#526, #527, #529): o que vai junto do comentário. O arquivo sobe assim que entra
   (pelo clipe, pelo colar, pelo soltar ou pelo microfone) e espera em cima do campo, com o × para tirar; o comentário
   sai com o que já subiu. Na conversa, embaixo do texto: a imagem em miniatura; o áudio, o `PlayerDeVoz`; o resto, o
   cartão com o ícone do tipo, o nome, o tamanho e o abrir (o PDF) ou o baixar. */

/** Um arquivo esperando o comentário: a prévia local e, depois de subir, o arquivo guardado. */
export interface ArquivoParaMandar {
  chave: string;
  nome: string;
  tamanho: number;
  /** o endereço local da imagem e do áudio (URL.createObjectURL), enquanto esperam; '' nos outros arquivos */
  previa: string;
  /** a mensagem de voz (#529): a duração gravada, em ms */
  duracao?: number;
  arquivo?: ArquivoDaConversa;
}

/** Os arquivos do próximo comentário: entram, sobem e saem com o comentário (ou no ×). */
export function useArquivosParaMandar(producao: string, avisar: (t: string) => void) {
  const [lista, setLista] = useState<ArquivoParaMandar[]>([]);
  const agora = useRef(lista);
  agora.current = lista;
  useEffect(() => () => agora.current.forEach((x) => URL.revokeObjectURL(x.previa)), []);
  const tirar = (chave: string) =>
    setLista((l) => {
      const x = l.find((y) => y.chave === chave);
      if (x) URL.revokeObjectURL(x.previa);
      return l.filter((y) => y.chave !== chave);
    });
  /** @param duracao a da mensagem de voz (#529), que vai junto ao subir */
  const incluir = (arquivos: File[], duracao?: number) => {
    let cabem = ARQUIVOS_POR_COMENTARIO - agora.current.length;
    for (const f of arquivos) {
      const nome = nomeDaColada(f.name, new Date());
      const recusa = recusaDoArquivoDaConversa({ nome, tamanho: f.size });
      if (recusa) {
        avisar(`Não foi: ${recusa}`);
        continue;
      }
      if (cabem-- <= 0) {
        avisar(`Um comentário leva até ${ARQUIVOS_POR_COMENTARIO} arquivos.`);
        break;
      }
      const chave = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const previa = tipoNaConversa(mimeNaConversa(nome)) === 'arquivo' ? '' : URL.createObjectURL(f);
      setLista((l) => [...l, { chave, nome, tamanho: f.size, previa, duracao }]);
      subirArquivoDaConversa(producao, f, nome, duracao).then(
        (arquivo) => setLista((l) => l.map((x) => (x.chave === chave ? { ...x, arquivo } : x))),
        (e: Error) => {
          avisar(`Não foi ${nome}: ${e.message}`);
          tirar(chave);
        },
      );
    }
  };
  return {
    lista,
    incluir,
    tirar,
    /** o comentário saiu: a espera fica vazia */
    limpar() {
      agora.current.forEach((x) => URL.revokeObjectURL(x.previa));
      setLista([]);
    },
    ids: lista.flatMap((x) => (x.arquivo ? [x.arquivo.id] : [])),
    subindo: lista.some((x) => !x.arquivo),
  };
}

/** O que vai junto do próximo comentário, em cima do campo: a miniatura da imagem, o player do áudio (para ouvir antes
    de mandar) ou o cartão pequeno do arquivo (meio apagados enquanto sobem), com o × para tirar. */
export function ArquivosParaMandar({ lista, tirar }: { lista: readonly ArquivoParaMandar[]; tirar: (chave: string) => void }) {
  if (!lista.length) return null;
  return (
    <ul className="conversa-para-mandar" aria-label="Vai junto do comentário">
      {lista.map((x) => {
        const tipo = tipoNaConversa(mimeNaConversa(x.nome));
        const tirarRotulo = x.duracao ? 'Descartar a mensagem de voz' : `Tirar ${x.nome}`;
        return (
          <li key={x.chave} className={[tipo === 'imagem' ? '' : tipo, x.arquivo ? '' : 'subindo'].filter(Boolean).join(' ') || undefined} aria-busy={!x.arquivo || undefined} title={x.duracao ? undefined : x.nome}>
            {tipo === 'imagem' ? (
              <img src={x.previa} alt={x.nome} />
            ) : tipo === 'audio' ? (
              <PlayerDeVoz src={x.previa} duracao={x.duracao} nome={x.nome} />
            ) : (
              <>
                <MiniaturaDoArquivo nome={x.nome} mime={mimeNaConversa(x.nome)} tam={16} />
                <span className="conversa-para-mandar-nome">
                  <b>{x.nome}</b>
                  <span>{tamanhoEscrito(x.tamanho)}</span>
                </span>
              </>
            )}
            <button type="button" className="conversa-para-mandar-tirar" aria-label={tirarRotulo} title={x.duracao ? 'Descartar' : 'Tirar'} onClick={() => tirar(x.chave)}>
              <Icone nome="fechar" tam={12} traco={2.2} />
            </button>
          </li>
          );
      })}
    </ul>
  );
}

/** O arquivo da conversa e os anexos do card (#530): o que já está no card e o pôr no card. */
export interface ArquivosNoCard {
  /** os arquivos da conversa que estão nos anexos do card (pelo id), com o motivo do Trello que não recebeu */
  postos: ReadonlyMap<string, { trelloFalhou?: string }>;
  /** os que estão indo agora */
  pondo?: ReadonlySet<string>;
  /** sem ele (quem não tem a permissão dos anexos do card), a ação não aparece; a marca, sim */
  por?: (a: ArquivoDaConversa) => void;
}

/** A ação "pôr no card" (#530): fora do card, só o ícone, com o nome no `title`; no card, o ícone e "no card", sem ação
    (pôr de novo não duplica). O Trello que não recebeu ganha a `BolinhaDeEstado` da falta: o "tentar de novo" fica nos
    anexos do card. */
function PorNoCard({ a, noCard }: { a: ArquivoDaConversa; noCard?: ArquivosNoCard }) {
  const posto = noCard?.postos.get(a.id);
  if (posto)
    return (
      <span className="conversa-no-card posto" title={posto.trelloFalhou ? `Está nos anexos do card, mas o Trello não recebeu (${posto.trelloFalhou})` : 'Está nos anexos do card'}>
        {posto.trelloFalhou ? <BolinhaDeEstado estado="falta" /> : <Icone nome="noCard" tam={13} traco={1.9} />}
        no card
      </span>
    );
  if (!noCard?.por) return null;
  const indo = !!noCard.pondo?.has(a.id);
  return (
    <button type="button" className="conversa-no-card" aria-label={`Pôr ${a.nome} no card`} title="Pôr no card" disabled={indo} aria-busy={indo || undefined} onClick={() => noCard.por?.(a)}>
      <Icone nome="noCard" tam={14} traco={1.9} />
    </button>
  );
}

/**
 * A transcrição da mensagem de voz (#531), embaixo do player: "Transcrição a caminho…" enquanto o n8n não devolveu, e o
 * texto quando volta, sem recarregar a conversa. Os dois são `Dobra`: um fecha e o outro abre, no lugar, sem salto.
 * Sem o fluxo (ou com ele fora), o arquivo vem sem nada disso e o bloco nem existe; a que estava a caminho e não veio
 * recolhe a linha e fica sem erro.
 */
function TranscricaoDaVoz({ a }: { a: ArquivoDaConversa }) {
  const texto = a.transcricao ?? '';
  const aCaminho = !!a.transcrevendo && !texto;
  const jaMostrou = useRef(false);
  if (texto || aCaminho) jaMostrou.current = true;
  if (!jaMostrou.current) return null;
  return (
    <div className="conversa-transcricao" data-transcricao={a.id}>
      <Dobra dobrada={!aCaminho}>
        <p className="conversa-transcricao-caminho">Transcrição a caminho…</p>
      </Dobra>
      <Dobra dobrada={!texto}>
        <p className="conversa-transcricao-texto">{texto}</p>
      </Dobra>
    </div>
  );
}

/** Os arquivos de um comentário: a imagem em miniatura; o áudio, o player; o resto, o cartão. O PDF abre numa aba nova,
    como nos anexos do card; o resto baixa com o nome original. #530: cada um com o "pôr no card" (na miniatura, ao lado
    do player e no cartão), ou a marca de que já está no card.
    @param abrir abre a imagem em tela cheia (#528); sem ele, e com Ctrl ou o botão do meio, a imagem abre numa aba nova */
export function ArquivosDoComentario({ arquivos, abrir, noCard }: { arquivos: readonly ArquivoDaConversa[]; abrir?: (id: string) => void; noCard?: ArquivosNoCard }) {
  if (!arquivos.length) return null;
  return (
    <div className={`conversa-arquivos${arquivos.length > 1 ? ' varios' : ''}`}>
      {arquivos.map((a) =>
        tipoNaConversa(a.mime) === 'audio' ? (
          <div key={a.id} className="conversa-voz">
            <div className="conversa-audio" data-arquivo={a.id}>
              <PlayerDeVoz src={a.caminho} duracao={a.duracao} nome={a.nome} />
              <PorNoCard a={a} noCard={noCard} />
            </div>
            <TranscricaoDaVoz a={a} />
          </div>
        ) : tipoNaConversa(a.mime) === 'imagem' ? (
          <span key={a.id} className="conversa-imagem-caixa">
            <a
              className="conversa-imagem"
              href={a.caminho}
              target="_blank"
              rel="noopener"
              title={a.nome}
              data-arquivo={a.id}
              onClick={(e) => {
                if (!abrir || e.ctrlKey || e.metaKey || e.shiftKey) return;
                e.preventDefault();
                abrir(a.id);
              }}
            >
              <img src={a.caminho} alt={a.nome} loading="lazy" />
            </a>
            <PorNoCard a={a} noCard={noCard} />
          </span>
        ) : (
          <div key={a.id} className="conversa-arquivo-cartao">
            <a
              className="conversa-arquivo"
              href={a.caminho}
              {...(abreNaPagina(a.mime) ? { target: '_blank', rel: 'noopener', title: `Abrir ${a.nome}` } : { download: a.nome, title: `Baixar ${a.nome}` })}
              data-arquivo={a.id}
            >
              <MiniaturaDoArquivo nome={a.nome} mime={a.mime} tam={18} />
              <span className="conversa-arquivo-nome">
                <b>{a.nome}</b>
                <span>{[tamanhoEscrito(a.tamanho), extensao(a.nome).toUpperCase()].filter(Boolean).join(' · ')}</span>
              </span>
              <Icone nome={abreNaPagina(a.mime) ? 'expandir' : 'baixar'} tam={16} traco={1.8} />
            </a>
            <PorNoCard a={a} noCard={noCard} />
          </div>
        ),
      )}
    </div>
  );
}
