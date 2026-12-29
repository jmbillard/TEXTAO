/* Os roteiros que estão nascendo nesta página (`roteiroNascendo.ts`), sem o Yjs: a etapa da claquete, que vem no pacote
   inicial, também pergunta por eles. Ficam aqui até a primeira gravação da sala: antes dela, o texto só existe nesta
   página, e o navegador pergunta antes de fechá-la. */
import { emBranco } from '../modelo/escrito';
import type { Roteiro } from '../modelo/tipos';
import type { Nascimento, Sala } from './colaboracao';

export interface RoteiroNascendo extends Nascimento {
  /** o roteiro: o montado aqui, ou o do servidor depois que nasceu */
  roteiro(): Roteiro;
  sala: Sala;
  /** resolve quando o servidor cria o roteiro */
  nasceu: Promise<void>;
  /** por que o servidor recusou, enquanto a recusa vale; a tentativa seguinte é da pessoa */
  recusa(): string;
  /** tenta criar já, sem esperar a próxima vez (o Ctrl+S, o Seguir de novo) */
  tentarJa(): void;
  /** a pessoa saiu da folha em branco: o roteiro não chega a nascer, ou some se já estava a caminho */
  desistir(): void;
}

const nascendo = new Map<string, RoteiroNascendo>();

export const guardarNascimento = (id: string, n: RoteiroNascendo) => void nascendo.set(id, n);
export const tirarNascimento = (id: string) => void nascendo.delete(id);
export const roteiroNascendo = (id: string): RoteiroNascendo | null => nascendo.get(id) ?? null;
export const haRoteiroPorNascer = () => [...nascendo.values()].some((n) => n.ler() !== 'nasceu');

const temOQuePerder = ({ sala }: RoteiroNascendo) => {
  const texto = sala.doc.getXmlFragment('doc').toString().replace(/<[^>]*>/g, '');
  return !emBranco({ titulo: sala.meta.get('titulo') }, { text: texto });
};

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => nascendo.forEach((n) => n.ler() === 'recusado' || n.tentarJa()));
  window.addEventListener('beforeunload', (e) => {
    if ([...nascendo.values()].some(temOQuePerder)) e.preventDefault();
  });
}
