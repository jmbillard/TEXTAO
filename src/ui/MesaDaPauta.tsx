import { contaDoEditor, recadoDoDia, type LinhaDaPauta } from '../modelo/pauta';
import { partes, relativoA } from './pecasDaPauta';
import { CartaoDeAviso } from './pecas';

/* O que o dia da Pauta tem fora dos turnos (#162): o recado do dia e a contagem do "Minha pauta". */

/** O recado do dia (#125), da coordenação: o aviso sem editor. `assinado`: com o "da coordenação" no pé (no Hoje). */
export function RecadoDoDia({ linhas, dia, hoje, assinado = false }: { linhas: readonly LinhaDaPauta[]; dia: string; hoje: string; assinado?: boolean }) {
  const recado = recadoDoDia(linhas, dia);
  if (!recado.length) return null;
  const rel = relativoA(hoje, dia);
  const p = partes(dia);
  return (
    <CartaoDeAviso className="pauta-recado" rotuloAria="Recado do dia" rotulo={<>Recado do dia · {rel || `${p.dia}/${p.mes + 1}`}</>}>
      {recado.map((r) => (
        <p key={r.id}>{r.texto}</p>
      ))}
      {assinado && <span className="cartao-aviso-pe">da coordenação</span>}
    </CartaoDeAviso>
  );
}

/** A contagem do dia: "N de M" com a arte entregue, o número virando quando muda, e uma bolinha por claquete. */
export function ContaDoDia({ itens, rotulo = true, sua = false }: { itens: readonly LinhaDaPauta[]; rotulo?: boolean; sua?: boolean }) {
  const c = contaDoEditor(itens);
  return (
    <div className="pauta-conta" aria-live="polite" aria-label={`${c.feitas} de ${c.total} com a arte entregue`}>
      <div className="pauta-conta-num">
        <span className="pauta-conta-vira" key={c.feitas}>
          {/* na Minha pauta, o número da sua tarefa na cor de destaque (#264: sem o círculo, um por tela) */}
          {sua ? <b className="pauta-conta-sua">{c.feitas}</b> : c.feitas}
        </span>{' '}
        <em>de {c.total}</em>
      </div>
      {rotulo && <span className="pauta-conta-rot">com a arte entregue</span>}
      {c.total > 0 && (
        <div className="pauta-conta-bolinhas" aria-hidden="true">
          {c.bolinhas.map((sim, i) => (
            <i key={i} className={sim ? 'sim' : ''} />
          ))}
        </div>
      )}
    </div>
  );
}
