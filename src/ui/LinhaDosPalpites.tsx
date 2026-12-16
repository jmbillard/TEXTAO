import { useEffect, useRef, useState } from 'react';
import type { Editor } from '@tiptap/core';
import { confirmarOsPalpites, trechosEmPalpiteNoDoc } from '../editor/escrita';
import { useVersaoDoEditor } from './EscritaNaFolha';
import { Icone } from './icones';
import { BolinhaDeEstado } from './pecas';
import { atalho, plural, semMovimento } from './util';
import { DURACAO_VAGA, Vagas } from './vagas';
import './linhaDosPalpites.css';

/* A linha dos palpites (#460, D2a; peça nova do protótipo): depois de colar, a tira embaixo da barra da folha diz
   quantos trechos ficaram com o tipo em palpite ("?" na margem), com "Ver um por um", "Confirmar todos" e o ×. Ela abre
   e fecha a vaga dela (`Vagas`). O "Confirmar todos" fecha a vaga primeiro e só depois confirma: os "?" da margem
   redesenhados no mesmo quadro travariam o deslize da folha. A mesma tira de estado da página (`escrita-so-lendo`). */

/** A partir de quantos palpites a linha aparece. */
const MINIMO = 2;

/**
 * @param n quantos trechos estão em palpite agora
 * @param aberta a linha foi pedida (depois de colar) e ninguém a fechou
 * @param verUmPorUm leva ao próximo trecho em palpite
 * @param confirmarTodos confirma os palpites (chamado depois que a vaga fecha)
 * @param fechar o ×: a linha some, os palpites ficam na margem
 */
export function LinhaDosPalpites({ n, aberta, verUmPorUm, confirmarTodos, fechar }: { n: number; aberta: boolean; verUmPorUm: () => void; confirmarTodos: () => void; fechar: () => void }) {
  const [confirmando, setConfirmando] = useState(false);
  // enquanto a vaga fecha, a linha continua dizendo o número de antes
  const ultimo = useRef(n);
  const aparece = aberta && !confirmando && n >= MINIMO;
  if (aparece) ultimo.current = n;
  const pedido = useRef(confirmarTodos);
  pedido.current = confirmarTodos;
  useEffect(() => {
    if (!confirmando) return;
    const t = setTimeout(
      () => {
        pedido.current();
        setConfirmando(false);
      },
      semMovimento() ? 0 : DURACAO_VAGA + 30,
    );
    return () => clearTimeout(t);
  }, [confirmando]);
  return (
    <Vagas itens={aparece ? ['palpites'] : []} chave={(k) => k}>
      {() => (
        <div className="linha-dos-palpites-vaga">
          <p className="escrita-so-lendo linha-dos-palpites" role="status">
            <BolinhaDeEstado estado="palpite" tam="ficha" />
            <span className="linha-dos-palpites-texto">
              <b>{plural(ultimo.current, 'trecho', 'trechos')}</b> com o tipo em palpite, com o "?" na margem.
            </span>
            <span className="linha-dos-palpites-acoes">
              <button type="button" className="botao-texto" onClick={verUmPorUm}>
                Ver um por um
              </button>
              <button type="button" className="botao" onClick={() => setConfirmando(true)}>
                Confirmar todos
              </button>
              <button type="button" className="botao-icone pequeno" aria-label="Fechar o aviso dos palpites" title="Fechar (os palpites ficam na margem)" onClick={fechar}>
                <Icone nome="fechar" tam={14} traco={2} />
              </button>
            </span>
          </p>
        </div>
      )}
    </Vagas>
  );
}

/**
 * A linha na folha de escrita: abre a cada `pedido` (o colar, o começo lido de um arquivo) e conta os palpites ao vivo.
 * O "Ver um por um" leva ao próximo trecho em palpite depois do cursor (do fim, volta ao primeiro).
 */
export function LinhaDosPalpitesDaFolha({ editor, pedido, avisar }: { editor: Editor; pedido: number; avisar: (t: string) => void }) {
  useVersaoDoEditor(editor);
  const [aberta, setAberta] = useState(false);
  useEffect(() => setAberta(pedido > 0), [pedido]);
  const posicoes = trechosEmPalpiteNoDoc(editor.state.doc);
  const verUmPorUm = () => {
    if (!posicoes.length) return;
    const daqui = editor.state.selection.from;
    const pos = posicoes.find((p) => p + 1 > daqui) ?? posicoes[0];
    editor.chain().setTextSelection(pos + 1).focus(undefined, { scrollIntoView: false }).run();
    const el = editor.view.nodeDOM(pos);
    if (el instanceof HTMLElement) el.scrollIntoView({ block: 'center', behavior: semMovimento() ? 'auto' : 'smooth' });
  };
  const confirmarTodos = () => {
    setAberta(false);
    const n = confirmarOsPalpites(editor);
    if (n) avisar(`${plural(n, 'tipo confirmado', 'tipos confirmados')}. ${atalho('Mod-z')} desfaz.`);
  };
  return <LinhaDosPalpites n={posicoes.length} aberta={aberta} verUmPorUm={verUmPorUm} confirmarTodos={confirmarTodos} fechar={() => setAberta(false)} />;
}
