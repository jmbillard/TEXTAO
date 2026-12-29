/* O estado do dia do Montar a pauta ao lado dos botões, numa palavra: a bolinha e "Rascunho", "Publicada" ou "Alterada".
   O resto (quem vê, quando e por quem foi publicada, o histórico e o Desfazer) fica na dica e no balão. A gravação
   aparece na mesma palavra; o erro ao gravar fica por extenso em cima do dia (`FalhaAoGravar`). */
import { useCallback, useRef, useState } from 'react';
import type { DiaDaEscala, PublicacaoDoDia } from '../modelo/escala';
import { diaEHoraEmSaoPaulo } from '../modelo/pauta';
import { useFecharFora } from './BalaoDeEscolha';
import { BolinhaDeEstado } from './pecas';
import { partes } from './pecasDaPauta';
import { useQueSai } from './porCima';
import { Riscado } from './Riscado';
import { BOLINHA_DO_DIA } from './SeletorDeDias';
import { horaCurta } from '../modelo/prazo';
import './estadoDoDia.css';

export type Gravacao = 'gravado' | 'esperando' | 'gravando' | 'erro';

/** "24/12 às 18h05", em São Paulo. */
function quando(iso: string) {
  const { dia, hora } = diaEHoraEmSaoPaulo(iso);
  return `${partes(dia).dia}/${partes(dia).mes + 1} às ${horaCurta(hora)}`;
}
const linha = (h: PublicacaoDoDia) => `${quando(h.em)}${h.por ? ` por ${h.por}` : ''}${h.pendencias ? ` · ${h.pendencias} ${h.pendencias === 1 ? 'pendência ficou' : 'pendências ficaram'}` : ''}`;

/** @param desfazer só para quem publica (#373: a pauta); sem ele, o balão só conta */
export function EstadoDoDia({ dados, gravacao, desfazer }: { dados: DiaDaEscala; gravacao: Gravacao; desfazer?: () => void }) {
  const { publicacao: pub, historico, noTeable, estado } = dados;
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  const fechar = useCallback(() => setAberto(false), []);
  useFecharFora(caixa, aberto, fechar);
  const queSai = useQueSai<HTMLDivElement>();
  // o dia sem posição que já foi publicado e desfeito continua com o histórico à mão
  const palavra = { vazio: historico.length ? 'Sem pauta' : '', rascunho: 'Rascunho', publicado: 'Publicada', alterado: 'Alterada' }[estado];
  if (!palavra) return null;
  const dica = pub
    ? `Publicada ${linha(pub)}${estado === 'alterado' ? '. A equipe vê a publicada até você publicar de novo' : ''}`
    : `Só quem monta a pauta vê${dados.gravadoEm ? `. Gravado ${quando(dados.gravadoEm)}` : ''}`;
  const indo = gravacao === 'esperando' || gravacao === 'gravando';
  const comGuardado = estado === 'rascunho' || estado === 'alterado';
  const miolo = (
    <>
      {estado !== 'vazio' && <BolinhaDeEstado estado={BOLINHA_DO_DIA[estado]} />}
      {palavra}
      {/* as três palavras dividem o mesmo lugar, para nada andar; a publicada sem mudança não tem o que guardar */}
      {(comGuardado || gravacao !== 'gravado') && (
        <span className="estado-guardado" data-gravacao={gravacao === 'erro' ? 'erro' : indo ? 'indo' : 'guardado'} aria-hidden="true">
          <span>{estado === 'rascunho' ? 'guardado' : 'guardada'}</span>
          <span>gravando</span>
          <span>não gravou</span>
        </span>
      )}
    </>
  );
  return (
    <div ref={caixa} className="estado-do-dia" data-estado={estado}>
      {historico.length ? (
        <button type="button" className="estado-palavra" title={dica} aria-haspopup="dialog" aria-expanded={aberto} onClick={() => setAberto((x) => !x)}>
          {miolo}
        </button>
      ) : (
        <span className="estado-palavra" title={dica}>
          {miolo}
          <span className="pauta-leitor">, {dica}</span>
        </span>
      )}
      <span className="pauta-leitor" role="status">
        {indo ? 'gravando' : ''}
      </span>
      {aberto && (
        <div ref={queSai} className="menu estado-balao" role="dialog" aria-label="As publicações do dia">
          <ol>
            {historico.map((h) => (
              <li key={h.em}>
                {h.desfeitaEm ? <Riscado className="apagado">publicada {linha(h)}</Riscado> : `publicada ${linha(h)}`}
                {h.desfeitaEm && ` · desfeita ${quando(h.desfeitaEm)}`}
              </li>
            ))}
            {pub && noTeable?.ligada && noTeable.gravadoEm && !noTeable.erro && <li>gravada no banco de dados {quando(noTeable.gravadoEm)}</li>}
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
}
