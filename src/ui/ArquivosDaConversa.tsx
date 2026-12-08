import { useEffect, useRef, useState } from 'react';
import { subirArquivoDaConversa } from '../dados/conversaDoCard';
import { extensao, nomeDaColada, tamanhoEscrito } from '../modelo/anexosDoCard';
import { ARQUIVOS_POR_COMENTARIO, abreNaPagina, mimeNaConversa, recusaDoArquivoDaConversa, tipoNaConversa, type ArquivoDaConversa } from '../modelo/arquivosDaConversa';
import { MiniaturaDoArquivo } from './AnexosDoCard';
import { Icone } from './icones';
import './conversaDoCard.css';

/* Os arquivos da conversa do card (#526, #527): o que vai junto do comentário. O arquivo sobe assim que entra (pelo
   clipe, pelo colar ou pelo soltar) e espera em cima do campo, com o × para tirar; o comentário sai com o que já subiu.
   Na conversa, embaixo do texto: a imagem em miniatura; o resto, o cartão com o ícone do tipo, o nome, o tamanho e o
   abrir (o PDF) ou o baixar. */

/** Um arquivo esperando o comentário: a prévia local e, depois de subir, o arquivo guardado. */
export interface ArquivoParaMandar {
  chave: string;
  nome: string;
  tamanho: number;
  /** o endereço local da imagem (URL.createObjectURL), enquanto ela espera; '' no arquivo que não é imagem */
  previa: string;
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
  const incluir = (arquivos: File[]) => {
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
      const previa = tipoNaConversa(mimeNaConversa(nome)) === 'imagem' ? URL.createObjectURL(f) : '';
      setLista((l) => [...l, { chave, nome, tamanho: f.size, previa }]);
      subirArquivoDaConversa(producao, f, nome).then(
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

/** O que vai junto do próximo comentário, em cima do campo: a miniatura da imagem ou o cartão pequeno do arquivo (meio
    apagados enquanto sobem), com o × para tirar. */
export function ArquivosParaMandar({ lista, tirar }: { lista: readonly ArquivoParaMandar[]; tirar: (chave: string) => void }) {
  if (!lista.length) return null;
  return (
    <ul className="conversa-para-mandar" aria-label="Vai junto do comentário">
      {lista.map((x) => (
        <li key={x.chave} className={[x.previa ? '' : 'arquivo', x.arquivo ? '' : 'subindo'].filter(Boolean).join(' ') || undefined} aria-busy={!x.arquivo || undefined} title={x.nome}>
          {x.previa ? (
            <img src={x.previa} alt={x.nome} />
          ) : (
            <>
              <MiniaturaDoArquivo nome={x.nome} mime={mimeNaConversa(x.nome)} tam={16} />
              <span className="conversa-para-mandar-nome">
                <b>{x.nome}</b>
                <span>{tamanhoEscrito(x.tamanho)}</span>
              </span>
            </>
          )}
          <button type="button" className="conversa-para-mandar-tirar" aria-label={`Tirar ${x.nome}`} title="Tirar" onClick={() => tirar(x.chave)}>
            <Icone nome="fechar" tam={12} traco={2.2} />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Os arquivos de um comentário: a imagem em miniatura; o resto, o cartão. O PDF abre numa aba nova, como nos anexos do
    card; o resto baixa com o nome original.
    @param abrir abre a imagem em tela cheia (#528); sem ele, e com Ctrl ou o botão do meio, a imagem abre numa aba nova */
export function ArquivosDoComentario({ arquivos, abrir }: { arquivos: readonly ArquivoDaConversa[]; abrir?: (id: string) => void }) {
  if (!arquivos.length) return null;
  return (
    <div className={`conversa-arquivos${arquivos.length > 1 ? ' varios' : ''}`}>
      {arquivos.map((a) =>
        tipoNaConversa(a.mime) === 'imagem' ? (
          <a
            key={a.id}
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
        ) : (
          <a
            key={a.id}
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
        ),
      )}
    </div>
  );
}
