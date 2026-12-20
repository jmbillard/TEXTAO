import { atracaoEExibicao } from '../modelo/progressoDaClaquete';
import { acharPrograma, programasConhecidos } from '../modelo/vocabularios';
import { estadoDasArtes } from '../modelo/estadoDasListas';
import { caminhoParaOTexto, chaveDoTamanho, comORegistrado, EVENTO_DA_ORIGEM_DO_TC, listaDosArquivos, type ItemDosArquivos, type OrigemDoTc as OrigemDoTc_, dadosComOCaminhoNovo, oQueTirarDoTrecho, pastaParaOAdicionado, tcsQuePerdemAOrigem, textoParaInserir } from '../modelo/arquivoAdicionado';
import { chaveDoTcSemArquivo } from '../editor/tcSemArquivo';
import { propostaDaClaquete } from '../modelo/enviar';
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import type { Editor } from '@tiptap/core';
import type { Node as NoPM } from '@tiptap/pm/model';
import { closeHistory } from '@tiptap/pm/history';
import type { EnviosDoEscrito } from '../dados/armazenamento';
import { listarMarcas } from '../editor/extensoes';
import { artesNaLista, type ArteNaLista } from './artesNaLista';
import { chaveDeArte } from '../modelo/diferencas';
import { duracaoDaChamada, folgaDoTempo, seloDaChamada, tempoDaChamada } from '../modelo/tempoDaChamada';
import { arquivosDoRoteiro, decupagemDaEdicao, origemPeloArquivo, type ArquivoDoRoteiro, type LinhaDaDecupagem } from '../modelo/materialDoRoteiro';
import { fichasDoTexto, nomeDoArquivo } from '../modelo/trecho';
import { nomesDosTipos, type DadosDoArquivo, type Meta, type NoJSON } from '../modelo/tipos';
import { AJUDA_DAS_ARTES, ArtesQueRecolhem, CartaoQueRecolhe, useArtesRecolhidas } from './ArtesQueRecolhem';
import { lembrarArtesRecolhidas } from '../dados/armazenamento';
import { useFolhaAberta, type IdDaLista } from './folha/folhaAberta';
import { IDS_DAS_LISTAS } from './folha/estadoDaFolha';
import { mostrarALista } from './folha/mostrarALista';
import { CartaoDaDecupagem, DecupagemDaEdicao, type DecupagemLida, type OrigemDoTc } from './DecupagemDoRoteiro';
import { useColunaQueCabe } from './colunaQueCabe';
import { useDocDoEditor } from './docDoEditor';
import { EnviosDaEscrita } from './EnviarDaEscrita';
import { useRecolhidoNoNavegador } from './guardadoNoNavegador';
import { irAoTrecho, posDoTrecho, trechosComPosicao } from './irAoTrecho';
import { MaterialDoRoteiro, TIPO_DO_ITEM_ARRASTADO } from './MaterialDoRoteiro';
import { Claquete, type NaEscrita } from './pecas';
import { ReguaDoTempo, TempoEmNumero } from './ReguaDoTempo';
import { atalho, semMovimento } from './util';
import { Vagas } from './vagas';

/* O lado da folha de escrita (saiu da `TelaDeEscrita` e da `EscritaNaFolha`, #460). A lateral fica parada (D3a): nada
   abre ou recolhe sozinho; recolhido, cada cartão mostra o número que importa, e só a pessoa abre e fecha (o navegador
   lembra). Na ordem: a claquete preta, só para ler (a claquete se escreve no título); o Tempo, com a régua; os Arquivos
   citados no texto; o andamento da arte com os envios (#194); e as Artes (#190). No tablet e no celular, a claquete sobe para cima da folha (CSS).
   A edição (#460), que lê o último aprovado: a claquete só para ler, o Material primeiro (com o ponto de montagem do MC
   deste computador), o Tempo e as Artes; abaixo de 1000 px, a lateral vem antes da folha.
   A Decupagem é sempre o último cartão (o protótipo do editor de texto): de 1000 px para cima, os TCs do texto; abaixo,
   na edição, a tabela com todo TC (na escrita, ela fica no "···").
   De 1180 px para cima, a lateral cabe entre o alto da janela e o rodapé e rola por dentro (o `useColunaQueCabe`). */

/** O que fica livre embaixo da lateral: o rodapé da escrita (34 px) e o respiro acima dele. É também o pé da grade da
    escrita (escrita.css): no fim da página, a lateral não sobe além do alto da janela. */
const PE_DA_LATERAL = 34 + 32;

/** O recolhido de um cartão e o trocar dele. */
type Recolhido = [boolean, () => void];

/** O que a claquete da escrita mostra e muda (na edição, #460, só mostra). */
export interface ClaqueteNoLado {
  meta: Meta;
  /** quem escreve (a redação) */
  autor: string;
  /** sem ele (a edição), a claquete só se lê */
  trocar?: () => void;
  /** a claquete escrita na própria claquete (19/12/2026): muda o título, como o campo do título da folha */
  mudarTitulo?: (titulo: string) => void;
  mudarMeta?: (parte: Partial<Meta>) => void;
  escolherPraca?: (praca: string) => void;
  pracaTravada?: string;
  /** a praça que o aprovador trocou, antes de aprovar */
  praca: string;
  /** o Mandar pediu a praça que falta: o seletor fica marcado */
  pracaPedida?: boolean;
}

interface Props {
  id: string;
  /** o andamento da arte e os envios, depois do primeiro Enviar */
  comEnvios: boolean;
  /** muda a cada envio feito: os envios são relidos */
  vezDosEnvios: number;
  aoLerEnvios: (e: EnviosDoEscrito) => void;
  editor: Editor | null;
  escreve: boolean;
  arteAberta: string | null;
  abrirArte: (id: string | null) => void;
  claquete?: ClaqueteNoLado;
  /** a duração escolhida (a do envio, sem a claquete) */
  duracaoAlvoSeg: number | null;
  /** a edição, que lê o último aprovado: o Material (no lugar dos Arquivos) e a Decupagem */
  edicao?: boolean;
  /** o aviso do copiar caminho */
  avisar: (texto: string) => void;
  /** a Decupagem no cartão da lateral (de 1000 px para cima): os TCs lidos e o arrasto de quem escreve */
  decupagem?: { lida: DecupagemLida; arrasta: boolean };
}

export function LadoDaEscrita({ id, comEnvios, vezDosEnvios, aoLerEnvios, editor, escreve, arteAberta, abrirArte, claquete, duracaoAlvoSeg, edicao, avisar, decupagem }: Props) {
  const eu = useRef<HTMLElement>(null);
  useColunaQueCabe(eu, eu, 'lateral', { alto: 16, pe: PE_DA_LATERAL });
  // o recolhido de cada cartão mora aqui (cada um lembrado neste navegador): a Dock desdobra a lista que ela abre
  const claqueteRecolhida = useRecolhidoNoNavegador('promeiro:escrita.claquete');
  const arquivosRecolhidos = useRecolhidoNoNavegador(edicao ? 'promeiro:escrita.material' : 'promeiro:escrita.arquivos', edicao);
  const tempoRecolhido = useRecolhidoNoNavegador('promeiro:escrita.tempo');
  const decupagemRecolhida = useRecolhidoNoNavegador('promeiro:escrita.decupagem-na-lateral', true, 'promeiro:escrita.decupagem-ao-lado');
  const aprovadoRecolhido = useRecolhidoNoNavegador('promeiro:escrita.decupagem', true);
  const artesRecolhidas = useArtesRecolhidas(true);
  const comDecupagem = !!decupagem || (!!edicao && !!editor);
  const cartoes: Partial<Record<IdDaLista, [boolean, () => void]>> = {
    claquete: claqueteRecolhida,
    arquivos: arquivosRecolhidos,
    tempo: tempoRecolhido,
    artes: [artesRecolhidas, () => void lembrarArtesRecolhidas(!artesRecolhidas, true)],
    decupagem: decupagem ? decupagemRecolhida : aprovadoRecolhido,
  };
  // os filhos da lateral, na ordem em que entram (os envios não são uma lista da Dock)
  const ordem: (IdDaLista | null)[] = editor
    ? [...(claquete ? ['claquete' as const] : []), ...(edicao ? ['arquivos' as const] : []), 'tempo', ...(edicao ? [] : ['arquivos' as const]), ...(comEnvios ? [null] : []), 'artes', ...(comDecupagem ? ['decupagem' as const] : [])]
    : comEnvios
      ? [null]
      : [];
  useListasNaLateral(eu, ordem, cartoes);
  return (
    <aside ref={eu} className="escrita-lado" aria-label="Ao lado do roteiro" data-edicao={edicao ? '' : undefined}>
      {claquete && editor && <ClaqueteDaFolha editor={editor} recolhido={claqueteRecolhida} {...claquete} />}
      {edicao && editor && <MaterialDoLado editor={editor} recolhido={arquivosRecolhidos} edicao avisar={avisar} meta={claquete?.meta} />}
      {editor && <CartaoDoTempo editor={editor} recolhido={tempoRecolhido} duracaoAlvoSeg={duracaoAlvoSeg} />}
      {!edicao && editor && <MaterialDoLado editor={editor} recolhido={arquivosRecolhidos} avisar={avisar} meta={claquete?.meta} mudarMeta={escreve ? claquete?.mudarMeta : undefined} />}
      {comEnvios && <EnviosDaEscrita id={id} vez={vezDosEnvios} aoLer={aoLerEnvios} />}
      {editor && <ArtesDaEscrita editor={editor} escreve={escreve} arteAberta={arteAberta} abrirArte={abrirArte} />}
      {decupagem ? <DecupagemNaLateral editor={editor} recolhido={decupagemRecolhida} edicao={!!edicao} origens={claquete?.meta.origensDosTcs} {...decupagem} /> : edicao && editor && <DecupagemDoAprovado editor={editor} recolhido={aprovadoRecolhido} origens={claquete?.meta.origensDosTcs} />}
    </aside>
  );
}

/** As listas da lateral e a Dock (#612): esconde e mostra cada cartão abrindo e fechando a vaga dele (`mostrarALista`),
    desdobra e rola até a lista que a Dock abre, e conta à Dock quais estão recolhidas. `ordem`: o id de cada filho da
    lateral, na ordem do render. */
function useListasNaLateral(eu: RefObject<HTMLElement | null>, ordem: readonly (IdDaLista | null)[], cartoes: Partial<Record<IdDaLista, [boolean, () => void]>>) {
  const folha = useFolhaAberta();
  const listas = folha?.listas;
  // a lateral se apresenta à folha: a busca solta e a gaveta da Dock medem por ela
  const guardar = folha?.guardarLateral;
  useEffect(() => {
    if (!guardar) return;
    guardar(eu.current);
    return () => guardar(null);
  }, [guardar, eu]);
  const chave = ordem.join();
  const elementos = () => {
    const filhos = eu.current ? [...eu.current.children] : [];
    return new Map(ordem.flatMap((id, i) => (id && filhos[i] ? [[id, filhos[i] as HTMLElement] as const] : [])));
  };
  const recolhidas = IDS_DAS_LISTAS.filter((id) => ordem.includes(id) && cartoes[id]?.[0]);
  const contar = listas?.contarRecolhidas;
  useEffect(() => contar?.(new Set(recolhidas)), [contar, recolhidas.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const escondidas = listas?.escondidas;
  useEffect(() => {
    if (!escondidas) return;
    for (const [id, el] of elementos()) mostrarALista(el, !escondidas.has(id));
  }, [escondidas, chave]); // eslint-disable-line react-hooks/exhaustive-deps
  const cartoesAgora = useRef(cartoes);
  cartoesAgora.current = cartoes;
  const pedido = listas?.pedido;
  useEffect(() => {
    if (!pedido) return;
    const [recolhida, alternar] = cartoesAgora.current[pedido.id] ?? [false, () => {}];
    if (recolhida) alternar();
    // depois que a vaga abre: a rolagem até ela
    const t = setTimeout(() => {
      const el = elementos().get(pedido.id);
      requestAnimationFrame(() => el?.scrollIntoView({ block: 'nearest', behavior: semMovimento() ? 'auto' : 'smooth' }));
    }, 60);
    return () => clearTimeout(t);
  }, [pedido]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** A Decupagem na lateral: aberta de começo; o recolhido fica neste navegador (a chave antiga, de quando ela se dizia
    "ao lado", ainda vale). Na vista da edição, cada TC com a origem, como na tabela da edição. */
function DecupagemNaLateral({ editor, lida, arrasta, edicao, origens, recolhido: [recolhida, alternar] }: { editor: Editor | null; lida: DecupagemLida; arrasta: boolean; edicao: boolean; origens?: Readonly<Record<string, string>>; recolhido: Recolhido }) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const origem = useMemo(() => (edicao && editor ? origemNaEdicao(editor, origens) : undefined), [edicao, editor, lida, origens]);
  return <CartaoDaDecupagem editor={editor} lida={lida} recolhida={recolhida} alternar={alternar} arrasta={arrasta} origem={origem} />;
}

/** A origem de cada TC na vista da edição: a do próprio TC ou o arquivo citado no roteiro acima do trecho dele. */
function origemNaEdicao(editor: Editor, origens: Readonly<Record<string, string>> = {}): OrigemDoTc {
  const arquivos = arquivosDoRoteiro(editor.getJSON() as NoJSON);
  const trechos: number[] = [];
  editor.state.doc.descendants((no, pos) => {
    if (no.type.name !== 'paragraph') return true;
    trechos.push(pos);
    return false;
  });
  // a origem escolhida para o TC que perdeu o arquivo (19/12/2026), enquanto o arquivo escolhido está no roteiro
  const escolhida = (tc: string) => (origens[tc] && arquivos.some((a) => a.nome === origens[tc]) ? origens[tc] : '');
  return (t) => (t.origem ? { origem: t.origem, origemIncerta: false } : escolhida(t.tc) ? { origem: escolhida(t.tc), origemIncerta: false } : origemPeloArquivo(arquivos, trechos.indexOf(t.onde)));
}

/** A atração escolhida na claquete que não é a do título (19/12/2026): a claquete que o envio propõe no lugar da do
    título, para a claquete preta marcar a troca. */
function claqueteTrocada(meta: Meta, doc: NoJSON): { de: string; para: string } | undefined {
  const titulo = (meta.titulo || meta.claquete).trim();
  const escolhida = meta.programa.trim();
  if (!titulo || !escolhida || acharPrograma(titulo)?.nome === escolhida) return undefined;
  const para = propostaDaClaquete({ meta, doc }).claquete;
  return para && para !== titulo ? { de: titulo, para } : undefined;
}

/** A claquete preta da escrita: a opção `escrita` da `Claquete`, com a duração e o selo lidos do texto ao vivo. */
function ClaqueteDaFolha({ editor, recolhido: [recolhida, alternar], meta, autor, trocar, mudarTitulo, mudarMeta, escolherPraca, pracaTravada, praca, pracaPedida }: { editor: Editor; recolhido: Recolhido } & ClaqueteNoLado) {
  const doc = useDocDoEditor(editor).json;
  const duracao = useMemo(() => duracaoDaChamada(meta.duracaoAlvoSeg, doc), [meta.duracaoAlvoSeg, doc]);
  const selo = useMemo(() => seloDaChamada(meta.selo, doc), [meta.selo, doc]);
  const escrita: NaEscrita = {
    // sem o trocar (a edição, o último aprovado), a claquete só se lê
    variante: trocar ? 'escrita' : 'leitura',
    recolhida,
    alternar,
    trocar,
    mudarClaquete: mudarTitulo,
    duracaoPalpite: !!duracao?.palpite,
    mudarDuracao: mudarMeta && ((seg) => mudarMeta({ duracaoAlvoSeg: seg })),
    escolherPraca,
    pracaTravada,
    pracaPedida,
    mudarSelo: mudarMeta && ((selo) => mudarMeta({ selo })),
    // 19/12/2026: a atração e o redator se escolhem na claquete da escrita, como na revisão
    mudarAtracao:
      mudarMeta &&
      ((nome) => {
        const p = programasConhecidos().find((x) => x.nome.toLowerCase() === nome.trim().toLowerCase());
        // a atração escrita livre, fora da lista, não leva o tipo da anterior (a revisão termonuclear, 19/12)
        mudarMeta({ programa: nome, semAtracao: !nome.trim(), tipoPrograma: p ? p.tipo : 'outro' });
      }),
    // o redator de quem escreve é o da meta (o roteiro nasce com o nome de quem o criou): "Deixar em branco" fica em
    // branco, sem voltar ao autor (Jean, 19/12)
    // sem login (a primeira avaliação), o nome digitado fica lembrado neste navegador para o próximo roteiro, como na revisão
    mudarRedator:
      mudarMeta &&
      ((redator) => {
        mudarMeta({ redator });
        try {
          localStorage.setItem('roteirista.redator', redator);
        } catch {
          // sem armazenamento no navegador, vale só para este roteiro
        }
      }),
    claqueteDaAtracao: claqueteTrocada(meta, doc),
  };
  // 19/12/2026: a atração e a exibição lidas da claquete do título enquanto se escreve (antes, só depois do envio)
  const { programa, dataExibicao } = atracaoEExibicao(meta);
  // a claquete que se escreve é o título: apagado, fica vazio (sem a claquete do envio voltar sozinha, a revisão de 19/12)
  return <Claquete dados={{ claquete: mudarTitulo ? meta.titulo : meta.titulo || meta.claquete, redator: mudarMeta ? meta.redator : meta.redator || autor, dataExibicao, programa, praca, duracaoAlvoSeg: duracao?.seg ?? null, selo }} escrita={escrita} />;
}

/** Onde o ponto de montagem do MC fica guardado: neste computador (cada ilha monta o MC num lugar). */
const CHAVE_DA_MONTAGEM = 'promeiro:montagemDoMC';
const montagemGuardada = () => {
  try {
    return localStorage.getItem(CHAVE_DA_MONTAGEM) ?? '';
  } catch {
    return '';
  }
};

/** O que cada nó do parágrafo vale no texto, como o modelo o lê (o `textoDoTrecho`): o texto, a quebra de linha como
    "\n" e o resto (a imagem) como nada. A lista dos Arquivos conta assim, e o tirar e o editar também. */
const textoDoNo = (filho: NoPM) => (filho.isText ? (filho.text ?? '') : filho.type.name === 'hardBreak' ? '\n' : '');
const textoDoParagrafo = (no: NoPM) => {
  let t = '';
  no.forEach((filho) => {
    t += textoDoNo(filho);
  });
  return t;
};
/** A posição no documento da letra `n` do texto do parágrafo em `onde` (contando como o `textoDoParagrafo`). */
function posNoParagrafo(no: NoPM, onde: number, n: number): number {
  let lidas = 0;
  let pos = onde + 1 + no.content.size;
  let achou = false;
  no.forEach((filho, desvio) => {
    const tam = textoDoNo(filho).length;
    if (achou || !tam) return;
    if (n <= lidas + tam) {
      pos = onde + 1 + desvio + (n - lidas);
      achou = true;
    }
    lidas += tam;
  });
  return pos;
}
/** O aviso de quando o texto mudou desde a lista e a citação não está mais onde estava (nada muda no texto). */
const NAO_ACHEI = (nome: string) => `Não achei ${nome} no texto: ele mudou. Confira o trecho e tente de novo.`;
/** O texto ainda tem a citação no mesmo lugar (a conferência antes de apagar: o texto pode ter mudado desde a lista). */
/** As citações no texto, da última para a primeira (quem muda o texto vai de trás para a frente). */
const deTrasParaAFrente = (todas: readonly ItemDosArquivos[]) => todas.filter((c) => c.citado).sort((x, y) => y.trecho - x.trecho || y.ini - x.ini);
const citacaoNoLugar = (texto: string, a: ArquivoDoRoteiro) => fichasDoTexto(texto).some((f) => f.tipo === 'arquivo' && f.ini === a.ini && f.fim === a.fim);

/** O Material da edição, aberto de começo, com o ponto de montagem deste computador; para quem escreve e lê, os
    Arquivos (#460), depois do Tempo, recolhidos de começo. O clique leva ao trecho. */
function MaterialDoLado({ editor, recolhido: [recolhido, alternar], edicao = false, avisar, meta, mudarMeta }: { editor: Editor; recolhido: Recolhido; edicao?: boolean; avisar: (texto: string) => void; meta?: Meta; mudarMeta?: (parte: Partial<Meta>) => void }) {
  const doc = useDocDoEditor(editor).json;
  const doTexto = useMemo(() => arquivosDoRoteiro(doc), [doc]);
  // a lista de Arquivos (19/12/2026): os registrados (arrastados para a tela) somados aos caminhos do texto
  const arquivos = useMemo(() => listaDosArquivos(doTexto, meta?.arquivos), [doTexto, meta?.arquivos]);
  const [montagem, setMontagem] = useState(montagemGuardada);
  const guardarMontagem = (m: string) => {
    setMontagem(m);
    try {
      localStorage.setItem(CHAVE_DA_MONTAGEM, m);
    } catch {
      avisar('Este navegador não guarda o ponto de montagem: ele vale até sair do roteiro.');
    }
  };
  const ir = (a: ItemDosArquivos) => {
    const pos = posDoTrecho(editor.state.doc, a.trecho);
    if (pos !== null) irAoTrecho(editor, pos);
  };
  // gravar o arquivo arrastado ou escolhido (19/12/2026, Jean: "queremos um fluxo que o redator arraste os arquivos para
  // a tela"): ele entra na lista, com o caminho e o que o navegador leu; o texto fica como está
  const gravar = (caminho: string, dados: DadosDoArquivo) => {
    if (!mudarMeta) return;
    mudarMeta({ arquivos: comORegistrado(meta?.arquivos, caminho, dados) });
    avisar(`${nomeDoArquivo(caminho)} entrou na lista de Arquivos.`);
  };
  // citar no texto: o caminho entra onde está o cursor (o "Citar no texto" do item) ou onde a pessoa soltou o item
  // arrastado da lista, com o espaço que falta em volta
  const citar = (a: ItemDosArquivos, em?: number) => {
    const doc = editor.state.doc;
    const { from, to } = em === undefined ? editor.state.selection : { from: em, to: em };
    const texto = textoParaInserir(caminhoParaOTexto(a.caminho), doc.textBetween(Math.max(0, from - 1), from, '\n', ' '), doc.textBetween(to, Math.min(doc.content.size, to + 1), '\n', ' '));
    editor.chain().focus().insertContentAt({ from, to }, texto).run();
    avisar(`${a.nome} entrou no texto.`);
  };
  // o lápis do item (19/12/2026): o caminho novo troca a citação no texto (o nome sem pasta ganha a pasta) e os dados
  // mudam de chave com ele; o registrado muda na lista, citado ou não
  // P39 (20/12/2026): a lista mostra o mesmo caminho numa linha só; o caminho novo troca todas as citações dele
  const editar = (a: ItemDosArquivos, caminho: string, dados: DadosDoArquivo, todas: readonly ItemDosArquivos[] = [a]) => {
    const citadas = deTrasParaAFrente(todas);
    if (citadas.length) {
      const posicoes = trechosComPosicao(editor.state.doc);
      const tr = closeHistory(editor.state.tr);
      for (const c of citadas) {
        const achado = posicoes[c.trecho];
        const texto = achado ? textoDoParagrafo(achado.no) : '';
        if (!achado || !citacaoNoLugar(texto, c)) return avisar(NAO_ACHEI(c.nome));
        if (texto.slice(c.ini, c.fim) === caminho) continue;
        // entre aspas, o caminho novo fica entre elas; solto, ganha aspas se o texto não o ler inteiro
        const entreAspas = /["“]/.test(texto[c.ini - 1] ?? '') && /["”]/.test(texto[c.fim] ?? '');
        tr.insertText(entreAspas ? caminho : caminhoParaOTexto(caminho), posNoParagrafo(achado.no, achado.onde, c.ini), posNoParagrafo(achado.no, achado.onde, c.fim));
      }
      if (tr.docChanged) editor.view.dispatch(tr);
    }
    if (!mudarMeta) return;
    if (!a.registrado) return mudarMeta({ arquivos: dadosComOCaminhoNovo(meta?.arquivos, a.caminho, caminho, dados.tamanho || dados.miniatura ? dados : undefined) });
    const semOAntigo = { ...meta?.arquivos };
    const antigo = semOAntigo[chaveDoTamanho(a.caminho)];
    delete semOAntigo[chaveDoTamanho(a.caminho)];
    mudarMeta({ arquivos: comORegistrado(semOAntigo, caminho, { ...dados, registradoEm: antigo?.registradoEm }, antigo?.registradoEm) });
  };
  const decupagem = (lista: readonly ArquivoDoRoteiro[], origens = meta?.origensDosTcs) => decupagemDaEdicao(editor.getJSON() as NoJSON, lista, origens).filter((l): l is LinhaDaDecupagem => 'n' in l);
  // tirar da lista (19/12/2026): o registrado sai da lista e a citação sai do texto, com um espaço vizinho (o trecho que
  // fica vazio sai todo, um passo só do desfazer). Os TCs que tinham este arquivo como origem ficam marcados no texto
  const tirar = (a: ItemDosArquivos, todas: readonly ItemDosArquivos[] = [a]) => {
    const antes = decupagem(arquivos);
    const citadas = deTrasParaAFrente(todas);
    if (citadas.length) {
      // as citações do mesmo caminho saem juntas, num passo só do desfazer, de trás para a frente (as posições de antes
      // continuam valendo)
      const posicoes = trechosComPosicao(editor.state.doc);
      const tr = closeHistory(editor.state.tr);
      let linhas = editor.state.doc.childCount;
      for (const c of citadas) {
        const achado = posicoes[c.trecho];
        const texto = achado ? textoDoParagrafo(achado.no) : '';
        if (!achado || !citacaoNoLugar(texto, c)) return avisar(NAO_ACHEI(c.nome));
        const corte = oQueTirarDoTrecho(texto, c.ini, c.fim);
        if (corte.vazio && linhas > 1) {
          tr.delete(achado.onde, achado.onde + achado.no.nodeSize);
          linhas--;
        } else tr.delete(posNoParagrafo(achado.no, achado.onde, corte.ini), posNoParagrafo(achado.no, achado.onde, corte.fim));
      }
      editor.view.dispatch(tr.scrollIntoView());
    }
    const dadosDepois = { ...meta?.arquivos };
    if (a.registrado) delete dadosDepois[chaveDoTamanho(a.caminho)];
    const depois = decupagem(listaDosArquivos(arquivosDoRoteiro(editor.getJSON() as NoJSON), dadosDepois));
    const perdidos = tcsQuePerdemAOrigem(antes, depois, a.nome);
    if (mudarMeta) mudarMeta({ ...(a.registrado ? { arquivos: dadosDepois } : {}), ...(perdidos.length ? { tcsSemArquivo: [...(meta?.tcsSemArquivo ?? []).filter((x) => !perdidos.some((p) => p.tc === x.tc)), ...perdidos] } : {}) });
    const tcs = perdidos.length ? `; ${perdidos.length === 1 ? 'o TC dele ficou marcado' : `os ${perdidos.length} TCs dele ficaram marcados`}` : '';
    const doTexto = citadas.length > 1 ? `de ${citadas.length} trechos do texto` : 'do texto';
    avisar(citadas.length ? `${a.nome} saiu da lista e ${doTexto}${tcs}. Ctrl+Z traz o texto de volta.` : `${a.nome} saiu da lista${tcs}.`);
  };
  // a marca dos TCs sem arquivo: a lista da meta, sem os arquivos que estão no texto agora
  const semArquivo = useMemo(() => (meta?.tcsSemArquivo ?? []).filter((x) => !arquivos.some((a) => a.nome === x.arquivo)), [meta?.tcsSemArquivo, arquivos]);
  useEffect(() => {
    const estado = chaveDoTcSemArquivo.getState(editor.state);
    const opcoes = [...new Set(arquivos.map((a) => a.nome))];
    if (JSON.stringify([estado?.lista, estado?.opcoes]) === JSON.stringify([semArquivo, opcoes])) return;
    editor.view.dispatch(editor.state.tr.setMeta(chaveDoTcSemArquivo, { lista: semArquivo, opcoes }).setMeta('addToHistory', false));
  }, [editor, semArquivo, arquivos]);
  // o item arrastado da lista para a folha (19/12/2026): o caminho entra onde soltou. O soltar é pego antes do editor
  // (a fase de captura, na folha), que senão colaria o texto cru, sem o espaço em volta
  const citarRef = useRef(citar);
  citarRef.current = citar;
  const arquivosRef = useRef(arquivos);
  arquivosRef.current = arquivos;
  useEffect(() => {
    if (!mudarMeta || edicao) return;
    const folha = editor.view.dom.parentElement;
    if (!folha) return;
    const doItem = (e: DragEvent) => !!e.dataTransfer?.types.includes(TIPO_DO_ITEM_ARRASTADO);
    const sobre = (e: DragEvent) => {
      if (!doItem(e)) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
    };
    const soltar = (e: DragEvent) => {
      if (!doItem(e)) return;
      e.preventDefault();
      e.stopPropagation();
      const caminho = e.dataTransfer?.getData(TIPO_DO_ITEM_ARRASTADO) ?? '';
      const item = arquivosRef.current.find((a) => a.caminho === caminho);
      const pos = editor.view.posAtCoords({ left: e.clientX, top: e.clientY })?.pos;
      if (item) citarRef.current(item, pos);
    };
    folha.addEventListener('dragover', sobre, true);
    folha.addEventListener('drop', soltar, true);
    return () => {
      folha.removeEventListener('dragover', sobre, true);
      folha.removeEventListener('drop', soltar, true);
    };
  }, [editor, mudarMeta, edicao]);
  // o TC sem arquivo que ganhou outra origem no balão dele (19/12/2026): a escolha fica na meta e a marca sai
  const metaRef = useRef(meta);
  metaRef.current = meta;
  useEffect(() => {
    if (!mudarMeta || edicao) return;
    const escolher = (e: Event) => {
      const { tc, arquivo } = (e as CustomEvent<OrigemDoTc_>).detail;
      const m = metaRef.current;
      mudarMeta({ origensDosTcs: { ...(m?.origensDosTcs ?? {}), [tc]: arquivo }, tcsSemArquivo: (m?.tcsSemArquivo ?? []).filter((x) => x.tc !== tc) });
      avisar(`O TC ${tc} agora é de ${arquivo}.`);
    };
    window.addEventListener(EVENTO_DA_ORIGEM_DO_TC, escolher);
    return () => window.removeEventListener(EVENTO_DA_ORIGEM_DO_TC, escolher);
  }, [mudarMeta, edicao, avisar]);
  return (
    <MaterialDoRoteiro
      arquivos={arquivos}
      edicao={edicao ? { montagem, guardarMontagem } : undefined}
      recolhida={recolhido}
      alternar={alternar}
      ir={ir}
      avisar={avisar}
      dados={meta?.arquivos}
      adicionar={mudarMeta && !edicao ? { pasta: pastaParaOAdicionado(arquivos), gravar } : undefined}
      citar={mudarMeta && !edicao ? citar : undefined}
      editar={mudarMeta && !edicao ? editar : undefined}
      tirar={mudarMeta && !edicao ? tirar : undefined}
    />
  );
}

/** A Decupagem do último aprovado: todo TC, com a origem; aberta de começo. */
function DecupagemDoAprovado({ editor, origens, recolhido: [recolhido, alternar] }: { editor: Editor; origens?: Readonly<Record<string, string>>; recolhido: Recolhido }) {
  const doc = useDocDoEditor(editor).json;
  const linhas = useMemo(() => decupagemDaEdicao(doc, undefined, origens), [doc, origens]);
  return <DecupagemDaEdicao linhas={linhas} recolhida={recolhido} alternar={alternar} />;
}

/** O cartão Tempo: o número só na cabeça (à vista também recolhido) e, aberto, a régua. */
function CartaoDoTempo({ editor, duracaoAlvoSeg, recolhido: [recolhido, alternar] }: { editor: Editor; duracaoAlvoSeg: number | null; recolhido: Recolhido }) {
  const doc = useDocDoEditor(editor).json;
  const tempo = useMemo(() => tempoDaChamada(doc), [doc]);
  const duracao = useMemo(() => duracaoDaChamada(duracaoAlvoSeg, doc), [duracaoAlvoSeg, doc]);
  const ir = (trecho: number) => {
    const alvo = posDoTrecho(editor.state.doc, trecho);
    if (alvo !== null) irAoTrecho(editor, alvo, { cursor: alvo + 1 });
  };
  const estado = (
    <>
      <TempoEmNumero segundos={tempo.segundos} duracao={duracao} />
      {duracao && <> · {folgaDoTempo(tempo.segundos, duracao.seg).texto}</>}
    </>
  );
  return (
    <CartaoQueRecolhe
      className="cartao-do-tempo"
      palavras={['fala', 'falas']}
      rotulo="Tempo"
      bloco
      cabeca={{ icone: 'relogio', seta: 'na-ponta', estado, ajuda: 'O tempo é um só: a locução e as falas das sonoras, no ritmo médio de chamada, contra a duração da claquete. É uma estimativa: a fala escrita não é o corte que vai ao ar. Na trilha, a locução e a sonora em tons diferentes; as artes e os TCs viram pinos; o clique leva ao trecho.' }}
      recolhida={recolhido}
      alternar={alternar}
    >
      <ReguaDoTempo tempo={tempo} duracao={duracao} ir={ir} />
    </CartaoQueRecolhe>
  );
}

/** A lista das artes ao lado da folha, como a da revisão: numeradas e sem repetir, no `ArtesQueRecolhem` (recolhe pelo
    cabeçalho e pelo Ctrl+Alt+A, como a da revisão). O clique leva à arte no texto e abre o balão dela (o tipo da arte,
    opcional, e a observação). */
function ArtesDaEscrita({ editor, escreve, abrirArte, arteAberta }: { editor: Editor; escreve: boolean; abrirArte: (id: string | null) => void; arteAberta: string | null }) {
  const { no, json } = useDocDoEditor(editor);
  const artes = useMemo(() => artesNaLista(no, json), [no, json]);
  const ir = (a: ArteNaLista) => {
    // a marca de agora (a lista pode ter sido lida um instante antes da última tecla)
    const marca = a.marca && listarMarcas(editor.state.doc, 'arte').find((m) => m.id === a.marca?.id);
    if (!marca) return;
    const $m = editor.state.doc.resolve(marca.from);
    irAoTrecho(editor, $m.before($m.depth), { cursor: marca.to, focar: false });
    if (escreve) abrirArte(marca.id);
  };
  return (
    <ArtesQueRecolhem className="artes-da-escrita" rotulo="Artes" bloco recolhidaSemEscolha n={artes.length} cabeca={{ icone: 'arte', seta: 'na-ponta', estado: estadoDasArtes(artes), ajuda: AJUDA_DAS_ARTES }}>
      <ol className="artes so-lista">
        <Vagas
          itens={artes}
          // a linha é da marca da arte, não do nome: digitar na arte muda o nome sem a linha sair e entrar de novo (a
          // lista pulava a cada tecla, 19/12/2026); sem marca, pelo nome
          chave={(a) => a.marca?.id || `nome:${chaveDeArte(a.texto)}`}
          como="li"
          vazio={
            <p className="suave pequeno artes-da-escrita-vazio">
              {escreve ? (
                <>
                  Selecione um trecho e use <kbd>{atalho('Mod-u')}</kbd>: a arte aparece aqui.
                </>
              ) : (
                'Nenhuma arte no texto ainda.'
              )}
            </p>
          }
        >
          {(a) => (
            <div className={`arte-da-escrita${a.marca && a.marca.id === arteAberta ? ' ativa' : ''}`}>
              <button type="button" className="arte-linha" onClick={() => ir(a)}>
                <span className="b">{a.ordem}</span>
                <span className="txt">
                  <b>{a.texto}</b>
                  {/* P33 (teste de uso, 20/12/2026): o "sem tipo" confundia o tipo do trecho (Arte) com o tipo de arte; o
                      que falta é o tipo de arte, em amarelo, como o que falta na claquete */}
                  <span>
                    {a.onde && `${a.onde} · `}
                    {a.subtipo ? nomesDosTipos(a.marca?.attrs.subtipo) : <span className="falta-o-tipo-de-arte">tipo de arte?</span>}
                    {a.vezes > 1 && ` · ${a.vezes} vezes`}
                  </span>
                  {/* P36: a observação para a Arte, na linha de baixo */}
                  {a.obs && <span className="arte-obs">{a.obs}</span>}
                </span>
                {/* P37: a imagem colada no trecho de arte, a referência dela */}
                {a.referencias.length > 0 && <img className="arte-referencia" src={a.referencias[0]} alt={`Referência de ${a.texto}`} />}
              </button>
            </div>
          )}
        </Vagas>
      </ol>
    </ArtesQueRecolhem>
  );
}

