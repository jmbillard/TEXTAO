/* A vitrine das peças da folha de escrita (#612, saiu da pecasDaVitrine no #619): a Claquete, o preenchimento dela, a
   Dock comum, a folha com a Dock do editor, a barra da seleção e o buscar, os menus da folha e o arquivo dos Arquivos. As entradas ficam na `VITRINE`. */
import { useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import { extensoesDoRoteiro } from '../../editor/extensoes';
import { Escrita } from '../../editor/escrita';
import { Colunas, mudarVisao, type Visao } from '../../editor/colunas';
import { Claquete } from '../Claquete';
import { BotaoDaDock, Dock, GrupoDaDock, SeletorDaDock, useDock, type FormaDaDock } from '../Dock';
import { Icone } from '../icones';
import { RedatorDaRevisao } from '../InformacoesDaRevisao';
import { MenuDeContexto } from '../MenuDeContexto';
import { EscolhaDeNome, type DadosClaquete } from '../pecas';
import { ContextoDaFolha, type IdDaLista } from '../folha/folhaAberta';
import { folhaParada } from '../folha/folhaParada';
import type { Workspace } from '../folha/workspaceGuardado';
import { DockDoEditor } from '../folha/DockDoEditor';
import { BuscarNaFolha } from '../folha/BuscarNaFolha';
import { BarraDaSelecao } from '../folha/BarraDaSelecao';
import { ExpandirAFolha } from '../folha/ExpandirAFolha';
import { TeclasDaFolha } from '../folha/TeclasDaFolha';
import { AtalhosDoRodape } from '../folha/AtalhosDoRodape';
import { ProgressoDaClaquete } from '../ProgressoDaClaquete';
import { DialogoDoArquivo } from '../DialogoDoArquivo';
import { metaVazia } from '../../modelo/tipos';
import { nada } from './dadosFicticios';

/** A claquete de exemplo (o roteiro fictício da Novela do Vento). */
const CLAQUETE_DE_EXEMPLO: DadosClaquete = { claquete: 'VENTO(CENAS)17/12', redator: 'Marina Teles', dataExibicao: '2026-12-17', programa: 'Novela do Vento', praca: 'SP', duracaoAlvoSeg: 30, selo: 'A12' };
/** A claquete da revisão (#460) com o redator, recolhendo e abrindo na vitrine. */
export function ClaqueteDaRevisaoNaVitrine({ recolhidaDeComeco = false }: { recolhidaDeComeco?: boolean }) {
  const [dados, setDados] = useState(CLAQUETE_DE_EXEMPLO);
  const [recolhida, setRecolhida] = useState(recolhidaDeComeco);
  const campo = <EscolhaDeNome rotulo="Redator" valor={dados.redator} opcoes={() => ['Marina Teles', 'Pedro Lins']} mudar={(redator) => setDados((d) => ({ ...d, redator }))} semente="vitrine-redator" />;
  const redator = <RedatorDaRevisao producao={{ lida: null, setLida: nada, semProducao: null, registrados: [], comServidor: false }} redator={{ nome: dados.redator, podeTrocar: true, campo }} />;
  return <Claquete dados={dados} revisao={{ recolhida, alternar: () => setRecolhida((r) => !r), mudar: (m) => setDados((d) => ({ ...d, ...m })), redator }} />;
}
/** A claquete da escrita, recolhendo e abrindo na vitrine. */
export function ClaqueteDaEscritaNaVitrine() {
  const [recolhida, setRecolhida] = useState(false);
  return <Claquete dados={CLAQUETE_DE_EXEMPLO} escrita={{ variante: 'escrita', recolhida, alternar: () => setRecolhida((r) => !r), trocar: nada, duracaoPalpite: false }} />;
}
/** Um roteiro inventado para as peças da folha. */
const TEXTO_DA_FOLHA = {
  type: 'doc',
  content: [
    { type: 'paragraph', attrs: { tipo: 'edicao', confirmado: true }, content: [{ type: 'text', text: 'Abre no galpão, fogo alto.' }] },
    { type: 'paragraph', attrs: { tipo: 'locucao', confirmado: true }, content: [{ type: 'text', text: 'NESTE SÁBADO, A FINAL DO CHURRASCO.' }] },
    { type: 'paragraph', attrs: { tipo: 'locucao', confirmado: true }, content: [{ type: 'text', text: 'OITO CHURRASQUEIROS, UM FOGO SÓ.' }] },
  ],
};
/** A barra do preenchimento da claquete (#619) no alto de uma folha de papel, com o texto de exemplo no editor: com o
    título, a atração, a exibição, a praça e o redator; `completa`, com a duração e a classificação também. */
export function ProgressoNaVitrine({ completa = false }: { completa?: boolean }) {
  const editor = useEditor({ extensions: [...extensoesDoRoteiro(), Escrita, Colunas], content: TEXTO_DA_FOLHA });
  if (!editor) return null;
  const meta = { ...metaVazia(), claquete: CLAQUETE_DE_EXEMPLO.claquete, programa: CLAQUETE_DE_EXEMPLO.programa ?? '', dataExibicao: CLAQUETE_DE_EXEMPLO.dataExibicao ?? '', praca: 'SP', redator: CLAQUETE_DE_EXEMPLO.redator ?? '', ...(completa ? { duracaoAlvoSeg: 30, selo: CLAQUETE_DE_EXEMPLO.selo ?? '' } : {}) };
  return (
    <div style={{ position: 'relative', width: '100%', height: 48, borderRadius: 6, background: 'var(--folha)' }}>
      <ProgressoDaClaquete meta={meta} editor={editor} ir={completa ? undefined : nada} />
    </div>
  );
}
/** O arquivo dos Arquivos da escrita (#619), aberto pelo lápis: um vídeo da rede, sem a miniatura guardada. */
export function DialogoDoArquivoNaVitrine({ caminho }: { caminho: string }) {
  const dados = { nome: 'SERIE_EPISODIO_03_v2.mxf', tamanho: 1_250_000_000, duracao: 42, largura: 1920, altura: 1080 };
  return <DialogoDoArquivo dados={dados} caminho={caminho} referencias={[]} gravar={nada} fechar={nada} />;
}
/** As peças da folha (#612) fora da TelaDeEscrita: um editor de verdade com a folha parada, e a Dock e o buscar mudando
    o que a vitrine guarda (a visão, o workspace, as listas, a busca). */
export function FolhaNaVitrine({ comeca, buscando = false, soAFolha = false, noWorkspace = 'escrita' }: { comeca: FormaDaDock; buscando?: boolean; soAFolha?: boolean; noWorkspace?: Workspace }) {
  const editor = useEditor({ extensions: [...extensoesDoRoteiro(), Escrita, Colunas], content: TEXTO_DA_FOLHA, editorProps: { attributes: { class: 'texto', lang: 'pt-BR', 'aria-label': 'O texto de exemplo' } } });
  const dock = useDock({ chave: 'promeiro:vitrine.dock-do-editor', faixa: false, comeca });
  const [visao, setVisao] = useState<Visao>('texto');
  const [workspace, setWorkspace] = useState<Workspace>(noWorkspace);
  const [naFolha, setNaFolha] = useState(soAFolha);
  const [artigo, setArtigo] = useState<HTMLElement | null>(null);
  const [barraAVista, setBarraAVista] = useState(false);
  const [escondidas, setEscondidas] = useState<ReadonlySet<IdDaLista>>(new Set());
  const [busca, setBusca] = useState({ aberta: buscando, comTroca: false, vez: buscando ? 1 : 0 });
  const [lugar, setLugar] = useState<HTMLElement | null>(null);
  const [mapa, setMapa] = useState(true);
  if (!editor) return null;
  const parada = folhaParada(editor);
  const folha = folhaParada(editor, {
    roteiro: 'vitrine',
    artigo,
    naFolha,
    alternarFolha: () => setNaFolha((f) => !f),
    barra: { aVista: barraAVista, mostrou: setBarraAVista },
    visao,
    trocarVisao: (v) => (mudarVisao(editor, v), setVisao(v)),
    workspace,
    escolherWorkspace: setWorkspace,
    listas: {
      ...parada.listas,
      presentes: ['claquete', 'arquivos', 'tempo', 'artes'],
      escondidas,
      alternar: (id) => setEscondidas((e) => (e.has(id) ? new Set([...e].filter((x) => x !== id)) : new Set([...e, id]))),
    },
    busca: {
      ...busca,
      abrir: (comTroca = false) => setBusca((b) => ({ aberta: true, comTroca, vez: b.vez + 1 })),
      fechar: () => setBusca((b) => ({ ...b, aberta: false })),
      lugar: dock.forma === 'aberta' ? lugar : null,
      guardarLugar: setLugar,
    },
    dock,
    mapa: { ligado: mapa, cabe: true, alternar: () => setMapa((m) => !m) },
  });
  return (
    <ContextoDaFolha.Provider value={folha}>
      <div className="vitrine-folha-fila">
        <DockDoEditor />
        <article ref={setArtigo} className="folha-escrita vitrine-folha">
          <EditorContent editor={editor} className="cu-texto-folha" />
          <ExpandirAFolha />
        </article>
      </div>
      <AtalhosDoRodape />
      <BarraDaSelecao />
      <BuscarNaFolha />
      <TeclasDaFolha />
    </ContextoDaFolha.Provider>
  );
}
/** A Dock comum (#612) com seções de exemplo: o seletor, um grupo de botões e as praças que continuam os filtros; a escolha
    muda só na vitrine. As peças de dentro (o `SeletorDaDock`, o `GrupoDaDock` e o `BotaoDaDock`) leem a forma da Dock. */
export function DockComumNaVitrine({ comeca }: { comeca: FormaDaDock }) {
  const dock = useDock({ chave: 'promeiro:vitrine.dock', faixa: false, comeca });
  const [vendo, setVendo] = useState<'texto' | 'colunas'>('texto');
  const [ligados, setLigados] = useState<ReadonlySet<string>>(() => new Set(['pontos', 'RJ']));
  const alternar = (id: string) => setLigados((a) => (a.has(id) ? new Set([...a].filter((x) => x !== id)) : new Set(a).add(id)));
  return (
    <Dock
      dock={dock}
      rotulo="Ver e mostrar"
      secoes={[
        {
          id: 'layout',
          rotulo: 'Layout',
          conteudo: (
            <SeletorDaDock
              rotulo="Layout"
              dado="vitrine-dock"
              opcoes={[
                { id: 'texto', nome: 'Texto', icone: <Icone nome="corrido" tam={14} traco={2} /> },
                { id: 'colunas', nome: 'Colunas', icone: <Icone nome="colunas" tam={14} traco={2} /> },
              ]}
              escolhida={vendo}
              escolher={setVendo}
            />
          ),
        },
        {
          id: 'mostrar',
          rotulo: 'Mostrar',
          junto: true,
          conteudo: (
            <GrupoDaDock rotulo="O que aparece">
              <BotaoDaDock icone="papel" nome="Pontos" ligado={ligados.has('pontos')} alternar={() => alternar('pontos')} />
              <BotaoDaDock icone="minimapa" nome="Minimapa" n={3} ligado={ligados.has('mapa')} alternar={() => alternar('mapa')} />
            </GrupoDaDock>
          ),
        },
        {
          id: 'pracas',
          rotulo: 'Praças',
          sub: true,
          conteudo: (
            <GrupoDaDock rotulo="As praças">
              {['RJ', 'SP'].map((p) => (
                <BotaoDaDock key={p} icone={<span className="dock-sigla">{p}</span>} rotulo={`Praça ${p}`} n={2} ligado={ligados.has(p)} alternar={() => alternar(p)} />
              ))}
            </GrupoDaDock>
          ),
        },
      ]}
    />
  );
}
/** #460: o menu da folha e o do "/", a mesma peça com o ladrilho: os grupos, o atalho na ponta e o tipo do trecho
    (o marcado em palpite, com a linha que diz o que ele faz); no do "/", a busca no topo e a dica no pé. */
export function MenusDaFolha() {
  const [ativo, setAtivo] = useState(0);
  const tipos = [
    { nome: 'Locução', icone: 'fala', tipo: 'locucao', explica: 'caixa alta, conta no tempo' },
    { nome: 'Sonora', icone: 'aspas', tipo: 'sonora', explica: '“Nome, de onde: a fala”' },
    { nome: 'Edição', icone: 'edicao', tipo: 'edicao', explica: 'imagem, corte, material' },
  ] as const;
  return (
    <div className="vitrine-menus-da-folha">
      <MenuDeContexto
        x={0}
        y={0}
        noLugar
        ladrilho
        rotulo="Texto"
        classe="menu-da-folha"
        itens={[
          { nome: 'Copiar', icone: 'copiar', atalho: 'Ctrl+C', fazer: nada },
          { nome: 'Arte', icone: 'arte', tipo: 'arte', atalho: 'Ctrl+U', separar: true, grupo: 'Marcar o selecionado', fazer: nada },
          { nome: 'Timecode', icone: 'timecode', tipo: 'edicao', fazer: nada },
          ...tipos.map((t, i) => ({ ...t, separar: i === 0, grupo: i === 0 ? 'Tipo do trecho' : undefined, marcado: i === 1, palpite: i === 1, fazer: nada })),
          { nome: 'Selecionar tudo', icone: 'selecionarTudo', atalho: 'Ctrl+A', separar: true, fazer: nada },
        ]}
      />
      <MenuDeContexto
        x={0}
        y={440}
        ladrilho
        rotulo="Comandos"
        classe="menu-da-barra"
        ativo={ativo}
        apontar={setAtivo}
        topo={<div className="menu-busca"><Icone nome="lupa" tam={15} traco={1.9} /><b>/</b><small>digite para filtrar</small></div>}
        pe={<div className="menu-pe"><span>{tipos[ativo]?.explica ?? ''}</span><kbd>↑↓ · Enter · Esc</kbd></div>}
        itens={tipos.map((t, i) => ({ nome: t.nome, icone: t.icone, tipo: t.tipo, atalho: `/${t.tipo}`, grupo: i === 0 ? 'Tipo do trecho' : undefined, fazer: nada }))}
      />
    </div>
  );
}
