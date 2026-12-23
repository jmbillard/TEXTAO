import { useState } from 'react';
import type { DiaDaEscala } from '../modelo/escala';
import type { DeOndeRepetir, OpcoesDoRepetir } from '../modelo/repetir';
import { DIAS_DA_SEMANA, partes } from './pecasDaPauta';
import './diaVazio.css';

/* Montar a pauta, o dia vazio (#129): a escala costuma se repetir, então o dia vazio oferece começar de uma que já
   existe (Repetir: o mesmo dia na semana passada, o de ontem ou a semana passada inteira, nos dias vazios), colar da
   planilha (o #130; por enquanto desligado) ou começar do zero (uma posição vazia em cada turno). O Repetir traz a
   ilha, o editor e o horário, nunca as claquetes (nem as tarefas, #199); quem está fora no dia vira vaga, com o motivo. */

/** "sex 20/11". */
export const diaCurto = (iso: string) => {
  const p = partes(iso);
  return `${DIAS_DA_SEMANA[p.semana]} ${p.dia}/${p.mes + 1}`;
};
const posicoesEscritas = (n: number) => `${n} ${n === 1 ? 'posição' : 'posições'}`;

/** O que a pessoa lê depois de Repetir: quantas posições e quem ficou de fora (a vaga). */
export function textoDoRepetido(repetido: NonNullable<DiaDaEscala['repetido']>, de: DeOndeRepetir): string {
  const fora = [...new Set(repetido.flatMap((r) => r.vagas.map((v) => v.editor)))];
  const deFora = fora.length ? ` ${fora.join(' e ')} ${fora.length > 1 ? 'estão ausentes: ficaram as vagas.' : 'está ausente: ficou a vaga.'}` : '';
  if (de !== 'semana-inteira') return `Escala de ${diaCurto(repetido[0].origem)} repetida: ${posicoesEscritas(repetido[0].posicoes)}.${deFora}`;
  return `Semana passada repetida em ${repetido.map((r) => diaCurto(r.destino)).join(', ')}.${deFora}`;
}

/** Uma opção do Repetir que dá para usar: de onde vem, o título e o que traz. */
export interface OpcaoDoRepetir {
  de: DeOndeRepetir;
  titulo: string;
  sub: string;
}

/**
 * As opções do Repetir no dia vazio (#630, A-S2 e A-F9): só as que trazem alguma coisa viram botão; as outras viram a
 * nota de uma linha, com o motivo de verdade: o dia sem escala que a Pauta mostra veio da planilha (o Repetir só copia a
 * escala montada no PROMeiro).
 */
export function opcoesDoDiaVazio(o: OpcoesDoRepetir): { usaveis: OpcaoDoRepetir[]; notas: string[] } {
  const daPlanilha = new Set(o.daPlanilha ?? []);
  const doDia = (de: DeOndeRepetir, { origem, posicoes }: { origem: string; posicoes: number }, onde: string) =>
    posicoes ? { de, titulo: `A escala de ${diaCurto(origem)}`, sub: `${onde} · ${posicoesEscritas(posicoes)}` } : daPlanilha.has(origem) ? `${diaCurto(origem)} veio da planilha, sem escala no PROMeiro` : `nada montado em ${diaCurto(origem)}`;
  const semana = o.semanaInteira.length ? { de: 'semana-inteira' as const, titulo: 'A semana passada inteira', sub: `preenche os dias vazios: ${o.semanaInteira.map((r) => diaCurto(r.destino)).join(', ')}` } : 'nada para repetir na semana passada';
  const todas = [doDia('semana-passada', o.semanaPassada, 'o mesmo dia, na semana passada'), doDia('ontem', o.ontem, 'o dia anterior'), semana];
  return { usaveis: todas.filter((x): x is OpcaoDoRepetir => typeof x !== 'string'), notas: todas.filter((x): x is string => typeof x === 'string') };
}

interface Props {
  dados: DiaDaEscala;
  /** chamado com a opção escolhida; devolve quando acabou (o erro vem como exceção) */
  repetir: (de: DeOndeRepetir) => Promise<void>;
  doZero: () => void;
  /** abre o colar da planilha (#130); sem ele (#373: só para quem tem a pauta e a Escala da edição), não aparece. No dia
      vazio, o colar mora só aqui (#630, A-S2): o botão do alto da tela some */
  colar?: () => void;
}

export function DiaVazio({ dados, repetir, doZero, colar }: Props) {
  const [fazendo, setFazendo] = useState<DeOndeRepetir | null>(null);
  const [erro, setErro] = useState('');
  const escolher = async (de: DeOndeRepetir) => {
    setFazendo(de);
    setErro('');
    try {
      await repetir(de);
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setFazendo(null);
    }
  };
  // #630 (A-S2): primeiro o que dá para usar; a opção sem dado vira a nota (#638: uma por linha)
  const { usaveis, notas } = dados.repetir ? opcoesDoDiaVazio(dados.repetir) : { usaveis: [], notas: [] };
  return (
    <section className="dia-vazio" aria-label="Dia vazio">
      <p className="dia-vazio-titulo">{diaCurto(dados.dia)} ainda vazio</p>
      <p className="dia-vazio-sub">{usaveis.length ? 'A escala costuma se repetir. Comece de uma que já existe e ajuste:' : colar ? 'Comece colando da planilha ou do zero:' : 'Comece do zero:'}</p>
      <div className="dia-vazio-opcoes">
        {usaveis.map((x, i) => (
          <button key={x.de} type="button" className={`dia-vazio-opcao${i === 0 ? ' primeira' : ''}`} disabled={!!fazendo} onClick={() => void escolher(x.de)}>
            <strong>↻ {x.titulo}</strong>
            <small>{fazendo === x.de ? 'repetindo…' : x.sub}</small>
          </button>
        ))}
        {/* o colar da planilha (#130): o mesmo diálogo do botão do alto */}
        {colar && (
          <button type="button" className="dia-vazio-opcao" disabled={!!fazendo} onClick={colar}>
            <strong>⎘ Colar da planilha</strong>
            <small>um bloco da aba do dia, como está hoje</small>
          </button>
        )}
        <button type="button" className="dia-vazio-opcao" disabled={!!fazendo} onClick={doZero}>
          <strong>Começar do zero</strong>
          <small>cada turno com uma posição vazia</small>
        </button>
      </div>
      {notas.length > 0 && (
        <ul className="dia-vazio-notas">
          {notas.map((n) => (
            <li key={n} className="dia-vazio-nota">{n}</li>
          ))}
        </ul>
      )}
      {usaveis.length > 0 && <p className="dia-vazio-pe">Repete a ilha, o editor e o horário, nunca as claquetes. Quem estiver ausente no dia vira vaga.</p>}
      {erro && (
        <p className="montar-erro" role="alert">
          {erro}
        </p>
      )}
    </section>
  );
}
