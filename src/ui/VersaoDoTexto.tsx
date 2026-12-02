import { useEffect, useState } from 'react';
import { armazenamento, type Versao } from '../dados/armazenamento';
import { exportar } from '../modelo/exportar';
import type { Meta, NoJSON } from '../modelo/tipos';
import { diferencasDeTexto, type PedacoDaFolha } from '../modelo/diferencas';
import { fraseDaVersao } from '../modelo/versoesDoTexto';
import { CardAberto, FecharOCardAberto } from './CardAberto';
import { FolhaComDiferencas } from './Comparar';
import { haQuantoTempo } from './util';
import './enviar.css';

/** O texto de uma versão guardada com o que o texto de agora já não tem grifado (o que só o de agora tem fica de fora):
    os pedaços da `FolhaComDiferencas`, a mesma conta no "ver" da revisão e no texto do card (#408). */
export function pedacosDaVersao(agora: string, v: { meta: Meta; doc: NoJSON }, id = ''): PedacoDaFolha[] {
  const antes = exportar({ id, meta: v.meta, doc: v.doc, revisao: 1, criadoEm: '', atualizadoEm: '' }).texto.completo;
  return diferencasDeTexto(agora, antes).filter((t) => t.tipo !== 'saiu').map((t) => ({ tipo: t.tipo, texto: t.texto, marcado: t.tipo !== 'igual' }));
}

/**
 * Uma versão guardada do texto aberta (#345), pelo "ver" da linha do tempo da lateral: o texto como estava, com o que
 * mudou de lá para cá marcado (a `FolhaComDiferencas`, no `CardAberto`, como o envio aberto da folha de escrita), e o
 * "Restaurar". O texto de agora é o do editor.
 */
export function VersaoAberta({ id, versao, agora, origem, restaurar, fechar }: { id: string; versao: Versao; /** o texto corrido de agora */ agora: string; origem: HTMLElement | null; /** sem ele, só ver */ restaurar?: () => void; fechar: () => void }) {
  const [pedacos, setPedacos] = useState<PedacoDaFolha[] | null>(null);
  useEffect(() => {
    let vivo = true;
    armazenamento.lerVersao(id, versao.n).then(
      (v) => {
        if (!vivo) return;
        setPedacos(pedacosDaVersao(agora, v, id));
      },
      () => vivo && setPedacos([]),
    );
    return () => {
      vivo = false;
    };
  }, [id, versao.n, agora]);
  const mudou = pedacos?.some((p) => p.marcado) ?? false;
  return (
    <CardAberto origem={origem} titulo="versao-aberta-titulo" fechar={fechar}>
      <div className="envio-aberto versao-aberta">
        <header className="enviar-cabeca">
          <div>
            <p className="enviar-sobre">
              Versão {versao.n} · {haQuantoTempo(versao.criadoEm)}
            </p>
            <h2 id="versao-aberta-titulo">{fraseDaVersao(versao)}</h2>
          </div>
          <FecharOCardAberto />
        </header>
        {pedacos === null ? (
          <p className="suave">Abrindo a versão…</p>
        ) : (
          <FolhaComDiferencas pedacos={pedacos} rotulo={`O texto da versão ${versao.n}`} anotacao={mudou ? 'o que mudou desde então' : 'igual ao texto de agora'} />
        )}
        {restaurar && (
          <div className="versao-aberta-pe">
            <button type="button" className="botao primario" onClick={restaurar}>
              Restaurar esta versão
            </button>
          </div>
        )}
      </div>
    </CardAberto>
  );
}
