/* A claquete no bloco do editor, em duas linhas: o nome com o código das versões; embaixo, a produção à esquerda e as
   versões a montar à direita. As peças de dentro são as da Pauta de hoje. */
import { useContext, useRef } from 'react';
import { pecaNova } from '../../base/PecaNova';
import { armazenamento, pode } from '../../../src/dados/armazenamento';
import { ROTULO_DA_ETAPA_NA_PAUTA, ehDaPessoa, lerVersoesConhecidas, resumoDaProducao, type LinhaDaPauta } from '../../../src/modelo/pauta';
import { partesDaProducaoNaPauta } from '../../../src/modelo/pautaNaSanfona';
import { BalaoDeInfo } from '../../../src/ui/BalaoDeInfo';
import { EtiquetaDaCampanha } from '../../../src/ui/EtiquetaDaCampanha';
import { Icone } from '../../../src/ui/icones';
import { EditorNaPauta, ReaparicaoDaClaquete, TextoDaClaquete, transformacoesDaLinha, versoesDaClaqueteNaPauta, type AbrirClaquete } from '../../../src/ui/pecasDaPauta';
import { VersoesDaClaquete } from '../../../src/ui/VersoesDaClaquete';
import './claqueteDaPauta.css';

/** O que a linha de baixo diz: a etapa só quando falta fazer (com `escreveOk`, sempre), as artes, quem faz e a praça. */
function Producao({ linha, comPraca, escreveOk }: { linha: LinhaDaPauta; comPraca: boolean; escreveOk: boolean }) {
  const r = resumoDaProducao(linha.producoes);
  const lida = partesDaProducaoNaPauta(linha.producoes);
  if (!r || !lida) return <span className="pr-claquete-producao">sem card</span>;
  const pracas = r.pracas.join(' · ');
  const partes = lida.partes.filter((p) => p !== pracas);
  if (r.etapa !== 'entregue' && !r.designers.length) partes.push('sem designer');
  if (comPraca && pracas) partes.push(pracas);
  const etapa = r.etapa !== 'entregue' || escreveOk ? ROTULO_DA_ETAPA_NA_PAUTA[r.etapa] : '';
  return (
    <span className="pr-claquete-producao" data-etapa={r.etapa}>
      {etapa && <b>{etapa}</b>}
      {etapa && partes.length > 0 && ' · '}
      {partes.join(' · ')}
    </span>
  );
}

export const ClaqueteDaPauta = pecaNova('claquete da pauta', function ClaqueteDaPauta({ linha, abrir, comPraca, escreveOk }: { linha: LinhaDaPauta; abrir: AbrirClaquete; comPraca: boolean; escreveOk: boolean }) {
  const caixa = useRef<HTMLDivElement>(null);
  const voce = useContext(EditorNaPauta);
  const t = transformacoesDaLinha(linha);
  const v = versoesDaClaqueteNaPauta(linha);
  const semVersao = lerVersoesConhecidas(linha.texto, linha.dia).semVersao;
  const podeMarcar = !!t && armazenamento.tipo === 'servidor' && ((ehDaPessoa(linha.editor, voce) && pode('editar')) || pode('pauta', t.producao.praca));
  return (
    <div ref={caixa} className={`pr-claquete${linha.noRascunho ? ' pr-no-rascunho' : ''}`} data-linha={linha.id}>
      {/* o botão cobre a claquete inteira (::after); as versões e o lápis ficam por cima */}
      <button type="button" className="pr-claquete-botao" aria-haspopup="dialog" onClick={() => abrir(linha, caixa.current)}>
        <TextoDaClaquete linha={{ ...linha, semVersao, versoes: v.lista, de: v.de }} />
      </button>
      <div className="pr-claquete-baixo">
        <Producao linha={linha} comPraca={comPraca} escreveOk={escreveOk} />
        {t && <VersoesDaClaquete versoes={t.versoes} rotulos={t.rotulos} estado={t.estado} faltam={t.faltam} producao={t.producao.id} dia={linha.dia} claquete={linha.texto} nome={semVersao} podeMarcar={podeMarcar} />}
      </div>
      {linha.noRascunho && <span className="pr-claquete-producao">no rascunho</span>}
      <ReaparicaoDaClaquete linha={linha} />
      <EtiquetaDaCampanha campanhas={resumoDaProducao(linha.producoes)?.campanhas} />
      {!!linha.infos?.length && <BalaoDeInfo textos={linha.infos} rotulo={semVersao} />}
      {!!linha.producoes?.length && (
        <button type="button" className="pr-claquete-lapis" title="Dar um apelido" aria-label={`Dar um apelido: ${semVersao}`} onClick={() => abrir(linha, caixa.current, true)}>
          <Icone nome="lapis" tam={12} />
        </button>
      )}
    </div>
  );
});
