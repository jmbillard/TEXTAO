/* Os itens do menu da folha (o clique direito, #460), fora do componente (#612): o tipo do trecho no topo, o recortar,
   copiar e colar, o que se marca no selecionado, nas colunas o que vai para a outra coluna, e o mover e o selecionar
   tudo. Cada item chama as ações de `acoesDoTexto`. */
import type { Editor } from '@tiptap/core';
import { escreverNoOutroLado, NO_OUTRO_LADO, novaDivisao, selecaoNoAudio } from '../editor/colunas';
import { tipoDoNo, trechosDaSelecao } from '../editor/escrita';
import { CICLO_DOS_TIPOS, SOBRE_O_TIPO, type TipoDoTrecho } from '../modelo/trecho';
import { colarNoTexto, copiarNoTexto, fichaNoTexto, marcarComoArte, moverDeColuna, moverNoTexto, outroLado, recortarNoTexto, temSelecao, tipoNoTexto } from './acoesDoTexto';
import type { NomeIcone } from './icones';
import type { ItemDoMenu } from './MenuDeContexto';
import { ATALHO_DE_COMENTAR, atalho } from './util';

/** O ícone de cada tipo do trecho e de cada comando do "/". */
export const ICONE_DO_TIPO: Record<TipoDoTrecho, NomeIcone> = {
  locucao: 'fala',
  arte: 'arte',
  sonora: 'aspas',
  edicao: 'edicao',
  trilha: 'sonoplastia',
  locutor: 'locutor',
  producao: 'producao',
  locacao: 'pino',
  comentario: 'recado',
  texto: 'texto',
};

const SEM_SELECAO = 'Selecione o texto antes';

/** O nome curto de cada tipo, na grade do menu da folha (a variante B do protótipo). */
const NOME_CURTO: Record<TipoDoTrecho, string> = { locucao: 'Locução', arte: 'Arte', sonora: 'Sonora', edicao: 'Edição', trilha: 'Trilha', locutor: 'Locutor', producao: 'Produção', locacao: 'Locação', comentario: 'Design', texto: 'Sem tipo' };

/** Os itens do menu da folha para o cursor e a seleção de agora; `comentar` abre o comentário no trecho. */
export function itensDoMenuDaFolha(editor: Editor, comentar: () => void): ItemDoMenu[] {
  const sel = temSelecao(editor);
  const trechos = trechosDaSelecao(editor.state);
  const tipos = [...new Set(trechos.map((t) => tipoDoNo(t.no).tipo))];
  const um = tipos.length === 1 ? tipos[0] : null;
  const palpite = !!um && trechos.some((t) => !tipoDoNo(t.no).confirmado);
  // o texto volta a ter o foco antes de cada ação: o copiar e o recortar valem para a seleção dele
  const noTexto = (f: () => void) => () => {
    editor.view.focus();
    f();
  };
  // nas colunas (#460): mover para o outro lado, a divisão nova e o que se cria na outra coluna, na mesma linha
  const outro = outroLado(editor);
  const nomeDoOutro = outro === 'video' ? 'vídeo' : 'áudio';
  const doAudio = sel && !!selecaoNoAudio(editor);
  // P34 (teste de uso, 19/12/2026): o tipo do trecho no topo, numerado (antes, no fim, só rolando o menu)
  return [
    ...CICLO_DOS_TIPOS.map(
      (t, i): ItemDoMenu => ({
        nome: SOBRE_O_TIPO[t].nome,
        curto: NOME_CURTO[t],
        grade: true,
        icone: ICONE_DO_TIPO[t],
        tipo: t,
        grupo: i === 0 ? (trechos.length > 1 ? `Tipo dos ${trechos.length} trechos` : 'Tipo do trecho') : undefined,
        // P34: os números escolhem com o menu aberto, como no menu do tipo da margem
        atalho: String((i + 1) % 10),
        marcado: t === um,
        palpite: t === um && palpite,
        explica: SOBRE_O_TIPO[t].dica,
        dados: { 'data-escolha-tipo': t },
        fazer: () => tipoNoTexto(editor, t),
      }),
    ),
    { nome: 'Recortar', icone: 'cortavel', basico: true, separar: true, atalho: atalho('Mod-x'), desligado: !sel, dica: sel ? undefined : SEM_SELECAO, fazer: () => recortarNoTexto(editor) },
    { nome: 'Copiar', icone: 'copiar', basico: true, atalho: atalho('Mod-c'), desligado: !sel, dica: sel ? undefined : SEM_SELECAO, fazer: () => copiarNoTexto(editor) },
    { nome: 'Colar', icone: 'colar', basico: true, atalho: atalho('Mod-v'), fazer: () => void colarNoTexto(editor, false) },
    { nome: 'Colar sem formatação', icone: 'texto', basico: true, atalho: atalho('Mod-Shift-v'), dica: 'Só o texto: sem a arte do sublinhado', fazer: () => void colarNoTexto(editor, true) },
    // P34: "Marcar como arte" (o pedaço do texto), para não repetir o "Arte" do tipo. P35 (teste de uso, 20/12/2026,
    // Jean: "marcar a arte no texto cria uma cópia dela na coluna de vídeo, ao lado da locução"): no áudio das colunas,
    // o selecionado vira uma arte no vídeo, na mesma altura, e o áudio fica igual (antes era o "Criar arte com este texto",
    // um item à parte)
    {
      nome: 'Marcar como arte',
      icone: 'arte',
      tipo: 'arte',
      atalho: atalho('Mod-u'),
      separar: true,
      grupo: sel ? 'Marcar o selecionado' : 'No texto',
      dica: doAudio ? 'Uma cópia do selecionado vira arte no vídeo, ao lado; o áudio fica igual' : sel ? 'A arte no meio da frase' : 'O trecho todo vira (ou deixa de ser) arte',
      fazer: () => marcarComoArte(editor),
    },
    // P32 (teste de uso, 19/12/2026): sem seleção, comenta o trecho inteiro do cursor (como a Arte)
    { nome: 'Comentar', icone: 'comentario', tipo: 'ficha', atalho: ATALHO_DE_COMENTAR, dica: sel ? 'A conversa no trecho; não vai no Enviar' : 'A conversa no trecho todo; não vai no Enviar', fazer: noTexto(comentar) },
    { nome: 'Timecode', icone: 'timecode', tipo: 'edicao', dica: sel ? 'Troca o selecionado pela ficha do timecode' : 'Põe a ficha do timecode no cursor', fazer: () => fichaNoTexto(editor, 'timecode') },
    { nome: 'Arquivo na rede', icone: 'pasta', tipo: 'ficha', dica: sel ? 'Troca o selecionado pelo caminho da rede' : 'Põe o caminho da rede no cursor', fazer: () => fichaNoTexto(editor, 'arquivo') },
    ...(outro
      ? ([
          { nome: `Mover para o ${nomeDoOutro}`, icone: 'moverColuna', dica: sel ? 'O selecionado vai para a outra coluna, na mesma altura' : 'O trecho vai para a outra coluna, na mesma altura', fazer: () => moverDeColuna(editor) },
          { nome: 'Nova divisão aqui', icone: 'divisao', atalho: atalho('Mod-Shift-Enter'), dica: 'O vídeo e o áudio começam juntos aqui (o Enter só desce a linha)', fazer: noTexto(() => novaDivisao(editor)) },
          ...NO_OUTRO_LADO[outro].map(
            (o, i): ItemDoMenu => ({
              // P34: "Criar arte", não "Arte": o nome do tipo é o da grade
              nome: `Criar ${o.nome === 'Design' ? 'recado para o design' : o.nome.toLowerCase()}`,
              icone: o.id === 'timecode' ? 'timecode' : o.id === 'arquivo' ? 'pasta' : ICONE_DO_TIPO[o.tipo],
              tipo: o.tipo,
              separar: i === 0,
              grupo: i === 0 ? `No ${nomeDoOutro} desta linha` : undefined,
              dica: `Cria ${o.nome.toLowerCase()} na coluna do ${nomeDoOutro}, na mesma linha`,
              dados: { 'data-no-outro-lado': o.id },
              fazer: noTexto(() => escreverNoOutroLado(editor, o)),
            }),
          ),
        ] satisfies ItemDoMenu[])
      : []),
    // P12: mover o trecho, o mesmo Alt+Shift+↑ e ↓ da folha (nas Colunas, a linha inteira)
    { nome: 'Subir o trecho', icone: 'subirTrecho', atalho: atalho('Alt-Shift-↑'), separar: true, fazer: () => moverNoTexto(editor, -1) },
    { nome: 'Descer o trecho', icone: 'descerTrecho', atalho: atalho('Alt-Shift-↓'), fazer: () => moverNoTexto(editor, 1) },
    { nome: 'Selecionar tudo', icone: 'selecionarTudo', atalho: atalho('Mod-a'), separar: true, fazer: noTexto(() => editor.commands.selectAll()) },
  ];
}
