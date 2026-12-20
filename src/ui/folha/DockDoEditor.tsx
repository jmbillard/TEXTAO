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
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent as EventoDoMouse, type ReactNode } from 'react';
import type { Visao } from '../../editor/colunas';
import { SeletorComIcones } from '../IconeDoSeletor';
import { Icone, type NomeIcone } from '../icones';
import { PilulaDeFiltro } from '../pecas';
import { pecaNova } from './pecaNova';
import { Dock as DockComum, useDock, type SecaoDaDock } from '../Dock';
import { atalho } from '../util';
import { aplicarTexturaDoPapel } from '../TexturaDoPapel';
import { useMedia } from '../useMedia';
import { useFolhaEscolhida } from '../ForaDaFolha';
import type { Workspace } from './workspaceGuardado';
import { useFolha, type IdDaLista } from './folhaAberta';
import { escolherAFolha, SEM_PAGINAS } from './estadoDaFolha';
import { algoAbertoPorCima } from './porCima';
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

/* ---------- o lugar da Dock na grade da folha ---------- */

/** As medidas da escrita de hoje (escrita.css e minimapa.css): a folha fica com a mesma largura de hoje, e a Dock abre
    só quando cabe ao lado dela, sem nunca cobrir o texto. */
const LARGURA = 1320;
const RECUO = 32;
const VAO = 24;
const MAPA = 80;
const DOCK = { aberta: 248, recolhida: 52 };
/** aberta ou recolhida, lembrada neste aparelho */
const CHAVE = 'promeiro:escrita.dock';
/** A página do modo Folha: uma A4 na tela (escrita.css). */
const FOLHA_FOCADA = 794;
const larguraDoLado = (vw: number) => Math.min(340, Math.max(280, 280 + (vw - 1280) * 0.375));
const comMapa = (vw: number) => vw >= 1360;
/** A largura da folha hoje, sem a Dock. */
const folhaDeHoje = (vw: number) => LARGURA - 2 * RECUO - (comMapa(vw) ? MAPA + VAO : 0) - larguraDoLado(vw) - VAO;
/** As colunas da grade: a Dock, o mapa (com espaço), a folha e, fora do C, as listas. */
/* O minimapa fica colado na folha, como no app (Jean, 19/12): ele e o vão de 24 px entram na coluna da folha, e só os
   vãos entre as colunas e as bordas crescem com a sobra da janela. */
const recuoDoMapa = (vw: number, comOMapa: boolean) => (comMapa(vw) && comOMapa ? MAPA + VAO : 0);
/** A folha mais larga que o app (Jean, 19/12: "a folha está me parecendo muito estreita"): ela fica com a sobra da
    janela, da largura de hoje até este máximo. A Dock e as listas não mudam; só a folha cresce. */
const FOLHA_MAXIMA = 960;
function colunas(vw: number, dock: number, semLado: boolean, comOMapa: boolean): number[] {
  const lado = semLado ? 0 : larguraDoLado(vw) + VAO;
  const sobra = vw - 2 * RECUO - dock - VAO - lado - recuoDoMapa(vw, comOMapa);
  const folha = recuoDoMapa(vw, comOMapa) + Math.max(folhaDeHoje(vw), Math.min(FOLHA_MAXIMA, sobra));
  return [dock, folha, semLado ? 0 : larguraDoLado(vw)];
}
const precisa = (cols: number[]) => cols.reduce((a, b) => a + b, 0) + VAO * (cols.length - 1) + 2 * RECUO;
function useLarguraDaJanela() {
  const [vw, setVw] = useState(() => innerWidth);
  useEffect(() => {
    const mudou = () => setVw(innerWidth);
    addEventListener('resize', mudou);
    return () => removeEventListener('resize', mudou);
  }, []);
  return vw;
}

function Dock() {
  const folha = useFolha();
  const { main, visao, trocarVisao, naFolha, workspace, escolherWorkspace, listas, busca, pinando, alternarPino, avisar, mapa, alternarMapa, celular } = folha;
  const vw = useLarguraDaJanela();
  const escolhaDaFolha = useFolhaEscolhida();
  const folhaAgora: Folha = escolhaDaFolha === 'a4' ? 'a4' : 'unica';
  const { escondidas, recolhidas, presentes, gaveta } = listas;
  const rotuloDaLista = (l: { id: IdDaLista; nome: string }, curto: boolean) =>
    escondidas.has(l.id) ? `Mostrar ${curto ? '' : 'a lista '}${l.nome}` : recolhidas.has(l.id) ? `Abrir ${l.nome}` : `Esconder ${curto ? '' : 'a lista '}${l.nome}`;
  const semLado = !presentes.some((id) => !escondidas.has(id));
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
  // no modo Folha (focado): a Dock, a folha no meio e o mesmo espaço do outro lado; sem o mapa e sem as listas
  const colunasDaFolha = (dock: number) => [dock, FOLHA_FOCADA, dock];
  const cabe = naFolha ? vw > 600 && precisa(colunasDaFolha(DOCK.aberta)) <= vw : vw > 1180 && precisa(colunas(vw, DOCK.aberta, semLado, mapa)) <= vw;
  // P25 (teste de uso, 19/12/2026): sem espaço ao lado da folha, a seta abre a Dock por cima dela (antes, a seta ficava
  // sempre apagada); fecha com o Esc, o clique fora ou o recolher. Aberta ou recolhida fica lembrada, como nas Produções
  const dock = useDock({ chave: CHAVE, faixa: celular, cabe });
  const { forma } = dock;
  const gavetaAberta = gaveta && presentes.some((id) => !escondidas.has(id));
  const lateral = folha.lateral;
  useEffect(() => {
    if (!gavetaAberta) return;
    const fechar = () => {
      for (const id of presentes) if (!escondidas.has(id)) listas.alternar(id);
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !algoAbertoPorCima()) fechar();
    };
    const fora = (e: PointerEvent) => {
      const alvo = e.target as Element;
      if (lateral?.contains(alvo) || eu.current?.contains(alvo) || alvo.closest?.('[role="menu"], [role="listbox"], [role="dialog"], .escolha-no-balao-menu, [data-balao]')) return;
      fechar();
    };
    addEventListener('keydown', tecla);
    document.addEventListener('pointerdown', fora, true);
    return () => {
      removeEventListener('keydown', tecla);
      document.removeEventListener('pointerdown', fora, true);
    };
  }, [gavetaAberta, lateral, presentes, escondidas, listas]);
  const larga = forma === 'aberta';

  // a folha com a Dock: as marcas no main (o CSS da peça nova arruma a grade)
  useLayoutEffect(() => {
    if (!main) return;
    main.dataset.prDock = forma;
    if (naFolha) main.dataset.prNaFolha = '';
    else delete main.dataset.prNaFolha;
    if (semLado) main.dataset.prSemLado = '';
    else delete main.dataset.prSemLado;
    main.toggleAttribute('data-pr-gaveta', gaveta);
    const grade = celular ? 'faixa' : naFolha ? 'folha' : vw > 1180 ? 'larga' : 'media';
    main.dataset.prGrade = grade;
    const v = (k: string, x: string) => main.style.setProperty(k, x);
    if (grade === 'folha') {
      const cols = colunasDaFolha(forma === 'aberta' ? DOCK.aberta : DOCK.recolhida);
      v('--pr-colunas', `${cols[0]}px minmax(0, ${FOLHA_FOCADA}px) ${cols[2]}px`);
      v('--pr-maximo', `${precisa(cols)}px`);
      return;
    }
    if (grade !== 'larga') return;
    const dock = forma === 'aberta' ? DOCK.aberta : DOCK.recolhida;
    const cols = colunas(vw, dock, semLado, mapa);
    const folhaCol = 2;
    v('--pr-recuo-mapa', `${recuoDoMapa(vw, mapa)}px`);
    v('--pr-colunas', cols.map((c, i) => (i === folhaCol - 1 ? `minmax(0, ${c}px)` : `${c}px`)).join(' '));
    // os vãos de sempre (24 px) e as bordas de 32 px: as listas coladas na folha (Jean, 19/12: a crítica da margem
    // era a sombra das listas, não os vãos da página)
    v('--pr-maximo', `${precisa(cols)}px`);
    v('--pr-col-folha', String(folhaCol));
    v('--pr-col-lado', String(folhaCol + 1));
    v('--pr-linha-lado', '1');
    v('--pr-linhas-dock', '1 / span 2');
  }, [main, forma, semLado, naFolha, celular, vw, mapa, gaveta]);
  useEffect(
    () => () => {
      if (!main) return;
      for (const k of ['prDock', 'prNaFolha', 'prSemLado', 'prGrade', 'prGaveta']) delete main.dataset[k];
      for (const k of ['--pr-colunas', '--pr-recuo-mapa', '--pr-maximo', '--pr-col-folha', '--pr-col-lado', '--pr-linha-lado', '--pr-linhas-dock']) main.style.removeProperty(k);
    },
    [main],
  );

  const eu = useRef<HTMLElement>(null);
  // P25 (teste de uso, 19/12/2026): a Dock cabe entre onde ela está e o rodapé, e rola por dentro; antes, na janela
  // baixa, o último botão ficava escondido embaixo do rodapé
  useLayoutEffect(() => {
    const el = eu.current;
    if (!el || forma === 'faixa') return;
    let quadro = 0;
    const medir = () => {
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(() => {
        const rodape = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--altura-do-rodape')) || 0;
        const topo = Math.max(el.getBoundingClientRect().top, 16);
        el.style.maxHeight = `${Math.max(160, innerHeight - topo - rodape - 12)}px`;
      });
    };
    medir();
    addEventListener('scroll', medir, true);
    addEventListener('resize', medir);
    return () => {
      cancelAnimationFrame(quadro);
      removeEventListener('scroll', medir, true);
      removeEventListener('resize', medir);
      el.style.maxHeight = '';
    };
  }, [forma]);

  const seletorDoWorkspace = (
    <SeletorComIcones
      rotulo="Workspace"
      dado="dock-workspace"
      opcoes={WORKSPACES.map((o) => ({ id: o.id, nome: o.nome, dica: o.dica, icone: <Icone nome={o.icone} tam={14} traco={2} /> }))}
      escolhida={workspace}
      escolher={escolherWorkspace}
      soIcone={!larga}
      dePe={forma === 'recolhida'}
    />
  );
  const seletorDoVer = (
    <SeletorComIcones
      rotulo="Ver o roteiro como"
      dado="dock-ver"
      opcoes={VER.map((o) => ({ id: o.id, nome: o.nome, dica: o.dica, icone: <Icone nome={o.icone} tam={14} traco={2} /> }))}
      escolhida={visao}
      escolher={(v) => v !== visao && trocarVisao(v)}
      soIcone={!larga}
      dePe={forma === 'recolhida'}
    />
  );
  const seletorDaFolha = (
    <SeletorComIcones
      rotulo="A folha em páginas ou contínua"
      dado="dock-folha"
      opcoes={FOLHA.map((o) => ({ id: o.id, nome: o.nome, dica: o.dica, icone: <Icone nome={o.icone} tam={14} traco={2} /> }))}
      escolhida={folhaAgora}
      escolher={(f) => escolherAFolha(folha.artigo, f)}
      soIcone={!larga}
      dePe={forma === 'recolhida'}
    />
  );
  // as páginas valem nos dois jeitos de ver (Jean, 19/12: "não faz sentido ter a opção de imprimir e não ver como fica")
  const mostraFolha = !semPaginas;
  const listasNaDock = LISTAS.filter((l) => presentes.includes(l.id));
  /** O Comentar na folha da Dock (a análise de UI, 19/12): o clique comenta o trecho inteiro (P20, teste de uso) ou
      prende o comentário num ponto de uma imagem colada; comentar o selecionado fica na barra, no menu e no Ctrl+Alt+M. */
  const comentar = () => {
    if (!pinando) avisar('Clique num trecho do texto ou numa imagem. Enter: no trecho do cursor. Esc cancela.');
    alternarPino();
  };
  const dicaDoComentar = pinando ? 'Comentar na folha: clique num trecho do texto ou numa imagem colada (Esc cancela)' : 'Comentar na folha: um comentário preso a um trecho do texto ou a um ponto de uma imagem colada';
  // o Buscar (o BuscarNaFolha): abre a caixa embaixo dele na Dock aberta; acende enquanto ela está aberta. O tempo não
  // vem para a Dock (Jean, 19/12: "a Dock é lugar de controles e não infos"): ele fica no rodapé
  const buscando = busca.aberta;
  const buscar = () => (buscando ? busca.fechar() : busca.abrir());
  const dicaDoBuscar = `Buscar e substituir (${atalho('Mod-f')})`;
  // o clique na Dock não tira a seleção do texto
  const guardarSelecao = (e: EventoDoMouse) => e.preventDefault();

  const quadrado = (aberta: boolean, f: (tam: number, traco: number) => ReactNode) => (aberta ? f(14, 2) : f(17, 1.9));
  const acoes = (
    <span className={larga ? 'dock-pilulas' : 'dock-quadrados'} onMouseDown={guardarSelecao}>
      <PilulaDeFiltro ligado={pinando} alternar={comentar} {...(larga ? { rotulo: dicaDoComentar } : { quadrado: dicaDoComentar })}>
        {quadrado(larga, (t, tr) => <Icone nome="comentario" tam={t} traco={tr} />)}
        {larga && 'Comentar na folha'}
      </PilulaDeFiltro>
      <PilulaDeFiltro ligado={buscando} alternar={buscar} {...(larga ? { rotulo: dicaDoBuscar } : { quadrado: dicaDoBuscar })}>
        {quadrado(larga, (t, tr) => <Icone nome="lupa" tam={t} traco={tr} />)}
        {larga && 'Buscar'}
      </PilulaDeFiltro>
    </span>
  );
  const pilulasDasListas = (
    <span className={larga ? 'dock-pilulas' : 'dock-quadrados'} role="group" aria-label="As listas ao lado da folha">
      {listasNaDock.map((l) =>
        larga ? (
          <PilulaDeFiltro key={l.id} ligado={!escondidas.has(l.id)} alternar={() => listas.alternar(l.id)} rotulo={rotuloDaLista(l, false)}>
            <Icone nome={l.icone} tam={14} traco={2} />
            {l.nome}
          </PilulaDeFiltro>
        ) : (
          <PilulaDeFiltro key={l.id} ligado={!escondidas.has(l.id)} alternar={() => listas.alternar(l.id)} quadrado={rotuloDaLista(l, true)}>
            <Icone nome={l.icone} tam={17} traco={1.9} />
          </PilulaDeFiltro>
        ),
      )}
    </span>
  );
  const mostrar = (
    <span className={larga ? 'dock-pilulas' : 'dock-quadrados'} role="group" aria-label="O que aparece com a folha">
      {comMapa(vw) && (
        <PilulaDeFiltro ligado={mapa} alternar={alternarMapa} {...(larga ? { rotulo: mapa ? 'Esconder o minimapa' : 'Mostrar o minimapa' } : { quadrado: mapa ? 'Esconder o minimapa' : 'Mostrar o minimapa' })}>
          {quadrado(larga, (t, tr) => <Icone nome="minimapa" tam={t} traco={tr} />)}
          {larga && 'Minimapa'}
        </PilulaDeFiltro>
      )}
      <PilulaDeFiltro ligado={pontos} alternar={alternarPontos} {...(larga ? { rotulo: pontos ? 'Tirar os pontos da folha' : 'Pôr os pontos na folha' } : { quadrado: pontos ? 'Tirar os pontos da folha' : 'Pôr os pontos na folha' })}>
        {quadrado(larga, (t, tr) => <Icone nome="papel" tam={t} traco={tr} />)}
        {larga && 'Pontos'}
      </PilulaDeFiltro>
    </span>
  );
  // no celular de pé (a faixa) não há workspaces, folhas nem colunas: só o que se usa escrevendo (Jean, 19/12)
  const naFaixa = forma === 'faixa';
  const secoes: SecaoDaDock[] = [
    ...(naFaixa ? [] : [{ id: 'workspace', rotulo: 'Workspace', conteudo: seletorDoWorkspace }, { id: 'layout', rotulo: 'Layout', conteudo: seletorDoVer }]),
    // a folha em páginas só faz sentido com espaço para as páginas (a análise de UI, 19/12)
    ...(mostraFolha && !naFaixa ? [{ id: 'folha', rotulo: 'Folha', conteudo: seletorDaFolha }] : []),
    // sem o título da seção: ele só repetiria o nome do botão (19/12); o lugar da busca (a peça BuscarNaFolha abre
    // ali, sem cobrir a folha) só na aberta
    {
      id: 'acoes',
      conteudo: larga ? (
        <>
          {acoes}
          <div className="pr-busca-lugar" ref={busca.guardarLugar} />
        </>
      ) : (
        acoes
      ),
    },
    ...((larga ? !naFolha : !naFaixa) ? [{ id: 'listas', rotulo: 'Listas', conteudo: pilulasDasListas, junto: true }] : []),
    ...(!naFolha && !naFaixa ? [{ id: 'mostrar', rotulo: 'Mostrar', conteudo: mostrar, junto: true }] : []),
  ];

  return <DockComum dock={dock} rotulo="Ver e mostrar" secoes={secoes} eu={eu} />;
}

export const DockDoEditor = pecaNova('DockDoEditor', Dock);
