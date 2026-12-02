import { useCallback, useEffect, useState } from 'react';
import { lerWebhooksDoTeams, salvarWebhookDoTeams, testarWebhookDoTeams, type WebhookDoTeams } from '../dados/armazenamento';
import { BuscaDaTela, useBuscaDaTela } from './BuscaDaTela';
import { BolinhaDeEstado, NadaNaBusca } from './pecas';
import { CabecaDaPagina, TopoDaSecao, casaComABusca, plural, quandoFoi } from './pecasDaConfiguracao';
import type { ResumoDaPagina } from './ColunaDaConfiguracao';
import './configuracao.css';
import './cartaoDoTeamsDaConfiguracao.css';

/* A página Teams da Configuração (#388, ADR 0007): o endereço do fluxo do Teams de cada cartão (a pauta, os filmes e o
   plantão). O endereço é quase um segredo: a tela nunca o recebe de volta (só se há um salvo, quem salvou e quando),
   e o campo de colar é mascarado, como o da senha da rede local. Cada cartão muda quem tem a permissão dele (o da
   pauta, quem monta a pauta; o do plantão, a escala da arte; o dos filmes, o administrador); vale na hora, sem a barra
   de salvar. "Enviar um teste" posta um cartão de prova no canal e diz se chegou. No celular, só consulta. */

const AJUDA =
  'O endereço do fluxo do Teams (Power Automate) de cada cartão que o PROMeiro manda ao canal. Fica guardado no PROMeiro, nunca aparece inteiro na tela nem no log. Cole o endereço e salve; "Enviar um teste" posta um cartão de prova no canal. Quem muda cada um é quem tem a permissão daquele cartão; o administrador muda todos. A antiga TEAMS_PAUTA_URL do Portainer veio para o cartão da pauta e já pode sair de lá.';

/** O que cada cartão leva, numa linha. */
const O_QUE_LEVA: Record<WebhookDoTeams['cartao'], string> = {
  pauta: 'a pauta publicada, nos horários da Edição',
  filmes: 'o aviso da prévia de filmes',
  plantao: 'o plantão da arte, na véspera',
};

/** Os cartões do Teams da página: lidos uma vez; mudar e testar devolvem a lista de novo. */
export function useWebhooksDoTeams(ativo: boolean) {
  const [cartoes, setCartoes] = useState<WebhookDoTeams[] | null>(null);
  const [falha, setFalha] = useState('');
  const carregar = useCallback(() => {
    if (!ativo) return;
    setFalha('');
    lerWebhooksDoTeams().then(setCartoes, (e: Error) => setFalha(e.message || String(e)));
  }, [ativo]);
  useEffect(carregar, [carregar]);
  return { cartoes, setCartoes, falha, carregar };
}
export type EstadoDoTeams = ReturnType<typeof useWebhooksDoTeams>;

/** A linha de resumo da página: quantos cartões têm endereço. Não pede atenção na coluna (a Edição já avisa do da pauta). */
export function resumoDoTeams(t: EstadoDoTeams): ResumoDaPagina {
  if (t.falha) return { n: 0, cor: 'falta', destaque: 'não consegui ler os cartões', partes: [] };
  if (!t.cartoes) return { n: 0, cor: 'ok', destaque: '', partes: ['lendo…'] };
  const com = t.cartoes.filter((c) => c.salvo).length;
  return { n: 0, cor: 'ok', destaque: '', partes: [`${com} de ${plural(t.cartoes.length, 'cartão', 'cartões')} com endereço`] };
}

type Teste = { estado: 'enviando' } | { estado: 'chegou' } | { estado: 'falhou'; erro: string };

/** Um cartão: o estado (a bolinha e quem salvou), o endereço mascarado e as ações; colar abre o campo no lugar. */
function LinhaDoCartao({ c, celular, mudou, avisar }: { c: WebhookDoTeams; celular: boolean; mudou: (l: WebhookDoTeams[]) => void; avisar: (t: string) => void }) {
  const [aberto, setAberto] = useState(false);
  const [novo, setNovo] = useState('');
  const [falha, setFalha] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [teste, setTeste] = useState<Teste | null>(null);
  const pode = c.podeMudar && !celular;
  const gravar = async (endereco: string) => {
    setOcupado(true);
    setFalha('');
    setTeste(null);
    try {
      mudou(await salvarWebhookDoTeams(c.cartao, endereco));
      setAberto(false);
      setNovo('');
      avisar(endereco ? `Endereço do ${c.nome.toLowerCase()} salvo.` : `O ${c.nome.toLowerCase()} ficou sem endereço: nada vai ao Teams por ele.`);
    } catch (e) {
      setFalha(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  };
  const testar = async () => {
    setTeste({ estado: 'enviando' });
    try {
      const r = await testarWebhookDoTeams(c.cartao);
      setTeste(r.ok ? { estado: 'chegou' } : { estado: 'falhou', erro: r.erro ?? 'o Teams não respondeu' });
    } catch (e) {
      setTeste({ estado: 'falhou', erro: e instanceof Error ? e.message : String(e) });
    }
  };
  return (
    <li className="cfg-teams-w" data-cartao={c.cartao} data-salvo={c.salvo ? 'sim' : 'nao'}>
      <div className="cfg-teams-w-linha">
        <BolinhaDeEstado estado={c.salvo ? 'ok' : 'entrada'} tam="ficha" />
        <span className="cfg-teams-w-t">
          <strong>{c.nome}</strong>
          <span>{O_QUE_LEVA[c.cartao]}</span>
        </span>
        <span className="cfg-teams-w-endereco" aria-label={c.salvo ? 'Endereço salvo, escondido' : 'Sem endereço'}>
          {c.salvo ? '•••••••••••••' : 'sem endereço'}
        </span>
        {pode && !aberto && (
          <span className="cfg-teams-w-acoes">
            {c.salvo && (
              <button type="button" className="botao" disabled={teste?.estado === 'enviando'} onClick={() => void testar()}>
                {teste?.estado === 'enviando' ? 'Enviando…' : 'Enviar um teste'}
              </button>
            )}
            <button type="button" className={c.salvo ? 'botao-texto' : 'botao'} onClick={() => (setAberto(true), setFalha(''), setTeste(null))}>
              {c.salvo ? 'Trocar' : 'Colar o endereço'}
            </button>
            {c.salvo && (
              <button type="button" className="botao-texto" disabled={ocupado} onClick={() => void gravar('')}>
                Tirar
              </button>
            )}
          </span>
        )}
      </div>
      {c.salvo && c.quem && c.em && <p className="cfg-teams-w-quem">salvo por {c.quem}, {quandoFoi(c.em)}</p>}
      {pode && aberto && (
        <form
          className="cfg-senha-form cfg-teams-w-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (novo.trim()) void gravar(novo);
          }}
        >
          <label>
            <span>O endereço do fluxo do Teams</span>
            <input type="password" value={novo} onChange={(e) => setNovo(e.target.value)} autoComplete="off" spellCheck={false} placeholder="https://…" autoFocus aria-describedby={`cfg-teams-dica-${c.cartao}`} />
          </label>
          <p id={`cfg-teams-dica-${c.cartao}`} className="cfg-senha-dica">
            Copie do fluxo do Power Automate (o gatilho "quando um pedido HTTP é recebido"). {c.salvo ? 'O novo toma o lugar do salvo.' : ''}
          </p>
          <div className="cfg-senha-acoes">
            <button className="botao primario" disabled={!novo.trim() || ocupado}>
              {ocupado ? 'Guardando…' : 'Salvar'}
            </button>
            <button type="button" className="botao-texto" onClick={() => (setAberto(false), setNovo(''), setFalha(''))}>
              Cancelar
            </button>
          </div>
        </form>
      )}
      {falha && <p className="cfg-falha">{falha}</p>}
      {teste && teste.estado !== 'enviando' && (
        <p className={`cfg-teams-estado cfg-teams-w-teste ${teste.estado === 'falhou' ? 'falta' : ''}`} role="status">
          <BolinhaDeEstado estado={teste.estado === 'chegou' ? 'ok' : 'falta'} tam="ficha" />
          {teste.estado === 'chegou' ? 'O Teams recebeu o cartão de prova: confira no canal.' : `O teste não foi: ${teste.erro}.`}
        </p>
      )}
    </li>
  );
}

/** A página Teams (#388): a seção "Teams", com um cartão por linha. A busca da lupa acha o cartão pelo nome. */
export function PaginaDoTeams({ t, resumo, celular, avisar }: { t: EstadoDoTeams; resumo: ResumoDaPagina; celular: boolean; avisar: (texto: string) => void }) {
  const [busca, setBusca] = useBuscaDaTela();
  const vistos = (t.cartoes ?? []).filter((c) => casaComABusca(busca, c.nome, O_QUE_LEVA[c.cartao], 'teams'));
  return (
    <>
      <CabecaDaPagina titulo="Teams" quem="quem tem a pauta ou a escala da arte" resumo={resumo} celular={celular} />
      <BuscaDaTela valor={busca} mudar={setBusca} ativa dica="Buscar cartão" rotulo="Buscar no Teams" />
      {t.falha ? (
        <p className="cfg-falha" role="alert">
          {t.falha}{' '}
          <button className="botao-texto" onClick={t.carregar}>
            Tentar de novo
          </button>
        </p>
      ) : !t.cartoes ? (
        <p className="cfg-lendo">Lendo…</p>
      ) : (
        <div className="cfg-grade">
          {vistos.length > 0 && (
            <section className="cfg-secao" aria-labelledby="cfg-teams-webhooks" data-secao="teams-webhooks">
              <TopoDaSecao id="cfg-teams-webhooks" titulo="Teams" ajuda={AJUDA} cor="ok" resumo={resumo.partes.join(' · ')} verTudo={null} alternarVerTudo={() => {}} />
              <div className="cfg-secao-corpo">
                <ul className="cfg-teams" aria-label="Cartões do Teams">
                  {vistos.map((c) => (
                    <LinhaDoCartao key={c.cartao} c={c} celular={celular} mudou={t.setCartoes} avisar={avisar} />
                  ))}
                </ul>
              </div>
            </section>
          )}
          {busca && !vistos.length && <NadaNaBusca termo={busca} onde="no Teams" />}
        </div>
      )}
    </>
  );
}
