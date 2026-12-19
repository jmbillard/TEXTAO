/* Peça nova do protótipo: os atalhos à vista no rodapé (Jean, 19/12: "pode voltar com o rodapé para isso. sinto falta de
   alguns shortcuts importantes que facilitariam a vida se ficassem exibidos lá…"). Poucos, os que se usam a toda hora em
   cada workspace; o resto continua no "?". Fica antes do "? atalhos" do app, na ponta do rodapé. */
import { useEffect, useState } from 'react';
import { ATALHO_DE_COMENTAR, atalho } from '../../../src/ui/util';
import { pecaNova } from '../base/pecaNova';
import './dockDoEditor.css';

type Linha = [tecla: string, nome: string, dica: string, soNasColunas?: true];
const DIVIDIR: Linha = [atalho('Mod-Shift-Enter'), 'dividir colunas', 'Nas colunas: nova divisão aqui, o vídeo e o áudio começam juntos', true];
const ARTE: Linha = [atalho('Mod-u'), 'marcar arte', 'Arte: o selecionado ou, sem seleção, o trecho todo'];
const COMENTAR: Linha = [ATALHO_DE_COMENTAR, 'comentar', 'Comenta o trecho selecionado'];
const BUSCAR: Linha = [atalho('Mod-f'), 'buscar', 'Buscar na folha'];
const DO_WORKSPACE: Record<string, Linha[]> = {
  decupagem: [['/', 'timecode e arquivo', 'O / abre os comandos: /timecode marca o TC, /arquivo traz um material da lista'], DIVIDIR, BUSCAR],
  escrita: [
    ['/', 'comandos', 'Comandos: /locucao, /arte, /sonora, /edicao, /trilha, /locutor, /timecode, /arquivo…'],
    ['Tab', 'confirma o tipo', 'Confirma o tipo adivinhado; de novo, troca pelo próximo'],
    ARTE,
    DIVIDIR,
    COMENTAR,
    [atalho('Mod-Enter'), 'enviar', 'Enviar: confere a claquete e põe o roteiro na fila'],
  ],
  revisao: [BUSCAR, [atalho('Mod-Shift-h'), 'substituir', 'Buscar e substituir'], COMENTAR, [atalho('Mod-Shift-l'), 'só a folha', 'Folha: só a folha, com a cara do .docx (de novo, sai)']],
};

const lerWorkspace = () => document.documentElement.dataset.prWorkspace ?? 'escrita';
const lerColunas = () => document.querySelector('.texto-escrita')?.getAttribute('data-visao') === 'colunas';

function Atalhos() {
  const [ws, setWs] = useState(lerWorkspace);
  const [colunas, setColunas] = useState(lerColunas);
  useEffect(() => {
    const o = new MutationObserver(() => (setWs(lerWorkspace()), setColunas(lerColunas())));
    o.observe(document.documentElement, { attributes: true, subtree: true, attributeFilter: ['data-pr-workspace', 'data-visao'] });
    return () => o.disconnect();
  }, []);
  return (
    <>
      {(DO_WORKSPACE[ws] ?? DO_WORKSPACE.escrita)
        .filter((l) => colunas || !l[3])
        .map(([tecla, nome, dica]) => (
        <span key={nome} className="pr-atalho-do-rodape" title={dica}>
          <kbd>{tecla}</kbd> {nome}
        </span>
      ))}
    </>
  );
}
/** Entra nos atalhos do rodapé do app (o main.tsx põe), antes do "? atalhos". */
export const AtalhosDoRodape = pecaNova('AtalhosDoRodape', Atalhos, { como: 'span' });
