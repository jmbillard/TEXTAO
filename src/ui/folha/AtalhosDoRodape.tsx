/* Os atalhos à vista no rodapé (Jean, 19/12: "pode voltar com o rodapé para isso. sinto falta de
   alguns shortcuts importantes que facilitariam a vida se ficassem exibidos lá…"). Poucos, os que se usam a toda hora em
   cada workspace; o resto continua no "?". Fica antes do "? atalhos" do app, na ponta do rodapé. */
import { useEffect, useState } from 'react';
import { ATALHO_DE_COMENTAR, atalho } from '../util';
import { pecaNova } from './pecaNova';
import './dockDoEditor.css';

type Linha = [tecla: string, nome: string, dica: string, soNasColunas?: true];
const DIVIDIR: Linha = [atalho('Mod-Shift-Enter'), 'dividir colunas', 'Nas colunas: nova divisão aqui, o vídeo e o áudio começam juntos', true];
const ARTE: Linha = [atalho('Mod-u'), 'marcar arte', 'Arte: o selecionado ou, sem seleção, o trecho todo'];
const COMENTAR: Linha = [ATALHO_DE_COMENTAR, 'comentar', 'Comenta o trecho selecionado'];
const BUSCAR: Linha = [atalho('Mod-f'), 'buscar', 'Buscar na folha'];
const SO_A_FOLHA: Linha = [atalho('Mod-Shift-l'), 'só a folha', 'Folha: só a folha, com a cara do .docx (de novo, sai)'];
/** O que vale para quem só lê o roteiro: o resto mexe no texto. */
const DE_QUEM_LE: ReadonlySet<Linha> = new Set([COMENTAR, BUSCAR, SO_A_FOLHA]);
const DO_WORKSPACE: Record<string, Linha[]> = {
  decupagem: [['/', 'timecode e arquivo', 'O / abre os comandos: /timecode marca o TC, /arquivo traz um material da lista'], DIVIDIR, BUSCAR],
  escrita: [
    ['/', 'comandos', 'Comandos: /locucao, /arte, /sonora, /edicao, /trilha, /locutor, /timecode, /arquivo…'],
    ['Tab', 'confirma o tipo', 'Confirma o tipo adivinhado; de novo, abre o menu do tipo'],
    ARTE,
    DIVIDIR,
    COMENTAR,
  ],
  revisao: [BUSCAR, [atalho('Mod-Shift-h'), 'substituir', 'Buscar e substituir'], COMENTAR, SO_A_FOLHA],
};

const lerWorkspace = () => document.documentElement.dataset.prWorkspace ?? 'escrita';
const lerColunas = () => document.querySelector('.texto-escrita')?.getAttribute('data-visao') === 'colunas';
const lerSoLe = () => document.querySelector('.texto-escrita')?.getAttribute('contenteditable') === 'false';
/** O Ctrl+Enter diz o que faz agora (P3 e P18 do teste de uso, 19/12/2026): "mandar" com o Mandar para aprovar à vista,
    "enviar" com o Enviar (o aprovado), e some quando nenhum dos dois está (em aprovação). */
const lerMandar = (): Linha | null =>
  document.querySelector('.escrita-mandar')
    ? [atalho('Mod-Enter'), 'mandar', 'Mandar para aprovar: abre o resumo do que vai e do que falta']
    : document.querySelector('.escrita-enviar')
      ? [atalho('Mod-Enter'), 'enviar', 'Enviar: confere a claquete e põe o roteiro na fila']
      : null;

function Atalhos() {
  const [ws, setWs] = useState(lerWorkspace);
  const [colunas, setColunas] = useState(lerColunas);
  const [mandar, setMandar] = useState(lerMandar);
  const [soLe, setSoLe] = useState(lerSoLe);
  useEffect(() => {
    const o = new MutationObserver(() => (setWs(lerWorkspace()), setColunas(lerColunas()), setSoLe(lerSoLe()), setMandar((m) => (m?.[1] === lerMandar()?.[1] ? m : lerMandar()))));
    o.observe(document.documentElement, { attributes: true, subtree: true, childList: true, attributeFilter: ['data-pr-workspace', 'data-visao', 'contenteditable'] });
    return () => o.disconnect();
  }, []);
  return (
    <>
      {[...(DO_WORKSPACE[ws] ?? DO_WORKSPACE.escrita), ...(ws === 'escrita' && mandar ? [mandar] : [])]
        // quem só lê não vê os atalhos de escrever (o "/", o Tab, a arte, o dividir)
        .filter((l) => (colunas || !l[3]) && (!soLe || DE_QUEM_LE.has(l)))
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
