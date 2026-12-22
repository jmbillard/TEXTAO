/* Peça nova: a Dock do editor de roteiro (o pedido de 19/12). Por dentro, é a Dock das Produções (as mesmas classes, o
   `SeletorComIcones`, a `PilulaDeFiltro`, o recolher e a faixa do celular), com outras seções:
   - LAYOUT: Texto · Colunas · Folha (o seletor que hoje fica embaixo do título sai de lá e vem para cá);
   - FOLHA: Páginas · Contínua (hoje no "···"), o minimapa e os pontos da folha (a "Textura do papel" das
     Preferências: a mesma escolha);
   - COMENTAR: com um trecho selecionado, comenta o trecho; sem seleção, prende o comentário na folha (fora do texto ou
     numa imagem colada);
   - LISTAS: mostrar ou esconder as listas da direita (a claquete, os arquivos, o tempo, as artes e a decupagem).
   O estado é da `TelaDeEscrita` (o `ContextoDaFolha`): a Dock lê e muda o jeito de ver, a folha, o workspace e as
   listas por ele (#612). */
import { useLayoutEffect, useRef, useState, type MouseEvent as EventoDoMouse } from 'react';
import type { Visao } from '../../editor/colunas';
import { Icone, type NomeIcone } from '../icones';
import { BotaoDaDock, Dock as DockComum, GrupoDaDock, SeletorDaDock, type SecaoDaDock } from '../Dock';
import { atalho } from '../util';
import { aplicarTexturaDoPapel } from '../TexturaDoPapel';
import { useMedia } from '../useMedia';
import { useFolhaEscolhida } from '../ForaDaFolha';
import type { Workspace } from './workspaceGuardado';
import { useFolha, type IdDaLista } from './folhaAberta';
import { escolherAFolha, SEM_PAGINAS } from './estadoDaFolha';
import { useFecharPorCima } from '../porCima';
import { alturaDoRodape } from '../RodapeDaEscrita';
import './dockDoEditor.css';

type Folha = 'a4' | 'unica';
const VER: { id: Visao; nome: string; icone: NomeIcone; dica: string }[] = [
  { id: 'texto', nome: 'Texto', icone: 'corrido', dica: 'O texto corrido' },
  { id: 'colunas', nome: 'Colunas', icone: 'colunas', dica: 'Vídeo | áudio, como roteiro de TV' },
];
const FOLHA: { id: Folha; nome: string; icone: NomeIcone; dica: string }[] = [
  { id: 'a4', nome: 'Páginas', icone: 'paginas', dica: 'Páginas A4, como sai na impressão' },
  { id: 'unica', nome: 'Contínua', icone: 'continua', dica: 'Uma folha só, comprida' },
];
/* Os workspaces do editor (Jean, 19/12: "um para a decupagem, um para escrita e marcação dos metadados e um para a
   revisão geral (incluindo gramática)"; o seletor na Dock, que fica à vista também no modo Folha). Cada um arruma a
   folha e a lateral com o que já existe; o que for de cada um continua livre para mudar depois. */
export const WORKSPACES: { id: Workspace; nome: string; icone: NomeIcone; dica: string }[] = [
  { id: 'decupagem', nome: 'Decupagem', icone: 'reguaEntreEntradaESaida', dica: 'Decupagem: as Colunas, com os Arquivos e a Decupagem abertos; a barra da seleção só com o timecode (TC) e o arquivo (Alt+1)' },
  { id: 'escrita', nome: 'Escrita', icone: 'pena', dica: 'Escrita e metadados: o texto, a claquete, o tempo e as artes (Alt+2)' },
  { id: 'revisao', nome: 'Revisão', icone: 'oculos', dica: 'Revisão geral: a folha em páginas e os comentários (Alt+3)' },
];
const LISTAS: { id: IdDaLista; nome: string; icone: NomeIcone }[] = [
  { id: 'claquete', nome: 'Claquete', icone: 'claquete' },
  { id: 'arquivos', nome: 'Arquivos', icone: 'pasta' },
  { id: 'tempo', nome: 'Tempo', icone: 'relogio' },
  { id: 'artes', nome: 'Artes', icone: 'arte' },
  // abaixo de 1000 px, a edição tem a tabela no lugar da lista: é a mesma Decupagem, com o mesmo ícone na Dock
  { id: 'decupagem', nome: 'Decupagem', icone: 'decupagem' },
];

export function DockDoEditor() {
  const folha = useFolha();
  const { visao, trocarVisao, naFolha, workspace, escolherWorkspace, listas, busca, pino, avisar, mapa, dock } = folha;
  const escolhaDaFolha = useFolhaEscolhida();
  const folhaAgora: Folha = escolhaDaFolha === 'a4' ? 'a4' : 'unica';
  const { escondidas, recolhidas, presentes, gaveta, lateral, esconderTodas } = listas;
  const rotuloDaLista = (l: { id: IdDaLista; nome: string }) => (escondidas.has(l.id) ? `Mostrar a lista ${l.nome}` : recolhidas.has(l.id) ? `Abrir ${l.nome}` : `Esconder a lista ${l.nome}`);
  // os pontos da folha ficam na Dock, no fim (Jean, 19/12: "pedi para manter o controle de visibilidade deles e da
  // textura nessa tela"); são a mesma escolha da Textura do papel do perfil
  const [pontos, setPontos] = useState(() => document.documentElement.getAttribute('data-textura') !== 'sem');
  const alternarPontos = () => {
    const agora = !pontos;
    setPontos(agora);
    aplicarTexturaDoPapel(agora ? 'com' : 'sem');
  };
  // a folha em páginas só existe no computador, sem toque (a análise de UI, 19/12): fora disso, o seletor sai da Dock
  const semPaginas = useMedia(SEM_PAGINAS);
  const { forma } = dock;
  const eu = useRef<HTMLElement>(null);
  // a gaveta aberta (P25) fecha com o Esc ou o clique fora dela e da Dock (o que abre por cima conta como dentro)
  const gavetaAberta = gaveta && presentes.some((id) => !escondidas.has(id));
  useFecharPorCima(gavetaAberta, { dentro: (alvo) => !!lateral?.contains(alvo) || !!eu.current?.contains(alvo), fechar: esconderTodas, cima: 'ativo' });

  // P25 (teste de uso, 19/12/2026): a Dock cabe entre o topo real dela e o rodapé, e rola por dentro; antes, na janela
  // baixa, o último botão ficava escondido embaixo do rodapé
  useLayoutEffect(() => {
    const el = eu.current;
    if (!el || forma === 'faixa') return;
    let quadro = 0;
    const medir = () => {
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(() => {
        const topo = Math.max(el.getBoundingClientRect().top, 16);
        el.style.maxHeight = `${Math.max(160, innerHeight - topo - alturaDoRodape() - 12)}px`;
      });
    };
    medir();
    addEventListener('scroll', medir, true);
    addEventListener('resize', medir);
    // o que chega depois em cima da Dock (o aviso de quem lê o aprovado) a empurra sem rolar nem mudar a janela: mede de
    // novo quando a página muda de altura (B-F5, a auditoria de 22/12/2026)
    const pagina = typeof ResizeObserver === 'function' ? new ResizeObserver(medir) : null;
    pagina?.observe(document.body);
    return () => {
      pagina?.disconnect();
      cancelAnimationFrame(quadro);
      removeEventListener('scroll', medir, true);
      removeEventListener('resize', medir);
      el.style.maxHeight = '';
    };
  }, [forma]);

  const comIcone = <T extends string>(o: { id: T; nome: string; icone: NomeIcone; dica: string }) => ({ id: o.id, nome: o.nome, dica: o.dica, icone: <Icone nome={o.icone} tam={14} traco={2} /> });
  /** O Comentar na folha da Dock (a análise de UI, 19/12): o clique comenta o trecho inteiro (P20, teste de uso) ou
      prende o comentário num ponto de uma imagem colada; comentar o selecionado fica na barra, no menu e no Ctrl+Alt+M. */
  const comentar = () => {
    if (!pino.ligado) avisar('Clique num trecho do texto ou numa imagem. Enter: no trecho do cursor. Esc cancela.');
    pino.alternar();
  };
  // o Buscar (o BuscarNaFolha): abre a caixa embaixo dele na Dock aberta; acende enquanto ela está aberta. O tempo não
  // vem para a Dock (Jean, 19/12: "a Dock é lugar de controles e não infos"): ele fica no rodapé
  const buscar = () => (busca.aberta ? busca.fechar() : busca.abrir());
  // o clique na Dock não tira a seleção do texto
  const guardarSelecao = (e: EventoDoMouse) => e.preventDefault();

  // no celular de pé (a faixa) não há workspaces, folhas nem colunas: só o que se usa escrevendo (Jean, 19/12)
  const naFaixa = forma === 'faixa';
  const larga = forma === 'aberta';
  const secoes: SecaoDaDock[] = [
    ...(naFaixa
      ? []
      : [
          { id: 'workspace', rotulo: 'Workspace', conteudo: <SeletorDaDock rotulo="Workspace" dado="dock-workspace" opcoes={WORKSPACES.map(comIcone)} escolhida={workspace} escolher={escolherWorkspace} /> },
          { id: 'layout', rotulo: 'Layout', conteudo: <SeletorDaDock rotulo="Ver o roteiro como" dado="dock-ver" opcoes={VER.map(comIcone)} escolhida={visao} escolher={(v) => v !== visao && trocarVisao(v)} /> },
        ]),
    // a folha em páginas só faz sentido com espaço para as páginas (a análise de UI, 19/12)
    ...(!semPaginas && !naFaixa ? [{ id: 'folha', rotulo: 'Folha', conteudo: <SeletorDaDock rotulo="A folha em páginas ou contínua" dado="dock-folha" opcoes={FOLHA.map(comIcone)} escolhida={folhaAgora} escolher={(f) => escolherAFolha(folha.artigo, f)} /> }] : []),
    // sem o título da seção: ele só repetiria o nome do botão (19/12); o lugar da busca (a peça BuscarNaFolha abre
    // ali, sem cobrir a folha) só na aberta
    {
      id: 'acoes',
      conteudo: (
        <>
          <GrupoDaDock onMouseDown={guardarSelecao}>
            <BotaoDaDock
              icone="comentario"
              nome="Comentar na folha"
              rotulo={pino.ligado ? 'Comentar na folha: clique num trecho do texto ou numa imagem colada (Esc cancela)' : 'Comentar na folha: um comentário preso a um trecho do texto ou a um ponto de uma imagem colada'}
              ligado={pino.ligado}
              alternar={comentar}
            />
            <BotaoDaDock icone="lupa" nome="Buscar" rotulo={`Buscar e substituir (${atalho('Mod-f')})`} ligado={busca.aberta} alternar={buscar} />
          </GrupoDaDock>
          {larga && <div className="busca-na-folha-lugar" ref={busca.guardarLugar} />}
        </>
      ),
    },
    ...((larga ? !naFolha : !naFaixa)
      ? [
          {
            id: 'listas',
            rotulo: 'Listas',
            junto: true,
            conteudo: (
              <GrupoDaDock rotulo="As listas ao lado da folha">
                {LISTAS.filter((l) => presentes.includes(l.id)).map((l) => (
                  <BotaoDaDock key={l.id} icone={l.icone} nome={l.nome} dica={rotuloDaLista(l)} aberto={!escondidas.has(l.id) && !recolhidas.has(l.id)} suave ligado={!escondidas.has(l.id)} alternar={() => listas.alternar(l.id)} />
                ))}
              </GrupoDaDock>
            ),
          },
        ]
      : []),
    // B-S5 (a auditoria de 22/12/2026): no celular em pé, a edição lê o texto primeiro e as listas vêm depois da folha;
    // o Material, o que ela mais usa, fica a um toque na faixa (desdobra e rola até ele)
    ...(naFaixa && listas.edicao && presentes.includes('arquivos')
      ? [
          {
            id: 'material',
            conteudo: (
              <GrupoDaDock>
                <BotaoDaDock icone="pasta" nome="Material" dica="Ir ao Material, embaixo do texto" aberto={!escondidas.has('arquivos') && !recolhidas.has('arquivos')} suave ligado={!escondidas.has('arquivos') && !recolhidas.has('arquivos')} alternar={() => listas.abrir('arquivos')} />
              </GrupoDaDock>
            ),
          },
        ]
      : []),
    ...(!naFolha && !naFaixa
      ? [
          {
            id: 'mostrar',
            rotulo: 'Mostrar',
            junto: true,
            conteudo: (
              <GrupoDaDock rotulo="O que aparece com a folha">
                {mapa.cabe && <BotaoDaDock icone="minimapa" nome="Minimapa" rotulo={mapa.ligado ? 'Esconder o minimapa' : 'Mostrar o minimapa'} suave ligado={mapa.ligado} alternar={mapa.alternar} />}
                <BotaoDaDock icone="papel" nome="Pontos" rotulo={pontos ? 'Tirar os pontos da folha' : 'Pôr os pontos na folha'} suave ligado={pontos} alternar={alternarPontos} />
              </GrupoDaDock>
            ),
          },
        ]
      : []),
  ];

  return <DockComum dock={dock} rotulo="Ver e mostrar" secoes={secoes} eu={eu} className="dock-do-editor" />;
}
