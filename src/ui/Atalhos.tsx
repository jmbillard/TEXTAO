import { Fragment, useContext, useEffect, useState, useRef, useSyncExternalStore, type Ref } from 'react';
import { createPortal } from 'react-dom';
import { ETIQUETAS } from '../modelo/tipos';
import { ATALHO_DAS_ARTES, ATALHO_DE_COMENTAR, atalho } from './util';
import { TextoDaBolinha } from './TextoDaBolinha';
import { prenderOTab } from './prenderOTab';
import { usePassada } from './passadaDasTelas';
import { TourDestaTela } from '../tour/useTourDasTelas';

type Tela = 'hoje' | 'roteiros' | 'fila' | 'revisao' | 'escrita' | 'leitura' | 'comparar' | 'filmes' | 'configuracao' | 'pauta' | 'montar' | 'producoes' | 'campanhas' | 'pendencias';
type Linha = [tecla: string, oque: string];

const LINHAS: Record<Tela, { titulo: string; linhas: Linha[] }> = {
  // o Hoje e a lista dos Roteiros (#434): o "?" delas reabre o tour da tela
  hoje: {
    titulo: 'Hoje',
    linhas: [
      ['/', 'Abre a busca (Esc limpa e fecha)'],
      ['Esc', 'Fecha menus e balões'],
    ],
  },
  roteiros: {
    titulo: 'Roteiros',
    linhas: [
      ['/', 'Abre a busca (Esc limpa e fecha)'],
      ['Esc', 'Fecha menus e balões'],
    ],
  },
  fila: {
    titulo: 'Fila',
    linhas: [
      ['R', 'Abre o próximo roteiro para revisar'],
      ['/', 'Abre a busca (Esc limpa e fecha)'],
      ['Arrastar', 'Solta .docx, .rtf ou .pdf em qualquer ponto da tela'],
      ['Esc', 'Fecha menus e balões'],
    ],
  },
  revisao: {
    titulo: 'Revisão',
    linhas: [
      [atalho('Mod-u'), 'Marca o trecho como arte'],
      [atalho('Shift-clique'), 'Seleciona várias artes na lista'],
      ['1 2 3', 'Leva a arte (ou as selecionadas) à BAIXA, MÉDIA ou ALTA'],
      ['E', 'Marca a arte (ou as selecionadas) como já existe ou devolve à lista'],
      ...ETIQUETAS.map((e): Linha => [atalho(e.atalho), e.nome]),
      [atalho('Mod-Enter'), 'Manda para o Trello ou abre o próximo'],
      [ATALHO_DAS_ARTES, 'Recolhe ou mostra a lista das artes (a escolha vale também na folha de escrita)'],
      [atalho('Mod-z'), 'Desfaz'],
    ],
  },
  // a folha de escrita (#190) e a Folha (#193, #231). Os próximos tickets acrescentam as linhas deles: comentar (#192) e
  // o Enviar (#194)
  escrita: {
    titulo: 'Escrever',
    linhas: [
      ['/', 'Comandos: /locucao, /arte, /sonora, /edicao, /trilha, /locutor, /producao, /locacao, /comentario (recado para a edição, a produção ou o design, ou comentário sobre o texto), /timecode, /arquivo, /texto'],
      ['Tab', 'Confirma o tipo adivinhado (o "?"); de novo, abre o menu do tipo'],
      [atalho('Shift-Tab'), 'Troca pelo tipo anterior'],
      [atalho('Mod-u'), 'Arte: o selecionado (no meio da frase) ou, sem seleção, o trecho todo'],
      ['Enter', 'Trecho novo (nas colunas, desce a linha dentro da célula)'],
      [atalho('Mod-Shift-Enter'), `Nas colunas: nova divisão aqui (o vídeo e o áudio começam juntos); o ${atalho('Alt-clique')} no vão faz o mesmo`],
      ['↑ ↓ Enter', 'Escolhe no menu do / e no do tipo'],
      [ATALHO_DE_COMENTAR, 'Comenta o trecho selecionado; no balão, Enter envia e @ chama alguém'],
      ['Esc', 'Fecha os menus e os balões; sem menu aberto, solta o texto: o Tab seguinte sai da folha'],
      [atalho('Mod-z'), 'Desfaz'],
      [atalho('Mod-Shift-z'), 'Refaz'],
      [atalho('Mod-Shift-l'), 'Folha: só a folha, com a cara do .docx (de novo, sai)'],
      [ATALHO_DAS_ARTES, 'Recolhe ou mostra a lista das artes: a folha ganha o espaço (vale também na revisão)'],
      [atalho('Mod-Enter'), 'Mandar para aprovar (depois de aprovado, o Enviar): abre o resumo do que vai'],
      [`${atalho('Alt-Shift-↑')} ${atalho('Alt-Shift-↓')}`, 'Sobe ou desce o trecho (nas Colunas, a linha inteira)'],
      [atalho('Mod-s'), 'Grava agora'],
      [atalho('Mod-f'), 'Busca no texto; Enter vai ao próximo, Esc fecha'],
      [atalho('Mod-Shift-h'), 'Busca e substitui'],
      [`${atalho('Alt-1')} ${atalho('Alt-2')} ${atalho('Alt-3')}`, 'Troca o workspace: Decupagem, Escrita, Revisão (as setas também andam no seletor da Dock)'],
    ],
  },
  // a folha de escrita em leitura (quem só lê e o último envio aberto pela Pauta, #197): sem os atalhos de escrever; o
  // comentar só para quem pode comentar (a opção `comenta`)
  leitura: {
    titulo: 'Ler o roteiro',
    linhas: [
      [ATALHO_DE_COMENTAR, 'Comenta o trecho selecionado; no balão, Enter envia e @ chama alguém'],
      [atalho('Mod-Shift-l'), 'Folha: só a folha, com a cara do .docx (de novo, sai)'],
      [ATALHO_DAS_ARTES, 'Recolhe ou mostra a lista das artes'],
      ['Esc', 'Fecha os balões'],
    ],
  },
  // as Produções (#266), da arte e da edição
  producoes: {
    titulo: 'Produções',
    linhas: [
      ['Espaço', 'Com o mouse sobre o card da Entrada, produz o card (o mesmo do "Produzir")'],
      ['Enter', 'No card com o foco, abre o card'],
      ['Tab', 'No card aberto, anda só dentro dele'],
      ['/', 'Abre a busca (Esc limpa e fecha)'],
      ['Arrastar', 'Leva o card de coluna; pela faixa do nome, muda a ordem das praças. Parado 2 s no meio de outro card, abre o Juntar'],
      [atalho('Shift-Enter'), 'Na confirmação de juntar ou de apagar, confirma'],
      ['Esc', 'Com o card no ar, devolve ele ao lugar; fecha o card aberto, a busca e os balões'],
    ],
  },
  // #634: o "?" das Campanhas e das Pendências, com o que já vale nelas
  campanhas: {
    titulo: 'Campanhas',
    linhas: [
      ['/', 'Abre a busca (Esc limpa e fecha)'],
      ['Enter', 'No nome da campanha, grava'],
      ['Esc', 'Fecha o campo do nome, o card aberto, a busca e os balões'],
    ],
  },
  pendencias: {
    titulo: 'Pendências',
    linhas: [
      ['/', 'Abre a busca (Esc limpa e fecha)'],
      [atalho('Mod-clique'), 'Nas Produções, marca ou desmarca'],
      [atalho('Shift-clique'), 'Nas Produções, marca o intervalo'],
      ['↑ ↓ Espaço', 'Com o foco num círculo, anda entre eles e marca'],
      [atalho('Shift-Enter'), 'Na confirmação de juntar ou de apagar um card, confirma'],
      ['Esc', 'Desmarca tudo; fecha o card aberto, a busca e os balões'],
    ],
  },
  filmes: {
    titulo: 'Filmes',
    linhas: [
      ['← →', 'Página anterior e próxima da prévia'],
      ['Arrastar', 'Solta o PDF da prévia na tela'],
    ],
  },
  comparar: { titulo: 'Comparar', linhas: [['Esc', 'Fecha menus e balões']] },
  pauta: {
    titulo: 'Pauta',
    linhas: [
      ['← →', 'Semana (ou dia) anterior e próxima'],
      ['Esc', 'Fecha o balão do aviso e a ficha'],
    ],
  },
  montar: {
    titulo: 'Montar a pauta',
    linhas: [
      ['Tab', 'Próximo campo'],
      ['Enter', 'Nova linha de claquete (no editor, escolhe da lista)'],
      ['↑ ↓', 'Entre as linhas (e na lista dos editores)'],
      ['⌫', 'Na linha vazia, apaga a linha'],
      ['← →', 'Semana anterior e próxima (fora dos campos)'],
    ],
  },
  configuracao: {
    titulo: 'Configuração',
    linhas: [
      ['Arrastar', 'Muda a ordem das praças (ou ↑ ↓ na alça)'],
      ['Enter', 'Nas Atrações, grava a key nova e o campo da pasta'],
      ['Esc', 'Fecha a escolha, a ficha e a conferência'],
    ],
  },
};

/** P29 (teste de uso, 19/12/2026): no workspace Decupagem, o cartão abre com as teclas do player. */
const DA_DECUPAGEM: Linha[] = [
  ['J K L', 'Volta, toca ou para, avança (com Shift, de 5 em 5 segundos)'],
  ['Espaço', 'Toca ou para'],
  ['← →', 'Um quadro para trás ou para a frente'],
  ['I O', 'Marca a entrada e a saída no TC de agora'],
  ['1 0', 'Aproveita ou descarta o trecho marcado'],
  ['Esc', 'Do texto vai ao player; do player, volta ao texto onde o cursor estava'],
];
const ehAbrirOsAtalhos = (e: KeyboardEvent) => (e.ctrlKey || e.metaKey) && !e.altKey && (e.key === '/' || e.code === 'Slash' || e.code === 'IntlRo');

/* O lugar do "?" na barra do topo (a passada das telas): a barra (e a cabeça do Comparar, que abre por cima dela) põe o
   `LugarDosAtalhos`, e o "?" da tela vai para o último que apareceu. Sem lugar, fica no canto. */
let lugares: HTMLElement[] = [];
const ouvintesDoLugar = new Set<() => void>();
const mudarOsLugares = (novos: HTMLElement[]) => {
  lugares = novos;
  ouvintesDoLugar.forEach((f) => f());
};
const assinarOLugar = (f: () => void) => {
  ouvintesDoLugar.add(f);
  return () => void ouvintesDoLugar.delete(f);
};
const useLugarDosAtalhos = () => useSyncExternalStore(assinarOLugar, () => lugares.at(-1) ?? null);
const registrarOLugar = (el: HTMLElement) => {
  mudarOsLugares([...lugares, el]);
  return () => mudarOsLugares(lugares.filter((x) => x !== el));
};

/** Onde o "?" dos atalhos mora: à esquerda da lupa. */
export function LugarDosAtalhos() {
  return usePassada('atalhos') ? <span className="lugar-dos-atalhos" ref={registrarOLugar} /> : null;
}

/** "?" mostra os atalhos da tela onde a pessoa está e, embaixo, o "Tour desta tela": um botão só (#436), pelo contexto
    `TourDestaTela` (o tour da tela, #434; na Fila e na revisão, o tour da revisão de sempre). O mesmo botão está no menu
    do perfil, que vale também no celular. */
export function Atalhos({ tela, comenta = true, workspace }: { tela: Tela; /** sem ele, a linha do comentar sai */ comenta?: boolean; /** o workspace da folha de escrita: o dele vem primeiro */ workspace?: string }) {
  const [aberto, setAberto] = useState(false);
  // #628: o cartão leva o foco e, ao fechar, devolve a onde estava
  const cartao = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!aberto) return;
    const antes = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    cartao.current?.focus({ preventScroll: true });
    return () => {
      const perdido = !document.activeElement || document.activeElement === document.body;
      if (perdido && antes?.isConnected) antes.focus({ preventScroll: true });
    };
  }, [aberto]);
  // #638: aberto, o cartão é modal e fica com o teclado antes de quem está atrás (o Comparar também fecha no Esc): o
  // Esc fecha só ele, e o Tab anda só pelos botões dele
  useEffect(() => {
    if (!aberto) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        return setAberto(false);
      }
      if (e.key === 'Tab' && cartao.current) prenderOTab(e, cartao.current, { trazer: true });
    };
    window.addEventListener('keydown', tecla, true);
    return () => window.removeEventListener('keydown', tecla, true);
  }, [aberto]);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      // P29: Ctrl+/ abre de qualquer lugar, também de dentro do texto (o "?" é letra lá)
      if (ehAbrirOsAtalhos(e)) {
        e.preventDefault();
        return setAberto((x) => !x);
      }
      if (e.key !== '?' || e.metaKey || e.ctrlKey || e.altKey) return;
      const alvo = e.target instanceof HTMLElement ? e.target : null;
      // no texto da revisão (que é travado) vale; em campos de digitar, o "?" é do campo, e também no texto da folha de
      // escrita, onde se digita
      if (alvo?.closest('input, textarea, select') || (tela === 'escrita' && alvo?.isContentEditable)) return;
      e.preventDefault();
      setAberto((x) => !x);
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [tela]);
  const lugar = useLugarDosAtalhos();
  const botao = (
    <button type="button" className="botao-atalhos" aria-label="Atalhos do teclado" title={`Atalhos (? ou ${atalho('Mod-/')})`} onClick={() => setAberto((x) => !x)}>
      <TextoDaBolinha texto="?" />
    </button>
  );
  return (
    <>
      {lugar ? createPortal(botao, lugar) : botao}
      {/* no body: na Folha o rodapé da escrita, onde o botão mora, sai, e o cartão do "?" continua à vista */}
      {aberto &&
        createPortal(
          <div className="atalhos-fundo" onClick={() => setAberto(false)}>
            <CartaoDosAtalhos ref={cartao} tela={tela} comenta={comenta} workspace={workspace} fechar={() => setAberto(false)} />
          </div>,
          document.body,
        )}
    </>
  );
}

/** O cartão que o "?" abre: os atalhos da tela e, quando ela tem tour, o "Tour desta tela" (que fecha o cartão). */
export function CartaoDosAtalhos({ tela, comenta = true, workspace, fechar, ref }: { tela: Tela; comenta?: boolean; workspace?: string; fechar: () => void; ref?: Ref<HTMLDivElement> }) {
  const tourDestaTela = useContext(TourDestaTela);
  const t = { ...LINHAS[tela], linhas: LINHAS[tela].linhas.filter(([k]) => comenta || k !== ATALHO_DE_COMENTAR) };
  // o workspace em uso vem primeiro
  const naDecupagem = tela === 'escrita' && workspace === 'decupagem';
  const grupos: { titulo?: string; linhas: Linha[] }[] = naDecupagem ? [{ titulo: 'Decupagem', linhas: DA_DECUPAGEM }, { titulo: 'Escrever', linhas: t.linhas }] : [{ linhas: t.linhas }];
  return (
    <div ref={ref} tabIndex={-1} className="atalhos-cartao" role="dialog" aria-modal="true" aria-label={`Atalhos: ${t.titulo}`} onClick={(e) => e.stopPropagation()}>
      <div className="atalhos-rolagem">
        <h2>
          Atalhos <span>{naDecupagem ? 'Decupagem' : t.titulo}</span>
        </h2>
        {grupos.map((g, i) => (
          <Fragment key={g.titulo ?? i}>
            {g.titulo && <h3 className="atalhos-grupo">{g.titulo}</h3>}
            <dl>
              {g.linhas.map(([k, o]) => (
                <div key={k + o}>
                  <dt>
                    <kbd>{k}</kbd>
                  </dt>
                  <dd>{o}</dd>
                </div>
              ))}
              {i === grupos.length - 1 && (
                <div>
                  <dt>
                    <kbd>? {atalho('Mod-/')}</kbd>
                  </dt>
                  <dd>Mostra ou esconde este cartão (o "?" fora do texto)</dd>
                </div>
              )}
            </dl>
          </Fragment>
        ))}
        {tourDestaTela && (
          <div className="atalhos-pe">
            <button
              type="button"
              className="botao-texto"
              data-tour="desta-tela"
              onClick={() => {
                fechar();
                tourDestaTela();
              }}
            >
              Tour desta tela
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
