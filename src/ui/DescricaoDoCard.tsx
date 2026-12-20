import { useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import { docParaMarkdown, extensoesDaDescricao, markdownParaDoc } from '../editor/descricao';

/* A Descrição do card aberto universal (#253): o micro editor (o editor da escrita, enxuto: src/editor/descricao.ts),
   guardado em markdown e só no PROMeiro. Salva sozinho, um instante depois de parar de digitar (e ao sair do campo),
   sem texto à vista (o "salvando…" e o "salvo" só no aria-live);
   quem só lê vê o texto, com os links abrindo em outra aba. O texto que muda por fora (o desfazer, outra pessoa) entra
   no editor quando ele não está com o foco. */

/** Quanto tempo depois da última tecla a Descrição salva. */
export const SALVA_DEPOIS_MS = 700;

interface Props {
  /** o markdown guardado */
  valor: string;
  /** sem ele, só lê */
  salvar?: (markdown: string) => void;
  /** abre já no campo (o "+ descrição") */
  focar?: boolean;
  /** ao entrar no campo (o card mantém o bloco enquanto se escreve, mesmo com o texto em branco) */
  entrar?: () => void;
  /** ao sair do campo, com o markdown de agora (o card some com o bloco quando ele ficou em branco) */
  sair?: (markdown: string) => void;
}

export function DescricaoDoCard({ valor, salvar, focar = false, entrar, sair }: Props) {
  const guardado = useRef(valor);
  const salvarAgora = useRef(salvar);
  salvarAgora.current = salvar;
  const entrarAgora = useRef(entrar);
  entrarAgora.current = entrar;
  const sairAgora = useRef(sair);
  sairAgora.current = sair;
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [estado, setEstado] = useState<'' | 'salvando…' | 'salvo'>('');
  // o markdown de agora, guardado a cada tecla: ao fechar o card, o editor já pode ter ido embora
  const atual = useRef(valor);
  // as opções do editor são as da primeira vez: o useEditor compara a cada renderização e, se mudam (outro array de
  // extensões, outro conteúdo), refaz as opções do editor, e a seleção do clique se perdia (o Enter ia para o começo)
  const [fixas] = useState(() => ({
    extensions: extensoesDaDescricao(),
    content: markdownParaDoc(valor),
    editable: !!salvar,
    autofocus: focar && !!salvar ? ('end' as const) : false,
    editorProps: { attributes: { class: 'cu-descricao-texto', 'aria-label': 'Descrição', ...(salvar ? { 'aria-multiline': 'true', role: 'textbox' } : {}) } },
  }));
  const editor = useEditor({
    ...fixas,
    onUpdate: ({ editor: e }) => {
      atual.current = docParaMarkdown(e.getJSON());
      if (espera.current) clearTimeout(espera.current);
      espera.current = setTimeout(enviar, SALVA_DEPOIS_MS);
      setEstado('salvando…');
    },
    onFocus: () => entrarAgora.current?.(),
    onBlur: () => {
      enviar();
      sairAgora.current?.(atual.current);
    },
  });
  /** Manda o texto, se mudou do guardado. */
  function enviar() {
    if (espera.current) clearTimeout(espera.current);
    espera.current = null;
    const md = atual.current;
    if (!salvarAgora.current || md === guardado.current) return;
    guardado.current = md;
    salvarAgora.current(md);
    setEstado('salvo');
  }
  // o que mudou por fora entra no editor sem o foco (quem digita não perde o que escreve)
  useEffect(() => {
    if (!editor || editor.isDestroyed || valor === guardado.current) return;
    if (editor.isFocused && espera.current) return;
    guardado.current = valor;
    atual.current = valor;
    editor.commands.setContent(markdownParaDoc(valor), false);
  }, [editor, valor]);
  // só quando muda quem pode escrever: refazer a cada renderização (o `salvar` é outra função a cada vez) mexia na
  // seleção logo depois do clique, e o Enter ia para o começo do texto
  const escreve = !!salvar;
  useEffect(() => {
    if (editor && !editor.isDestroyed && editor.isEditable !== escreve) editor.setEditable(escreve, false);
  }, [editor, escreve]);
  // ao sair (fechar o card), o que falta salvar vai
  const enviarAgora = useRef(enviar);
  enviarAgora.current = enviar;
  useEffect(() => () => enviarAgora.current(), []);
  return (
    <div className={`cu-descricao${salvar ? ' editavel' : ''}`}>
      <EditorContent editor={editor} />
      {/* sem texto à vista: o "salvando…" e o "salvo" só para o leitor de tela */}
      {salvar && (
        <span className="cu-descricao-estado" aria-live="polite">
          {estado}
        </span>
      )}
    </div>
  );
}
