import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type SetStateAction } from "react";
import {
  abrirPrevia,
  avisarNaPrevia,
  enviarPrevia,
  imagemDaPagina,
  listarPrevias,
  mudarFilme,
  pode,
  porNaPagina,
  tirarFilme,
  posterDoFilme,
  relerPagina,
  sairDaPrevia,
  type FilmeLido,
  type MudancaNoFilme,
  type PaginaDaPrevia,
  type CardDaPrevia,
  type PessoaNaPrevia,
  type Previa,
  type PreviaNaLista,
} from "../dados/armazenamento";
import { corDe, iniciais, nomesCurtos, primeiroNome as primeiro } from "../dados/cores";
import { estadoDaPagina } from "../filmes/andamento";
import { CARD_NAO_CRIADO, criacaoDosCards, rodadasEmCurso } from "../filmes/criacaoDosCards";
import { ehSessaoDaTarde, montarFileiras, podeSubir, type ItemDaFileira } from "../filmes/fileiras";
import { faixasDoVeu, fileirasDaPrevia, ladoDaPagina, posicaoNasFileiras, rolagemMinima, trechoDaFileira, type FileiraDaPrevia, type Lado } from "../filmes/fileiraDaVez";
import { EXPLICA_SEM_DATA, explicaONaoAchado, opcoesDaPergunta, sessaoDoCartao } from "../filmes/perguntas";
import { useTelaDeCelular } from "./faixa";
import { EntradaDoCelular } from "./FilmesCelular";
import { SequenciaDeFilmes } from "./SequenciaDeFilmes";
import { CRIAR_CARDS, ResumoDoEnvio } from "./ResumoDoEnvio";
import { CriacaoDosCards } from "./CriacaoDosCards";
import { BarraDaFileira } from "./BarraDaFileira";
import { CartaoDaVagaDoPoster } from "./CartaoDaVagaDoPoster";
import { BalaoDeEscolha } from "./BalaoDeEscolha";
import { montarSequencia } from "../filmes/sequencia";
import { Icone } from "./icones";
import { LinkQuebrado } from "./LinkQuebrado";
import { AvisoDeSoltar, BolinhaDeEstado, BotaoDeIncluir, ConviteCompacto, Duvida, Marca, Riscado } from "./pecas";
import { AgendaDeFilmes } from "./AgendaDeFilmes";
import { useDeslize, Vagas } from "./vagas";
import { SUAVE } from "./cena";
import { depoisDeRolar, semMovimento, trocarComTransicao } from "./util";
import { CaixinhaDoDesfazer, type Desfazivel } from "./desfazer";
import { FichaDoFilmeNaPrevia, type MudancaNaFicha } from "./FichaDoFilmeNaPrevia";
import { corrigivel, dataDoPdf, sessoesDaFicha, type CamposDaFicha } from "../filmes/ficha";

/* A aba Filmes: as prévias de filmes. Solta-se o PDF, o navegador prepara as páginas e o servidor lê cada uma
   com a IA (dá para fechar a aba). Em cada página, os cards em cima, alinhados com os pôsteres (identidade
   própria em cima, Sessão da Tarde embaixo), e a página grande embaixo. Cada card tem uma marca só, da conferência
   com o banco: ✓ pronto, ! pede atenção (abre o balão com a pergunta) ou o Trello (já tem card). O filme que a leitura
   pôs por engano na Sessão da Tarde deixa "???" na vaga do pôster dele em cima: arrastado até lá, ele pede a sessão,
   a da coluna dele na página primeiro (só de baixo para cima). O Criar cards (o resumo antes, o `ResumoDoEnvio`) cria os cards dos
   prontos de toda a prévia; o que der erro mostra o motivo e vai na próxima vez que criar os cards. "Ler de novo" lê a página outra
   vez com a IA e guarda o que foi corrigido à mão; o filme corrigido (ou enviado) que a leitura nova não achou fica com
   um !, e a pessoa decide se ele fica ou sai.
   Várias pessoas na mesma prévia: cada tela avisa o servidor a cada poucos segundos (e diz o card em que mexe) e
   reabre a prévia só quando a versão dela muda. O card em que outra pessoa mexe fica com o título grifado na cor
   dela e a rubrica do nome, como na fila. Não há trava: vale a última mudança. */

interface Props {
  aberta?: string;
  abrir: (id?: string) => void;
  voltar: () => void;
  avisar: (t: string) => void;
  /** a linha do logo (#159), a mesma da fila, no computador; sem ela, o "Fila" de volta */
  topo?: ReactNode;
}

// a página que ainda não chegou (a aba fechou no meio da subida) não está sendo lida: não adianta esperar
const lendo = (p: PaginaDaPrevia) =>
  p.estado === "fila" || p.estado === "lendo";
/** Vai no próximo Enviar: pronto (✓) e ainda não mandado (o que deu erro vai de novo). Os de identidade própria
    ganham um card cada; os da Sessão da Tarde, o card da semana. */
const vaiNoEnvio = (f: FilmeLido) =>
  f.conferencia?.marca === "ok" &&
  f.envio?.estado !== "enviando" &&
  f.envio?.estado !== "enviado";
/** De quanto em quanto tempo a prévia aberta avisa que está ali e pergunta se mudou (e a lista, quem está em cada uma). */
const BATIDA_MS = 2500;
/** As rodadas do Criar cards que a tela segue, por prévia: sobrevivem à troca da tela do computador pela do celular. */
const rodadasSeguidas = new Map<string, string[]>();
export const LISTA_MS = 5000;
/** "Ana tá vendo", "Ana e Bruno tão vendo", "Ana e mais 2 tão vendo". */
export const taoVendo = (pessoas: { nome: string }[]) =>
  `${nomesCurtos(pessoas)} ${pessoas.length === 1 ? "tá vendo" : "tão vendo"}`;

/** Quem mais está na prévia: as bolinhas com as iniciais, na cor de cada um. */
export function Presentes({ pessoas, texto }: { pessoas: PessoaNaPrevia[]; texto?: boolean }) {
  if (!pessoas.length) return null;
  return (
    <span
      className="na-fila"
      title={`Também nesta prévia: ${pessoas.map((c) => c.nome).join(", ")}`}
    >
      {pessoas.slice(0, 5).map((c) => (
        <span key={c.email} className="presente" style={{ background: corDe(c.email) }}>
          {iniciais(c.nome)}
        </span>
      ))}
      {pessoas.length > 5 && <span className="presente mais">+{pessoas.length - 5}</span>}
      {texto && (
        <span className="na-fila-texto">
          {pessoas.length === 1 ? `${primeiro(pessoas[0].nome)} também está aqui` : `mais ${pessoas.length} aqui`}
        </span>
      )}
    </span>
  );
}

/** A anotação à mão logo abaixo do título do card que pede atenção: a pergunta do ! ou o envio que não foi. */
export const anotacao = (f: FilmeLido) => {
  const c = f.conferencia;
  // o que a leitura nova não achou pede a decisão mesmo depois de enviado
  if (c?.pergunta === "nao-achado") return "não achado";
  if (!c || f.envio?.estado === "enviando" || f.envio?.estado === "enviado") return null;
  if (f.envio?.estado === "erro" && c.marca === "ok") return "não foi";
  if (c.marca !== "atencao") return null;
  if (c.pergunta === "qual-filme") return "qual filme?";
  if (c.pergunta === "ano-diferente") return c.anos ? `${c.anos[0]} ou ${c.anos[1]}?` : "qual ano?";
  if (c.pergunta === "sessao") return "sessão: ???";
  if (c.pergunta === "sem-titulo") return "sem título";
  if (c.pergunta === "sem-data") return "sem data";
  return null;
};

/** O filme repetido na prévia (V5): a anotação e o motivo. Não pede nada: o outro é o que vai. */
export const notaDoRepetido = (f: FilmeLido) =>
  f.conferencia?.marca === "repetido"
    ? { nota: "repetido", motivo: `O mesmo filme, no mesmo dia e na mesma sessão, já está na página ${f.conferencia.repetido?.pagina ?? ""}: vai uma vez só` }
    : null;

/** A semana da Sessão da Tarde que não precisou de card (V18): a anotação (a curta no cartão do computador, a longa no
    card do celular) e o motivo. Nada a fazer. */
export const notaDoSemCard = (f: FilmeLido) =>
  f.conferencia?.marca === "trello" && f.conferencia.semCard
    ? { nota: "sem card", longa: "sem card · nada a produzir", motivo: "Nada a produzir: os títulos da semana já estão no acervo. A exibição foi gravada, e não precisou de card" }
    : null;

/** A marca do filme da semana que não precisou de card (V18): a bolinha do pronto, no lugar do logo do Trello. A
    mesma no cartão do computador e no card do celular, dentro da marca de cada um. */
export const marcaSemCard = () => (
  <span className="ficha-marca ok" role="img" aria-label="Sem card: nada a produzir">
    <BolinhaDeEstado estado="ok" tam="ficha" />
  </span>
);

/** O card abre o balão: a pergunta do ! ou o motivo do erro no envio. */
const temBalao = (f?: FilmeLido) =>
  !!f?.conferencia?.pergunta || f?.envio?.estado === "erro";

export function Filmes({ aberta, abrir, voltar, avisar, topo }: Props) {
  // no celular (até 600px), a entrada é a das prévias empilhadas com o "Subir prévia" (#80), e a prévia aberta é a
  // sequência de filmes (#81)
  const celular = useTelaDeCelular();
  if (celular)
    return (
      <div className={`pagina filmes filmes-no-celular ${aberta ? "na-sequencia" : ""}`}>
        {/* a lista: a barra do topo do app, a de todas as telas, com a lupa no lugar de todas (#209); a sequência
            de filmes, a volta para as prévias */}
        {!aberta && topo ? topo : <header className="topo-filmes-celular">
          <button
            className="voltar-celular"
            onClick={aberta ? () => abrir() : voltar}
            aria-label={aberta ? "Voltar para as prévias" : "Voltar para a fila"}
          >
            <Icone nome="voltar" tam={20} traco={2} />
          </button>
          <Marca />
        </header>}
        {aberta ? (
          <SequenciaDeFilmes id={aberta} avisar={avisar} verPrevias={() => abrir()} voltar={voltar} />
        ) : (
          <>
            <EntradaDoCelular abrir={abrir} avisar={avisar} />
            <AgendaDeFilmes avisar={avisar} />
          </>
        )}
      </div>
    );
  return (
    <div className="pagina filmes">
      {/* a linha do logo da fila, parada entre as telas (#159); com a prévia aberta, a volta para as prévias embaixo */}
      {topo ? (
        <>
          {topo}
          {aberta && (
            <nav className="filmes-volta">
              <button className="voltar-cad" onClick={() => abrir()}>
                <Icone nome="voltar" tam={16} /> Prévias
              </button>
            </nav>
          )}
        </>
      ) : (
        <header className="cad-topo">
          <button
            className="voltar-cad"
            onClick={aberta ? () => abrir() : voltar}
          >
            <Icone nome="voltar" tam={16} /> {aberta ? "Prévias" : "Fila"}
          </button>
          <Marca />
          <span />
        </header>
      )}
      {aberta ? (
        <PreviaAberta id={aberta} avisar={avisar} verPrevias={() => abrir()} voltar={voltar} />
      ) : (
        <ListaDePrevias abrir={abrir} avisar={avisar} />
      )}
    </div>
  );
}

/** As frases da área de soltar a prévia, que se escrevem sozinhas como as do convite da fila. */

/** O nome da prévia no título (#264: na serifa dos títulos, e não em mono caixa-alta): sem o ".pdf", com espaço no
    lugar do "_" e só a primeira letra maiúscula ("PREVIA_FILMES_DEZEMBRO.pdf" vira "Previa filmes dezembro"). */
export function nomeDaPrevia(arquivo: string): string {
  const nome = arquivo.replace(/\.pdf$/i, "").replaceAll("_", " ").replace(/\s+/g, " ").trim().toLowerCase();
  return nome.charAt(0).toUpperCase() + nome.slice(1);
}

/** "em 38 dias", "amanhã" ou "hoje": quando a prévia toda enviada é apagada. */
export const quandoSome = (dias: number) =>
  dias <= 0 ? "hoje" : dias === 1 ? "amanhã" : `em ${dias} dias`;

function ListaDePrevias({
  abrir,
  avisar,
}: {
  abrir: (id: string) => void;
  avisar: (t: string) => void;
}) {
  const [previas, setPrevias] = useState<PreviaNaLista[] | null>(null);
  const [subindo, setSubindo] = useState<{
    nome: string;
    feito: number;
    total: number;
  } | null>(null);
  const [soltando, setSoltando] = useState(false);
  useEffect(() => {
    listarPrevias().then(
      setPrevias,
      (e: Error) => (setPrevias([]), avisar(e.message)),
    );
    // quem está em cada prévia: a lista pergunta de novo de tempos em tempos (barato: só consulta o banco pela prévia que mudou)
    const t = setInterval(
      () => void listarPrevias().then(setPrevias, () => {}),
      LISTA_MS,
    );
    return () => clearInterval(t);
  }, [avisar]);

  const subir = async (arquivo?: File) => {
    // uma prévia por vez: o arquivo solto na janela durante a subida fica de fora
    if (!arquivo || subindo) return;
    if (!/\.pdf$/i.test(arquivo.name) && arquivo.type !== "application/pdf")
      return avisar("A prévia é um PDF.");
    setSubindo({ nome: arquivo.name, feito: 0, total: 0 });
    try {
      const { subirPrevia } = await import("../filmes/preparar");
      const id = await subirPrevia(
        arquivo,
        (feito, total) => setSubindo({ nome: arquivo.name, feito, total }),
        (passo) => {
          // o mesmo PDF de novo abre a prévia que já existe, sem criar outra (V11)
          if (passo.tipo === "criada" && passo.existente) avisar(PREVIA_QUE_JA_ESTAVA);
        },
      );
      abrir(id);
    } catch (e) {
      avisar(
        `Não deu para subir a prévia: ${e instanceof Error ? e.message : e}`,
      );
      setSubindo(null);
    }
  };

  // arrastar um arquivo pela janela acende a camada de soltar (a mesma da fila); soltar em qualquer lugar sobe a prévia.
  // A área tem o data-soltar-aqui: o soltar da janela (roteiros para a fila) fica de fora
  const subirAgora = useRef(subir);
  subirAgora.current = subir;
  useEffect(() => {
    let dentro = 0;
    // o card aberto com o soltar dele (o pôster na ficha do filme, #216) fica com o arquivo: a prévia sai do caminho
    const temArquivo = (e: DragEvent) => !!e.dataTransfer?.types.includes("Files") && !document.querySelector(".card-aberto [data-soltar-aqui]");
    const entrar = (e: DragEvent) => {
      if (!temArquivo(e)) return;
      dentro++;
      setSoltando(true);
    };
    const sair = () => {
      dentro = Math.max(0, dentro - 1);
      if (!dentro) setSoltando(false);
    };
    const sobre = (e: DragEvent) => temArquivo(e) && e.preventDefault();
    const soltar = (e: DragEvent) => {
      if (!temArquivo(e)) return;
      e.preventDefault();
      dentro = 0;
      setSoltando(false);
      void subirAgora.current(e.dataTransfer?.files[0]);
    };
    window.addEventListener("dragenter", entrar);
    window.addEventListener("dragleave", sair);
    window.addEventListener("dragover", sobre);
    window.addEventListener("drop", soltar);
    return () => {
      window.removeEventListener("dragenter", entrar);
      window.removeEventListener("dragleave", sair);
      window.removeEventListener("dragover", sobre);
      window.removeEventListener("drop", soltar);
    };
  }, []);

  return (
    <main className="filmes-inicio">
      <h1>Filmes</h1>
      {/* #415: a faixa de soltar, a mesma da Fila (o `ConviteCompacto`), com o título, a ajuda e o botão daqui */}
      <ConviteCompacto
        rotulo="Subir a prévia de filmes"
        soltarAqui
        um
        aceitar=".pdf,application/pdf"
        escolher={(arquivos) => void subir(arquivos[0])}
        rotuloDoEscolher="Escolher arquivo"
        titulo={subindo ? "Preparando a prévia" : "Solte aqui a prévia"}
        ajuda={
          subindo ? (
            <>
              {subindo.nome} ·{" "}
              {subindo.total ? `página ${Math.min(subindo.feito + 1, subindo.total)} de ${subindo.total}` : "abrindo o PDF…"}
            </>
          ) : (
            <>
              <Riscado className="formatos-riscados">o PDF da prévia</Riscado>
              <span className="formatos-resto">, a do mês ou a correção.</span>
            </>
          )
        }
        progresso={subindo ? (subindo.total ? Math.round((subindo.feito / subindo.total) * 100) : 0) : undefined}
      />
      {soltando && <AvisoDeSoltar texto="O PDF da prévia de filmes" />}
      {/* a prévia que chega (subida ou por e-mail) abre a vaga, e a que some fecha (#261) */}
      <Vagas itens={previas ?? []} chave={(p) => p.id}>
        {(p) => (
        <button className="ficha-previa" onClick={() => abrir(p.id)}>
          <b>{nomeDaPrevia(p.nome)}</b>
          <span className="some">
            {p.porPreparar ? (
              <>
                <span className="etiqueta-nova">prévia nova</span>
                {p.corrige && <span className="etiqueta-email">correção</span>} · chegou por e-mail em{" "}
                {new Date(p.criada).toLocaleDateString("pt-BR")}
              </>
            ) : (
              <>
                {p.corrige && <><span className="etiqueta-email">correção</span>{" "}· </>}
                {p.origem === "email" ? "chegou por e-mail" : `subida por ${p.por || "—"}`} em{" "}
                {new Date(p.criada).toLocaleDateString("pt-BR")}
              </>
            )}
          </span>
          {!!p.pessoas?.length && (
            <span
              className="ficha-previa-gente"
              style={{ "--cor": corDe(p.pessoas[0].email) } as React.CSSProperties}
            >
              <Presentes pessoas={p.pessoas} />
              <span className="rubrica agora">{taoVendo(p.pessoas)}</span>
            </span>
          )}
        </button>
        )}
      </Vagas>
      <AgendaDeFilmes avisar={avisar} />
    </main>
  );
}

/**
 * A prévia aberta, do computador e do celular: abre, reabre quando a versão dela muda no servidor (a batida, que também
 * diz quem mais está nela e o card em que esta pessoa mexe) e grava as mudanças nos filmes.
 */
export function usePreviaAberta(id: string, avisar: (t: string) => void) {
  const [previa, setPrevia] = useState<Previa | null>(null);
  // o link não abriu: a prévia vencida (o servidor já apagou) ou o servidor fora do ar
  const [falha, setFalha] = useState<"vencida" | "erro" | null>(null);
  // quem mais está na prévia, e o card em que eu estou mexendo (vai no aviso, para os outros verem)
  const [pessoas, setPessoas] = useState<PessoaNaPrevia[]>([]);
  const [meuCard, setMeuCard] = useState<CardDaPrevia | null>(null);
  // a versão da prévia que está na tela; uma reabertura por vez
  const versaoNaTela = useRef<string | undefined>(undefined);
  const reabrindo = useRef<Promise<void> | null>(null);
  const carregar = useCallback(
    () =>
      (reabrindo.current ??= abrirPrevia(id)
        .then(
          (p) => {
            versaoNaTela.current = p.versao;
            setFalha(null);
            setPrevia(p);
            if (p.erroDaConferencia)
              avisar(`Não consegui conferir com o banco: ${p.erroDaConferencia}`);
          },
          (e: Error & { status?: number }) => {
            // a prévia já na tela continua; sem ela, a tela de link quebrado
            if (versaoNaTela.current === undefined)
              return setFalha(e.status === 404 ? "vencida" : "erro");
            avisar(e.message);
          },
        )
        .finally(() => (reabrindo.current = null))),
    [id, avisar],
  );
  // a mudança grava na hora; o filme volta conferido de novo e entra no lugar do antigo
  const mudar = useCallback(
    (numero: number, i: number, m: MudancaNoFilme) =>
      mudarFilme(id, numero, i, m).then(
        ({ filme, erroDaConferencia }) => {
          // o filme saiu da página: os outros mudam de posição, a prévia é reaberta
          if (!filme) return void carregar();
          setPrevia((p) =>
            p && {
              ...p,
              paginas: p.paginas.map((g) =>
                g.numero === numero
                  ? { ...g, filmes: g.filmes.map((f, k) => (k === i ? filme : f)) }
                  : g,
              ),
            },
          );
          if (erroDaConferencia)
            avisar(`Não consegui conferir com o banco: ${erroDaConferencia}`);
          // uma reabertura que saiu antes desta mudança chega sem ela: reabre de novo logo depois
          if (reabrindo.current) void reabrindo.current.then(carregar);
        },
        (e: Error) => avisar(e.message),
      ),
    [id, avisar, carregar],
  );
  // depois de uma mudança na página: a reabertura que já tinha saído chega sem ela, então abre mais uma depois
  const recarregar = useCallback(async () => {
    if (reabrindo.current) await reabrindo.current;
    await carregar();
  }, [carregar]);
  // tirar da página (V3): o filme sai na hora, com a caixinha do desfazer que o põe de volta no lugar
  const [caixinha, setCaixinha] = useState<Desfazivel | null>(null);
  const tirar = useCallback(
    async (numero: number, i: number, titulo: string) => {
      try {
        const { desfazer } = await tirarFilme(id, numero, i);
        await recarregar();
        const fechar = () => setCaixinha((c) => (c?.id === desfazer ? null : c));
        setCaixinha({
          id: desfazer,
          texto: `${titulo || "O filme"} saiu da página`,
          fechar,
          desfazer: () => {
            setCaixinha((c) => c && { ...c, ocupado: true });
            void porNaPagina(id, numero, { voltar: desfazer })
              .then(recarregar, (e: Error) => avisar(e.message))
              .finally(fechar);
          },
        });
      } catch (e) {
        avisar(e instanceof Error ? e.message : String(e));
      }
    },
    [id, avisar, recarregar],
  );
  // acrescentar o filme que a leitura não achou (V4): no fim da página, conferido como os outros; pelo card do pôster
  // sem filme, já nesse pôster
  const acrescentar = useCallback(
    async (numero: number, c: CamposDaFicha, poster?: number) => {
      try {
        const { erroDaConferencia } = await porNaPagina(id, numero, { filme: c, ...(poster !== undefined ? { poster } : {}) });
        await recarregar();
        if (erroDaConferencia) avisar(`Não consegui conferir com o banco: ${erroDaConferencia}`);
      } catch (e) {
        avisar(e instanceof Error ? e.message : String(e));
        throw e;
      }
    },
    [id, avisar, recarregar],
  );
  useEffect(() => void carregar(), [carregar]);
  // a batida: a cada poucos segundos a tela avisa que está aqui (com o card em que mexe) e fica sabendo quem mais
  // está; a prévia só é reaberta (com a conferência no banco) quando a versão dela muda: a leitura de uma página,
  // o envio ou a mudança de outra pessoa
  const cardAgora = useRef(meuCard);
  cardAgora.current = meuCard;
  const bater = useRef<() => void>(() => {});
  useEffect(() => {
    let vivo = true;
    let prazo = 0;
    const umaBatida = async () => {
      try {
        const r = await avisarNaPrevia(id, cardAgora.current);
        if (!vivo) return;
        setPessoas(r.pessoas);
        if (versaoNaTela.current !== undefined && r.versao !== versaoNaTela.current)
          void carregar();
      } catch {
        // sem servidor por um instante: tenta na próxima batida
      }
      // uma batida fora de hora (mudou o card) não abre um segundo relógio: fica só o último
      window.clearTimeout(prazo);
      if (vivo) prazo = window.setTimeout(umaBatida, BATIDA_MS);
    };
    bater.current = () => void umaBatida();
    void umaBatida();
    const sair = () => sairDaPrevia(id);
    window.addEventListener("pagehide", sair);
    return () => {
      vivo = false;
      window.clearTimeout(prazo);
      window.removeEventListener("pagehide", sair);
      sair();
    };
  }, [id, carregar]);
  // mexi em outro card: os outros ficam sabendo já, sem esperar a próxima batida
  useEffect(() => bater.current(), [meuCard?.numero, meuCard?.i]);
  // o Enviar, o mesmo no computador e no celular (#84): os prontos de toda a prévia passam a "enviando" e a prévia é
  // reaberta; o resultado de cada filme (enviado ou o erro) chega pela batida, quando a versão muda
  const [mandando, setMandando] = useState(false);
  // a criação dos cards: a tela segue as rodadas do Criar cards (a desta tela e a que estava indo ao abrir ou
  // recarregar) até a pessoa voltar para a prévia; a troca do computador para o celular (girar o tablet) não esquece
  const [rodadas, setRodadasNaTela] = useState(() => rodadasSeguidas.get(id) ?? []);
  const setRodadas = useCallback(
    (novas: string[]) => {
      rodadasSeguidas.set(id, novas);
      setRodadasNaTela(novas);
    },
    [id],
  );
  const seguir = useCallback((novas: string[]) => setRodadas([...new Set([...(rodadasSeguidas.get(id) ?? []), ...novas])]), [id, setRodadas]);
  const emCurso = previa ? rodadasEmCurso(previa.paginas).filter((r) => !rodadas.includes(r)).join() : "";
  useEffect(() => {
    if (emCurso) seguir(emCurso.split(","));
  }, [emCurso, seguir]);
  const criacao = previa && rodadas.length ? criacaoDosCards(previa.paginas, rodadas) : null;
  const fecharCriacao = useCallback(() => trocarComTransicao(() => setRodadas([])), [setRodadas]);
  const enviar = async () => {
    if (mandando) return;
    setMandando(true);
    try {
      const { rodada } = await enviarPrevia(id);
      await carregar();
      // a prévia sai de cena e a tela fica só com os cards que vão nascer
      if (rodada) trocarComTransicao(() => seguir([rodada]));
    } catch (e) {
      avisar(e instanceof Error ? e.message : String(e));
    } finally {
      setMandando(false);
    }
  };
  // a prévia que chegou por e-mail (#157): a primeira tela que abre prepara, pela mesma subida da mão (baixa o PDF
  // inteiro e manda página por página). Uma preparação por tela; a que parou no meio tenta de novo pelo botão.
  const [preparo, setPreparo] = useState<Preparo | null>(null);
  const preparando = useRef(false);
  const preparar = useCallback(async () => {
    if (!previa || preparando.current) return;
    preparando.current = true;
    setPreparo({ feito: 0, total: 0 });
    try {
      const { prepararPreviaDoEmail } = await import("../filmes/preparar");
      await prepararPreviaDoEmail(previa, (feito, total) => setPreparo({ feito, total }));
      setPreparo(null);
    } catch (e) {
      setPreparo({ feito: 0, total: 0, parou: true });
      avisar(`Não deu para preparar a prévia: ${e instanceof Error ? e.message : e}`);
    } finally {
      preparando.current = false;
      void carregar();
    }
  }, [previa, avisar, carregar]);
  const porPreparar = !!previa?.porPreparar;
  const tentou = useRef(false);
  useEffect(() => {
    if (!porPreparar || tentou.current) return;
    tentou.current = true;
    void preparar();
  }, [porPreparar, preparar]);
  return { previa, falha, pessoas, carregar, mudar, mexer: setMeuCard, enviar, mandando, preparo, preparar, tirar, acrescentar, caixinha, criacao: criacao?.total ? criacao : null, fecharCriacao };
}

/** A preparação da prévia que chegou por e-mail, nesta tela: as páginas feitas, o total e se parou no meio. */
export interface Preparo {
  feito: number;
  total: number;
  parou?: boolean;
}

/** O aviso da preparação da prévia que chegou por e-mail (#157), no computador e no celular. */
export function AvisoDoPreparo({ preparo, preparar }: { preparo: Preparo; preparar: () => void }) {
  return (
    <div className={`aviso-do-preparo ${preparo.parou ? "parou" : ""}`} role="status" aria-live="polite">
      <span className="etiqueta-email">chegou por e-mail</span>
      {preparo.parou ? (
        <>
          <span>A preparação parou no meio.</span>
          <button className="botao" onClick={preparar}>
            Preparar de novo
          </button>
        </>
      ) : (
        <span>
          Preparando no navegador ·{" "}
          {preparo.total ? `página ${Math.min(preparo.feito + 1, preparo.total)} de ${preparo.total}` : "abrindo o PDF…"}
        </span>
      )}
    </div>
  );
}

function PreviaAberta({
  id,
  avisar,
  verPrevias,
  voltar,
}: {
  id: string;
  avisar: (t: string) => void;
  verPrevias: () => void;
  voltar: () => void;
}) {
  const { previa, falha, pessoas, carregar, mudar, mexer: setMeuCard, enviar, mandando, preparo, preparar, tirar, acrescentar, caixinha, criacao, fecharCriacao } = usePreviaAberta(id, avisar);
  const [pag, setPagAgora] = useState(0);
  // o "Acrescentar filme" (V4): a ficha no balão preso ao botão, para a página à vista; pelo card do pôster sem filme,
  // já com a sessão e a data da coluna, e ao lado da faixa do pôster
  const [novo, setNovo] = useState<Acrescentar | null>(null);
  const fecharNovo = useCallback(() => setNovo(null), []);
  // a troca de página desliza (a página que sai esmaece, a que entra chega); com o movimento reduzido, direto
  const setPag = useCallback((n: SetStateAction<number>) => trocarComTransicao(() => setPagAgora(n)), []);
  // a fileira da vez (uma por vez, no computador e no tablet): a pedida para a página, ou a primeira com card dela
  const [ladoPedido, setLadoPedido] = useState<{ pag: number; lado: Lado } | null>(null);
  const [destaque, setDestaque] = useState<number | null>(null);
  const criarCards = useRef<HTMLButtonElement>(null);
  // o resumo do Enviar (V10): o balão preso ao botão, antes de criar os cards
  const [resumo, setResumo] = useState<DOMRect | null>(null);
  const fecharResumo = useCallback(() => setResumo(null), []);
  const algumEnviando = !!previa?.paginas.some((g) =>
    g.filmes.some((f) => f.envio?.estado === "enviando"),
  );
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (
        !previa ||
        (e.target as HTMLElement)?.isContentEditable ||
        (e.target as HTMLElement)?.tagName === "INPUT"
      )
        return;
      if (e.key === "ArrowRight")
        setPag((n) => Math.min(previa.paginas.length - 1, n + 1));
      if (e.key === "ArrowLeft") setPag((n) => Math.max(0, n - 1));
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [previa]);
  if (!previa && falha)
    return (
      <LinkQuebrado
        caso={{ tipo: falha }}
        voltar={voltar}
        verPrevias={verPrevias}
        tentar={() => void carregar()}
      />
    );
  if (!previa) return <main className="previa" />;
  if (criacao) return <CriacaoDosCards previaId={previa.id} nome={nomeDaPrevia(previa.nome)} criacao={criacao} voltar={fecharCriacao} />;
  // a que chegou por e-mail, ainda sem páginas: só o aviso da preparação
  if (!previa.paginas.length)
    return (
      <main className="previa">
        <div className="previa-cab">
          <h1>{nomeDaPrevia(previa.nome)}</h1>
        </div>
        <AvisoDoPreparo preparo={preparo ?? { feito: 0, total: 0 }} preparar={() => void preparar()} />
      </main>
    );
  const p = previa.paginas[Math.min(pag, previa.paginas.length - 1)];
  const fileirasComCard = fileirasDaPrevia(previa.paginas);
  const lado = ladoPedido?.pag === pag ? ladoPedido.lado : ladoDaPagina(fileirasComCard, p.numero, "cima");
  const naFileira = posicaoNasFileiras(fileirasComCard, previa.paginas, p.numero, lado);
  const irParaFileira = (f: Pick<FileiraDaPrevia, "numero" | "lado">) => {
    const i = previa.paginas.findIndex((g) => g.numero === f.numero);
    setLadoPedido({ pag: i, lado: f.lado });
    if (i !== pag) setPag(i);
  };
  // o "Resumo ›" da barra abre o balão preso ao "Criar cards" do topo; com a página rolada (a última fileira é a de
  // baixo), a página sobe até o botão antes, para o balão abrir à vista
  const abrirResumo = () => {
    const b = criarCards.current;
    if (!b) return;
    const abrir = () => setResumo(b.getBoundingClientRect());
    if (b.getBoundingClientRect().top >= 0) return abrir();
    window.scrollTo({ top: 0, behavior: semMovimento() ? "auto" : "smooth" });
    depoisDeRolar(abrir);
  };
  const algumPronto = previa.paginas.some(
    (g) => g.estado === "lida" && g.filmes.some(vaiNoEnvio),
  );
  const envioLigado = previa.envio?.ligado !== false;
  const seq = montarSequencia(previa.paginas);
  const soVe = soVeAPrevia();
  const relerEsta = () =>
    relerPagina(previa.id, p.numero).then(carregar, (e: Error) => avisar(e.message));
  // quando a leitura cai em várias páginas (o n8n recusou, V9), um clique lê todas de novo
  const comErro = previa.paginas.filter((g) => g.estado === "erro");
  const relerTodas = () =>
    Promise.all(comErro.map((g) => relerPagina(previa.id, g.numero))).then(carregar, (e: Error) => avisar(e.message));

  return (
    <main className="previa">
      <div className="previa-cab">
        <h1>{nomeDaPrevia(previa.nome)}</h1>
        {p.estado === "lida" && !soVe && (
          <BotaoDeIncluir
            className="acrescentar-filme"
            aria-expanded={!!novo}
            title="Acrescentar um filme desta página que a leitura não achou"
            onClick={(e) => setNovo(novo ? null : { ancora: e.currentTarget.getBoundingClientRect() })}
          >
            + filme
          </BotaoDeIncluir>
        )}
        {novo && p.estado === "lida" && (
          <BalaoDeEscolha
            titulo="Acrescentar filme"
            subtitulo={`a página ${p.util}`}
            ancora={novo.ancora}
            evitar={novo.evitar}
            opcoes={[]}
            candidatos={[]}
            atuais={[]}
            escolher={() => {}}
            fechar={fecharNovo}
            busca={false}
            semLista
            largura={Math.min(420, window.innerWidth - 24)}
            className="balao-da-ficha"
            antes={
              <FichaDoFilmeNaPrevia
                sessoes={sessoesDaFicha(p)}
                inicial={novo.inicial}
                por={async (c) => {
                  await acrescentar(p.numero, c, novo.poster);
                  setNovo(null);
                }}
              />
            }
          />
        )}
        <nav className="previa-paginas" aria-label="Páginas da prévia">
          <button
            className="seta"
            disabled={pag === 0}
            onClick={() => setPag(pag - 1)}
            aria-label="Página anterior"
          >
            ‹
          </button>
          {previa.paginas.map((g, i) => {
            // a bolinha diz o estado da página (V9): erro, lendo, pede atenção, enviada
            const e = estadoDaPagina(g);
            return (
              <button
                key={g.numero}
                className="bolinha"
                data-estado={e.estado}
                aria-current={i === pag ? "page" : undefined}
                onClick={() => setPag(i)}
                title={`Página ${g.util} · ${e.texto}`}
                aria-label={`Página ${g.util} · ${e.texto}`}
              >
                <BolinhaDeEstado estado={e.estado} tam="ficha" />
              </button>
            );
          })}
          <button
            className="seta"
            disabled={pag >= previa.paginas.length - 1}
            onClick={() => setPag(pag + 1)}
            aria-label="Próxima página"
          >
            ›
          </button>
        </nav>
        <Presentes pessoas={pessoas} texto />
        {preparo && <AvisoDoPreparo preparo={preparo} preparar={() => void preparar()} />}
        {p.estado === "lida" && (
          <button
            className="botao reler-pagina"
            disabled={!!soVe || p.filmes.some((f) => f.envio?.estado === "enviando")}
            title={soVe ?? "Lê esta página outra vez com a IA; o que foi corrigido à mão fica"}
            onClick={() => void relerEsta()}
          >
            Ler de novo
          </button>
        )}
        <button
          ref={criarCards}
          className="botao primario enviar-previa"
          disabled={!!soVe || !envioLigado || !algumPronto || mandando || algumEnviando}
          title={
            soVe ??
            (!envioLigado
              ? `O envio está desligado: falta ${previa.envio?.faltando.join(", ")}`
              : undefined)
          }
          aria-expanded={!!resumo}
          onClick={(e) => setResumo(resumo ? null : e.currentTarget.getBoundingClientRect())}
        >
          {mandando || algumEnviando ? CRIAR_CARDS.fazendo : CRIAR_CARDS.botao}
        </button>
        {resumo && (
          <BalaoDeEscolha
            titulo={CRIAR_CARDS.botao}
            ancora={resumo}
            opcoes={[]}
            candidatos={[]}
            atuais={[]}
            escolher={() => {}}
            fechar={fecharResumo}
            busca={false}
            semLista
            largura={400}
            className="balao-do-envio"
            antes={
              <ResumoDoEnvio
                className="no-balao"
                previaId={previa.id}
                seq={seq}
                envio={previa.envio}
                mandando={mandando || algumEnviando}
                enviar={() => {
                  setResumo(null);
                  return enviar();
                }}
                voltar={(k) => {
                  // o toque no que fica de fora leva à fileira dele, com o cartão em destaque
                  setResumo(null);
                  irParaFileira({ numero: seq[k].numero, lado: ehSessaoDaTarde(seq[k].filme.sessao) ? "baixo" : "cima" });
                  setDestaque(seq[k].filme.poster);
                }}
              />
            }
          />
        )}
      </div>
      <Pagina
        key={p.numero}
        previaId={previa.id}
        p={p}
        mudar={(i, m) => mudar(p.numero, i, m)}
        tirar={(i, titulo) => tirar(p.numero, i, titulo)}
        destaque={destaque}
        destacar={setDestaque}
        lado={lado}
        completar={(poster, ancora, evitar) => {
          const po = p.posteres[poster];
          setNovo({ ancora, evitar, poster, inicial: { sessao: po?.sessao ?? "", data: po?.data?.slice(0, 5) ?? "" } });
        }}
        outros={pessoas}
        mexer={setMeuCard}
        reler={() => void relerEsta()}
        relerTodas={comErro.length > 1 ? { n: comErro.length, ler: () => void relerTodas() } : undefined}
        preparando={!!preparo && !preparo.parou}
      />
      <BarraDaFileira
        pagina={p.util}
        lado={lado}
        k={naFileira.k}
        total={naFileira.total}
        anterior={naFileira.anterior ? () => irParaFileira(naFileira.anterior!) : undefined}
        proxima={naFileira.proxima ? () => irParaFileira(naFileira.proxima!) : abrirResumo}
        resumo={!naFileira.proxima}
      />
      <CaixinhaDoDesfazer caixinha={caixinha} className="acima-da-barra" />
    </main>
  );
}

/** O cartão que entra numa fileira (o filme acrescentado, o que volta no desfazer, a vaga que aparece) surge
    esmaecido no lugar dele; os vizinhos abrem a vaga pela transição da posição e da largura (o CSS). Os cartões da
    primeira vez que a página aparece não animam. */
function useCartaoQueEntra(raiz: React.RefObject<HTMLElement | null>) {
  const vistos = useRef<WeakSet<Element> | null>(null);
  useLayoutEffect(() => {
    const cartoes = raiz.current ? [...raiz.current.querySelectorAll(".fileira > .cartao-filme")] : [];
    const antes = vistos.current;
    vistos.current = new WeakSet(cartoes);
    if (!antes || semMovimento()) return;
    for (const c of cartoes) if (!antes.has(c)) c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: SUAVE });
  });
}

/** O "Acrescentar filme" aberto: onde o balão se prende e, pelo card do pôster sem filme, o pôster, a faixa que o balão
    não cobre e a ficha já com a sessão e a data da coluna. */
interface Acrescentar {
  ancora: DOMRect;
  evitar?: DOMRect;
  poster?: number;
  inicial?: Partial<CamposDaFicha>;
}

function Pagina({
  previaId,
  p,
  destaque,
  destacar,
  lado,
  completar,
  outros,
  mexer,
  reler,
  relerTodas,
  mudar,
  tirar,
  preparando,
}: {
  previaId: string;
  p: PaginaDaPrevia;
  /** a prévia que chegou por e-mail está sendo preparada nesta tela (#157): a página que espera ainda vai subir */
  preparando?: boolean;
  destaque: number | null;
  destacar: (i: number | null) => void;
  /** a fileira da vez: a de cima (acima da página) ou a de baixo (abaixo dela); a outra esmaece e não responde */
  lado: Lado;
  /** o card do pôster sem filme abre o "Acrescentar filme" desse pôster, ao lado da faixa dele */
  completar: (poster: number, ancora: DOMRect, evitar: DOMRect) => void;
  /** quem mais está na prévia, com o card em que mexe */
  outros: PessoaNaPrevia[];
  /** o card em que esta pessoa está mexendo (a ficha ou o balão aberto, ou o arrasto) */
  mexer: (card: CardDaPrevia | null) => void;
  reler: () => void;
  /** as várias páginas com erro, para ler todas de novo num clique (V9) */
  relerTodas?: { n: number; ler: () => void };
  mudar: (i: number, m: MudancaNoFilme) => Promise<void>;
  /** tira o filme i da página (V3), com o desfazer */
  tirar: (i: number, titulo: string) => void;
}) {
  const f = montarFileiras(p);
  // o cartão que sai fecha a vaga e os que ficam deslizam até o lugar novo (o do mesmo pôster é o mesmo cartão)
  const idDoCartao = (filme: FilmeLido, i: number) => (filme.poster !== null ? `p${filme.poster}` : `i${i}-${filme.titulo}`);
  const fileiras = useRef<HTMLDivElement>(null);
  const dentro = useRef<HTMLDivElement>(null);
  const disposicao = [...f.cima, ...f.baixo].map((it) => (it.tipo === "filme" ? `${idDoCartao(it.filme!, it.i)}@${it.x.toFixed(4)}` : `${it.tipo}${it.i}`)).join(" ");
  useDeslize(fileiras, ".cartao-filme[data-card]", disposicao, true);
  useCartaoQueEntra(fileiras);
  // o card com o balão do ! aberto (o índice do filme na página)
  const [aberto, setAberto] = useState<number | null>(null);
  // o filme da Sessão da Tarde sendo arrastado para a vaga dele em cima
  const [arrastando, setArrastando] = useState<number | null>(null);
  // a ficha do filme (V3): o clique no cartão abre, num balão ao lado da faixa do filme, os campos que vão para o card
  const [ficha, setFicha] = useState<{ i: number; ancora: DOMRect; evitar: DOMRect } | null>(null);
  const comFicha = ficha && p.filmes[ficha.i] && corrigivel(p.filmes[ficha.i]) ? ficha : null;
  // o clique que fechou a ficha (fora do balão) não a abre de novo no mesmo cartão
  const fechouEm = useRef({ i: -1, em: 0 });
  const fecharFicha = useCallback(() => {
    // o foco volta ao lápis do cartão, a não ser que o clique que fechou tenha levado o foco a outro lugar
    const solto = document.activeElement === document.body || !!document.activeElement?.closest(".balao-da-ficha");
    const lapis = ficha && p.filmes[ficha.i] && fileiras.current?.querySelector<HTMLElement>(`[data-card="${idDoCartao(p.filmes[ficha.i], ficha.i)}"] .cf-corrigir`);
    if (solto) lapis?.focus({ preventScroll: true });
    setFicha((f) => (f && (fechouEm.current = { i: f.i, em: performance.now() }), null));
  }, [ficha, p.filmes]);
  /** A faixa do filme na tela, que o balão não cobre: do card até a coluna do pôster dele (o cabeçalho e a legenda). */
  const faixaDoFilme = (cartao: Element, poster: number | null) => {
    const c = cartao.getBoundingClientRect();
    const po = poster !== null ? p.posteres[poster] : undefined;
    const pagina = dentro.current?.getBoundingClientRect();
    if (!po || !pagina || !p.tamanho) return c;
    const col = po.coluna ?? po.caixa;
    const [kx, ky] = [pagina.width / p.tamanho.width, pagina.height / p.tamanho.height];
    const x0 = Math.min(c.left, pagina.left + col.x * kx);
    const y0 = Math.min(c.top, pagina.top + col.y * ky);
    const x1 = Math.max(c.right, pagina.left + (col.x + col.width) * kx);
    const y1 = Math.max(c.bottom, pagina.top + (col.y + col.height) * ky);
    return new DOMRect(x0, y0, x1 - x0, y1 - y0);
  };
  const abrirFicha = (i: number, cartao: Element) => {
    if (soVeAPrevia() || !corrigivel(p.filmes[i])) return;
    if (fechouEm.current.i === i && performance.now() - fechouEm.current.em < 300) return;
    setAberto(null);
    setFicha({ i, ancora: cartao.getBoundingClientRect(), evitar: faixaDoFilme(cartao, p.filmes[i].poster) });
  };
  const mexendo = aberto ?? comFicha?.i ?? arrastando;
  useEffect(
    () => mexer(mexendo === null ? null : { numero: p.numero, i: mexendo }),
    [mexer, mexendo, p.numero],
  );
  const subir = (i: number) => {
    setArrastando(null);
    if (podeSubir(p, i)) void mudar(i, { subir: true }).then(() => setAberto(i));
  };
  const balao = aberto !== null && temBalao(p.filmes[aberto]);
  useEffect(() => {
    if (aberto !== null && !balao) setAberto(null);
  }, [aberto, balao]);
  // os cards da fileira ficam na mesma célula da grade (a fileira cresce até o mais alto), cada um na coluna do pôster
  const pos = (x: number) => ({
    marginLeft: `${x * 100}%`,
    width: `${f.largura * 100}%`,
  });
  const card = (it: ItemDaFileira, baixo: boolean) => {
    if (it.tipo === "vaga")
      return (
        <div key={`v${it.i}`} className="cartao-filme vaga cancelada" style={pos(it.x)}>
          <svg className="risco" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path d="M4 8 C 30 34, 62 62, 97 93" />
            <path d="M95 6 C 66 30, 36 64, 3 95" />
          </svg>
          <span className="mao">{it.texto?.toLowerCase()}</span>
        </div>
      );
    if (it.tipo === "lugar")
      return (
        <div
          key={`l${it.i}`}
          className={`cartao-filme vaga lugar ${arrastando === it.i ? "alvo" : ""}`}
          style={pos(it.x)}
          aria-label={`A vaga de ${it.filme!.titulo || "um filme"}`}
        >
          <span className="mao">???</span>
        </div>
      );
    if (it.tipo === "completar") {
      const po = p.posteres[it.i];
      return (
        <CartaoDaVagaDoPoster
          key={`c${it.i}`}
          numero={it.i + 1}
          poster={imagemDaPagina(previaId, p.numero, it.i + 1)}
          data={po?.data?.slice(0, 5) ?? ""}
          sessao={baixo ? undefined : po?.sessao}
          baixo={baixo}
          destaque={destaque === it.i}
          style={pos(it.x)}
          onMouseEnter={() => destacar(it.i)}
          onMouseLeave={() => destacar(null)}
          abrir={soVeAPrevia() ? undefined : (cartao) => completar(it.i, cartao.getBoundingClientRect(), faixaDoFilme(cartao, it.i))}
        />
      );
    }
    const filme = it.filme!;
    const sobe = baixo && !soVeAPrevia() && podeSubir(p, it.i);
    const corrige = !soVeAPrevia() && corrigivel(filme);
    // outra pessoa mexendo neste card: o título grifado na cor dela e a rubrica do nome, dentro do card
    const ali = outros.filter((o) => o.card?.numero === p.numero && o.card?.i === it.i);
    // embaixo do título, uma anotação só: quem está mexendo no card ou, sem ninguém, o que ele pede
    const nota = anotacao(filme);
    const repetido = notaDoRepetido(filme);
    // a nota que não pede nada: o repetido e a semana que não precisou de card
    const aParte = repetido ?? notaDoSemCard(filme);
    const rubrica =
      ali.length > 0 ? (
        <span className="rubrica agora" title={`${ali.map((o) => o.nome).join(", ")} mexendo neste filme agora`}>
          {taoVendo(ali)}
        </span>
      ) : (
        (nota && <span className="cf-nota">{nota}</span>) ||
        (aParte && (
          <span className="cf-nota neutra" title={aParte.motivo}>
            {aParte.nota}
          </span>
        ))
      );
    const poster =
      filme.poster !== null
        ? imagemDaPagina(previaId, p.numero, filme.poster + 1)
        : "";
    // a linha da data (o ano vai no título; desce para cá quando o título é cortado)
    const linha = (
      <span className="cf-linha">
        <AnoNaLinha filme={filme} />
        {filme.data && <span>{filme.data.slice(0, 5)}</span>}
      </span>
    );
    return (
      <div
        key={idDoCartao(filme, it.i)}
        data-card={idDoCartao(filme, it.i)}
        className={`cartao-filme ${baixo ? "baixo" : ""} ${nota ? "atencao" : ""} ${filme.envio?.estado === "enviado" && !nota ? "enviado" : ""} ${repetido ? "filme-repetido" : ""} ${sobe ? "sobe" : ""} ${arrastando === it.i ? "arrastando" : ""} ${destaque === filme.poster && filme.poster !== null ? "destaque" : ""} ${aberto === it.i || comFicha?.i === it.i ? "aberto" : ""} ${ali.length ? "ocupado" : ""} ${corrige ? "corrige" : ""}`}
        style={
          ali.length
            ? ({ ...pos(it.x), "--cor": corDe(ali[0].email) } as React.CSSProperties)
            : pos(it.x)
        }
        onMouseEnter={() => destacar(filme.poster)}
        onMouseLeave={() => destacar(null)}
        onClick={(e) => {
          // o clique no que já faz alguma coisa (a marca, o balão do !) não abre a ficha
          if (!corrige || (e.target as Element).closest("button, a, input, [role='button'], [role='dialog']")) return;
          abrirFicha(it.i, e.currentTarget);
        }}
        draggable={sobe}
        onDragStart={
          sobe
            ? (e) => {
                e.dataTransfer.setData("text/plain", String(it.i));
                e.dataTransfer.effectAllowed = "move";
                setAberto(null);
                setArrastando(it.i);
              }
            : undefined
        }
        onDragEnd={sobe ? () => setArrastando(null) : undefined}
      >
        {!baixo &&
          (sessaoDoCartao(filme) ? (
            <span className="cf-sessao">{sessaoDoCartao(filme)}</span>
          ) : (
            <span className="cf-sessao">
              <Duvida semente={`${p.numero}-${it.i}`} rotulo="Sem sessão" />
            </span>
          ))}
        <span className="cf-capa">
          {poster ? <img className="cf-poster" src={poster} alt="" /> : <span className="cf-poster sem" />}
          {filme.inedito && <b className="cf-inedito">INÉDITO</b>}
        </span>
        <Titulo filme={filme} anoDesce />
        {rubrica}
        {/* a data de cada filme da Sessão da Tarde fica à vista (V15); o sem data diz na anotação */}
        {linha}
        <MarcaDoFilme
          filme={filme}
          aberto={aberto === it.i}
          alternar={() => (setFicha(null), setAberto(aberto === it.i ? null : it.i))}
        />
        {corrige && (
          <button
            type="button"
            className="cf-corrigir"
            aria-label={`Corrigir ${filme.titulo || "o filme"}`}
            title="Corrigir o filme"
            aria-expanded={comFicha?.i === it.i}
            onClick={(e) => abrirFicha(it.i, e.currentTarget.closest(".cartao-filme")!)}
          >
            <Icone nome="lapis" tam={13} />
          </button>
        )}
        {aberto === it.i && temBalao(filme) && (
          <Balao
            filme={filme}
            fechar={() => setAberto(null)}
            mudar={(m) => mudar(it.i, m)}
          />
        )}
      </div>
    );
  };
  const pronta = p.estado === "lida";
  // o filme de cada pôster da página: o que pede atenção ganha o contorno; o enviado, a bolinha na quina
  const filmeDoPoster = (k: number) => p.filmes.find((x) => x.poster === k);
  const filmeDaFicha = comFicha ? p.filmes[comFicha.i] : null;
  // o véu da fileira que não está na vez: uma faixa de lado a lado; com uma fileira só, nenhum
  const faixas = pronta ? faixasDoVeu(p) : null;
  // a fileira da vez inteira à vista acima da barra: a página rola o mínimo (os botões da barra não saem do lugar)
  const [imagemPronta, setImagemPronta] = useState(false);
  useEffect(() => {
    const raiz = fileiras.current;
    const folha = dentro.current;
    const trecho = trechoDaFileira(p, lado);
    const cartoes = raiz?.querySelector(`.fileira.${lado}`);
    if (!pronta || !folha || !cartoes || !trecho || !imagemPronta) return;
    const q = requestAnimationFrame(() => {
      const c = cartoes.getBoundingClientRect();
      const g = folha.getBoundingClientRect();
      const naTela = { topo: g.top + trecho.topo * g.height, pe: g.top + trecho.pe * g.height };
      const barra = document.querySelector(".barra-da-fileira")?.getBoundingClientRect();
      const dy = rolagemMinima(lado === "cima" ? { topo: c.top, pe: naTela.pe } : { topo: naTela.topo, pe: c.bottom }, 8, (barra?.top ?? window.innerHeight) - 8);
      if (Math.abs(dy) > 1) window.scrollBy({ top: dy, behavior: semMovimento() ? "auto" : "smooth" });
    });
    return () => cancelAnimationFrame(q);
  }, [lado, p.numero, pronta, imagemPronta]); // eslint-disable-line react-hooks/exhaustive-deps
  const fileira = (qual: Lado, itens: ItemDaFileira[], extra?: Pick<React.HTMLAttributes<HTMLDivElement>, "onDragOver" | "onDrop">) => (
    // a fileira que não está na vez esmaece e não responde (o arrasto para a vaga de cima abre a de cima)
    itens.length > 0 && (
      <div className={`fileira ${qual}`} inert={qual !== lado && !(qual === "cima" && arrastando !== null)} {...extra}>
        {itens.map((it) => card(it, qual === "baixo"))}
      </div>
    )
  );
  const esperando = (rotulo: string) => (
    <div className="fileira cima esperando" aria-label={rotulo} />
  );
  return (
    <div className="previa-pagina" data-vez={lado} ref={fileiras}>
      {comFicha && filmeDaFicha && (
        <BalaoDeEscolha
          titulo="Corrigir o filme"
          subtitulo={filmeDaFicha.titulo || undefined}
          ancora={comFicha.ancora}
          evitar={comFicha.evitar}
          opcoes={[]}
          candidatos={[]}
          atuais={[]}
          escolher={() => {}}
          fechar={fecharFicha}
          busca={false}
          semLista
          largura={Math.min(420, window.innerWidth - 24)}
          className="balao-da-ficha"
          antes={
            <FichaDoFilmeNaPrevia
              filme={filmeDaFicha}
              sessoes={sessoesDaFicha(p, filmeDaFicha)}
              dataDoPdf={dataDoPdf(p, filmeDaFicha)}
              mudar={(m: MudancaNaFicha) => mudar(comFicha.i, m)}
              tirar={() => {
                setFicha(null);
                tirar(comFicha.i, filmeDaFicha.titulo);
              }}
            />
          }
        />
      )}
      {pronta ? (
        fileira("cima", f.cima, {
          onDragOver: (e) => {
            if (arrastando !== null) {
              e.preventDefault();
              e.dataTransfer.dropEffect = "move";
            }
          },
          onDrop: (e) => {
            e.preventDefault();
            if (arrastando !== null) subir(arrastando);
          },
        })
      ) : p.estado === "esperando" && preparando ? (
        esperando("Preparando esta página")
      ) : p.estado === "esperando" ? (
        <div className="pagina-erro">
          <span>
            Esta página não chegou ao servidor (a aba fechou no meio da subida).
            Solte o mesmo PDF de novo na lista de prévias: só sobe o que falta.
          </span>
        </div>
      ) : p.estado === "erro" ? (
        <div className="pagina-erro">
          {/* o motivo vem do servidor numa frase em pt-BR (V8) */}
          <span>{p.erro || "A leitura desta página deu erro."}</span>
          <button className="botao" onClick={reler} disabled={!!soVeAPrevia()} title={soVeAPrevia()}>
            Ler de novo
          </button>
          {relerTodas && (
            <button className="botao reler-todas" onClick={relerTodas.ler} disabled={!!soVeAPrevia()} title={soVeAPrevia()}>
              Ler de novo as {relerTodas.n} com erro
            </button>
          )}
        </div>
      ) : (
        esperando("Lendo esta página")
      )}
      <div className="folha-previa">
        <div className="folha-dentro" ref={dentro}>
          {p.estado !== "esperando" ? (
            <img
              src={imagemDaPagina(previaId, p.numero)}
              alt={`Página ${p.util} da prévia`}
              onLoad={() => setImagemPronta(true)}
            />
          ) : (
            <div className="folha-vazia" />
          )}
          {lendo(p) && <div className="lendo-pagina" />}
          {pronta &&
            p.tamanho &&
            p.posteres.map(({ caixa: c }, i) => {
              const dele = filmeDoPoster(i);
              const pede = !!dele && !!anotacao(dele);
              return (
                <span
                  key={i}
                  className={`caixa-poster${pede ? " pede" : ""}${destaque === i ? " destaque" : ""}`}
                  style={{
                    left: `${(c.x / p.tamanho!.width) * 100}%`,
                    top: `${(c.y / p.tamanho!.height) * 100}%`,
                    width: `${(c.width / p.tamanho!.width) * 100}%`,
                    height: `${(c.height / p.tamanho!.height) * 100}%`,
                  }}
                  onMouseEnter={() => destacar(i)}
                  onMouseLeave={() => destacar(null)}
                >
                  {dele?.envio?.estado === "enviado" && (
                    <span className="visto" role="img" aria-label="Card criado" />
                  )}
                  <i>{i + 1}</i>
                </span>
              );
            })}
          {faixas &&
            (["cima", "baixo"] as const).map((g) => (
              <span key={g} className="veu-da-fileira" data-fileira={g} style={{ top: `${faixas[g].topo * 100}%`, height: `${(faixas[g].pe - faixas[g].topo) * 100}%` }} />
            ))}
        </div>
      </div>
      {pronta && fileira("baixo", f.baixo)}
    </div>
  );
}

/** O aviso do mesmo PDF subido de novo (V11): a prévia abre a que já existe. */
export const PREVIA_QUE_JA_ESTAVA = "Esta prévia já estava aqui: abri a que já existe.";

/** Quem não tem a permissão "Revisar e enviar filmes" vê a prévia, mas não corrige nem envia (V23): o motivo, ou
    undefined para quem pode. */
export const soVeAPrevia = () => (pode("filmes") ? undefined : "Sem a permissão “Revisar e enviar filmes”, você só vê a prévia");

/** O ano do filme no card: o que a conferência achou ou o lido. */
const anoDoCard = (f: FilmeLido) => f.conferencia?.ano ?? f.ano;

/** O título do card, fixo: "SHREK (2001)", na regra do resto do app (`tituloComAno`). Corrige-se na ficha, que o
    clique no card (ou no lápis) abre. O ano fica num elemento à parte: quando o título com o ano não cabe nas linhas do
    card (`anoDesce`), o ano sai do título e aparece na linha da data (`AnoNaLinha`, pelo CSS). */
export function Titulo({ filme, anoDesce }: { filme: FilmeLido; anoDesce?: boolean }) {
  const caixa = useRef<HTMLSpanElement>(null);
  const [cortado, setCortado] = useState(false);
  useLayoutEffect(() => {
    const el = caixa.current;
    if (!anoDesce || !el) return;
    // o ano continua no título (escondido quando corta): a conta não muda com a troca, e não pisca
    const medir = () => setCortado(el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1);
    medir();
    const o = new ResizeObserver(medir);
    o.observe(el);
    return () => o.disconnect();
  }, [anoDesce, filme.titulo, filme.ano, filme.conferencia?.ano]);
  const ano = anoDoCard(filme);
  return (
    <span className={`cf-titulo${cortado ? " cortado" : ""}`} ref={caixa}>
      <span className="cf-grifo">{filme.titulo || <Duvida semente={filme.data + filme.sessao} rotulo="Sem título" />}</span>
      {ano ? <> <span className="cf-ano">({ano})</span></> : null}
    </span>
  );
}

/** O ano na linha da data: só aparece quando o título do card foi cortado. */
const AnoNaLinha = ({ filme }: { filme: FilmeLido }) => {
  const ano = anoDoCard(filme);
  return ano ? <span className="cf-ano">({ano})</span> : null;
};

/** A marca do card, uma só: ✓ pronto, ! pede atenção (abre o balão) ou a bolinha do card que já existe (com o link). */
function MarcaDoFilme({
  filme,
  aberto,
  alternar,
}: {
  filme: FilmeLido;
  aberto: boolean;
  alternar: () => void;
}) {
  const c = filme.conferencia;
  if (!c) return null;
  if (filme.envio?.estado === "enviando")
    return <span className="ficha-marca lendo" aria-label="Criando o card" />;
  if (filme.envio?.estado === "erro" && c.marca === "ok")
    return (
      <button
        className="ficha-marca erro"
        onClick={alternar}
        aria-expanded={aberto}
        aria-label="O card não foi criado"
        title={filme.envio.erro}
      >
        <Icone nome="atencao" tam={12} traco={3} />
      </button>
    );
  if (c.marca === "trello" && c.semCard) return marcaSemCard();
  // o que já tem card: a bolinha vazada do card, sem o logo; com o link, o clique abre o card
  if (c.marca === "trello")
    return c.link ? (
      <a className="ficha-marca ok" href={c.link} target="_blank" rel="noreferrer" title="Abrir o card" aria-label="Abrir o card">
        <BolinhaDeEstado estado="card" tam="ficha" />
      </a>
    ) : (
      <span className="ficha-marca ok" role="img" aria-label="Já tem card">
        <BolinhaDeEstado estado="card" tam="ficha" />
      </span>
    );
  if (c.marca === "repetido")
    return (
      <span className="ficha-marca ok" role="img" aria-label="Repetido">
        <BolinhaDeEstado estado="entrada" tam="ficha" />
      </span>
    );
  if (c.marca === "atencao")
    return (
      <button
        className="ficha-marca revisar"
        onClick={alternar}
        aria-expanded={aberto}
        aria-label={
          c.pergunta === "qual-filme"
            ? "Qual filme?"
            : c.pergunta === "sem-titulo"
              ? "Sem título"
              : c.pergunta === "sem-data"
                ? "Sem data"
                : c.pergunta === "sessao"
                ? "Qual sessão?"
                : c.pergunta === "nao-achado"
                  ? "A leitura nova não achou"
                  : "Ano diferente"
        }
      >
        <Icone nome="atencao" tam={12} traco={3} />
      </button>
    );
  return (
    <span className="ficha-marca ok" role="img" aria-label="Pronto">
      <BolinhaDeEstado estado="ok" tam="ficha" />
    </span>
  );
}

/** O balão do !: "qual filme?" (os candidatos lado a lado e "outro filme (novo)"), "ano diferente" (os dois anos),
    "qual sessão?" (o filme que subiu da Sessão da Tarde ou cuja sessão a leitura não reconheceu: a sessão da coluna
    dele primeiro, depois as outras da página)
    ou "não achado" (a leitura nova não achou o filme corrigido ou enviado: ele fica ou sai).
    As teclas 1, 2, 3… escolhem; Esc fecha. A escolha grava na hora. */
function Balao({
  filme,
  fechar,
  mudar,
}: {
  filme: FilmeLido;
  fechar: () => void;
  mudar: (m: MudancaNoFilme) => Promise<void>;
}) {
  const c = filme.conferencia!;
  // o motivo do erro no envio (o filme vai de novo no próximo Enviar) ou o título que falta: nada para escolher
  const nota =
    filme.envio?.estado === "erro" && !c.pergunta
      ? { titulo: "não foi", texto: CARD_NAO_CRIADO, detalhe: filme.envio.erro }
      : c.pergunta === "sem-titulo"
        ? { titulo: "sem título", texto: "clique no título para escrever" }
        : c.pergunta === "sem-data"
          ? { titulo: "sem data", texto: EXPLICA_SEM_DATA }
          : null;
  // as mesmas opções do card do celular; o pôster é o do filme do banco ("" no "outro filme (novo)")
  const opcoes = opcoesDaPergunta(filme).map((o) => ({
    ...o,
    poster: o.poster === undefined ? undefined : o.poster ? posterDoFilme(o.poster) : "",
  }));
  const escolher = useRef<(k: number) => void>(() => {});
  const soVe = soVeAPrevia();
  escolher.current = (k) => {
    const m = soVe ? undefined : opcoes[k]?.m;
    // o que sai da página leva o balão junto (a posição dele passa a ser de outro filme)
    if (m) void mudar(m).then(() => void ("sai" in m && fechar()));
  };
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement;
      if (alvo?.tagName === "INPUT" || alvo?.isContentEditable) return;
      if (e.key === "Escape") return fechar();
      const k = Number(e.key);
      if (Number.isInteger(k) && k >= 1 && k <= 9) {
        e.preventDefault();
        escolher.current(k - 1);
      }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [fechar]);
  if (nota)
    return (
      <div className="balao-filme nota" role="dialog">
        <b>{nota.titulo}</b>
        <p title={"detalhe" in nota ? nota.detalhe : undefined}>{nota.texto}</p>
      </div>
    );
  return (
    <div className={`balao-filme ${c.pergunta}`} role="dialog">
      <b>
        {c.pergunta === "qual-filme"
          ? "qual filme?"
          : c.pergunta === "sessao"
            ? "qual sessão?"
            : c.pergunta === "nao-achado"
              ? "não achado"
              : "ano diferente"}
      </b>
      {c.pergunta === "nao-achado" && (
        <p>{explicaONaoAchado(filme)}</p>
      )}
      <div className="balao-opcoes">
        {opcoes.map((o, k) => (
          <button key={k} onClick={() => escolher.current(k)} disabled={!!soVe} title={soVe}>
            <i>{k + 1}</i>
            {o.poster !== undefined &&
              (o.poster ? (
                <img
                  src={o.poster}
                  alt=""
                  onError={(e) => e.currentTarget.classList.add("sem")}
                />
              ) : (
                <span className="sem" />
              ))}
            <span>{o.rotulo}</span>
            {o.ano !== undefined && <small>{o.ano ?? "—"}</small>}
            {o.nota && <small>({o.nota})</small>}
          </button>
        ))}
      </div>
    </div>
  );
}
