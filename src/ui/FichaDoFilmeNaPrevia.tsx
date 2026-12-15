import { useState } from 'react';
import { CampoDoCadastro } from './AgendaDeFilmes';
import { EscolhaNoBalao } from './BalaoDeEscolha';
import { Icone } from './icones';
import { Interruptor } from './pecas';
import { faltaNaFicha, fichaVazia, type CamposDaFicha } from '../filmes/ficha';
import './fichaDoFilmeNaPrevia.css';

/** Uma correção da ficha: um campo por vez, gravado ao sair do campo (ou na escolha). */
export type MudancaNaFicha = { titulo: string } | { sessao: string } | { data: string } | { ano: number } | { inedito: boolean };

/**
 * A ficha do filme na prévia (V3/V4): o título, a sessão, a data, o ano e o inédito, os campos que vão para o card.
 * O filme lido grava cada campo ao sair dele (`mudar`), e o pé tem o "Tirar da página". Sem `filme`, é o filme novo
 * que a leitura não achou: os campos ficam na ficha até o "Pôr na página" (`por`), que pede o título, a sessão e a
 * data. Vai dentro do `BalaoDeEscolha` (`semLista`, o `antes`), preso ao cartão ou ao "Acrescentar filme".
 */
export function FichaDoFilmeNaPrevia({
  filme,
  sessoes,
  mudar,
  tirar,
  por,
  inicial,
  dataDoPdf,
}: {
  filme?: CamposDaFicha;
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
  const falta = novo ? faltaNaFicha(rascunho) : [];
  const opcoes = (c.sessao && !sessoes.includes(c.sessao) ? [c.sessao, ...sessoes] : sessoes).map((s) => ({ id: s, nome: s }));
  return (
    <div className="ficha-da-previa">
      <CampoDoCadastro rotulo="Título" valor={c.titulo} placeholder="O título como vai no card" guardar={(titulo) => (titulo ? guardar({ titulo }) : Promise.resolve())} />
      <div className="ficha-da-previa-linha">
        <div className="ficha-filme-campo">
          <span>Sessão</span>
          <EscolhaNoBalao rotulo="Sessão" titulo="Sessão" vazio="Escolha…" valor={c.sessao} opcoes={opcoes} escolher={(sessao) => void guardar({ sessao })} largura={240} />
        </div>
        <CampoDoCadastro
          rotulo="Data"
          valor={c.data.slice(0, 5)}
          placeholder="DD/MM"
          seVazio={(dataDoPdf ?? inicial?.data)?.slice(0, 5)}
          guardar={(data) => (data ? guardar({ data }) : Promise.resolve())}
        />
        <CampoDoCadastro rotulo="Ano" numero valor={c.ano ? String(c.ano) : ''} placeholder="AAAA" guardar={(t) => (Number(t) ? guardar({ ano: Number(t) }) : Promise.resolve())} />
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
