/* O estado do dia ao lado dos botões, numa palavra: a bolinha e "Rascunho", "Publicada" ou "Alterada". O resto (quem vê,
   quando e por quem foi publicada, o histórico e o Desfazer) fica na dica e no balão. Só o erro ao gravar fala por
   extenso. */
import { useEffect, useRef, useState } from 'react';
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

/** O sinal de que o rascunho foi gravado; as duas palavras dividem o mesmo lugar, para nada andar. */
const Guardado = ({ indo, palavra }: { indo: boolean; palavra: string }) => (
  <span className="pr-guardado" data-indo={indo || undefined} aria-hidden="true">
    <span>{palavra === 'Alterada' ? 'guardada' : 'guardado'}</span>
    <span>gravando</span>
  </span>
);

export const EstadoDoDiaNaBarra = pecaNova('estado do dia', function EstadoDoDiaNaBarra({ dados, gravacao, erro, tentar, desfazer }: { dados: DiaDaEscala; gravacao: 'gravado' | 'esperando' | 'gravando' | 'erro'; erro: string; tentar: () => void; desfazer?: () => void }) {
  const { publicacao: pub, historico, noTeable, estado } = dados;
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => !caixa.current?.contains(e.target as Node) && setAberto(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setAberto(false);
    window.addEventListener('pointerdown', fora);
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('pointerdown', fora);
      window.removeEventListener('keydown', esc);
    };
  }, [aberto]);

  const palavra = pub ? (estado === 'alterado' ? 'Alterada' : 'Publicada') : estado === 'rascunho' ? 'Rascunho' : '';
  const bolinha = pub ? (estado === 'alterado' ? 'falta' : 'ok') : 'produzindo';
  const dica = pub
    ? `Publicada ${linha({ ...pub, desfeitaEm: null })}${estado === 'alterado' ? '. A equipe vê a publicada até você publicar de novo' : ''}`
    : `Só quem monta a pauta vê${dados.gravadoEm ? `. Gravado ${quando(dados.gravadoEm)}` : ''}`;
  const miolo = (
    <>
      <BolinhaDeEstado estado={bolinha} />
      {palavra}
      {palavra !== 'Publicada' && <Guardado palavra={palavra} indo={gravacao === 'esperando' || gravacao === 'gravando'} />}
    </>
  );
  return (
    <div ref={caixa} className="pr-estado">
      {gravacao === 'erro' && (
        <span className="pr-estado-erro" role="alert">
          <span className="montar-alerta">Não consegui gravar: {erro}</span>
          <button type="button" className="botao-texto" onClick={tentar}>
            tentar de novo
          </button>
        </span>
      )}
      {noTeable?.ligada && noTeable.erro && <span className="montar-alerta">{noTeable.erro}</span>}
      {!palavra ? null : historico.length ? (
        <button type="button" className="pr-estado-palavra" title={dica} aria-haspopup="dialog" aria-expanded={aberto} onClick={() => setAberto((x) => !x)}>
          {miolo}
        </button>
      ) : (
        <span className="pr-estado-palavra" title={dica}>
          {miolo}
          <span className="pauta-leitor">, {dica}</span>
        </span>
      )}
      <span className="pauta-leitor" role="status">
        {gravacao === 'esperando' || gravacao === 'gravando' ? 'gravando' : ''}
      </span>
      {aberto && (
        <div className="menu pr-estado-balao" role="dialog" aria-label="As publicações do dia">
          <ol>
            {historico.map((h) => (
              <li key={h.em}>
                {h.desfeitaEm ? <Riscado className="apagado">publicada {linha(h)}</Riscado> : `publicada ${linha(h)}`}
                {h.desfeitaEm && ` · desfeita ${quando(h.desfeitaEm)}`}
              </li>
            ))}
            {pub && noTeable?.gravadoEm && <li>gravada no Teable {quando(noTeable.gravadoEm)}</li>}
          </ol>
          {pub && desfazer && (
            <button type="button" className="botao-texto" onClick={() => (setAberto(false), desfazer())}>
              Desfazer a publicação
            </button>
          )}
        </div>
      )}
    </div>
  );
});
