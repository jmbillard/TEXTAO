/* Os atalhos à vista no rodapé (Jean, 19/12: "pode voltar com o rodapé para isso. sinto falta de
   alguns shortcuts importantes que facilitariam a vida se ficassem exibidos lá…"). Poucos, os que se usam a toda hora em
   cada workspace; o resto continua no "?". Fica antes do "? atalhos" do app, na ponta do rodapé. */
import { ATALHO_DE_COMENTAR, atalho } from '../util';
import { pecaNova } from './pecaNova';
import { useFolha } from './folhaAberta';
import type { Workspace } from './workspaceGuardado';
import './dockDoEditor.css';

type Linha = [tecla: string, nome: string, dica: string, soNasColunas?: true];
const DIVIDIR: Linha = [atalho('Mod-Shift-Enter'), 'dividir colunas', 'Nas colunas: nova divisão aqui, o vídeo e o áudio começam juntos', true];
const ARTE: Linha = [atalho('Mod-u'), 'marcar arte', 'Arte: o selecionado ou, sem seleção, o trecho todo'];
const COMENTAR: Linha = [ATALHO_DE_COMENTAR, 'comentar', 'Comenta o trecho selecionado'];
const BUSCAR: Linha = [atalho('Mod-f'), 'buscar', 'Buscar na folha'];
const SO_A_FOLHA: Linha = [atalho('Mod-Shift-l'), 'só a folha', 'Folha: só a folha, com a cara do .docx (de novo, sai)'];
/** O que vale para quem só lê o roteiro: o resto mexe no texto. */
const DE_QUEM_LE: ReadonlySet<Linha> = new Set([COMENTAR, BUSCAR, SO_A_FOLHA]);
const DO_WORKSPACE: Record<Workspace, Linha[]> = {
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

/** O Ctrl+Enter diz o que faz agora (P3 e P18 do teste de uso, 19/12/2026): "mandar" com o Mandar para aprovar à vista,
    "enviar" com o Enviar (o aprovado), e some quando nenhum dos dois está (em aprovação). */
const DO_CTRL_ENTER: Record<'mandar' | 'enviar', Linha> = {
  mandar: [atalho('Mod-Enter'), 'mandar', 'Mandar para aprovar: abre o resumo do que vai e do que falta'],
  enviar: [atalho('Mod-Enter'), 'enviar', 'Enviar: confere a claquete e põe o roteiro na fila'],
};

/** Os atalhos do workspace, sem os de escrever para quem só lê e sem o dividir fora das Colunas. */
export function atalhosDoRodape(ws: Workspace, { colunas, soLe, enviar }: { colunas: boolean; soLe: boolean; enviar: 'mandar' | 'enviar' | null }): Linha[] {
  return [...DO_WORKSPACE[ws], ...(ws === 'escrita' && enviar ? [DO_CTRL_ENTER[enviar]] : [])].filter((l) => (colunas || !l[3]) && (!soLe || DE_QUEM_LE.has(l)));
}

function Atalhos() {
  const { workspace, visao, escreve, enviarPelaTecla } = useFolha();
  return (
    <>
      {atalhosDoRodape(workspace, { colunas: visao === 'colunas', soLe: !escreve, enviar: enviarPelaTecla }).map(([tecla, nome, dica]) => (
        <span key={nome} className="pr-atalho-do-rodape" title={dica}>
          <kbd>{tecla}</kbd> {nome}
        </span>
      ))}
    </>
  );
}
/** Entra nos atalhos do rodapé da escrita, antes do "? atalhos". */
export const AtalhosDoRodape = pecaNova('AtalhosDoRodape', Atalhos, { como: 'span' });
