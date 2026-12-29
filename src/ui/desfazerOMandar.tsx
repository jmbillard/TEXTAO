import { useRef, useState, type ReactNode } from 'react';
import { desfazerOEnvio, desfazerNaAprovacao, lerAprovacao, lerOEnvio, temConector, type EnvioTrello } from '../dados/armazenamento';
import { mandarEConfirmar, recusou, semPrender } from '../dados/semResposta';
import { avisoDoEnvio } from '../modelo/botaoDaRevisao';
import type { Desfazivel } from './desfazer';

/* O Desfazer do Enviar, do Mandar para aprovar e do Reprovar (#645). Mora no App: quem mandou já está no próximo roteiro
   ou de volta ao Hoje, a caixinha continua à vista, e o Desfazer leva de volta ao roteiro dela. Duas mandadas seguidas,
   duas caixinhas. Sem rede, o Desfazer tenta de novo até o fim do prazo do servidor, e a tela só diz que desfez, ou que
   foi, depois de ouvir isso dele. O Enviar espera no servidor (servidor/envio-segurado.mjs) e só sai depois do prazo; o Mandar para
   aprovar e o Reprovar já valeram, e o servidor tira o passo. */

/** O que a tela oferece desfazer: o roteiro, o nome dele e o que foi feito. */
export interface Mandado {
  id: string;
  nome: string;
  oque: 'envio' | 'aprovacao' | 'reprovacao';
  /** mandado pela ficha, sem abrir o roteiro: o Desfazer volta para a Fila */
  pelaFicha?: boolean;
}

const OLHAR_MS = 1500;
/** O Trello lento: passado isto, o estado fica só na Fila. */
const DESISTIR_MS = 120_000;
/** Até quando o servidor aceita desfazer (servidor/envio-segurado.mjs e servidor/aprovacao-do-roteiro.mjs). */
const PRAZO_NO_SERVIDOR_MS = { envio: 10_000, aprovacao: 15_000, reprovacao: 15_000 };
const TENTAR_MS = 1000;

const esperar = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

const fezO = (oque: Mandado['oque']): string => (oque === 'aprovacao' ? 'foi para aprovação' : oque === 'reprovacao' ? 'voltou para corrigir' : temConector('trello') ? 'vai para o Trello' : 'vai para a Produção');

/** Acompanha o envio até ele sair e conta só o que pede atenção: o erro, a claquete repetida e os avisos do Trello. */
async function contarOEnvio({ id, nome }: Mandado, avisar: (t: string) => void) {
  for (const desde = Date.now(); Date.now() - desde < DESISTIR_MS; ) {
    await esperar(OLHAR_MS);
    const e = await lerOEnvio(id).catch(() => undefined);
    if (e === undefined || e?.estado === 'enviando') continue;
    if (!e) return;
    const trello = temConector('trello');
    // o herdado que falhou segue com o estado do envio de antes: o erro vem na volta
    const falhou = e.volta?.estado === 'erro' ? e.volta : e.estado === 'erro' ? e : null;
    if (falhou) avisar(`${nome}: ${avisoDoEnvio({ erro: falhou.erro || 'o servidor não respondeu' }, trello)}`);
    else if (e.estado === 'duplicado' || e.volta?.avisos?.length) avisar(`${nome}: ${avisoDoEnvio(e.volta ?? e, trello)}`);
    return;
  }
}

/** O Enviar, com a resposta que se perdeu conferida no servidor. @returns `tarde`: a tela já tinha dito que não sabia */
export async function enviarEConfirmar(id: string, nome: string, mandar: () => Promise<{ estado: EnvioTrello['estado'] }>, avisar: (t: string) => void) {
  const { resposta, tarde } = await mandarEConfirmar(
    mandar,
    async () => {
      const e = await lerOEnvio(id);
      return e && ['enviando', 'enviado', 'duplicado'].includes(e.estado) ? true : { motivo: e?.erro };
    },
    () => avisar(`${nome}: sem conexão, ainda não sei se o envio valeu. Aviso quando a internet voltar.`),
  );
  return { estado: resposta?.estado ?? ('enviando' as const), tarde };
}

const NAO_FOI = { envio: 'o roteiro não foi enviado', aprovacao: 'o roteiro não foi para aprovação', reprovacao: 'o roteiro não voltou para corrigir' };
const desfezSe = ({ nome, oque }: Mandado) => `${nome}: desfeito, ${NAO_FOI[oque]}.`;

/** O que o servidor diz do Desfazer que ficou sem resposta; sem rede ou com o envio a caminho, undefined. */
async function oQueHouve(m: Mandado): Promise<string | undefined> {
  const tarde = `${m.nome}: não deu tempo de desfazer`;
  if (m.oque !== 'envio') {
    const { aprovacao } = await lerAprovacao(m.id);
    return aprovacao?.estado === (m.oque === 'aprovacao' ? 'em-aprovacao' : 'para-corrigir') ? `${tarde}, o roteiro ${fezO(m.oque)}.` : desfezSe(m);
  }
  const e = await lerOEnvio(m.id);
  if (e?.estado === 'enviando') return undefined;
  if (!e || (!e.volta && (e.estado === 'herdado' || e.estado === 'erro'))) return desfezSe(m);
  const volta = e.volta ?? e;
  return `${tarde}. ${avisoDoEnvio(volta.estado === 'erro' ? { erro: volta.erro || 'o servidor não respondeu' } : volta, temConector('trello'))}`;
}

async function contarODesfazer(m: Mandado, avisar: (t: string) => void) {
  for (const desde = Date.now(); Date.now() - desde < DESISTIR_MS; ) {
    await esperar(OLHAR_MS);
    const texto = await semPrender(oQueHouve(m)).catch(() => undefined);
    if (texto) return avisar(texto);
  }
}

/**
 * @param voltarAo abre de novo o roteiro do que foi desfeito
 * @returns `oferecer`, para a tela que mandou, e as `caixinhas`, para a pilha do App
 */
export function useDesfazerOMandar({ avisar, voltarAo }: { avisar: (t: string) => void; voltarAo: (m: Mandado) => void }) {
  const [abertas, setAbertas] = useState<(Mandado & { n: number; ate: number; ocupado?: boolean; semRede?: boolean })[]>([]);
  const vez = useRef(0);
  const fechadas = useRef(new Set<number>());
  const [oferecer] = useState(() => (m: Mandado) => setAbertas((l) => [...l.filter((x) => x.id !== m.id), { ...m, n: ++vez.current, ate: Date.now() + PRAZO_NO_SERVIDOR_MS[m.oque] }]));
  const tirar = (n: number) => setAbertas((l) => l.filter((x) => x.n !== n));
  const mudar = (n: number, como: { ocupado?: boolean; semRede?: boolean }) => setAbertas((l) => l.map((x) => (x.n === n ? { ...x, ...como } : x)));
  const caixinhas = abertas.map((m): Desfazivel => {
    const fechar = () => {
      tirar(m.n);
      // desfazendo, quem conta o desfecho é a tentativa
      if (m.ocupado) fechadas.current.add(m.n);
      else if (m.oque === 'envio') void contarOEnvio(m, avisar);
    };
    const desfazer = async () => {
      mudar(m.n, { ocupado: true });
      do {
        try {
          await semPrender<unknown>(m.oque === 'envio' ? desfazerOEnvio(m.id) : desfazerNaAprovacao(m.id));
          tirar(m.n);
          return fechadas.current.has(m.n) ? avisar(desfezSe(m)) : voltarAo(m);
        } catch (e) {
          if (recusou(e)) {
            avisar((e as Error).message);
            return fechar();
          }
        }
        mudar(m.n, { semRede: true });
        await esperar(TENTAR_MS);
      } while (Date.now() < m.ate);
      tirar(m.n);
      avisar(`${m.nome}: sem conexão, ainda não sei se deu para desfazer. Aviso quando a internet voltar.`);
      void contarODesfazer(m, avisar);
    };
    const texto: ReactNode = (
      <>
        <b className={m.oque === 'envio' ? 'mono' : undefined}>{m.nome}</b> {m.semRede ? 'ainda não foi desfeito: sem conexão, tentando de novo' : fezO(m.oque)}.
      </>
    );
    return { id: `mandado-${m.n}`, texto, desfazer: () => void desfazer(), fechar, ocupado: m.ocupado };
  });
  return { oferecer, caixinhas };
}
