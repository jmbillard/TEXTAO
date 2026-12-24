/* O estado do dia na barra em cima dele, num lugar só: o rascunho gravado, a publicação que vale (com o Desfazer e o
   histórico) ou o erro ao gravar. Junta o que hoje se espalha pela linha do título, pelo estado da gravação e pela
   faixa da publicação. */
import { pecaNova } from '../../base/PecaNova';
import { diaEHoraEmSaoPaulo } from '../../base/montar';
import type { DiaDaEscala } from '../../../src/modelo/escala';
import { BolinhaDeEstado } from '../../../src/ui/pecas';
import { partes } from '../../../src/ui/pecasDaPauta';
import { Riscado } from '../../../src/ui/Riscado';
import './estadoDoDia.css';

function quando(iso: string) {
  const { dia, hora } = diaEHoraEmSaoPaulo(iso);
  return `${partes(dia).dia}/${partes(dia).mes + 1} às ${hora.replace(':', 'h')}`;
}
const linha = (h: DiaDaEscala['historico'][number]) => `${quando(h.em)}${h.por ? ` por ${h.por}` : ''}${h.pendencias ? ` · ${h.pendencias} ${h.pendencias === 1 ? 'pendência ficou' : 'pendências ficaram'}` : ''}`;

export const EstadoDoDiaNaBarra = pecaNova('estado do dia', function EstadoDoDiaNaBarra({ dados, gravacao, erro, tentar, desfazer }: { dados: DiaDaEscala; gravacao: 'gravado' | 'esperando' | 'gravando' | 'erro'; erro: string; tentar: () => void; desfazer?: () => void }) {
  const { publicacao: pub, historico, noTeable, estado } = dados;
  const mexido = estado === 'alterado';
  return (
    <div className="pr-estado">
      {gravacao === 'erro' ? (
        <span className="pr-estado-linha" role="alert">
          <BolinhaDeEstado estado="falta" />
          <span>
            <b>Não consegui gravar</b> · {erro}
          </span>
          <button type="button" className="botao-texto" onClick={tentar}>
            tentar de novo
          </button>
        </span>
      ) : pub ? (
        <span className="pr-estado-linha">
          <BolinhaDeEstado estado={mexido ? 'falta' : 'ok'} />
          <span>
            <b>{mexido ? 'Alterada depois de publicar' : 'Publicada'}</b> · {linha({ ...pub, desfeitaEm: null })}
            {mexido && ' · publique de novo para a equipe ver'}
          </span>
          {desfazer && (
            <button type="button" className="botao-texto" onClick={desfazer}>
              Desfazer a publicação
            </button>
          )}
        </span>
      ) : estado === 'rascunho' && historico.length > 0 ? (
        <span className="pr-estado-linha">
          <BolinhaDeEstado estado="produzindo" />
          <span>
            <b>Publicação desfeita</b> · voltou a ser rascunho, só quem monta a pauta vê
          </span>
        </span>
      ) : estado === 'rascunho' ? (
        <span className="pr-estado-linha">
          <BolinhaDeEstado estado="produzindo" />
          <span>
            <b>Rascunho</b> · só quem monta a pauta vê
          </span>
        </span>
      ) : null}
      {noTeable?.ligada && noTeable.erro && <span className="montar-alerta">{noTeable.erro}</span>}
      {(historico.length > (pub ? 1 : 0) || (!!pub && !!noTeable?.gravadoEm)) && (
        <details className="pr-historico">
          <summary>Histórico · {historico.length}</summary>
          <ol>
            {historico.map((h) => (
              <li key={h.em}>
                {h.desfeitaEm ? <Riscado className="apagado">{linha(h)}</Riscado> : linha(h)}
                {h.desfeitaEm && ` · desfeita ${quando(h.desfeitaEm)}`}
              </li>
            ))}
            {pub && noTeable?.gravadoEm && <li>gravada no Teable {quando(noTeable.gravadoEm)}</li>}
          </ol>
        </details>
      )}
      <span className="pr-gravando" role="status">
        {gravacao === 'esperando' || gravacao === 'gravando' ? 'gravando…' : ''}
      </span>
    </div>
  );
});
