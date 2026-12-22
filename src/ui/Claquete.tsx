/* A claquete preta (#460), a mesma na folha de escrita, na etapa da claquete e na revisão, com as peças dela: a moldura
   que recolhe, a praça, a duração e a classificação. Saiu do `pecas.tsx` (#612). */
import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from 'react';
import type { Meta } from '../modelo/tipos';
import { atracoesDaKeyEmConflito, claquetePadrao, keysDaAtracao, programasConhecidos, redatoresConhecidos, SELOS } from '../modelo/vocabularios';
import { comoDuracao, DURACOES_DE_SEMPRE, lerDuracao, SELO_A_VERIFICAR } from '../modelo/tempoDaChamada';
import { useTelaDeCelular } from './faixa';
import { dataCurtaComDia, dataPorExtenso, textoDaExibicao } from './util';
import { Icone } from './icones';
import { EscolhaNoBalao } from './BalaoDeEscolha';
import { Dobra } from './ArtesQueRecolhem';
import { BotaoDeIncluir, CampoQueQuebra, EscolhaDeNome, ListaDeNomes, SeletorDePraca, SugestoesEmBotoes, type DadosClaquete } from './pecas';
import './claquete.css';

const SEM_NOMES = () => [];
const nomesDasAtracoes = () => programasConhecidos().map((p) => p.nome);

/**
 * A claquete preta (#460), a mesma na folha de escrita e na revisão: em cima, "CLAQUETE" com a seta, o nome e,
 * recolhida, o resumo de uma linha; aberta, os campos. No celular, recolhida, fica só a cabeça com o resumo; aberta,
 * cada campo é uma linha de toque. A opção diz de qual tela ela é e traz o que só aquela tela precisa.
 * @param escrita a claquete da folha de escrita: só para ler, com o "trocar" que leva ao título (`ClaqueteDaEscrita`)
 * @param revisao a claquete da revisão: o nome, a exibição, a atração e a praça se corrigem ali (`ClaqueteDaRevisao`)
 */
export function Claquete({ dados, escrita, revisao }: { dados: DadosClaquete } & ({ escrita: NaEscrita; revisao?: never } | { revisao: NaRevisao; escrita?: never })) {
  if (revisao) return <ClaqueteDaRevisao dados={dados} {...revisao} />;
  return <ClaqueteDaEscrita dados={dados} escrita={escrita} />;
}

/**
 * A moldura das duas claquetes: a ripa, a cabeça que recolhe, o nome e o resumo; os campos são de cada uma. O nome vai
 * na cabeça no computador e, no celular, é o primeiro campo ("Claquete").
 * @param nomeNoCelular o nome no campo do celular, quando ele muda de cara ali (sem ele, o mesmo da cabeça)
 * @param titulo no celular, o que a cabeça recolhida diz quando o resumo está vazio (#631)
 */
function MolduraDaClaquete({ classe, variante, recolhida, alternar, resumo, titulo, nome, nomeNoCelular = nome, camposRef, children }: { classe: string; variante?: VarianteDaClaquete; recolhida: boolean; /** sem ele (a etapa), a claquete fica sempre aberta */ alternar?: () => void; resumo: string; titulo: string; nome: ReactNode; nomeNoCelular?: ReactNode; /** os campos, para quem procura um deles (o campo pedido) */ camposRef?: RefObject<HTMLDivElement | null>; children: ReactNode }) {
  const celular = useTelaDeCelular();
  const campos = useId();
  return (
    <section className={`claquete claquete-que-recolhe ${classe}`} data-variante={variante} data-recolhida={recolhida || undefined} aria-label="Claquete do roteiro">
      <div className="ripa" aria-hidden="true" />
      <div className="quadro">
        <div className="campo-c nome">
          <button type="button" className="claquete-cabeca" aria-expanded={!recolhida} aria-controls={campos} onClick={alternar}>
            <small>Claquete</small>
            {celular && <span className="claquete-resumo-na-cabeca">{recolhida ? resumo || titulo : ''}</span>}
            <Icone nome="baixo" tam={14} traco={2.2} />
          </button>
          {!celular && <span className="claquete-nome">{nome}</span>}
          {!celular && (
            <Dobra dobrada={!recolhida || !resumo}>
              <p className="claquete-resumo">{resumo}</p>
            </Dobra>
          )}
        </div>
        <Dobra dobrada={recolhida} id={campos}>
          <div ref={camposRef} className="claquete-campos">
            {celular && (
              <label className="campo-c largo claquete-nome-no-celular">
                <small>Claquete</small>
                {nomeNoCelular}
              </label>
            )}
            {children}
          </div>
        </Dobra>
      </div>
    </section>
  );
}

/** O campo da praça, o mesmo nas duas claquetes: o `SeletorDePraca` (no celular, a folha que sobe). */
function PracaDaClaquete({ valor, escolher, travada, atencao, inert }: { valor: string; escolher?: (praca: string) => void; travada?: string; atencao?: boolean; inert?: boolean }) {
  return (
    <div className="campo-c" inert={inert}>
      <small>Praça</small>
      <SeletorDePraca className="praca-c claquete-praca" atencao={atencao} valor={valor} escolher={escolher} travada={travada} noPeNoCelular />
    </div>
  );
}

/** A claquete da revisão: o que a `ClaqueteDaRevisao` precisa além dos dados. */
export interface NaRevisao {
  recolhida: boolean;
  alternar: () => void;
  mudar: (m: Partial<Meta>) => void;
  /** o redator do roteiro (a `RedatorDaRevisao`), com a bolinha e a troca */
  redator: ReactNode;
  cadastrarAtracao?: () => void;
  balaoLigar?: (fechar: () => void) => ReactNode;
  /** o porquê de a praça não mudar (o roteiro da redação, `pracaNaRevisao`); sem ele, escolhe */
  pracaTravada?: string;
  /** só lê: os campos saem do foco e do clique (inert); o redator continua abrindo o balão dele */
  travada?: boolean;
}

/**
 * A claquete da revisão (#460): a cara da claquete da escrita, com o que a revisão
 * corrige, nesta ordem no computador e no celular: o nome, a exibição (o calendário), a atração (o "+ cadastrar" e, com
 * a key em conflito, a pergunta no lugar da escolha), a praça e o redator. Recolhida, "praça · atração · exibição". O
 * locutor, a duração, a classificação, o editor e o designer não entram (decidem o redator e o editor de texto, e o
 * designer é de quem pega o card na produção): ficam no roteiro como estão.
 */
function ClaqueteDaRevisao({ dados, recolhida, alternar, mudar, redator, cadastrarAtracao, balaoLigar, pracaTravada, travada = false }: { dados: DadosClaquete } & NaRevisao) {
  const [ligando, setLigando] = useState(false);
  const data = useRef<HTMLInputElement>(null);
  const programa = (dados.programa ?? '').trim();
  const conflito = programa ? [] : atracoesDaKeyEmConflito(dados.claquete ?? '');
  const resumo = [dados.praca, programa, dataCurtaComDia(dados.dataExibicao)].filter(Boolean).join(' · ');
  // a exibição por extenso; no período da claquete, as duas pontas (#342, #346)
  const exibicao = textoDaExibicao(dados.claquete, dados.dataExibicao, 'inteiro', dataPorExtenso);
  const travar = travada || undefined;
  const escolherAtracao = (nome: string) => {
    const p = programasConhecidos().find((x) => x.nome.toLowerCase() === nome.trim().toLowerCase());
    mudar({ programa: nome, ...(p ? { tipoPrograma: p.tipo } : {}) });
  };
  const nome = (
    <CampoQueQuebra
      className="claquete-nome-campo"
      value={dados.claquete ?? ''}
      placeholder="NOME DA CHAMADA"
      aria-label="Claquete"
      autoComplete="off"
      spellCheck={false}
      inert={travar}
      onChange={(v) => mudar({ claquete: v })}
      // a data da claquete vai com barra ("DONA 27-11" → "DONA 27/11"): ao sair do campo, para não pular o cursor
      onBlur={(e) => claquetePadrao(e.target.value) !== e.target.value && mudar({ claquete: claquetePadrao(e.target.value) })}
    />
  );
  return (
    <MolduraDaClaquete classe="claquete-da-revisao" recolhida={recolhida} alternar={alternar} resumo={resumo} titulo={dados.claquete ?? ''} nome={nome}>
      <div className="campo-c largo" inert={travar}>
        <small>Exibição</small>
        <span className="campo-data">
          <button type="button" className={dados.dataExibicao ? '' : 'vago'} onClick={() => data.current?.showPicker?.()}>
            {exibicao || (dados.dataAConfirmar ? 'confirmar a data' : 'escolher a data')}
          </button>
          <input ref={data} type="date" tabIndex={-1} aria-label="Data de exibição" value={dados.dataExibicao} onChange={(e) => mudar({ dataExibicao: e.target.value })} />
        </span>
      </div>
      <div className="campo-c largo atracao-c" inert={travar}>
        <small>Atração</small>
        <span className="linha-atracao">
          {/* a key em duas atrações (#220): até alguém responder (ou o conflito sair na Configuração), a pergunta fica no lugar da escolha */}
          {conflito.length ? (
            <SugestoesEmBotoes className="qual-atracao-c" rotulo="A key é de mais de uma atração: qual é?" pergunta="a key é de mais de uma: qual é?" opcoes={conflito.map((n) => ({ valor: n, nome: n }))} escolher={escolherAtracao} />
          ) : (
            <EscolhaDeNome rotulo="Atração" valor={dados.programa ?? ''} opcoes={() => programasConhecidos().map((p) => p.nome)} semente={(dados.claquete || '') + 'atracao'} mudar={escolherAtracao} />
          )}
          {cadastrarAtracao && !conflito.length && !programasConhecidos().some((p) => p.nome.toLowerCase() === programa.toLowerCase()) && (
            <span className="ancora-balao">
              <BotaoDeIncluir className="cadastrar-c" aria-expanded={ligando} onClick={() => (balaoLigar ? setLigando((x) => !x) : cadastrarAtracao())}>+ cadastrar</BotaoDeIncluir>
              {ligando && balaoLigar?.(() => setLigando(false))}
            </span>
          )}
        </span>
      </div>
      <PracaDaClaquete valor={dados.praca ?? ''} escolher={(p) => mudar({ praca: p })} travada={pracaTravada} inert={travar} />
      <div className="campo-c largo">
        <small>Redator</small>
        {redator}
      </div>
    </MolduraDaClaquete>
  );
}

/** As caras da claquete da escrita (#612): `escrita`, a da folha, que se escreve e recolhe na lateral; `leitura`, a da
    edição, que só se lê; `etapa`, a da etapa da claquete, sempre aberta e com a exibição. */
export type VarianteDaClaquete = 'leitura' | 'escrita' | 'etapa';

/** O campo da claquete que a folha pede para abrir (o que falta no Mandar, o clique na barra do preenchimento): o
    seletor abre, e o redator, um campo livre, ganha o foco. */
export type CampoPedidoDaClaquete = 'praca' | 'duracao' | 'classificacao' | 'redator';

/** O que muda na claquete da escrita e da etapa (a leitura não muda nada). */
interface MudancasDaClaquete {
  /** a claquete se escreve no título: o "trocar" leva a ele */
  trocar?: () => void;
  mudarDuracao?: (seg: number) => void;
  /** a praça: o `SeletorDePraca` dela, que escolhe enquanto pode mudar */
  escolherPraca?: (praca: string) => void;
  pracaTravada?: string;
  /** a praça que falta para mandar, marcada */
  pracaPedida?: boolean;
  /** a classificação só aparece quando o texto traz o selo (ou ele ficou escolhido): `dados.selo` */
  mudarSelo?: (selo: string) => void;
  /** 19/12/2026 (Jean: "tudo funcione como um editor de verdade"): a atração escolhida da lista vale sobre a lida do
      título, como na revisão; o redator sai do cadastro do Teable (ou um nome fora dele) */
  mudarAtracao?: (programa: string) => void;
  mudarRedator?: (redator: string) => void;
  /** 19/12/2026 (Jean: "esse campo e o título precisam sempre estar com o mesmo texto e ser possível editar por qualquer
      um deles"): a claquete se escreve ali mesmo, no lugar do "trocar", e o que se escreve é o título */
  mudarClaquete?: (texto: string) => void;
  /** P5 (teste de uso, 19/12/2026): o Enter num campo livre devolve o cursor ao texto da folha, onde estava */
  voltarAoTexto?: () => void;
  /** o campo que a folha pediu; aberto, a claquete avisa pelo `atendido` */
  pedido?: { campo: CampoPedidoDaClaquete; atendido: () => void };
}

/** O que as três caras têm. */
interface ComumDaClaquete {
  /** a duração em `duracaoAlvoSeg` é o palpite do texto ("FECHAR COM 30''"), com o "?" que confirma */
  duracaoPalpite: boolean;
  /** a atração escolhida não é a do título: a claquete que vai no envio (`para`) troca a do título (`de`) */
  claqueteDaAtracao?: { de: string; para: string };
}

/** A lateral parada (D3a): só a pessoa abre e fecha. */
interface QueRecolhe {
  recolhida: boolean;
  alternar: () => void;
}

/** A claquete da folha de escrita (#460), pela variante: o que a `ClaqueteDaEscrita` precisa além dos dados. */
export type NaEscrita =
  | ({ variante: 'leitura' } & QueRecolhe & ComumDaClaquete)
  | ({ variante: 'escrita' } & QueRecolhe & MudancasDaClaquete & ComumDaClaquete)
  | ({
      variante: 'etapa';
      /** P16 (teste de uso, 19/12/2026): a exibição, o 7º campo que a claquete conta (a data da linha do alto, em D/M);
          mudar aqui muda a data da linha */
      exibicao?: { valor: string; mudar: (dm: string) => void };
    } & MudancasDaClaquete &
      ComumDaClaquete);

/** P16: o exemplo do título com o que já se sabe: a key da atração, o complemento e a data ("CASA(…)26/12"). */
export function exemploDaClaquete(programa: string, data: string): string {
  const key = (programa && keysDaAtracao(programa)[0]) || 'KEY';
  return `${key}(…)${data || 'D/M'}`;
}
const DICA_DA_CLAQUETE = 'A claquete é o título do roteiro, o mesmo do alto da folha: a key da atração, o complemento entre parênteses e a data de exibição (D/M)';

/** O botão de cada seletor da claquete (o redator, um campo livre, vai pelo rótulo: a atração também é um, e vem antes). */
const CAMPO: Record<CampoPedidoDaClaquete, string> = {
  praca: '.claquete-praca > .escolha-no-balao',
  duracao: '.claquete-duracao > .escolha-no-balao',
  classificacao: '.claquete-classificacao > .escolha-no-balao',
  redator: '.nome-livre-campo[aria-label="Redator"]',
};

/** Espera parar o que anda em volta do elemento (a vaga da lateral que abre, a dobra da claquete): o balão abre no lugar
    dele, não no meio do caminho. Sem animação (o movimento reduzido, o teste sem navegador), segue no próximo quadro. */
async function depoisDeParar(el: HTMLElement) {
  await new Promise((ok) => requestAnimationFrame(ok));
  const andando = typeof document.getAnimations === 'function' ? document.getAnimations().filter((a) => {
    const alvo = (a.effect as KeyframeEffect | null)?.target;
    return alvo instanceof Element && alvo.contains(el);
  }) : [];
  await Promise.all(andando.map((a) => a.finished.catch(() => undefined)));
}

/** O campo que a folha pediu: com a claquete aberta e parada, o seletor dele abre; o redator ganha o foco. */
function useCampoPedido(campos: RefObject<HTMLDivElement | null>, pedido: MudancasDaClaquete['pedido'], recolhida: boolean) {
  const atendido = useRef(pedido?.atendido);
  atendido.current = pedido?.atendido;
  const campo = pedido?.campo;
  useEffect(() => {
    const el = campos.current;
    if (!campo || recolhida || !el) return;
    let vivo = true;
    void depoisDeParar(el).then(() => {
      const alvo = vivo ? el.querySelector<HTMLElement>(CAMPO[campo]) : null;
      if (!alvo) return;
      alvo.scrollIntoView({ block: 'nearest' });
      alvo.focus();
      if (campo !== 'redator') alvo.click();
      atendido.current?.();
    });
    return () => {
      vivo = false;
    };
  }, [campo, recolhida, campos]);
}

/** A duração escrita na busca que não é uma das de sempre ("37" ou "1min e meio"): "usar 37''". */
const duracaoLivre = (q: string) => {
  const d = lerDuracao(q);
  return d && d.seg > 0 && d.seg <= 600 ? { id: String(d.seg), nome: `usar ${comoDuracao(d.seg)}`, nota: 'fora do padrão' } : null;
};

/** O selo da classificação indicativa no padrão da lei: o quadrado na cor da faixa, com a idade (L no livre). */
function SeloDaClassificacao({ selo }: { selo: string }) {
  if (!/^(Livre|A1[0268])$/.test(selo)) return null;
  return (
    <span className="selo-da-classificacao" data-selo={selo} aria-hidden="true">
      {selo === 'Livre' ? 'L' : selo.slice(1)}
    </span>
  );
}

/**
 * A claquete da folha de escrita (#460): a claquete preta da revisão, só para ler. Em cima, "CLAQUETE", o nome com o
 * "trocar" (a claquete se escreve no título) e, recolhida, a linha "praça · duração · atração · exibição". Aberta, a
 * atração, a exibição (lida do título) e o redator (só para ler), a praça, a duração (qualquer valor, como no roteiro:
 * 37'', 1'15'') e a classificação, que só aparece com o selo. No celular, recolhida, fica só a cabeça com o resumo.
 */
const dataDM = (iso: string | undefined) => {
  const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(iso ?? '');
  return m ? `${+m[2]}/${+m[1]}` : '';
};
/** A leitura (a edição, o último aprovado) não muda nada. */
const SO_LEITURA: MudancasDaClaquete = {};
function ClaqueteDaEscrita({ dados, escrita }: { dados: DadosClaquete; escrita: NaEscrita }) {
  const { variante, duracaoPalpite, claqueteDaAtracao } = escrita;
  // a leitura não muda nada; a etapa fica sempre aberta e mostra a exibição
  const { trocar, mudarDuracao, escolherPraca, pracaTravada, pracaPedida, mudarSelo, mudarAtracao, mudarRedator, mudarClaquete, voltarAoTexto, pedido } = escrita.variante === 'leitura' ? SO_LEITURA : escrita;
  const recolhida = escrita.variante !== 'etapa' && escrita.recolhida;
  const alternar = escrita.variante === 'etapa' ? undefined : escrita.alternar;
  const exibicao = escrita.variante === 'etapa' ? escrita.exibicao : undefined;
  const campos = useRef<HTMLDivElement>(null);
  useCampoPedido(campos, pedido, recolhida);
  const nome = dados.claquete.trim();
  const duracao = dados.duracaoAlvoSeg ?? null;
  const selo = dados.selo ?? '';
  // #615: a exibição também se lê na folha (a que o título diz, ou a da meta), recolhida e aberta
  const resumo = [dados.praca, duracao ? `${comoDuracao(duracao)}${duracaoPalpite ? ' ?' : ''}` : '', dados.programa, dataCurtaComDia(dados.dataExibicao)].filter(Boolean).join(' · ');
  const opcoesDaDuracao = [...DURACOES_DE_SEMPRE, ...(duracao && !DURACOES_DE_SEMPRE.includes(duracao) ? [duracao] : [])].sort((a, b) => a - b).map((d) => ({ id: String(d), nome: comoDuracao(d) }));
  // 19/12/2026 (Jean: trocar a atração precisa marcar a claquete): com a atração escolhida fora do título, a claquete
  // mostra a que vai no envio, marcada, e a dica diz o que o título diz
  const texto = claqueteDaAtracao ? (
    <span className="claquete-nome-texto trocada" title={`Pela atração escolhida. O título diz ${claqueteDaAtracao.de}`}>
      {claqueteDaAtracao.para}
    </span>
  ) : (
    <span className={nome ? 'claquete-nome-texto' : 'claquete-nome-texto vago'}>{nome || 'escreva no título'}</span>
  );
  // a claquete e o título, o mesmo texto: escrever num muda o outro. A atração escolhida que pede outra claquete fica
  // marcada no campo, com a dica do que ela pede
  const campo = mudarClaquete && (
    <CampoQueQuebra
      className={`nome-livre-campo claquete-nome-livre${claqueteDaAtracao ? ' trocada' : ''}`}
      value={dados.claquete}
      placeholder={exemploDaClaquete(dados.programa ?? '', exibicao?.valor ?? dataDM(dados.dataExibicao))}
      aria-label="Claquete"
      autoComplete="off"
      spellCheck={false}
      title={claqueteDaAtracao ? `A atração escolhida pede ${claqueteDaAtracao.para}` : DICA_DA_CLAQUETE}
      onChange={mudarClaquete}
    />
  );
  const nomeNaCabeca = campo || (
    <>
      {texto}
      {trocar && (
        <button type="button" className="botao-texto claquete-trocar" onClick={trocar}>
          {nome ? 'trocar' : 'escrever'}
        </button>
      )}
    </>
  );
  return (
    <MolduraDaClaquete
      variante={variante}
      classe="claquete-da-escrita"
      camposRef={campos}
      recolhida={recolhida}
      alternar={alternar}
      resumo={resumo}
      titulo={claqueteDaAtracao?.para || nome || 'escreva no título'}
      nome={nomeNaCabeca}
      nomeNoCelular={
        campo ? (
          campo
        ) : trocar ? (
          <button type="button" className="claquete-linha-de-toque" onClick={trocar}>
            {texto}
            <Icone nome="direita" tam={14} />
          </button>
        ) : (
          texto
        )
      }
    >
      <div className="campo-c largo claquete-atracao">
        <small>Atração</small>
        {mudarAtracao ? (
          // 19/12/2026 (Jean): texto livre que se completa com o banco de atrações; a atração nova se escreve inteira
          <ListaDeNomes campo rotulo="Atração" valor={dados.programa ?? ''} opcoes={nomesDasAtracoes} escolher={mudarAtracao} vazio="atração?" depoisDoEnter={voltarAoTexto} />
        ) : (
          <div className={dados.programa ? '' : 'vago'}>{dados.programa || 'pelo título'}</div>
        )}
      </div>
      <div className="campo-c">
        <small>Exibição</small>
        {exibicao ? (
          <ListaDeNomes campo rotulo="Exibição" valor={exibicao.valor} opcoes={SEM_NOMES} escolher={exibicao.mudar} vazio="exibição?" depoisDoEnter={voltarAoTexto} />
        ) : (
          <div className={dados.dataExibicao ? '' : 'vago'}>{textoDaExibicao(dados.claquete, dados.dataExibicao, 'inteiro', dataPorExtenso) || 'pelo título'}</div>
        )}
      </div>
      <div className="campo-c">
        <small>Redator</small>
        {mudarRedator ? (
          <ListaDeNomes campo rotulo="Redator" valor={dados.redator ?? ''} opcoes={redatoresConhecidos} escolher={mudarRedator} vazio="redator?" depoisDoEnter={voltarAoTexto} />
        ) : (
          <div className="claquete-redator">{dados.redator || 'redator?'}</div>
        )}
      </div>
      <PracaDaClaquete valor={dados.praca ?? ''} escolher={escolherPraca} travada={pracaTravada} atencao={pracaPedida} />
      <div className="campo-c" data-palpite={duracaoPalpite || undefined}>
        <small>Duração</small>
        <span className="claquete-linha">
          <EscolhaNoBalao
            className="seletor-de-praca praca-c claquete-duracao"
            valor={duracao ? String(duracao) : ''}
            opcoes={opcoesDaDuracao}
            escolher={(id) => mudarDuracao?.(+id)}
            livre={duracaoLivre}
            noPeNoCelular
            rotulo={duracaoPalpite ? 'Duração (palpite do texto)' : 'Duração'}
            titulo="Duração da chamada"
            vazio="duração?"
            disabled={!mudarDuracao}
            largura={240}
            alvoDeToque
          />
          {duracaoPalpite && duracao && mudarDuracao && (
            <button type="button" className="claquete-palpite" title={`Palpite do texto: confirmar ${comoDuracao(duracao)}`} aria-label={`Palpite do texto: confirmar ${comoDuracao(duracao)}`} onClick={() => mudarDuracao(duracao)}>
              ?
            </button>
          )}
        </span>
      </div>
      {/* 19/12/2026: para quem escreve, a classificação aparece também sem o selo, para escolher (a barra do
          preenchimento a conta) */}
      {/* 19/12/2026 (Jean): a duração e a classificação lado a lado. Os campos vazios dizem o nome do campo com a
          interrogação, no mesmo padrão (atração?, redator?, praça?, duração?, classificação?) */}
      {(selo || mudarSelo) && (
        <div className="campo-c">
          <small>Classificação</small>
          <span className="claquete-linha">
            {selo && <SeloDaClassificacao selo={selo} />}
            <EscolhaNoBalao
              className="seletor-de-praca praca-c claquete-classificacao"
              valor={selo}
              opcoes={SELOS.filter((x) => x !== 'Sem selo').map((x) => ({ id: x, nome: x === SELO_A_VERIFICAR ? 'Verificar' : x }))}
              escolher={(x) => mudarSelo?.(x)}
              noPeNoCelular
              rotulo="Classificação indicativa"
              vazio="classificação?"
              disabled={!mudarSelo}
              largura={220}
              alvoDeToque
            />
          </span>
        </div>
      )}
    </MolduraDaClaquete>
  );
}

