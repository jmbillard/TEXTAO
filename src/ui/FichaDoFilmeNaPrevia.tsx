import { useEffect, useRef, useState } from 'react';
import { CampoDoCadastro } from './AgendaDeFilmes';
import { EscolhaNoBalao } from './BalaoDeEscolha';
import { Icone } from './icones';
import { Interruptor } from './pecas';
import { faltaNaFicha, fichaVazia, type CamposDaFicha } from '../filmes/ficha';
import { EXPLICA_SEM_DATA, campoDaPergunta, explicaONaoAchado, opcoesDaPergunta } from '../filmes/perguntas';
import { CARD_NAO_CRIADO } from '../filmes/criacaoDosCards';
import { posterDoFilme, type FilmeLido, type MudancaNoFilme } from '../dados/armazenamento';
import './fichaDoFilmeNaPrevia.css';

/** Uma correção da ficha: um campo por vez, gravado ao sair do campo (ou na escolha). */
export type MudancaNaFicha = { titulo: string } | { sessao: string } | { data: string } | { ano: number } | { inedito: boolean };

/** O filme tem pergunta (ou o erro ao criar o card) para a ficha mostrar no topo. */
export const temPergunta = (f?: FilmeLido) => !!f?.conferencia?.pergunta || f?.envio?.estado === 'erro';

/**
 * A pergunta do filme no topo da ficha (antes era o balão do card). A que tem campo na ficha é respondida no próprio
 * campo, em destaque (`campoDaPergunta`: "qual sessão?" na Sessão, o sem título no Título, o sem data na Data, "ano
 * diferente" no Ano), e aqui fica só o aviso. A que não tem campo traz as opções no topo: "qual filme?" (os candidatos
 * lado a lado e "outro filme (novo)") e "não achado" (ele fica ou sai); o erro ao criar o card é só o aviso. As teclas
 * 1, 2, 3… escolhem a opção, onde houver lista (também a da Sessão aberta). A escolha grava na hora (`responder`); `soVe`
 * (o motivo) desliga as opções.
 */
export function PerguntaDoFilme({ filme, responder, soVe }: { filme: FilmeLido; responder: (m: MudancaNoFilme) => Promise<void>; soVe?: string }) {
  const c = filme.conferencia;
  const campo = campoDaPergunta(filme);
  const nota =
    filme.envio?.estado === 'erro' && !c?.pergunta
      ? { titulo: 'card não criado', texto: CARD_NAO_CRIADO, detalhe: filme.envio.erro }
      : c?.pergunta === 'sem-titulo'
        ? { titulo: 'sem título', texto: 'escreva o título no campo em destaque' }
        : c?.pergunta === 'sem-data'
          ? { titulo: 'sem data', texto: EXPLICA_SEM_DATA }
          : c?.pergunta === 'sessao'
            ? { titulo: 'qual sessão?', texto: 'escolha a sessão no campo em destaque' }
            : c?.pergunta === 'ano-diferente'
              ? { titulo: 'ano diferente', texto: 'escolha o ano no campo em destaque' }
              : null;
  // o pôster é o do filme do banco ("" no "outro filme (novo)")
  const opcoes = opcoesDaPergunta(filme).map((o) => ({ ...o, poster: o.poster === undefined ? undefined : o.poster ? posterDoFilme(o.poster) : '' }));
  const escolher = useRef<(k: number) => void>(() => {});
  escolher.current = (k) => {
    const m = soVe ? undefined : opcoes[k]?.m;
    if (m) void responder(m);
  };
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement;
      if (alvo?.tagName === 'INPUT' || alvo?.isContentEditable) return;
      const k = Number(e.key);
      if (Number.isInteger(k) && k >= 1 && k <= 9) {
        e.preventDefault();
        escolher.current(k - 1);
      }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, []);
  if (nota)
    return (
      <div className="pergunta-do-filme nota" role="group" aria-label={nota.titulo}>
        <b>{nota.titulo}</b>
        <p title={nota.detalhe}>{nota.texto}</p>
      </div>
    );
  if (!c?.pergunta || campo) return null;
  return (
    <div className={`pergunta-do-filme ${c.pergunta}`} role="group" aria-label="A pergunta do filme">
      <b>{c.pergunta === 'qual-filme' ? 'qual filme?' : 'não achado'}</b>
      {c.pergunta === 'nao-achado' && <p>{explicaONaoAchado(filme)}</p>}
      <div className="balao-opcoes">
        {opcoes.map((o, k) => (
          <button key={k} type="button" onClick={() => escolher.current(k)} disabled={!!soVe} title={soVe}>
            <i>{k + 1}</i>
            {o.poster !== undefined && (o.poster ? <img src={o.poster} alt="" onError={(e) => e.currentTarget.classList.add('sem')} /> : <span className="sem" />)}
            <span>{o.rotulo}</span>
            {o.ano !== undefined && <small>{o.ano ?? '—'}</small>}
            {o.nota && <small>({o.nota})</small>}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * A ficha do filme na prévia (V3/V4): o título, a sessão, a data, o ano e o inédito, os campos que vão para o card.
 * O filme lido grava cada campo ao sair dele (`mudar`), e o pé tem o "Tirar da página". Sem `filme`, é o filme novo
 * que a leitura não achou: os campos ficam na ficha até o "Pôr na página" (`por`), que pede o título, a sessão e a
 * data. Vai dentro do `BalaoDeEscolha` (`semLista`, o `antes`), preso ao cartão ou ao "Acrescentar filme". Com `pergunta`,
 * o filme que pede resposta (a pergunta, o sem título, o sem data, o erro ao criar) traz a `PerguntaDoFilme` no topo.
 */
export function FichaDoFilmeNaPrevia({
  filme,
  sessoes,
  mudar,
  tirar,
  por,
  inicial,
  dataDoPdf,
  pergunta,
}: {
  filme?: CamposDaFicha;
  /** o filme lido com pergunta: o campo que a responde em destaque e a `PerguntaDoFilme` no topo, com o jeito de responder; com `soDestaque` (o celular, que tem as opções no card), só o campo em destaque */
  pergunta?: { filme: FilmeLido; responder: (m: MudancaNoFilme) => Promise<void>; soVe?: string; soDestaque?: boolean };
  /** o filme novo já com o que se sabe dele (a sessão e a data da coluna do pôster sem filme) */
  inicial?: Partial<CamposDaFicha>;
  /** as sessões para escolher (as da página, `sessoesDaFicha`) */
  sessoes: string[];
  mudar?: (m: MudancaNaFicha) => Promise<void>;
  tirar?: () => void;
  por?: (c: CamposDaFicha) => Promise<void>;
  /** a data lida do PDF (`dataDoPdf`): a data apagada volta a ela ao sair do campo; o filme novo volta à da coluna */
  dataDoPdf?: string;
}) {
  const [rascunho, setRascunho] = useState<CamposDaFicha>(() => ({ ...fichaVazia(), ...inicial }));
  const [pondo, setPondo] = useState(false);
  const novo = !filme;
  const c = filme ?? rascunho;
  const guardar = async (m: MudancaNaFicha) => {
    if (!novo) return mudar?.(m);
    setRascunho((r) => ({ ...r, ...m }));
  };
  const pede = pergunta && !novo ? campoDaPergunta(pergunta.filme) : null;
  // "qual sessão?": a Sessão abre com as sessões da pergunta (a da coluna dele primeiro); no celular, só destacada
  const daPergunta = pede === 'sessao' ? opcoesDaPergunta(pergunta!.filme) : [];
  const falta = novo ? faltaNaFicha(rascunho) : [];
  const opcoes = daPergunta.length
    ? daPergunta.map((o, k) => ({ id: String(o.m && 'sessao' in o.m ? o.m.sessao : o.rotulo), nome: o.rotulo, nota: pergunta?.soDestaque ? o.nota : `tecla ${k + 1}` }))
    : (c.sessao && !sessoes.includes(c.sessao) ? [c.sessao, ...sessoes] : sessoes).map((s) => ({ id: s, nome: s }));
  return (
    <div className="ficha-da-previa">
      {pergunta && !pergunta.soDestaque && temPergunta(pergunta.filme) && <PerguntaDoFilme {...pergunta} />}
      <CampoDoCadastro rotulo="Título" valor={c.titulo} placeholder="O título como vai no card" guardar={(titulo) => (titulo ? guardar({ titulo }) : Promise.resolve())} destaque={pede === 'titulo'} semFoco={pergunta?.soDestaque} />
      <div className="ficha-da-previa-linha">
        <div className="ficha-filme-campo">
          <span>Sessão</span>
          <EscolhaNoBalao rotulo="Sessão" titulo="Sessão" vazio="Escolha…" valor={daPergunta.length ? '' : c.sessao} opcoes={opcoes} escolher={(sessao) => void guardar({ sessao })} largura={240} abrir={pede === 'sessao' && !pergunta?.soDestaque} dados={pede === 'sessao' ? { 'data-atencao': '' } : undefined} dentro=".ficha-da-previa" alvoDeToque />
        </div>
        <CampoDoCadastro
          rotulo="Data"
          valor={c.data.slice(0, 5)}
          placeholder="DD/MM"
          seVazio={(dataDoPdf ?? inicial?.data)?.slice(0, 5)}
          destaque={pede === 'data'} semFoco={pergunta?.soDestaque}
          guardar={(data) => (data ? guardar({ data }) : Promise.resolve())}
        />
        <CampoDoCadastro rotulo="Ano" numero valor={c.ano ? String(c.ano) : ''} placeholder="AAAA" guardar={(t) => (Number(t) ? guardar({ ano: Number(t) }) : Promise.resolve())} destaque={pede === 'ano'} semFoco={pergunta?.soDestaque} />
      </div>
      <Interruptor ligado={c.inedito} mudar={(inedito) => void guardar({ inedito })} descricao="vai no nome do card e na prioridade">
        Inédito
      </Interruptor>
      <div className="ficha-da-previa-pe">
        {novo ? (
          <button
            type="button"
            className="botao primario"
            disabled={falta.length > 0 || pondo}
            title={falta.length ? `Falta: ${falta.join(', ')}` : undefined}
            onClick={async () => {
              setPondo(true);
              try {
                await por?.(rascunho);
              } finally {
                setPondo(false);
              }
            }}
          >
            {pondo ? 'Pondo…' : 'Pôr na página'}
          </button>
        ) : (
          tirar && (
            <button type="button" className="botao-texto ficha-da-previa-tirar" onClick={tirar}>
              <Icone nome="lixo" tam={14} /> Tirar da página
            </button>
          )
        )}
      </div>
    </div>
  );
}
