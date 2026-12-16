import type { Editor } from '@tiptap/core';
import { artesDoTexto, contagemDoTexto, duracaoLegivel } from '../modelo/trecho';
import type { NoJSON } from '../modelo/tipos';
import { Atalhos } from './Atalhos';
import { useVersaoDoEditor } from './EscritaNaFolha';
import { visaoDe } from '../editor/colunas';
import { ATALHO_DE_COMENTAR, atalho } from './util';

/* O rodapé da folha de escrita (saiu da `EscritaNaFolha`, #460): as contagens e os atalhos. */

const numero = (n: number) => n.toLocaleString('pt-BR');

/** O rodapé da folha, o mesmo da revisão (`estatisticas`): as palavras, as da locução, o tempo de leitura e as artes; e
    os atalhos à vista, com o cartão "?". */
export function RodapeDaEscrita({ editor, escreve = true, comenta = true }: { editor: Editor; escreve?: boolean; comenta?: boolean }) {
  useVersaoDoEditor(editor);
  const doc = editor.getJSON() as NoJSON;
  const c = contagemDoTexto(doc);
  const nArtes = artesDoTexto(doc).length;
  return (
    <>
      <footer className="estatisticas rodape-da-escrita" aria-label="Números do roteiro">
        <span>
          <b>{numero(c.palavras)}</b> {c.palavras === 1 ? 'palavra' : 'palavras'}
        </span>
        <span>
          <b>{numero(c.locucao)}</b> na locução
        </span>
        <span className="tempo">
          ≈ <b>{duracaoLegivel(c.segundos)}</b> de leitura
        </span>
        <span>
          <b>{nArtes}</b> {nArtes === 1 ? 'arte' : 'artes'}
        </span>
        {/* os atalhos à vista: em leitura (quem só lê, o envio aberto pela Pauta), só os que valem nela; o comentar, para
            quem pode comentar */}
        <span className="dir atalhos-da-escrita">
          {escreve && (
            <>
              <span>
                <kbd>/</kbd> comandos
              </span>
              <span>
                <kbd>Tab</kbd> confirma ou troca o tipo
              </span>
              <span>
                <kbd>{atalho('Mod-u')}</kbd> arte
              </span>
              {visaoDe(editor) === 'colunas' && (
                <span>
                  <kbd>{atalho('Mod-Shift-Enter')}</kbd> divisão
                </span>
              )}
            </>
          )}
          {comenta && (
            <span>
              <kbd>{ATALHO_DE_COMENTAR}</kbd> comenta
            </span>
          )}
          <span>
            <kbd>{atalho('Mod-Shift-l')}</kbd> Folha
          </span>
          <span>
            <kbd>?</kbd> atalhos
          </span>
        </span>
      </footer>
      <Atalhos tela={escreve ? 'escrita' : 'leitura'} comenta={comenta} />
    </>
  );
}
