import { useCallback, useEffect, useRef, useState } from 'react';
import { Riscado } from './Riscado';
import { lerHistoricoDaConfiguracao, voltarNoHistorico, type EntradaDoHistorico } from '../dados/armazenamento';
import { Icone } from './icones';
import { NadaNaBusca } from './pecas';
import { useDeslize } from './movimentoDasProducoes';
import { BuscaDaTela, useBuscaDaTela } from './BuscaDaTela';
import { CabecaDaPagina, casaComABusca, plural } from './pecasDaConfiguracao';
import type { ResumoDaPagina } from './ColunaDaConfiguracao';

/* O Histórico da Configuração (#78), uma página do Sistema (#330: dentro da Configuração, com o topo do app e a coluna
   marcando o Sistema): quem mudou o quê e quando, o antigo → o novo com os nomes do Trello (o servidor descreve cada
   gravação, de qualquer seção). "Voltar" aplica na hora os valores de antes daquela mudança, depois da mesma
   conferência da seção; o que não passa fica travado e diz o porquê. No celular, só consulta. A lupa do topo busca
   por quem, o quê e os valores. */

interface Props {
  celular: boolean;
  avisar: (texto: string) => void;
}

/** A linha de resumo do Histórico: quantas mudanças e quantas travadas. */
export function resumoDoHistorico(entradas: EntradaDoHistorico[] | null, falha = ''): ResumoDaPagina {
  if (falha) return { n: 0, cor: 'falta', destaque: 'não consegui ler o histórico', partes: [] };
  if (!entradas) return { n: 0, cor: 'ok', destaque: '', partes: ['lendo…'] };
  const travadas = entradas.filter((e) => !e.voltar.pode && !e.voltar.jaVale).length;
  return { n: 0, cor: 'ok', destaque: '', partes: [entradas.length ? plural(entradas.length, 'mudança', 'mudanças') : 'nada mudou ainda', travadas ? `${plural(travadas, 'travada', 'travadas')} para voltar` : ''].filter(Boolean) };
}

const doisDigitos = (n: number) => String(n).padStart(2, '0');
/** "hoje, 10:12", "ontem, 16:05", "21/11, 09:30" (de outro ano, "21/11/2025, 09:30"). */
export function quandoFoi(em: string, agora = new Date()): string {
  const d = new Date(em);
  if (Number.isNaN(d.getTime())) return '';
  const hora = `${doisDigitos(d.getHours())}:${doisDigitos(d.getMinutes())}`;
  const dia = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const dias = Math.round((dia(agora) - dia(d)) / 86_400_000);
  if (dias === 0) return `hoje, ${hora}`;
  if (dias === 1) return `ontem, ${hora}`;
  const data = `${doisDigitos(d.getDate())}/${doisDigitos(d.getMonth() + 1)}${d.getFullYear() === agora.getFullYear() ? '' : `/${d.getFullYear()}`}`;
  return `${data}, ${hora}`;
}

export function PaginaDoHistorico({ celular, avisar }: Props) {
  const [busca, setBusca] = useBuscaDaTela();
  const [entradas, setEntradas] = useState<EntradaDoHistorico[] | null>(null);
  const [falha, setFalha] = useState('');
  const [voltando, setVoltando] = useState<number | null>(null);
  const carregar = useCallback(() => {
    setFalha('');
    lerHistoricoDaConfiguracao()
      .then(setEntradas)
      .catch((e) => setFalha(e instanceof Error ? e.message : String(e)));
  }, []);
  useEffect(carregar, [carregar]);

  const voltarA = async (e: EntradaDoHistorico) => {
    setVoltando(e.id);
    try {
      setEntradas(await voltarNoHistorico(e.id));
      avisar('Voltou. Já vale.');
    } catch (erro) {
      avisar(erro instanceof Error ? erro.message : String(erro));
      carregar();
    } finally {
      setVoltando(null);
    }
  };
  // a entrada nova (o "voltar") chega no alto e as outras deslizam para baixo, abrindo o espaço (#261)
  const corpo = useRef<HTMLTableSectionElement>(null);
  useDeslize(corpo, 'tr[data-id]', 'data-id', (entradas ?? []).map((e) => e.id).join(','));
  const porId = new Map((entradas ?? []).map((e) => [e.id, e]));
  const travadas = (entradas ?? []).some((e) => !e.voltar.pode && !e.voltar.jaVale);
  const ve = (e: EntradaDoHistorico) => casaComABusca(busca, e.quem, quandoFoi(e.em), ...e.linhas.flatMap((l) => [l.oque, l.antes, l.depois]));
  const vistas = (entradas ?? []).filter(ve);

  return (
    <div className="cfg-historico-pagina">
      <CabecaDaPagina titulo="Histórico" quem="só o admin" resumo={resumoDoHistorico(entradas, falha)} celular={celular} />
      <BuscaDaTela valor={busca} mudar={setBusca} ativa dica="Buscar por quem, o quê ou o valor" rotulo="Buscar no Histórico" />
      {falha ? (
        <p className="cfg-falha" role="alert">
          {falha} <button className="botao-texto" onClick={carregar}>Tentar de novo</button>
        </p>
      ) : !entradas ? (
        <p className="cfg-lendo">Lendo o histórico…</p>
      ) : !entradas.length ? (
        <p className="cfg-lendo">Nada mudou na Configuração ainda.</p>
      ) : !vistas.length ? (
        <NadaNaBusca termo={busca} onde="no histórico" />
      ) : (
        <section className="cfg-secao cfg-historico" aria-label="Histórico">
          <table className="cfg-hist">
            <tbody ref={corpo}>
              {vistas.map((e) => {
                const de = e.voltouDe !== null ? porId.get(e.voltouDe) : undefined;
                return (
                  <tr key={e.id} data-id={e.id} className={e.voltouDe !== null ? 'voltou' : ''}>
                    <td className="cfg-hist-q">
                      {quandoFoi(e.em)} <small>{e.quem}</small>
                    </td>
                    <td className="cfg-hist-c">
                      {e.linhas.map((l, i) => (
                        <div className="cfg-hist-l" key={i}>
                          <b>{l.oque}</b>{' '}
                          <small>
                            <span className="velho"><Riscado className="apagado">{l.antes}</Riscado></span>{' '}
                            <span className="seta" aria-label="para">
                              →
                            </span>{' '}
                            <span className="novo">{l.depois}</span>
                          </small>
                        </div>
                      ))}
                      {e.voltouDe !== null && <span className="cfg-hist-etq">voltou{de ? ` a ${quandoFoi(de.em)}` : ''}</span>}
                      {!celular && !e.voltar.pode && !e.voltar.jaVale && (
                        <p className="cfg-hist-motivo">
                          <Icone nome="cadeado" tam={12} /> {e.voltar.motivo}
                        </p>
                      )}
                    </td>
                    {!celular && (
                      <td className="cfg-hist-acao">
                        {e.voltar.jaVale ? (
                          <span className="cfg-hist-etq">vale agora</span>
                        ) : (
                          <button
                            type="button"
                            className="botao"
                            disabled={!e.voltar.pode || voltando !== null}
                            title={e.voltar.pode ? 'Voltar aos valores de antes desta mudança' : e.voltar.motivo}
                            onClick={() => void voltarA(e)}
                          >
                            <Icone nome={e.voltar.pode ? 'desfazer' : 'cadeado'} tam={14} /> {voltando === e.id ? 'Voltando…' : 'Voltar'}
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}
      {travadas && !celular && (
        <p className="cfg-hist-nota">
          <Icone nome="cadeado" tam={12} /> “Voltar” travado: o valor antigo não passa mais na conferência.
        </p>
      )}
    </div>
  );
}
