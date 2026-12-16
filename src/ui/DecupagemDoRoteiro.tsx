import { useMemo, useState } from 'react';
import type { Editor } from '@tiptap/react';
import { blocosDaDecupagem } from '../modelo/blocosDaDecupagem';
import type { GrupoDaDecupagem, LinhaDaDecupagem } from '../modelo/materialDoRoteiro';
import { CartaoQueRecolhe } from './ArtesQueRecolhem';
import { BotaoDeCopiar } from './CaminhosDaArte';
import { plural, semMovimento } from './util';

/* Os blocos de decupagem do roteiro (#228), na lateral da tela do roteiro (#248: a mesma na revisão e na leitura, à
   direita): o bloco, a entrada e a saída (cada uma com o copiar) e a observação; o clique no bloco leva à linha dele na
   folha. Sem nenhum, nada aparece. */

/** Leva a folha até a linha (a posição no texto) e a realça por um instante (também o Material da edição). O realce é uma marca por cima da linha,
    dentro da folha, e não uma classe na linha: no texto que se edita, o ProseMirror redesenha a linha e a tiraria. */
export function irALinha(editor: Editor, onde: number) {
  const el = editor.view.nodeDOM(onde);
  if (!(el instanceof HTMLElement)) return;
  el.scrollIntoView({ block: 'center', behavior: semMovimento() ? 'auto' : 'smooth' });
  // a folha da revisão ou o corpo da folha de escrita (fora do texto que se edita)
  const folha = el.closest<HTMLElement>('.folha, .folha-escrita-corpo') ?? el.parentElement;
  if (!folha) return;
  folha.querySelector(':scope > .linha-realcada')?.remove();
  const r = el.getBoundingClientRect();
  const f = folha.getBoundingClientRect();
  const marca = document.createElement('span');
  marca.className = 'linha-realcada';
  marca.setAttribute('aria-hidden', 'true');
  Object.assign(marca.style, { top: `${r.top - f.top - 2}px`, left: `${r.left - f.left - 4}px`, width: `${r.width + 8}px`, height: `${r.height + 4}px` });
  folha.appendChild(marca);
  setTimeout(() => marca.remove(), 1600);
}

/** Os trechos do texto, cada um com a posição dele (a quebra de linha dentro do trecho vira "\n"). */
function trechosDo(editor: Editor) {
  const trechos: { texto: string; onde: number }[] = [];
  editor.state.doc.descendants((no, pos) => {
    if (!no.isTextblock) return true;
    trechos.push({ texto: no.textBetween(0, no.content.size, '\n', '\n'), onde: pos });
    return false;
  });
  return trechos;
}

/**
 * Os blocos de decupagem, no cartão que recolhe (a mesma peça da lista das artes).
 * @param versao muda quando o texto muda: os blocos se leem de novo
 */
export function BlocosDaDecupagem({ editor, versao }: { editor: Editor | null; versao: unknown }) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const blocos = useMemo(() => (editor ? blocosDaDecupagem(trechosDo(editor)) : []), [editor, versao]);
  const [recolhida, setRecolhida] = useState(false);
  if (!editor || !blocos.length) return null;
  return (
    <CartaoQueRecolhe n={blocos.length} palavras={['bloco', 'blocos']} rotulo="Blocos de decupagem" className="blocos-da-decupagem" bloco recolhida={recolhida} alternar={() => setRecolhida((r) => !r)}>
      <ol className="bdd-lista">
        {blocos.map((b, i) => (
          <li key={`${b.onde}-${i}`} className="bdd-item" style={{ '--ordem': Math.min(i, 10) } as React.CSSProperties}>
            <button type="button" className="bdd-ir" onClick={() => irALinha(editor, b.onde)}>
              <b className="bdd-bloco">{b.rotulo}</b>
              {b.observacao && <span className="bdd-obs">{b.observacao}</span>}
            </button>
            <span className="bdd-tcs">
              <BotaoDeCopiar texto={b.entrada} rotulo={b.entrada} descricao={`Copiar a entrada do ${b.rotulo} (${b.entrada})`} />
              {b.saida && (
                <>
                  <span className="bdd-ate" aria-hidden="true">
                    –
                  </span>
                  <BotaoDeCopiar texto={b.saida} rotulo={b.saida} descricao={`Copiar a saída do ${b.rotulo} (${b.saida})`} />
                </>
              )}
            </span>
          </li>
        ))}
      </ol>
    </CartaoQueRecolhe>
  );
}

/**
 * A decupagem da edição (#460), no mesmo cartão: todo TC do roteiro, o de fala e o de imagem, com a origem, na tabela da
 * decupagem da revisão (o número, o TC, a origem e o que é: a fala com quem fala embaixo, ou a imagem em itálico). Na
 * lateral estreita, cada TC numa linha, com a origem e a fala embaixo; longa, os grupos "Falas" e "Imagens".
 */
export function DecupagemDaEdicao({ linhas, recolhida, alternar }: { linhas: readonly (LinhaDaDecupagem | GrupoDaDecupagem)[]; recolhida: boolean; alternar: () => void }) {
  const n = linhas.filter((l) => !('grupo' in l)).length;
  return (
    <CartaoQueRecolhe
      className="decupagem-da-edicao"
      n={n}
      palavras={['TC', 'TCs']}
      rotulo="Decupagem"
      bloco
      cabeca={{ icone: 'relogio', seta: 'na-ponta', estado: `${plural(n, 'TC', 'TCs')} com a origem`, ajuda: 'Todo TC do roteiro, o de fala e o de imagem, com a origem: a do próprio TC ou o arquivo citado no texto.' }}
      recolhida={recolhida}
      alternar={alternar}
    >
      <div className="decupagem">
        <div className="rola">
          <table>
            <thead>
              <tr>
                <th />
                <th>TC</th>
                <th>Origem</th>
                <th>Fala ou imagem</th>
              </tr>
            </thead>
            <tbody>
              {linhas.map((l, i) =>
                'grupo' in l ? (
                  <tr key={i} className="decupagem-grupo">
                    <th colSpan={4} scope="colgroup">
                      {l.grupo}
                    </th>
                  </tr>
                ) : (
                  <tr key={i} data-tipo={l.tipo}>
                    <td className="n">{l.n}</td>
                    <td className="tc">
                      {l.tcs.map((tc, k) => (
                        <span key={k}>{tc}</span>
                      ))}
                    </td>
                    <td className="orig">
                      {l.origem}
                      {l.origemIncerta && (
                        <i className="decupagem-incerta" title="O roteiro cita mais de um arquivo: confira">
                          {' '}
                          ?
                        </i>
                      )}
                    </td>
                    <td className="fala">
                      {l.tipo === 'imagem' ? <span className="decupagem-imagem">{l.fala}</span> : l.fala}
                      {l.quem && <small>{l.quem}</small>}
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      </div>
    </CartaoQueRecolhe>
  );
}
