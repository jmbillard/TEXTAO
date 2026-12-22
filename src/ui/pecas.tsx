import { demonstracao, ehDemonstracao, trocarParaPessoaDaDemo } from '../dados/demonstracao';
import { meuEmail } from '../dados/armazenamento';
import { PessoasDaDemo } from './PessoasDaDemo';
import { AbrirORoteiroDaDemonstracao } from './RoteiroDaDemonstracao';
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ButtonHTMLAttributes, type TextareaHTMLAttributes, useId } from 'react';
import type { Meta, SugestaoRedator } from '../modelo/tipos';
import type { EstadoDoRedator } from '../modelo/redator';
import { nomeLivre, usarONome } from '../modelo/nomeLivre';
import { IconeDoSeletor } from './IconeDoSeletor';
import { semAcento } from '../modelo/vocabularios';
import { pracasRegistradas, siglasDasPracas } from '../modelo/pracas';
import { atalho, ehMac, semMovimento, textoDaExibicao } from './util';
import { Icone, LogoDoTrello } from './icones';
import { RABISCO } from './cena';
import { useEstiloVisual } from './EstiloVisual';
import { BolasDoLogo } from './Enfeites';
import { EscolhaNoBalao, useFecharFora } from './BalaoDeEscolha';
import { riscoDoEstilo } from '../modelo/estiloVisual';

/** Os traços do círculo à caneta (viewBox 0 0 64 44, pathLength 1): a contagem de artes da fila e o pôster da prévia. */
export const RABISCOS = [
  'M13 25 C 9 11, 27 4, 43 6 C 60 9, 61 31, 42 37 C 25 42, 5 37, 8 22 C 10 11, 23 5, 38 4',
  'M50 9 C 30 2, 6 9, 6 23 C 6 37, 30 42, 46 38 C 62 33, 62 12, 44 7 C 34 4, 22 5, 15 9',
  'M10 18 C 14 6, 36 2, 50 8 C 63 14, 58 34, 40 38 C 22 42, 4 34, 7 20 C 9 12, 18 7, 28 5',
];

/** Os riscos à caneta sob um texto (viewBox 0 0 100 14, pathLength 1): os formatos do convite. */
export const RISCOS = ['M2 8 C 22 4, 52 5, 97 6 C 70 8, 38 10, 12 11', 'M3 6 C 30 9, 60 4, 98 7', 'M2 7 C 35 4, 70 9, 97 5 C 75 8, 40 9, 20 10'];

/** Os riscos à caneta por cima de um texto riscado, um por linha (mesmo viewBox, o meio em y = 7, de um traço só): a arte
 *  "já existe" na lista e no texto, e a que saiu na comparação. Veja `riscos.ts`. */
export const RISCOS_DE_LINHA = ['M3 6 C 30 9, 60 4, 98 7', 'M2 7 C 28 5, 62 8.5, 98 5.5', 'M2 6.5 C 25 8.5, 55 4.5, 98 7'];

/** Um risco à mão sob o texto de dentro; `traco` escolhe qual dos riscos. */
export function Riscado({ children, traco = 0, className = '' }: { children: React.ReactNode; traco?: number; className?: string }) {
  return (
    <span className={`riscado ${className}`}>
      {children}
      <svg viewBox="0 0 100 14" preserveAspectRatio="none" aria-hidden="true"><path pathLength={1} d={RISCOS[traco % RISCOS.length]} /></svg>
    </span>
  );
}

/** A linha reta (viewBox 0 0 100 14): o risco do Careta, do Retrô 8-bit e do Cyberpunk (#292). */
const TRACO_RETO = 'M2 7 H98';

/**
 * O rabisco sob o caminho aberto do topo (#171), e só nele: as abas de dentro da página (a `AbaDaLista`, as
 * `AbasDeTexto`) não levam rabisco. Uma peça só, com a forma por estilo dentro dela (#292, `riscoDoEstilo`): à mão no
 * Clássico (o `RABISCO`), nenhum no Gradientes (o escolhido fica na cor e no peso) e a linha reta no Careta, no Retrô
 * 8-bit e no Cyberpunk (a cor e o brilho de cada um no CSS do estilo). A forma vai em `data-risco`. Quem usa dá a classe
 * (a medida e o lugar ficam no CSS de quem usa).
 */
/** O desenho do risco de cada forma (a mesma do `Rabisco`), no quadro 100 × 14; `SugestoesEmBotoes` o estica sob cada opção. */
const desenhoDoRisco = (forma: ReturnType<typeof riscoDoEstilo>) => (forma === 'reto' ? TRACO_RETO : RABISCO);

export function Rabisco({ className = 'sub' }: { className?: string }) {
  const forma = riscoDoEstilo(useEstiloVisual());
  if (forma === 'nenhum') return null;
  return (
    <svg className={forma === 'reto' ? `${className} rabisco-reto` : className} data-risco={forma} viewBox="0 0 100 14" preserveAspectRatio="none" aria-hidden="true">
      <path pathLength={1} d={desenhoDoRisco(forma)} />
    </svg>
  );
}

/** Qual das formas (do risco ou do marca-texto) vai na claquete: sempre a mesma para o mesmo roteiro. */
export const tracoDe = (id: string) => [...id].reduce((h, c) => h + c.charCodeAt(0), 0);

/**
 * A bolinha de estado (#172, #171): o pontinho cheio da etapa, a mesma em todas as telas (a Agenda, a Pauta,
 * as Produções, a busca, o card aberto e a ficha do filme). A cor vem do estado: a entrada neutra, produzindo em
 * --ultra, aprovação, entregue em --ok, arquivada; o resto é a bolinha neutra. Na ficha, o "card" e o "sem card" vêm
 * vazados. Fora das etapas, o estado "ok" (pronto, confere, pode) é a mesma bolinha em --ok: é ela, e nunca um ✓
 * verde, que diz que está tudo certo (#171). O "falta" pede atenção (a ilha dividida da Pauta). O "palpite" (#460) vem
 * vazado: o que o PROMeiro adivinhou e ainda espera a confirmação (a linha dos palpites, o resumo do Mandar).
 * @param tam 'pequena' (6 px, nas linhas e nos cards) ou 'ficha' (8 px, na ficha e no card aberto)
 * @param rotulo o estado por extenso, no `title` e no `aria-label`, quando a bolinha está sozinha, sem o texto ao lado
 */
export function BolinhaDeEstado({ estado, tam = 'pequena', className = '', rotulo }: { estado: string; tam?: 'pequena' | 'ficha'; className?: string; rotulo?: string }) {
  return <i className={`bolinha-estado ${estado}${tam === 'ficha' ? ' tam-ficha' : ''}${className ? ` ${className}` : ''}`} data-estado={estado} {...(rotulo ? { role: 'img', 'aria-label': rotulo, title: rotulo } : { 'aria-hidden': true })} />;
}

/** O andamento da gravação: gravado, gravando ou falhou. */
export type Salvamento = 'salvo' | 'salvando' | 'erro';

/**
 * A marca de salvo (#189, #331): a `BolinhaDeEstado` (verde no salvo, #345) e a palavra, nunca um ✓. A mesma na folha de escrita e na
 * revisão do roteiro. `semConexao` diz por que não salvou ainda (o que foi escrito vai quando a conexão voltar).
 */
export function MarcaDeSalvo({ marca, semConexao = false, className = '' }: { marca: Salvamento; semConexao?: boolean; className?: string }) {
  return (
    <span className={`marca-de-salvo${className ? ` ${className}` : ''}`} data-salvamento={marca} role="status" aria-live="polite" title={marca !== 'salvo' && semConexao ? 'Sem conexão: o que você escreveu vai quando ela voltar' : undefined}>
      <BolinhaDeEstado estado={marca === 'salvo' ? 'salvou' : marca === 'erro' ? 'arquivada' : 'salvando'} />
      {marca === 'salvo' ? 'salvo' : semConexao ? 'sem conexão' : marca === 'erro' ? 'não salvou' : 'salvando'}
    </span>
  );
}

/**
 * A bolinha de aviso (#192): o pontinho laranja que surge com um pulo e uma onda, o mesmo do aviso dos Filmes no topo
 * (`caminho-aviso`). Marca o que é novo para a pessoa: o comentário que a cita ou que chegou no roteiro dela, na lista
 * de "Roteiros" e no balão. Some quando ela vê.
 */
export function BolinhaDeAviso({ rotulo, className = '' }: { rotulo?: string; className?: string }) {
  return <i className={`bolinha-aviso${className ? ` ${className}` : ''}`} {...(rotulo ? { role: 'img', 'aria-label': rotulo, title: rotulo } : { 'aria-hidden': true })} />;
}

/**
 * A pílula de filtro (#219, #217): o nome e o número pequeno; ligada, preta (`aria-pressed`). Um clique liga e desliga.
 * A mesma nos filtros das Pessoas (por papel, por praça) e nos das Produções ("sem designer", "meus cards").
 * #521: com `quadrado` (o nome do filtro), o botão quadrado da Dock recolhida e da faixa do celular: só o ícone ou a
 * sigla, sem o número e sem o ×, com o nome no title e no aria-label; ligado, preto como a pílula.
 * @param n o número (quantos o filtro mostra); null sem número
 */
export function PilulaDeFiltro({ ligado, n = null, alternar, quadrado, rotulo, dica, aberto, suave, children }: { ligado: boolean; n?: number | null; alternar: () => void; quadrado?: string; /** o nome para o leitor de tela, quando a pílula mostra só um ícone (a praça, #560) */ rotulo?: string; /** o que o clique faz, no balão, quando o nome é fixo (sem ela, o balão diz o nome) */ dica?: string; /** o `aria-expanded` de quem, além de ligar, abre (as listas da Dock, #628) */ aberto?: boolean; /** ligada, o fundo suave do escolhido em vez da pílula preta e sem o ×: o que está à vista, não um filtro (as listas da Dock do editor, B-S4) */ suave?: boolean; children: React.ReactNode }) {
  const nome = quadrado ?? rotulo;
  return (
    <button type="button" className={`cfg-filtro${quadrado ? ' quadrado' : ''}${suave ? ' suave' : ''}`} aria-pressed={ligado} aria-expanded={aberto} aria-label={nome} title={dica ?? nome} onClick={alternar}>
      {children}
      {n !== null && !quadrado && <b>{n}</b>}
    </button>
  );
}

/**
 * O botão que se expande (#239, #240): à vista, só o ícone; no hover e no foco do teclado, o texto se abre ao lado dele,
 * deslizando (a coluna da grade de 0fr a 1fr), como o botão do Trello do card aberto. No toque (sem hover), o texto fica
 * à vista. O texto é também o nome para o leitor de tela. Com `href`, é um link (o do Trello). #290: fechado, o ícone fica
 * no centro do botão (o vão até o texto fica dentro da coluna que se abre, no CSS da peça).
 * @param lado onde o texto se abre: depois do ícone (padrão, "← Entrada") ou antes ("Entregar →")
 */
export function BotaoQueSeExpande({ icone, texto, lado = 'depois', className = '', href, onClick, disabled, title, botao }: { icone: React.ReactNode; texto: string; lado?: 'antes' | 'depois'; className?: string; href?: string; onClick?: () => void; disabled?: boolean; title?: string; /** o resto do botão (o cadeado, #240: o ref, o aria-pressed, o pointerdown que não tira a seleção) */ botao?: React.ButtonHTMLAttributes<HTMLButtonElement> & { ref?: React.Ref<HTMLButtonElement> } }) {
  const classe = `botao-que-se-expande${lado === 'antes' ? ' texto-antes' : ''}${className ? ` ${className}` : ''}`;
  const miolo = (
    <>
      {lado === 'antes' && <TextoQueSeExpande texto={texto} />}
      {icone}
      {lado === 'depois' && <TextoQueSeExpande texto={texto} />}
    </>
  );
  return href ? (
    <a className={classe} href={href} target="_blank" rel="noopener noreferrer" aria-label={texto} title={title}>
      {miolo}
    </a>
  ) : (
    <button type="button" {...botao} className={classe} disabled={disabled} onClick={onClick} aria-label={texto} title={title}>
      {miolo}
    </button>
  );
}
/**
 * O botão do Trello (#240), o mesmo em todo o PROMeiro: só o logo do Trello (`LogoDoTrello`, #538), que abre
 * "Abrir no Trello" no hover e no foco (o `BotaoQueSeExpande`, com `href`); no toque, o texto fica à vista. Sem `href`
 * (o card que entrou pelo upload antigo, sem link), o ícone fica parado, com o porquê no `title`.
 * @param pequeno o ícone menor, para as linhas e os cards densos: no hover e no foco, só o fundo tinge (o texto não se
 *   abre e nada ao lado muda de lugar); o nome vai no `title`
 * @param fora o card que saiu do Trello (#297, apagado ou arquivado lá): o mesmo botão, parado, com "Fora do Trello"
 *   só no `title` e no `aria-label` (sem link, sem texto à vista, sem cor nova)
 */
export function BotaoDoTrello({ href, texto = 'Abrir no Trello', title, pequeno = false, lado = 'depois', className = '', fora = false }: { href?: string; texto?: string; title?: string; pequeno?: boolean; lado?: 'antes' | 'depois'; className?: string; fora?: boolean }) {
  const link = fora ? undefined : href;
  return (
    <BotaoQueSeExpande
      icone={<LogoDoTrello tam={pequeno ? 14 : 16} />}
      texto={fora ? 'Fora do Trello' : texto}
      href={link}
      lado={lado}
      disabled={!link}
      title={fora ? 'Fora do Trello' : (title ?? (pequeno ? texto : undefined))}
      className={`botao-do-trello${pequeno ? ' pequeno' : ''}${className ? ` ${className}` : ''}`}
    />
  );
}
const TextoQueSeExpande = ({ texto }: { texto: string }) => (
  <span className="botao-que-se-expande-texto" aria-hidden="true">
    <span>{texto}</span>
  </span>
);

/** O voltar (#228, #240): a seta e o nome do destino ("Fila", "Pauta", "Roteiros"…), que leva para de onde a pessoa
    veio (`modelo/voltaDoRoteiro.ts`). O mesmo no roteiro aberto para ler e na revisão. */
export function BotaoDeVoltar({ rotulo, voltar, className = '' }: { rotulo: string; voltar: () => void; className?: string }) {
  return (
    <button type="button" className={`aberto-voltar${className ? ` ${className}` : ''}`} onClick={voltar}>
      <Icone nome="voltar" tam={16} /> {rotulo}
    </button>
  );
}

/** Quanto dura o pulo da contagem. */
const PULO_DA_CONTA_MS = 600;
/** A contagem da coluna das Produções (#159): quando muda, o número pula de leve, para o olho ver onde o card foi. A
    etiqueta de contagem do app (#264): o número pequeno numa pílula tingida, sem o círculo à caneta (que fica para um
    número por tela, o `NumeroCirculado`). A mesma nas colunas, nos blocos recolhidos, nos cartões das campanhas e na
    cabeça dos grupos das visões (#223).
    @param escolhida o número de uma escolha (a `AbaDaLista`, a Fila nos `CaminhosDoTopo`): numa bolinha com o fio,
      monocromática enquanto a escolha não é a aberta; cheia do laranja, com o número no `--no-ultra`, na aberta */
export function Conta({ n, rotulo, escolhida }: { n: number; rotulo: string; escolhida?: boolean }) {
  const antes = useRef(n);
  const [vez, setVez] = useState(0);
  const [pulando, setPulando] = useState(false);
  useEffect(() => {
    if (antes.current === n) return;
    antes.current = n;
    setVez((v) => v + 1);
    setPulando(true);
    // a classe sai depois do pulo: a praça que muda de lugar (o nó que anda no DOM) não pula de novo
    const t = setTimeout(() => setPulando(false), PULO_DA_CONTA_MS);
    return () => clearTimeout(t);
  }, [n]);
  return (
    <span key={vez} className={`prod-conta${escolhida === undefined ? '' : ` na-escolha${escolhida ? ' escolhida' : ''}`}${pulando ? ' mudou' : ''}`} aria-label={rotulo}>
      {n}
    </span>
  );
}

/**
 * A divisória recolhível (#159, #284): o nome (o dia, a semana) e o fio até a borda;
 * o clique recolhe ou abre o grupo que vem embaixo, e a recolhida mostra a `Conta` (sem nada a contar, só o nome). A mesma nas colunas das Produções
 * (`DivisoriaDoDia`). As classes são as `prod-dia-*` (producoes.css).
 * @param mao o nome à mão ("hoje", "esta semana"): 'mao' ou 'mao hoje' (em `--ultra`)
 * @param conta o rótulo da contagem para o leitor de tela ("3 cards", "2 plantões")
 */
export function DivisoriaRecolhivel({ nome, mao = '', n, conta, recolhida, alternar, className = '', atributos }: { nome: string; mao?: '' | 'mao' | 'mao hoje'; n: number; conta: string; recolhida: boolean; alternar: () => void; className?: string; atributos?: Record<`data-${string}`, string> }) {
  return (
    <div className={`prod-dia${className ? ` ${className}` : ''}`} {...atributos} data-recolhido={recolhida || undefined}>
      <h4 className={`prod-dia-nome${mao ? ` ${mao}` : ''}`}>
        <button type="button" className="prod-dia-botao" aria-expanded={!recolhida} aria-label={`${recolhida ? 'Mostrar' : 'Recolher'} ${nome}: ${conta}`} onClick={alternar}>
          <Icone nome="baixo" tam={12} traco={2.4} />
          <span>{nome}</span>
          {recolhida && n > 0 && <Conta n={n} rotulo={conta} />}
        </button>
      </h4>
    </div>
  );
}

/**
 * O vazio à mão (#171): o texto curto (na letra do texto e reto, #262), no lugar de uma lista, de uma coluna ou de uma busca que
 * não tem nada ("nada aqui", "ninguém", "nada com “x”"). Um só desenho em todas as telas; os vazios que explicam
 * (os de formulário) ficam no texto comum.
 * @param pequeno a medida das células e das colunas estreitas
 * @param como a marca (p, li ou span), para caber na lista de quem usa
 */
export function Vazio({ children, pequeno = false, como: Como = 'p', className = '' }: { children: React.ReactNode; pequeno?: boolean; como?: 'p' | 'li' | 'span'; className?: string }) {
  return <Como className={`vazio-a-mao${pequeno ? ' pequeno' : ''}${className ? ` ${className}` : ''}`}>{children}</Como>;
}

/**
 * A leitura que não veio (#624): a frase do erro e o "Tentar de novo", na caixa de falta, no lugar do que a tela não
 * conseguiu ler. Nunca o vazio: o vazio diz que não há nada, e aqui não se sabe. A Pauta, o Montar a pauta, o Hoje, a
 * Fila e a agenda dos Filmes.
 * @param tentar sem ele (o que não está ligado no servidor), só a frase
 * @param className o lugar de cada tela (a classe dela, que os testes também procuram)
 */
export function FalhaDaLeitura({ children, tentar, className = '' }: { children: React.ReactNode; tentar?: () => void; className?: string }) {
  return (
    <p className={`falha-da-leitura${className ? ` ${className}` : ''}`} role="alert">
      {children}{' '}
      {tentar && (
        <button type="button" className="botao-texto" onClick={tentar}>
          Tentar de novo
        </button>
      )}
    </p>
  );
}

/**
 * O número da sua tarefa, circulado à caneta em `--ultra` (#171): um por tela (o da Minha
 * pauta, os pendentes dos Padeiros). O traço é o da contagem de artes da fila; ao chegar, o círculo se escreve.
 */
export function NumeroCirculado({ children, traco = 0, className = '' }: { children: React.ReactNode; traco?: number; className?: string }) {
  return (
    <span className={`numero-circulado${className ? ` ${className}` : ''}`}>
      {children}
      <svg viewBox="0 0 64 44" preserveAspectRatio="none" aria-hidden="true">
        <path pathLength={1} d={RABISCOS[traco % RABISCOS.length]} />
      </svg>
    </span>
  );
}

/** O link de incluir, o "+ …" (#300): o texto discreto, sem sublinhado; o sublinhado aparece só no hover e no foco do
    teclado (o foco sempre visível). O mesmo em todo o app: o "+ arte", o "+ alteração" e o "+ descrição" do card, o
    "+ pedido" da Entrada e os "+ Novo…" da Configuração e do Montar a pauta. */
export function BotaoDeIncluir({ className = '', type = 'button', ...resto }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type={type} className={`botao-texto botao-de-incluir${className ? ` ${className}` : ''}`} {...resto} />;
}

/** O "você" à mão, em --ultra, ao lado do que é seu (a sua linha na Pauta e a cabeça do seu grupo nas Produções, #171; o card leva o seu nome na cor, #299). */
export function VoceAMao() {
  return <span className="voce-a-mao">você</span>;
}

/** "hoje", "amanhã" ou "ontem" à mão, em --ultra, ao lado do dia (a fita do Dia da Pauta, o Montar a pauta, #171). */
export function RelativoAMao({ rel, className = '' }: { rel: string; className?: string }) {
  return rel ? <span className={`rel-a-mao${className ? ` ${className}` : ''}`}>{rel}</span> : null;
}

/**
 * O cartão de aviso (#264): o rótulo pequeno em caixa-alta e o texto em Inter, no fundo levemente tingido do tom de aviso (`--falta`,
 * com o rótulo em `--falta`), sem faixa na borda. Para o recado que todos precisam ver (o "Recado do dia" da Pauta e do
 * Montar a pauta). `como` dá a marca (aside, label para o campo de escrever o recado).
 */
export function CartaoDeAviso({ rotulo, children, como: Como = 'aside', className = '', rotuloAria }: { rotulo: React.ReactNode; children: React.ReactNode; como?: 'aside' | 'label' | 'div'; className?: string; rotuloAria?: string }) {
  return (
    <Como className={`cartao-aviso${className ? ` ${className}` : ''}`} aria-label={rotuloAria}>
      <span className="cartao-aviso-rotulo">{rotulo}</span>
      {children}
    </Como>
  );
}

/** O vazio da busca, à mão: "nada com “x”", e onde se buscou ("na fila"). */
export function NadaNaBusca({ termo, onde, className = '' }: { termo: string; onde?: string; className?: string }) {
  return (
    <Vazio className={`nada-na-busca${className ? ` ${className}` : ''}`}>
      nada com “{termo.trim()}”{onde ? ` ${onde}` : ''}
    </Vazio>
  );
}

/** O aviso dos filtros que escondem tudo (#317): a linha curta, de estado, com o que os filtros ligados não acharam
 *  ("nenhum card seu", "nenhuma prioridade") e o "desligar o filtro" (com mais de um, "desligar os filtros"), que
 *  desliga todos os ligados e mostra tudo de novo na hora. No fundo neutro, sem faixa na borda e sem ícone. */
export function NadaNoFiltro({ frase, varios, desligar, className = '' }: { frase: string; varios: boolean; desligar: () => void; className?: string }) {
  return (
    <p className={`nada-no-filtro${className ? ` ${className}` : ''}`} role="status">
      <span>{frase}</span>
      <span aria-hidden="true"> · </span>
      <button type="button" className="botao-texto" onClick={desligar}>
        {varios ? 'desligar os filtros' : 'desligar o filtro'}
      </button>
    </p>
  );
}

/** A passada de marca-texto da claquete com prioridade (o grifo do `GrifoDaPrioridade`, #247): em linha, uma
 *  passada por linha que quebra; `traco` escolhe qual das três formas do pincel (veja `.marca-texto` em estilos.css). */
export function MarcaTexto({ children, traco = 0, className = '', style, onAnimationEnd }: { children: React.ReactNode; traco?: number; /** a fase da passada (o `GrifoDaPrioridade`: passando, parado, apagando) */ className?: string; style?: React.CSSProperties; onAnimationEnd?: (e: React.AnimationEvent) => void }) {
  return (
    <span className={`marca-texto forma-${traco % 3}${className ? ` ${className}` : ''}`} style={style} onAnimationEnd={onAnimationEnd}>
      {children}
    </span>
  );
}

export /** "???" no lugar do que falta, na cor da falta (#262: na letra do texto, retos). `semente` fica para quem já
    passa: a mesma dúvida sai sempre igual. */
function Duvida({ rotulo, n = 3 }: { semente?: string; rotulo: string; n?: number }) {
  return (
    <span className="duvida" role="img" aria-label={rotulo} title={rotulo}>
      {Array.from({ length: n }, (_, i) => (
        <i key={i}>?</i>
      ))}
    </span>
  );
}

/** O seletor de arquivos escondido do convite: `abrir` chama o diálogo do sistema e `escolher` recebe o que veio. Com
    `um`, um arquivo só, e só os de texto (o roteiro que começa a ser escrito, #195). */
/** `aceitar`: os tipos do seletor, quando não são os do roteiro (o pacote .zip dos pôsteres). */
export function useSeletorDeArquivos(escolher?: (arquivos: File[]) => void, um = false, aceitar?: string) {
  const seletor = useRef<HTMLInputElement>(null);
  const abrir = () => seletor.current?.click();
  const elemento = escolher && (
    <input
      ref={seletor}
      type="file"
      multiple={!um}
      hidden
      accept={aceitar ?? (um ? '.docx,.rtf,.pdf,.txt' : '.docx,.rtf,.pdf,.txt,.json')}
      onChange={(e) => {
        const arquivos = [...(e.target.files ?? [])];
        e.target.value = '';
        if (arquivos.length) escolher(arquivos);
      }}
    />
  );
  // a área toda abre o seletor; os botões de dentro seguem com a própria ação
  const clicarNaArea = escolher ? (e: React.MouseEvent) => !(e.target as HTMLElement).closest('button, textarea, input, a') && abrir() : undefined;
  return { abrir, elemento, clicarNaArea };
}

/** O cartão que aparece com um arquivo sendo arrastado sobre a tela: "Pode soltar" e o que ela faz com ele. #419: uma
    peça só em todas as telas (a Fila, os Filmes, os anexos, os pôsteres), com a borda que marcha e o ícone que chama;
    só o texto muda. */
export function AvisoDeSoltar({ texto }: { texto: string }) {
  return (
    <div className="soltar" aria-hidden="true">
      <div className="soltar-cartao">
        <svg className="soltar-formiga" aria-hidden="true">
          <rect x="1" y="1" rx="20" />
        </svg>
        <span className="fila-vazia-icone"><Icone nome="importar" tam={26} /></span>
        <span className="soltar-titulo">Pode soltar</span>
        <span>{texto}</span>
      </div>
    </div>
  );
}

/** Os formatos que o convite aceita, riscados à mão. */
const Formatos = () => (
  <>
    <Riscado className="formatos-riscados">.docx, .rtf ou .pdf</Riscado>
    <span className="formatos-resto">, quantos quiser de uma vez.</span>
  </>
);

/** Os pedaços de uma palavra da claquete onde ela pode quebrar: depois do sublinhado, antes de "(", depois de ")" e
    antes da data ("VENTO(CENAS)29-11" → `VENTO` `(CENAS)` `29-11`). Nunca no meio de uma palavra nem da data. */
export function pedacosDaClaquete(palavra: string): string[] {
  return palavra
    .replace(/_/g, '_\u0000')
    .replace(/\(/g, '\u0000(')
    .replace(/\)/g, ')\u0000')
    .replace(/([^\d\u0000/-])(?=\d{1,2}[-/]\d{1,2})/g, '$1\u0000')
    .split('\u0000')
    .filter(Boolean);
}

/** "até 20/9" junto do dia (#346): o fim do período da claquete ("8 A 20/9", "26/12 A 10/1") que começa em `iso`, na
    agenda e na pauta, que já mostram o começo. O texto é o `textoDaExibicao` (util.ts); sem período, nada. */
export function AteDoPeriodo({ claquete, iso, className = '' }: { claquete: string | null | undefined; iso: string; className?: string }) {
  const texto = textoDaExibicao(claquete, iso, 'ate');
  if (!texto) return null;
  return <span className={`ate-do-periodo ${className}`.trim()}>{texto}</span>;
}

/** O texto da claquete em pedaços, cada um terminando no seu sublinhado (`CHAMADA_` `NOVELA_` `25/11`), na ficha e no
    card. No computador os pedaços correm juntos, como texto corrido; no celular (estilos.css) a claquete quebra depois
    de cada sublinhado, e o pedaço que não cabe na linha termina em reticências. Com `quebras` (o card da agenda), a
    claquete também quebra nos espaços, antes de "(", depois de ")" e antes da data (pedacosDaClaquete). */
export function TextoDaClaquete({ texto, quebras = false }: { texto: string; quebras?: boolean }) {
  if (quebras)
    return (
      <>
        {texto.split(' ').map((palavra, i) => (
          <Fragment key={i}>
            {i > 0 && ' '}
            {pedacosDaClaquete(palavra).map((pedaco, j) => (
              <Fragment key={j}>
                {j > 0 && <wbr />}
                <span className={/^\d{1,2}[-/]\d{1,2}/.test(pedaco) ? 'seg data' : 'seg'}>{pedaco}</span>
              </Fragment>
            ))}
          </Fragment>
        ))}
      </>
    );
  return (
    <>
      {texto.split(/(?<=_)/).map((pedaco, i) => (
        <span key={i} className="seg">{pedaco}</span>
      ))}
    </>
  );
}

/** O quadro tracejado de arrastar: título que se escreve sozinho, formatos riscados à mão e o colar do Word. */
export function ConviteDeArrastar({ frases, extra, className = '', escolher }: { frases: string[]; extra: React.ReactNode; className?: string; escolher?: (arquivos: File[]) => void }) {
  const seletor = useSeletorDeArquivos(escolher);
  return (
    <section className={`fila-vazia ${escolher ? 'clicavel' : ''} ${className}`} onClick={seletor.clicarNaArea}>
      <span className="fila-vazia-icone"><Icone nome="importar" tam={26} /></span>
      <h2 className="titulo-serifa"><TituloQueSeEscreve frases={frases} /></h2>
      <p className="suave"><Formatos /></p>
      {escolher ? (
        <div className="convite-acoes">
          <button type="button" className="botao-texto escolher" onClick={seletor.abrir}>escolher arquivos</button>
          <span className="ponto" aria-hidden="true">·</span>
          {extra}
        </div>
      ) : (
        extra
      )}
      {seletor.elemento}
    </section>
  );
}

/**
 * A faixa de soltar arquivo (#415: a peça única da Fila e dos Filmes): o ícone cheio, o título parado, a linha de ajuda
 * (com o sublinhado à mão dos formatos) e os botões à direita, na largura de quem a põe. Cada tela passa o título, a
 * ajuda e os botões: o "Escolher…" (`rotuloDoEscolher`) abre o seletor de arquivos, como o clique em qualquer ponto da
 * faixa, e `extra` vem depois dele (o "Colar do Word" da Fila). O soltar fica com a tela (o da janela, com o "Pode
 * soltar"); `soltarAqui` põe a marca `data-soltar-aqui`, que tira o soltar dos roteiros do caminho. Com `progresso`
 * (0 a 100; a barra mostra pelo menos um tico, 4%), a faixa está ocupada: sem os botões, sem o clique, o ícone
 * subindo e a barra embaixo da ajuda.
 * Na Fila, a frase fica parada (#264: o título que se escreve sozinho é só da fila vazia e da tela de espera).
 */
export function ConviteCompacto({
  titulo,
  ajuda = <Formatos />,
  rotulo,
  escolher,
  rotuloDoEscolher = 'Escolher arquivos',
  um = false,
  aceitar,
  extra,
  progresso,
  soltarAqui = false,
}: {
  titulo: React.ReactNode;
  ajuda?: React.ReactNode;
  rotulo: string;
  escolher: (arquivos: File[]) => void;
  rotuloDoEscolher?: string;
  um?: boolean;
  aceitar?: string;
  extra?: React.ReactNode;
  progresso?: number;
  soltarAqui?: boolean;
}) {
  const seletor = useSeletorDeArquivos(escolher, um, aceitar);
  const ocupado = progresso !== undefined;
  return (
    <section
      className={`convite-compacto${ocupado ? ' ocupado' : ''}`}
      aria-label={rotulo}
      aria-busy={ocupado || undefined}
      {...(soltarAqui ? { 'data-soltar-aqui': '' } : {})}
      onClick={ocupado ? undefined : seletor.clicarNaArea}
    >
      <span className="fila-vazia-icone"><Icone nome="importar" tam={21} /></span>
      <span className="convite-compacto-texto">
        <span className="titulo-serifa">{titulo}</span>
        <span className="suave">{ajuda}</span>
        {ocupado && (
          <span className="convite-compacto-progresso" aria-hidden="true">
            <i style={{ width: `${Math.max(4, Math.min(100, progresso))}%` }} />
          </span>
        )}
      </span>
      {!ocupado && (
        <span className="convite-compacto-acoes">
          <button type="button" className="botao primario" onClick={seletor.abrir}>{rotuloDoEscolher}</button>
          {extra}
        </span>
      )}
      {seletor.elemento}
    </section>
  );
}

/** O "Colar do Word" da faixa da Fila, com o atalho (que vale fora do botão também). */
export function BotaoColarDoWord({ colar, colando }: { colar: () => void; colando: boolean }) {
  return (
    <button type="button" className="botao" aria-expanded={colando} aria-keyshortcuts={ehMac ? 'Meta+V' : 'Control+V'} onClick={colar}>
      Colar do Word <kbd>{atalho('Mod-V')}</kbd>
    </button>
  );
}

/** Fila vazia de verdade: ainda não chegou nada. */
export const CONVITES_FILA_VAZIA = [
  'Arraste os roteiros para cá',
  'Bora começar?',
  'Fila vazia, por enquanto',
  'Chegou roteiro?',
  'Tem novidade por aí?',
  'Mais textos para a arte?',
  'Pode mandar',
];

/**
 * O título que se escreve sozinho (#264, no catálogo): digita a frase letra a letra, com o cursor laranja, espera,
 * seleciona e apaga, e passa à próxima. Só na fila vazia e na tela de espera; nos outros convites o título fica parado.
 */
export function TituloQueSeEscreve({ frases }: { frases: string[] }) {
  const [i, setI] = useState(() => Math.floor(Math.random() * frases.length));
  const [n, setN] = useState(0);
  const [apagando, setApagando] = useState(false);
  // no Careta (#265), sem as animações extras: a frase fica parada, como com o movimento reduzido
  const careta = useEstiloVisual() === 'careta';
  const calmo = careta || (typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const frase = frases[i % frases.length];
  useEffect(() => {
    if (calmo) {
      const t = setTimeout(() => setI((v) => v + 1), 6000);
      return () => clearTimeout(t);
    }
    let t: ReturnType<typeof setTimeout>;
    // digita; espera; seleciona tudo (o grifo corre pelo texto) e apaga de uma vez; a próxima
    if (!apagando && n < frase.length) t = setTimeout(() => setN(n + 1), 55 + Math.random() * 45);
    else if (!apagando) t = setTimeout(() => setApagando(true), 3200);
    else if (n > 0) t = setTimeout(() => setN(0), 950);
    else
      t = setTimeout(() => {
        setApagando(false);
        setI((v) => v + 1 + Math.floor(Math.random() * (frases.length - 1)));
      }, 300);
    return () => clearTimeout(t);
  }, [n, apagando, frase, calmo, frases.length]);
  return (
    <span className="titulo-maquina" aria-live="off" aria-label={frase}>
      {calmo ? frase : <span className={`texto-maquina ${apagando && n > 0 ? 'selecionado' : ''}`}>{frase.slice(0, n)}</span>}
      {/* durante a seleção o cursor só fica invisível: tirá-lo encurtaria a linha e o texto centralizado pularia */}
      {!calmo && <i className="cursor" aria-hidden="true" style={apagando && n > 0 ? { visibility: 'hidden', animation: 'none' } : undefined} />}
    </span>
  );
}

/** A marca do app. Com `icone` (#520), o símbolo do favicon (a ripa da claquete e o P) no tamanho de um ícone, nas cores
    dele nos dois temas: a opção PROMeiro das colunas das Produções. */
export function Marca({ icone = false, tam = 14 }: { icone?: boolean; tam?: number } = {}) {
  if (icone)
    return (
      <svg className="marca-icone" width={tam} height={tam} viewBox="0 0 32 32" aria-hidden="true">
        {/* a ripa inclinada passa da borda: o raio do próprio svg (o CSS da .marca-icone) corta */}
        <rect width="32" height="32" rx="8" className="marca-icone-fundo" />
        <g transform="skewX(-25)">
          {[6, 11, 16, 21, 26].map((x, i) => (
            <rect key={x} x={x} y="0" width="5" height="8" className={`marca-icone-ripa-${i + 1}`} />
          ))}
        </g>
        <text x="16" y="27" textAnchor="middle" className="marca-icone-p">
          P
        </text>
      </svg>
    );
  return (
    <span className="logo-app" aria-label="PROMeiro">
      <b>PROM</b>eiro
    </span>
  );
}

/** O logo na barra do topo (#269): leva ao Hoje, a tela inicial. No Natal, com as bolas penduradas (#319). */
export function MarcaDoTopo({ hoje }: { hoje?: () => void }) {
  return (
    <>
    <div className="bib-marca">
      <BolasDoLogo />
      {hoje ? (
        <a
          href="#/"
          className="marca-hoje"
          title="Hoje"
          onClick={(e) => {
            e.preventDefault();
            hoje();
          }}
        >
          <Marca />
        </a>
      ) : (
        <Marca />
      )}
    </div>
    <EtiquetaDaDemo />
    <AbrirORoteiroDaDemonstracao />
    </>
  );
}

/** A etiqueta "demonstração" (#428), ao lado do logo em toda barra do topo: só na instância de demonstração (DEMO=1),
    para ninguém confundir com o PROMeiro de verdade. Com alguém dentro, é também o botão de trocar de pessoa (#577): o
    clique abre a lista das pessoas (a `PessoasDaDemo`, a mesma da entrada) e a escolhida entra, no Hoje dela. Na tela de
    entrar (`comTroca={false}`), só diz que é uma demonstração.
    @param atual o e-mail da pessoa de agora (o do /api/eu, por padrão)  @param trocar a troca (a do servidor, por
    padrão) */
export function EtiquetaDaDemo({ comTroca = true, atual = meuEmail(), trocar = trocarParaPessoaDaDemo }: { comTroca?: boolean; atual?: string; trocar?: (pessoa: string, tela: string) => Promise<void> }) {
  const [aberta, setAberta] = useState(false);
  const [trocando, setTrocando] = useState(false);
  const caixa = useRef<HTMLSpanElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  // o foco que estava na lista volta à etiqueta, para o teclado não se perder
  const fechar = useCallback(() => {
    if (caixa.current?.contains(document.activeElement)) botao.current?.focus();
    setAberta(false);
  }, []);
  useFecharFora(caixa, aberta, fechar);
  const pessoas = demonstracao()?.pessoas ?? [];
  if (!ehDemonstracao()) return null;
  const texto = (
    <>
      <span className="etiqueta-da-demo-longa">demonstração</span>
      <span className="etiqueta-da-demo-curta">demo</span>
    </>
  );
  if (!comTroca || !pessoas.length)
    return (
      <span className="etiqueta-da-demo" title="Esta é a instância de demonstração: os dados são fictícios" aria-label="demonstração">
        {texto}
      </span>
    );
  return (
    <span className="troca-da-demo" ref={caixa}>
      <button ref={botao} type="button" className="etiqueta-da-demo" aria-haspopup="dialog" aria-expanded={aberta} aria-label="demonstração: trocar de pessoa" title="Demonstração, com dados fictícios: trocar de pessoa" onClick={() => setAberta((v) => !v)}>
        {texto}
      </button>
      {aberta && (
        <div className="troca-da-demo-lista" role="dialog" aria-label="Trocar de pessoa">
          <span className="rotulo">Trocar de pessoa</span>
          <PessoasDaDemo
            pessoas={pessoas}
            atual={atual}
            desligada={trocando}
            escolher={(p) => {
              setTrocando(true);
              trocar(p.email, '#/').catch(() => setTrocando(false));
            }}
          />
        </div>
      )}
    </span>
  );
}

/**
 * O seletor de praça (#343, #433, #435), o dropdown padrão da praça, um só: a sigla escolhida no contorno fino com a
 * setinha (sem nenhuma, "praça?") e as outras no balão (a `EscolhaNoBalao`), com as praças registradas. O desenho é da
 * peça (`.seletor-de-praca`, em `estilos.css`); quem a usa só diz onde ela fica. Sem `escolher`, ou com `travada` (o
 * porquê de ela não mudar, dito no rótulo), só mostra.
 * @param atencao a praça que falta pede atenção (o fundo levemente tingido), até ser escolhida
 */
export function SeletorDePraca({ valor, escolher, travada, atencao = false, className = '', noPeNoCelular }: { valor: string; escolher?: (praca: string) => void; travada?: string; atencao?: boolean; className?: string; noPeNoCelular?: boolean }) {
  return (
    <EscolhaNoBalao
      className={`seletor-de-praca ${className}`.trim()}
      dados={atencao && !valor ? { 'data-atencao': '' } : undefined}
      valor={valor}
      // P42 (teste de uso, 19/12/2026): a dica de cada praça é o nome dela por extenso, do cadastro de praças
      opcoes={siglasDasPracas(pracasRegistradas()).map((p) => ({ id: p, nome: p, dica: pracasRegistradas().find((x) => x.sigla === p)?.nome || undefined }))}
      escolher={(p) => escolher?.(p)}
      rotulo={travada ? `Praça · ${travada}` : 'Praça'}
      titulo="Praça"
      vazio="praça?"
      disabled={!escolher || !!travada}
      largura={160}
      noPeNoCelular={noPeNoCelular}
    />
  );
}

/** O que as duas claquetes mostram do roteiro. */
export type DadosClaquete = Pick<Meta, 'claquete' | 'redator' | 'dataExibicao'> & Partial<Pick<Meta, 'dataAConfirmar' | 'programa' | 'praca' | 'selo' | 'duracaoAlvoSeg'>>;

/** O traço único (#470): um `M` e curvas, da primeira opção ao fim da última, passando pelos vãos entre elas. Cada opção
    é um trecho de 3 pontos: o início e o fim na linha de base e, entre eles, o ponto do meio, levemente fora da linha (a
    irregularidade de traço à mão; alterna para cima e para baixo de uma opção para a outra; na forma reta, sem desvio).
    As curvas saem e chegam na horizontal em cada ponto (pontos de controle simétricos), então a tangente é contínua nas
    emendas, inclusive nos vãos: a ligação também começa e acaba na linha de base. Devolve o `d` e, para cada opção, o `d`
    até o começo dela e até o fim dela (para medir o comprimento). */
const DESVIO_DO_RISCO = 1.4;
function tracoUnico(forma: 'mao' | 'reto', caixas: { valor: string; x: number; y: number; w: number }[]) {
  const f = (n: number) => n.toFixed(2);
  const cortes: { valor: string; de: string; ate: string }[] = [];
  let d = '';
  let fim: [number, number] | null = null;
  caixas.forEach((b, i) => {
    const y = b.y + 4.5; // a linha de base: um pouco abaixo da opção
    const ini: [number, number] = [b.x, y];
    const fimDela: [number, number] = [b.x + b.w, y];
    const meio: [number, number] = [b.x + b.w / 2, y + (forma === 'reto' ? 0 : (i % 2 ? -1 : 1) * DESVIO_DO_RISCO)];
    if (fim === null) d = `M${f(ini[0])} ${f(ini[1])}`;
    else {
      // a ligação: sai na horizontal do fim da anterior e chega na horizontal no começo desta (reta se a linha é a mesma)
      const dx = (ini[0] - fim[0]) / 3;
      d += ` C ${f(fim[0] + dx)} ${f(fim[1])}, ${f(ini[0] - dx)} ${f(ini[1])}, ${f(ini[0])} ${f(ini[1])}`;
    }
    const de = d;
    d += ` C ${f(ini[0] + b.w * 0.3)} ${f(y)}, ${f(meio[0] - b.w * 0.2)} ${f(meio[1])}, ${f(meio[0])} ${f(meio[1])}`;
    d += ` C ${f(meio[0] + b.w * 0.2)} ${f(meio[1])}, ${f(fimDela[0] - b.w * 0.3)} ${f(y)}, ${f(fimDela[0])} ${f(fimDela[1])}`;
    fim = fimDela;
    cortes.push({ valor: b.valor, de, ate: d });
  });
  return { d, cortes };
}

/** O atraso da ponta de trás e a duração de cada ponta, na troca do risco das sugestões (#470). */
const ATRASO_DO_RISCO = 75;
const DURACAO_DO_RISCO = 320;
const suave = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
const comprimentoDe = (d: string, reserva: number) => {
  try {
    const t = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    t.setAttribute('d', d);
    return t.getTotalLength();
  } catch {
    return reserva; // sem SVG de verdade (jsdom): só uma medida aproximada
  }
};

/** As sugestões como botões, com o "?" ("TERRA?", "26/12?"): a pergunta pequena (opcional) e um botão por opção; um
    toque escolhe. A peça da pergunta da key em conflito (#220) e das leituras da data a confirmar (#346). #469/#470: um
    traço só, contínuo, de ponta a ponta sob todas as opções (o desenho do `Rabisco`, na forma do estilo), com só um
    trecho visível, o que fica sob a opção do alvo (a do hover ou do foco, ou a `escolhida`). Ao trocar, o que anima é
    esse trecho, como um trim path (`stroke-dasharray` e `stroke-dashoffset`): a ponta do lado da nova opção corre pelo
    traço, atravessando os vãos, e a outra sai da antiga com um atraso leve; nada se move nem se escala. Na primeira vez
    se desenha da esquerda para a direita; sem alvo, nada à vista; com o movimento reduzido, a troca é direta. */
export function SugestoesEmBotoes({ rotulo, pergunta, opcoes, escolher, escolhida, className = '' }: { rotulo: string; pergunta?: string; opcoes: readonly { valor: string; nome: string; dica?: string }[]; escolher: (valor: string) => void; escolhida?: string; className?: string }) {
  const [hover, setHover] = useState<string | null>(null);
  const [foco, setFoco] = useState<string | null>(null);
  const caixa = useRef<HTMLSpanElement>(null);
  const caminho = useRef<SVGPathElement>(null);
  // o traço medido: o `d` único e, por opção, o intervalo do comprimento que fica sob ela
  const [medido, setMedido] = useState<{ d: string; trechos: Record<string, [number, number]>; total: number; w: number; h: number } | null>(null);
  const trimAtual = useRef<[number, number] | null>(null);
  const alvoAntes = useRef<string | null>(null);
  const forma = riscoDoEstilo(useEstiloVisual());
  const alvo = hover ?? foco ?? escolhida ?? null;
  useLayoutEffect(() => {
    const c = caixa.current;
    if (!c || forma === 'nenhum') return;
    const medir = () => {
      const bs = [...c.querySelectorAll<HTMLElement>('.ligar-sug')];
      if (!bs.length) return;
      const { d, cortes } = tracoUnico(forma, bs.map((b) => ({ valor: b.dataset.valor ?? '', x: b.offsetLeft, y: b.offsetTop + b.offsetHeight, w: b.offsetWidth })));
      const trechos: Record<string, [number, number]> = {};
      let reserva = 0;
      for (const k of cortes) {
        const b = bs.find((x) => x.dataset.valor === k.valor)!;
        trechos[k.valor] = [comprimentoDe(k.de, reserva), comprimentoDe(k.ate, reserva + b.offsetWidth * 1.1)];
        reserva = trechos[k.valor][1] + 4;
      }
      const total = comprimentoDe(d, reserva);
      setMedido((m) => (m && m.d === d && m.w === c.offsetWidth && m.h === c.offsetHeight ? m : { d, trechos, total, w: c.offsetWidth, h: c.offsetHeight }));
    };
    medir();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(medir);
    ro.observe(c);
    return () => ro.disconnect();
  }, [opcoes, forma]);
  // o trim: o trecho visível [início, fim] vai do da opção de antes ao da opção do alvo
  useLayoutEffect(() => {
    const p = caminho.current;
    if (!p || !medido || alvo === null || !medido.trechos[alvo]) return;
    const [s1, e1] = medido.trechos[alvo];
    const grande = medido.total * 2 + 10;
    const mostrar = (s: number, e: number) => ({ strokeDasharray: `${Math.max(e - s, 0.01)} ${grande}`, strokeDashoffset: String(-s) });
    const antes = trimAtual.current;
    const mudouODestino = alvoAntes.current !== alvo;
    trimAtual.current = [s1, e1];
    alvoAntes.current = alvo;
    p.getAnimations?.().forEach((a) => a.cancel());
    Object.assign(p.style, mostrar(s1, e1));
    if (semMovimento() || typeof p.animate !== 'function' || (antes && !mudouODestino)) return;
    // a primeira vez desenha da esquerda para a direita, a partir do começo da opção
    const [s0, e0] = antes ?? [s1, s1];
    const paraDireita = e1 >= e0;
    const total = DURACAO_DO_RISCO + ATRASO_DO_RISCO;
    const quadros: Keyframe[] = [];
    for (let i = 0; i <= 24; i++) {
      const t = (i / 24) * total;
      // a ponta da frente corre logo; a de trás sai depois do atraso leve
      const tf = suave(t / DURACAO_DO_RISCO);
      const tt = suave((t - ATRASO_DO_RISCO) / DURACAO_DO_RISCO);
      const s = s0 + (s1 - s0) * (paraDireita ? tt : tf);
      const e = e0 + (e1 - e0) * (paraDireita ? tf : tt);
      quadros.push({ ...mostrar(s, e), offset: i / 24, easing: 'linear' });
    }
    p.animate(quadros, { duration: total, fill: 'none' });
  }, [alvo, medido]);
  if (!opcoes.length) return null;
  return (
    <span ref={caixa} className={`sugestoes-em-botoes ${className}`.trim()} role="group" aria-label={rotulo}>
      {pergunta && <small>{pergunta}</small>}
      {opcoes.map((o) => (
        <button
          key={o.valor}
          type="button"
          className="ligar-sug"
          data-valor={o.valor}
          aria-pressed={escolhida === undefined ? undefined : escolhida === o.valor}
          title={o.dica}
          onClick={() => escolher(o.valor)}
          onPointerEnter={() => setHover(o.valor)}
          onPointerLeave={() => setHover((h) => (h === o.valor ? null : h))}
          onFocus={() => setFoco(o.valor)}
          onBlur={() => setFoco((f) => (f === o.valor ? null : f))}
        >
          {o.nome}?
        </button>
      ))}
      {medido && forma !== 'nenhum' && (
        <svg className={`sug-traco sub${forma === 'reto' ? ' rabisco-reto' : ''}`} data-risco={forma} data-a-vista={alvo !== null || undefined} width={medido.w} height={medido.h} aria-hidden="true">
          <path ref={caminho} d={medido.d} />
        </svg>
      )}
    </span>
  );
}

/** Um menu de opções curto (sem busca), no visual dos outros menus do app: no lugar do seletor nativo do sistema. */
/** Com `multiplo`, valor é uma lista separada por vírgula: cada clique liga ou desliga, o menu fica aberto, e a opção
    de id vazio ("Sem tipo") limpa tudo. */
export function MenuDeOpcoes({ rotulo, valor, opcoes, mudar, multiplo = false }: { rotulo: string; valor: string; opcoes: { id: string; nome: string; dica?: string }[]; mudar: (v: string) => void; multiplo?: boolean }) {
  const [aberto, setAberto] = useState(false);
  const [marcado, setMarcado] = useState(0);
  const caixa = useRef<HTMLDivElement>(null);
  const escolhidos = multiplo ? valor.split(',').filter(Boolean) : [valor];
  const ligado = (id: string) => (multiplo && !id ? escolhidos.length === 0 : escolhidos.includes(id));
  const rotuloAtual = multiplo
    ? opcoes.filter((o) => o.id && escolhidos.includes(o.id)).map((o) => o.nome).join(' + ') || (opcoes.find((o) => !o.id)?.nome ?? '')
    : (opcoes.find((o) => o.id === valor) ?? opcoes[0])?.nome;
  useEffect(() => {
    if (!aberto) return;
    setMarcado(Math.max(0, opcoes.findIndex((o) => ligado(o.id))));
    const fora = (e: MouseEvent) => !caixa.current?.contains(e.target as Node) && setAberto(false);
    document.addEventListener('mousedown', fora);
    return () => document.removeEventListener('mousedown', fora);
  }, [aberto]); // eslint-disable-line react-hooks/exhaustive-deps
  const escolher = (id: string) => {
    if (multiplo && id) {
      const s = new Set(escolhidos);
      if (s.has(id)) s.delete(id);
      else s.add(id);
      mudar(opcoes.filter((o) => o.id && s.has(o.id)).map((o) => o.id).join(','));
      return; // com vários, o menu fica aberto para escolher o próximo
    }
    mudar(id);
    setAberto(false);
  };
  const teclado = (e: React.KeyboardEvent) => {
    if (!aberto) {
      if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') (e.preventDefault(), setAberto(true));
      return;
    }
    if (e.key === 'Escape') (e.preventDefault(), e.stopPropagation(), setAberto(false));
    else if (e.key === 'ArrowDown') (e.preventDefault(), setMarcado((m) => Math.min(opcoes.length - 1, m + 1)));
    else if (e.key === 'ArrowUp') (e.preventDefault(), setMarcado((m) => Math.max(0, m - 1)));
    else if (e.key === 'Enter' || e.key === ' ') (e.preventDefault(), escolher(opcoes[marcado].id));
  };
  return (
    <div className="menu-opcoes" ref={caixa} onKeyDown={teclado}>
      <button type="button" className="menu-opcoes-botao" aria-label={rotulo} aria-haspopup="listbox" aria-expanded={aberto} onClick={() => setAberto((a) => !a)}>
        <span>{rotuloAtual}</span>
        <Icone nome="baixo" tam={13} traco={2} />
      </button>
      {aberto && (
        <ul className="escolha-nome-menu menu-opcoes-lista" role="listbox" aria-label={rotulo} aria-multiselectable={multiplo || undefined}>
          {opcoes.map((o, k) => (
            <li
              key={o.id}
              role="option"
              aria-selected={ligado(o.id)}
              className={k === marcado ? 'marcado' : ''}
              onMouseEnter={() => setMarcado(k)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => escolher(o.id)}
              title={o.dica || undefined}
            >
              {o.nome}
              {ligado(o.id) && <Icone nome="certo" tam={13} traco={2.2} />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Um item que sai de uma lista (a pendência "Sem redator" quando o palpite é aceito) continua na tela enquanto
    recolhe: `saindo` fica ligado por `ms` depois que `presente` vira false. Nada teleporta. */
export function useSaida(presente: boolean, ms = 900) {
  const [antes, setAntes] = useState(presente);
  const [saindo, setSaindo] = useState(false);
  if (antes !== presente) {
    setAntes(presente);
    setSaindo(antes && !presente);
  }
  useEffect(() => {
    if (!saindo) return;
    const t = setTimeout(() => setSaindo(false), ms);
    return () => clearTimeout(t);
  }, [saindo, ms]);
  return saindo;
}

/** O palpite do redator (a sugestão do PROMeiro) no lugar dos ??? à mão: o estado, o nome com o motivo, os sugeridos
    que vão no topo do menu e o × que recusa. Veja `modelo/redator.ts`. */
export interface PalpiteNoCampo {
  estado: EstadoDoRedator;
  sugestao: SugestaoRedator;
  sugeridos: SugestaoRedator[];
  recusar: () => void;
}

/**
 * O palpite à mão: "Fulana Prado?" (um toque aceita), o × (recusa) e, embaixo, o motivo. É o mesmo na ficha da fila,
 * no campo Redator da claquete e em "Para revisar".
 */
export function PalpiteAMao({ sugestao, aceitar, recusar, comMotivo = true, escondido = false }: { sugestao: SugestaoRedator; aceitar: (nome: string) => void; recusar: () => void; comMotivo?: boolean; escondido?: boolean }) {
  const fora = escondido ? { tabIndex: -1, 'aria-hidden': true } : {};
  return (
    <span className="palpite" aria-hidden={escondido || undefined}>
      <button type="button" className="sug" onClick={() => aceitar(sugestao.nome)} {...fora}>
        {sugestao.nome}?
      </button>
      <button type="button" className="nao" aria-label={`Não é ${sugestao.nome}`} title={`Não é ${sugestao.nome}`} onClick={recusar} {...fora}>
        <Icone nome="fechar" tam={11} traco={2.6} />
      </button>
      {comMotivo && <span className="motivo">{sugestao.motivo}</span>}
    </span>
  );
}

const SEM_SUGERIDOS: readonly SugestaoRedator[] = [];

/** Os nomes da lista que batem com o texto, sem acento; fora os de `fora`. */
const nomesQueBatem = (texto: string, nomes: readonly string[], fora: ReadonlySet<string>) => {
  const t = semAcento(texto.trim());
  return nomes.filter((o) => (!t || semAcento(o).includes(t)) && !fora.has(o));
};

/** A lista no balão da `EscolhaDeNome`: com a busca, os sugeridos e o "Deixar em branco". */
interface ListaNoBalao {
  campo?: false;
  rotulo: string;
  valor: string;
  opcoes: () => string[];
  sugeridos?: readonly SugestaoRedator[];
  escolher: (v: string) => void;
  fechar: () => void;
}

/** A lista no próprio campo (o nome livre da claquete): o campo de texto é a busca, e a lista abre embaixo dele. */
interface ListaNoCampo {
  campo: true;
  rotulo: string;
  valor: string;
  opcoes: () => string[];
  escolher: (v: string) => void;
  /** o que o campo vazio mostra */
  vazio?: string;
  /** depois do Enter (o foco volta ao texto da folha, P5) */
  depoisDoEnter?: () => void;
}

/**
 * A lista de nomes (redatores, editores, atrações), em duas formas, com a mesma regra: os nomes filtrados sem acento e o
 * nome fora da lista aceito (`nomeLivre`, a mesma regra do balão do redator nas Pendências).
 * - No balão da `EscolhaDeNome`, sem o botão: a busca, os `sugeridos` no topo (o palpite do redator, com o motivo), os
 *   nomes e, no fim, o "Usar «nome»" para o que não é igual a um nome da lista; com `valor`, o "Deixar em branco". As
 *   setas marcam, o Enter escolhe (a tecla presa não repete: um Enter, uma escolha) e o Esc fecha. Montada só enquanto
 *   aberta: cada abertura começa da busca vazia.
 * - Com `campo` (19/12/2026, Jean: "o nome do redator tem que ser livre e sugerir autocompletar"): o campo de texto na
 *   claquete e, enquanto se digita, os nomes da lista que batem. As setas marcam, o Enter ou o clique escolhe, o Esc
 *   fecha a lista; sair do campo guarda o que está escrito, na lista ou não (o igual a um nome da lista, sem caixa nem
 *   acento, fica com a grafia da lista).
 */
export function ListaDeNomes(props: ListaNoBalao | ListaNoCampo) {
  return props.campo ? <NomesNoCampo {...props} /> : <NomesNoBalao {...props} />;
}

function NomesNoBalao({ rotulo, valor, opcoes, sugeridos = SEM_SUGERIDOS, escolher, fechar }: ListaNoBalao) {
  const [busca, setBusca] = useState('');
  const [marcado, setMarcado] = useState(0);
  const lista = useRef<HTMLUListElement>(null);
  // com a busca, os sugeridos entram na lista como os outros
  const doTopo = busca.trim() ? SEM_SUGERIDOS : sugeridos;
  const filtradas = useMemo(() => nomesQueBatem(busca, opcoes(), new Set(doTopo.map((s) => s.nome))), [busca, opcoes, doTopo]);
  const livre = nomeLivre(busca, opcoes());
  const itens = [...doTopo.map((s) => s.nome), ...filtradas, ...(livre ? [livre] : [])];
  useEffect(() => setMarcado(0), [busca]);
  useEffect(() => {
    lista.current?.querySelector<HTMLElement>(`[data-i="${marcado}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [marcado]);
  const item = (o: string, i: number, por?: string) => (
    <li
      key={o + i}
      data-i={i}
      role="option"
      aria-selected={o === valor}
      className={`${i === marcado ? 'marcado' : ''} ${o === livre ? 'livre' : ''} ${por ? 'sugerido' : ''}`}
      onPointerEnter={() => setMarcado(i)}
      onClick={() => escolher(o)}
    >
      {o === livre ? usarONome(o) : por ? <span className="com-por"><span>{o}</span><span className="por">{por}</span></span> : o}
      {o === valor && <span className="atual">atual</span>}
    </li>
  );
  return (
    <div className="escolha-nome-menu" role="dialog" aria-label={`Escolher ${rotulo.toLowerCase()}`}>
      <input
        autoFocus
        value={busca}
        placeholder={`Buscar ${rotulo.toLowerCase()}`}
        aria-label={`Buscar ${rotulo.toLowerCase()}`}
        onChange={(e) => setBusca(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setMarcado((m) => Math.min(itens.length - 1, m + 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setMarcado((m) => Math.max(0, m - 1)); }
          else if (e.key === 'Enter') { e.preventDefault(); if (!e.repeat && itens[marcado]) escolher(itens[marcado]); }
          else if (e.key === 'Escape') { e.preventDefault(); fechar(); }
        }}
      />
      <ul role="listbox" ref={lista}>
        {doTopo.length > 0 && <li className="grupo" role="presentation">Sugeridos</li>}
        {doTopo.map((s, i) => item(s.nome, i, s.motivo))}
        {doTopo.length > 0 && filtradas.length > 0 && <li className="sep" role="presentation" />}
        {filtradas.map((o, i) => item(o, doTopo.length + i))}
        {livre && item(livre, doTopo.length + filtradas.length)}
        {!itens.length && <Vazio como="li" pequeno className="nada">ninguém com esse nome</Vazio>}
      </ul>
      {valor && (
        <button type="button" className="escolha-nome-limpar" onClick={() => escolher('')}>
          Deixar em branco
        </button>
      )}
    </div>
  );
}

/**
 * O campo de um texto só que quebra em linhas e cresce com o que se escreve (#631): o da claquete, o da atração e do
 * redator nela. Um `textarea` sem Enter e sem quebra de linha; quem dá a altura é a cópia invisível do texto (o
 * `::after`, pelo `data-texto`), sem medir nada. A letra vem da caixa, para as duas cópias quebrarem no mesmo lugar.
 */
export function CampoQueQuebra({ value, placeholder = '', className = '', onChange, onKeyDown, ...resto }: Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange' | 'value' | 'rows'> & { value: string; onChange: (texto: string) => void }) {
  return (
    <span className="campo-que-quebra" data-texto={value || placeholder}>
      <textarea
        {...resto}
        className={className}
        rows={1}
        value={value}
        placeholder={placeholder}
        enterKeyHint="done"
        onChange={(e) => onChange(e.target.value.replace(/[\r\n]+/g, ' '))}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.preventDefault();
          onKeyDown?.(e);
        }}
      />
    </span>
  );
}

function NomesNoCampo({ rotulo, valor, opcoes, escolher, vazio, depoisDoEnter }: ListaNoCampo) {
  const [texto, setTextoNaTela] = useState(valor);
  // o texto de agora também num ref: o sair do campo que vem logo depois do Enter guarda o escolhido, não o digitado
  const agora = useRef(valor);
  const setTexto = (v: string) => {
    agora.current = v;
    setTextoNaTela(v);
  };
  const [aberta, setAberta] = useState(false);
  const [marcado, setMarcado] = useState(-1);
  useEffect(() => {
    agora.current = valor;
    setTextoNaTela(valor);
  }, [valor]);
  const sugestoes = useMemo(() => (texto.trim() ? nomesQueBatem(texto, opcoes(), new Set([texto.trim()])).slice(0, 8) : []), [texto, opcoes]);
  // o Enter guarda e o sair do campo, logo depois, guardaria de novo: o último guardado não se repete
  const guardado = useRef(valor);
  useEffect(() => {
    guardado.current = valor;
  }, [valor]);
  const guardar = (v: string) => {
    const escrito = v.trim();
    // o igual a um nome da lista (sem caixa, acento e pontuação) fica com a grafia da lista
    const daLista = escrito && !nomeLivre(escrito, opcoes()) ? opcoes().find((o) => !nomeLivre(o, [escrito])) : undefined;
    const limpo = daLista ?? escrito;
    setTexto(limpo);
    setAberta(false);
    if (limpo === guardado.current) return;
    guardado.current = limpo;
    escolher(limpo);
  };
  return (
    <div className="escolha-nome nome-livre">
      <CampoQueQuebra
        className="nome-livre-campo"
        value={texto}
        placeholder={vazio}
        aria-label={rotulo}
        role="combobox"
        aria-expanded={aberta && sugestoes.length > 0}
        aria-autocomplete="list"
        autoComplete="off"
        spellCheck={false}
        onChange={(v) => (setTexto(v), setAberta(true), setMarcado(-1))}
        onBlur={() => guardar(agora.current)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            if (!sugestoes.length) return;
            e.preventDefault();
            setAberta(true);
            setMarcado((m) => (e.key === 'ArrowDown' ? (m + 1) % sugestoes.length : (m - 1 + sugestoes.length) % sugestoes.length));
          } else if (e.key === 'Enter') {
            e.preventDefault();
            if (e.repeat) return;
            guardar(aberta && marcado >= 0 ? sugestoes[marcado] : texto);
            e.currentTarget.blur();
            depoisDoEnter?.();
          } else if (e.key === 'Escape' && aberta) {
            e.stopPropagation();
            setAberta(false);
          }
        }}
      />
      {aberta && sugestoes.length > 0 && (
        <div className="escolha-nome-menu nome-livre-menu">
          <ul role="listbox" aria-label={`${rotulo}: sugestões`}>
            {sugestoes.map((o, i) => (
              <li key={o} role="option" aria-selected={i === marcado} className={i === marcado ? 'marcado' : ''} onPointerEnter={() => setMarcado(i)} onPointerDown={(e) => (e.preventDefault(), guardar(o))}>
                {o}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Escolher um nome da lista do Teable (redatores, editores), com busca (a `ListaDeNomes`); vazio mostra os ??? à mão.
    Também aceita um nome que não está na lista. Com `palpite` (o redator sugerido), o palpite à mão ocupa o lugar dos
    ???, e os três estados (sugerido, aceito, recusado) trocam no mesmo lugar, com fade. `soLeitura`: o valor aceito é
    só texto (a ficha da fila). */
export function EscolhaDeNome({ rotulo, valor, opcoes, mudar, semente, palpite, soLeitura = false, vazio }: { rotulo: string; valor: string; opcoes: () => string[]; mudar: (v: string) => void; semente: string; palpite?: PalpiteNoCampo; soLeitura?: boolean; /** o que o campo vazio mostra no lugar dos ??? à mão (o "escolher" do redator na revisão, #240) */ vazio?: React.ReactNode }) {
  const [aberta, setAberta] = useState(false);
  // o carimbo "ok!" só aparece no toque que aceitou o palpite, não em quem abre um roteiro já aceito
  const [carimbo, setCarimbo] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!aberta) return;
    const fora = (e: PointerEvent) => !caixa.current?.contains(e.target as Node) && setAberta(false);
    window.addEventListener('pointerdown', fora, true);
    return () => window.removeEventListener('pointerdown', fora, true);
  }, [aberta]);
  const escolher = (v: string) => {
    mudar(v);
    setAberta(false);
  };
  const gatilho = (escondido = false) => (
    <button
      type="button"
      className={`escolha-nome-valor ${valor ? '' : 'vago'}`}
      aria-label={`${rotulo}: ${valor || 'não preenchido'}`}
      aria-haspopup="listbox"
      aria-expanded={aberta}
      onClick={() => setAberta((v) => !v)}
      {...(escondido ? { tabIndex: -1, 'aria-hidden': true } : {})}
    >
      {valor || vazio || <Duvida semente={semente} rotulo={`${rotulo} não preenchido`} />}
    </button>
  );
  const estado: EstadoDoRedator | null = palpite ? (valor ? 'aceito' : palpite.estado === 'recusado' ? 'recusado' : 'sugerido') : null;
  return (
    <div className={`escolha-nome ${estado ? `com-palpite ${estado}` : ''}`} ref={caixa}>
      {!palpite ? (
        gatilho()
      ) : (
        // as três camadas ocupam a mesma célula: só a do estado aparece, e a troca é um fade no mesmo lugar
        <span className="troca">
          <span className="troca-valor" aria-hidden={estado !== 'aceito' || undefined}>
            {soLeitura ? <span className="nome-aceito">{valor}</span> : gatilho(estado !== 'aceito')}
            {carimbo && estado === 'aceito' && <span className="carimbo" aria-hidden="true">ok!</span>}
          </span>
          <PalpiteAMao sugestao={palpite.sugestao} aceitar={(n) => (setCarimbo(true), escolher(n))} recusar={palpite.recusar} escondido={estado !== 'sugerido'} />
          <span className="troca-vazio" aria-hidden={estado !== 'recusado' || undefined}>
            {gatilho(estado !== 'recusado')}
            <button type="button" className="botao-texto escolher" onClick={() => setAberta((v) => !v)} {...(estado !== 'recusado' ? { tabIndex: -1 } : {})}>
              Escolher
            </button>
          </span>
        </span>
      )}
      {aberta && <ListaDeNomes rotulo={rotulo} valor={valor} opcoes={opcoes} sugeridos={palpite?.sugeridos} escolher={escolher} fechar={() => setAberta(false)} />}
    </div>
  );
}

/** Uma aba das listas com abas (os Cadastros, os Roteiros, #189). */
export type EstadoDaAba = { ativa: boolean; total: number; abrir: () => void };
/**
 * A aba de dentro da página (#189): fechada, o ícone e o número numa bolinha monocromática (o nome no title e no
 * aria-label, #226); ativa, o ícone e o nome em laranja, no peso, e o número na bolinha laranja (a `Conta` com o
 * `escolhida`; pedido do usuário em 17/12/2026). Sem rabisco, que fica só nos caminhos do topo.
 * @param mostrarNome o nome também com a aba fechada (as abas com texto, sem ícone que as diga)
 * @param semZero a aba sem nada fica sem o número (só o ícone fechada; o nome aberta): o número aparece só onde há o que
 *   fazer (as Pendências, #594)
 */
export function AbaDaLista({ nome, icone, aba, classe, mostrarNome = false, semZero = false }: { nome: string; icone?: React.ReactNode; aba: EstadoDaAba; classe?: string; mostrarNome?: boolean; semZero?: boolean }) {
  const semNumero = semZero && aba.total === 0;
  const numero = !semNumero && <Conta n={aba.total} rotulo={`${aba.total}`} escolhida={aba.ativa} />;
  return (
    <button role="tab" className={classe} aria-selected={aba.ativa} title={aba.ativa || mostrarNome ? undefined : nome} aria-label={aba.ativa || mostrarNome ? undefined : semNumero ? nome : `${nome} ${aba.total}`} onClick={aba.abrir}>
      {icone && <IconeDoSeletor escolhido={aba.ativa}>{icone}</IconeDoSeletor>}
      {aba.ativa ? (
        <span className="rot">
          {nome} {numero}
        </span>
      ) : mostrarNome ? (
        <span className="rot-fechada">
          {nome} {numero}
        </span>
      ) : (
        numero
      )}
    </button>
  );
}

/**
 * O interruptor do PROMeiro (#203): o trilho que acende em laranja e a bolinha que desliza, com o rótulo ao lado. É a
 * mesma peça do "Mostrar o código das versões" da Pauta e das permissões de cada papel na Configuração. Travado, mostra o
 * porquê (`travado`) e não muda; nunca é um check verde.
 */
/** @param rotulo o nome para o leitor de tela, quando o texto ao lado não diz tudo (a célula da tabela dos papéis, #219) */
export function Interruptor({ ligado, mudar, children, travado, className = '', descricao, rotulo }: { ligado: boolean; mudar: (ligado: boolean) => void; children: React.ReactNode; travado?: string | null; className?: string; descricao?: React.ReactNode; rotulo?: string }) {
  // #628: com a descrição, o nome é só o texto, e ela vai por aria-describedby
  const id = useId();
  const [doNome, daDescricao] = descricao ? [`${id}-nome`, `${id}-descricao`] : [];
  return (
    <button type="button" className={`interruptor${className ? ` ${className}` : ''}`} role="switch" aria-checked={ligado} aria-disabled={travado ? true : undefined} aria-label={rotulo} aria-labelledby={rotulo ? undefined : doNome} aria-describedby={daDescricao} title={travado ?? undefined} onClick={() => !travado && mudar(!ligado)}>
      <span className="interruptor-trilho" aria-hidden="true" />
      <span className="interruptor-texto">
        {descricao ? <span id={doNome}>{children}</span> : children}
        {descricao && (
          <small id={daDescricao} className="interruptor-descricao">
            {descricao}
          </small>
        )}
      </span>
    </button>
  );
}
