/* Os itens do menu da folha (o clique direito, #460), fora do componente (#612): o tipo do trecho no topo, o recortar,
   copiar e colar, o que se marca no selecionado, nas colunas o que vai para a outra coluna, e o mover e o selecionar
   tudo. Cada item chama as ações de `acoesDoTexto`. */
import type { Editor } from '@tiptap/core';
import { escreverNoOutroLado, NO_OUTRO_LADO, novaDivisao, selecaoNoAudio } from '../../editor/colunas';
import { tipoDoNo, trechosDaSelecao } from '../../editor/escrita';
import { CICLO_DOS_TIPOS, SOBRE_O_TIPO, type TipoDoTrecho } from '../../modelo/trecho';
import { ACAO, acaoDoTipo, ICONE_DO_TIPO, noTexto, outroLado, temSelecao, type AcaoDoTexto, type AgoraNoTexto, type PedidosDaFolha } from './acoesDoTexto';
import type { ItemDoMenu } from '../MenuDeContexto';
import { atalho } from '../util';

const SEM_SELECAO = 'Selecione o texto antes';

/** O nome curto de cada tipo, na grade do menu da folha (a variante B do protótipo). */
const NOME_CURTO: Record<TipoDoTrecho, string> = { locucao: 'Locução', arte: 'Arte', sonora: 'Sonora', edicao: 'Edição', trilha: 'Trilha', locutor: 'Locutor', producao: 'Produção', locacao: 'Locação', comentario: 'Design', texto: 'Sem tipo' };

/** O item do menu de uma ação do catálogo: o nome, o ícone, a cor, o atalho e a dica de agora. */
const doCatalogo = (a: AcaoDoTexto, editor: Editor, pedidos: PedidosDaFolha, agora: AgoraNoTexto, mais: Partial<ItemDoMenu> = {}): ItemDoMenu => ({
  nome: a.nome,
  icone: a.icone,
  tipo: a.tipo,
  atalho: a.atalho,
  dica: a.dica?.(agora),
  fazer: () => a.fazer(editor, pedidos),
  ...mais,
});

/** Os itens do menu da folha para o cursor e a seleção de agora; `comentar` abre o comentário no trecho. */
export function itensDoMenuDaFolha(editor: Editor, comentar: () => void): ItemDoMenu[] {
  const sel = temSelecao(editor);
  const trechos = trechosDaSelecao(editor.state);
  const tipos = [...new Set(trechos.map((t) => tipoDoNo(t.no).tipo))];
  const um = tipos.length === 1 ? tipos[0] : null;
  const palpite = !!um && trechos.some((t) => !tipoDoNo(t.no).confirmado);
  // nas colunas (#460): mover para o outro lado, a divisão nova e o que se cria na outra coluna, na mesma linha
  const outro = outroLado(editor);
  const nomeDoOutro = outro === 'video' ? 'vídeo' : 'áudio';
  const doAudio = sel && !!selecaoNoAudio(editor);
  const pedidos: PedidosDaFolha = { comentar };
  const agora: AgoraNoTexto = { sel, doAudio };
  const item = (a: AcaoDoTexto, mais?: Partial<ItemDoMenu>) => doCatalogo(a, editor, pedidos, agora, mais);
  const precisaDeSelecao = { desligado: !sel, dica: sel ? undefined : SEM_SELECAO };
  // P34 (teste de uso, 19/12/2026): o tipo do trecho no topo, numerado (antes, no fim, só rolando o menu)
  return [
    ...CICLO_DOS_TIPOS.map((t, i) =>
      item(acaoDoTipo(t), {
        curto: NOME_CURTO[t],
        grade: true,
        grupo: i === 0 ? (trechos.length > 1 ? `Tipo dos ${trechos.length} trechos` : 'Tipo do trecho') : undefined,
        // P34: os números escolhem com o menu aberto, como no menu do tipo da margem
        atalho: String((i + 1) % 10),
        marcado: t === um,
        palpite: t === um && palpite,
        explica: SOBRE_O_TIPO[t].dica,
        dica: undefined,
        dados: { 'data-escolha-tipo': t },
      }),
    ),
    item(ACAO.recortar, { basico: true, separar: true, ...precisaDeSelecao }),
    item(ACAO.copiar, { basico: true, ...precisaDeSelecao }),
    item(ACAO.colar, { basico: true }),
    item(ACAO['colar-sem-formatacao'], { basico: true }),
    item(ACAO.arte, { separar: true, grupo: sel ? 'Marcar o selecionado' : 'No texto' }),
    item(ACAO.comentar),
    item(ACAO.timecode),
    item(ACAO.arquivo),
    ...(outro
      ? ([
          item(ACAO.mover, { nome: `Mover para o ${nomeDoOutro}` }),
          { nome: 'Nova divisão aqui', icone: 'divisao', atalho: atalho('Mod-Shift-Enter'), dica: 'O vídeo e o áudio começam juntos aqui (o Enter só desce a linha)', fazer: () => noTexto(editor, () => novaDivisao(editor)) },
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
              fazer: () => noTexto(editor, () => escreverNoOutroLado(editor, o)),
            }),
          ),
        ] satisfies ItemDoMenu[])
      : []),
    // P12: mover o trecho, o mesmo Alt+Shift+↑ e ↓ da folha (nas Colunas, a linha inteira)
    item(ACAO.subir, { separar: true }),
    item(ACAO.descer),
    item(ACAO['selecionar-tudo'], { separar: true }),
  ];
}
