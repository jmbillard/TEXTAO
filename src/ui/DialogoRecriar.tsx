import { useEffect, useRef, useState } from 'react';
import type { RecriadoDaDuplicada, RecriarDuplicada } from '../dados/armazenamento';
import { codigoDoCard, type CardParaRecriar } from '../modelo/duplicadas';
import { plural } from './util';

/** O que só existia no Trello e não volta no card recriado (a cópia é do PROMeiro e do Teable, ADR 0006). */
const NAO_VOLTA = [
  'O número e o link do card apagado: o card novo tem outros.',
  'A descrição editada à mão, as etiquetas, os comentários e os membros: só existiam no Trello, e o PROMeiro não lê o Trello.',
  'O histórico do card, as marcas da checklist e os anexos postos à mão no Trello (só o PDF do roteiro volta).',
];
const ENTENDI = 'Entendi: é um card novo, sem o que só existia no Trello';

/**
 * A confirmação de recriar (#68): o que volta em cada sistema, o que não volta e a caixa "Entendi"; o botão só acende
 * com ela. Depois: o resultado (o card novo, com o link) ou o erro. Quem chama diz o card (`apagado`) e o caminho do
 * recriar (`recriar`): o Registro das Duplicadas e o desfazer dos Resolvidos das Pendências (#596) usam a mesma.
 */
export function DialogoRecriar({ apagado: a, recriar, depois, fechar }: { apagado: CardParaRecriar; recriar: () => Promise<RecriarDuplicada>; depois: () => Promise<void> | void; fechar: () => void }) {
  const [entendi, setEntendi] = useState(false);
  const [indo, setIndo] = useState(false);
  const [recriado, setRecriado] = useState<RecriadoDaDuplicada | null>(null);
  const [erro, setErro] = useState('');
  const caixa = useRef<HTMLInputElement>(null);
  useEffect(() => caixa.current?.focus(), []);
  const { codigo } = a;
  const fica = a.fica ? codigoDoCard(a.fica) : '';
  const sair = () => {
    if (indo) return;
    fechar();
    if (recriado) void depois();
  };
  const ir = () => {
    if (!entendi || indo) return;
    setIndo(true);
    setErro('');
    recriar().then(
      (r) => {
        if (r.ok) setRecriado(r.recriado);
        else setErro(r.erro);
        setIndo(false);
      },
      (e: unknown) => {
        setErro(e instanceof Error ? e.message : 'Não consegui falar com o servidor. Nada foi recriado.');
        setIndo(false);
      },
    );
  };
  return (
    <div className="veu-dup" onMouseDown={(e) => e.target === e.currentTarget && sair()} onKeyDown={(e) => e.key === 'Escape' && sair()}>
      <div className="dialogo-dup largo recriar-dup" role="dialog" aria-modal="true" aria-labelledby="titulo-recriar">
        {recriado ? (
          <ResultadoDoRecriar recriado={recriado} codigo={codigo} claquete={a.claquete} fechar={sair} />
        ) : (
          <>
            <h2 id="titulo-recriar">Recriar o card …{codigo}</h2>
            <p className="dica">
              <b className="claquete-dup">{a.claquete}</b> {a.praca && <span className="praca-dup">{a.praca}</span>} O card apagado não volta: o PROMeiro faz um card novo só com a cópia guardada e o que ele e o Teable sabem. Nada é lido do Trello.
            </p>
            <h3 className="sub-dup">O que volta</h3>
            <table className="efeitos-dup">
              <tbody>
                <tr>
                  <th scope="row">Trello</th>
                  <td>
                    Um card novo na entrada{a.praca ? ` de ${a.praca}` : ''}, com a claquete, a checklist das artes, os campos que o envio preenche{a.pdfs ? ' e o PDF do roteiro guardado' : ''}.{fica ? ` O card …${fica}, que tinha ficado, ganha o comentário “Card …${codigo} recriado por você pelo PROMeiro”.` : ''}
                  </td>
                </tr>
                <tr>
                  <th scope="row">Produção da arte</th>
                  <td>A linha do card novo nasce como no envio, com a entrada de antes (se o n8n já tiver criado a linha, vale a dele). O caso volta à lista das duplicadas.</td>
                </tr>
                <tr>
                  <th scope="row">Acervo</th>
                  <td>{a.religadas ? `${plural(a.religadas, 'arte volta', 'artes voltam')} do card …${fica} para o card novo.` : 'Nenhuma arte do acervo tinha passado para o card que ficou.'}</td>
                </tr>
                <tr>
                  <th scope="row">Roteiro no PROMeiro</th>
                  <td>{a.roteiros || a.pdfs ? 'O roteiro guardado e o PDF dele voltam a apontar para o card novo.' : 'Nenhum roteiro guardado apontava para o card apagado.'}</td>
                </tr>
              </tbody>
            </table>
            <h3 className="sub-dup">O que não volta</h3>
            <ul className="aviso-dup nao-volta-dup">
              {NAO_VOLTA.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
            <label className="conferi-dup">
              <input ref={caixa} type="checkbox" checked={entendi} onChange={(e) => setEntendi(e.target.checked)} disabled={indo} />
              <span>{ENTENDI}</span>
            </label>
            {erro && (
              <div className="cad-falha recusa-dup" role="alert">
                <p>{erro}</p>
              </div>
            )}
            <div className="rodape-dup">
              <span className="quem-dup">Fica no Registro com o seu nome e a hora.</span>
              <button type="button" className="botao-texto" onClick={sair} disabled={indo}>
                Cancelar
              </button>
              <button type="button" className="botao primario" onClick={ir} disabled={!entendi || indo}>
                {indo ? 'Recriando…' : 'Recriar o card'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/** Depois de recriar: o card novo (com o link) e o que voltou para ele. */
function ResultadoDoRecriar({ recriado, codigo, claquete, fechar }: { recriado: RecriadoDaDuplicada; codigo: string; claquete: string; fechar: () => void }) {
  const fechar1 = useRef<HTMLButtonElement>(null);
  useEffect(() => fechar1.current?.focus(), []);
  return (
    <div className="resultado-dup" role="status">
      <h2 id="titulo-recriar">Card novo …{recriado.codigo} criado</h2>
      <p className="dica">
        <b className="claquete-dup">{claquete}</b> No lugar do card …{codigo}.{' '}
        <a href={recriado.url} target="_blank" rel="noreferrer">
          Abrir no Trello
        </a>
      </p>
      <ul className="feito-dup">
        <li>O card novo está na entrada{recriado.comentou ? `, e o card …${codigoDoCard(recriado.fica)} ganhou o comentário.` : '.'}</li>
        <li>{recriado.linha ? 'A linha da produção do card novo está no Teable.' : 'Sem a linha da produção do card novo: ela aparece quando o n8n ler o card.'}</li>
        <li>
          {recriado.religadas
            ? `${plural(recriado.religadas, 'arte do acervo voltou', 'artes do acervo voltaram')} para o card novo.`
            : recriado.artesSemLinha
              ? `${plural(recriado.artesSemLinha, 'arte do acervo ficou', 'artes do acervo ficaram')} no card …${codigoDoCard(recriado.fica)}: sem a linha nova, não há onde ligar.`
              : 'Nenhuma arte do acervo para devolver.'}
        </li>
        <li>{recriado.roteiros || recriado.pdfs ? 'O roteiro guardado e o PDF apontam para o card novo.' : 'Nenhum roteiro guardado para reapontar.'}</li>
      </ul>
      {!!recriado.avisos.length && (
        <div className="aviso-dup avisos-recriar-dup">
          <b>Não entrou no card:</b>
          <ul>
            {recriado.avisos.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="rodape-dup">
        <button ref={fechar1} type="button" className="botao primario" onClick={fechar}>
          Fechar
        </button>
      </div>
    </div>
  );
}
