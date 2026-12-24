/* A claquete no bloco do editor, em duas linhas: o nome com o código das versões; embaixo, a produção à esquerda e as
   versões a montar à direita. As peças de dentro são as da Pauta de hoje. */
import { useContext, useRef, useState } from 'react';
import { pecaNova } from '../../base/PecaNova';
import { armazenamento, pode } from '../../../src/dados/armazenamento';
import { ROTULO_DA_ETAPA_NA_PAUTA, ehDaPessoa, lerVersoesConhecidas, resumoDaProducao, type LinhaDaPauta } from '../../../src/modelo/pauta';
import { partesDaProducaoNaPauta } from '../../../src/modelo/pautaNaSanfona';
import { BalaoDeInfo } from '../../../src/ui/BalaoDeInfo';
import { EtiquetaDaCampanha } from '../../../src/ui/EtiquetaDaCampanha';
import { apelidoDaProducao } from '../../../src/dados/apelidos';
import { MenuDeContexto } from '../../../src/ui/MenuDeContexto';
import { EditorNaPauta, ReaparicaoDaClaquete, TextoDaClaquete, transformacoesDaLinha, versoesDaClaqueteNaPauta, type AbrirClaquete } from '../../../src/ui/pecasDaPauta';
import { VersoesDaClaquete } from '../../../src/ui/VersoesDaClaquete';
import { BolinhasQueAbrem } from './PecasDaPauta';
import { mudouNoRascunho } from '../dados';
import './claqueteDaPauta.css';

/** O que a linha de baixo diz: a etapa só quando falta fazer, as artes, a falta do designer e a praça. */
function Producao({ linha, comPraca }: { linha: LinhaDaPauta; comPraca: boolean }) {
  const r = resumoDaProducao(linha.producoes);
  const lida = partesDaProducaoNaPauta(linha.producoes);
  if (!r || !lida) return <span className="pr-claquete-producao">sem card</span>;
  const pracas = r.pracas.join(' · ');
  const partes = lida.partes.filter((p) => p !== pracas && p !== r.designers.join(', '));
  if (r.etapa !== 'entregue' && !r.designers.length) partes.push('sem designer');
  if (comPraca && pracas) partes.push(pracas);
  const etapa = r.etapa !== 'entregue' ? ROTULO_DA_ETAPA_NA_PAUTA[r.etapa] : '';
  return (
    <span className="pr-claquete-producao" data-etapa={r.etapa}>
      {etapa && <b>{etapa}</b>}
      {etapa && partes.length > 0 && ' · '}
      {partes.join(' · ')}
    </span>
  );
}

export const ClaqueteDaPauta = pecaNova('claquete da pauta', function ClaqueteDaPauta({ linha, abrir, comPraca }: { linha: LinhaDaPauta; abrir: AbrirClaquete; comPraca: boolean }) {
  const caixa = useRef<HTMLDivElement>(null);
  const voce = useContext(EditorNaPauta);
  const noRascunho = linha.noRascunho || mudouNoRascunho(linha);
  const t = transformacoesDaLinha(linha);
  const v = versoesDaClaqueteNaPauta(linha);
  const semVersao = lerVersoesConhecidas(linha.texto, linha.dia).semVersao;
  const podeMarcar = !!t && armazenamento.tipo === 'servidor' && ((ehDaPessoa(linha.editor, voce) && pode('editar')) || pode('pauta', t.producao.praca));
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const designers = resumoDaProducao(linha.producoes)?.designers ?? [];
  // o apelido: abre o card com o título no campo. Fica no clique direito (e no segurar, no toque), como hoje
  const apelido = linha.producoes?.length ? [{ nome: linha.producoes.some((p) => apelidoDaProducao(p.id)) ? 'Editar o apelido' : 'Dar um apelido', icone: 'lapis' as const, fazer: () => abrir(linha, caixa.current, true) }] : undefined;
  return (
    <div
      ref={caixa}
      data-segurar={apelido ? '' : undefined}
      onContextMenu={
        apelido
          ? (e) => {
              e.preventDefault();
              setMenu({ x: e.clientX, y: e.clientY });
            }
          : undefined
      }
      className={`pr-claquete${noRascunho ? ' pr-no-rascunho' : ''}`}
      data-linha={linha.id}
    >
      {/* o botão cobre a claquete inteira (::after); o nome (com o menu da prioridade) e as versões ficam por cima */}
      <button type="button" className="pr-claquete-botao" aria-haspopup="dialog" onClick={() => abrir(linha, caixa.current)}>
        <TextoDaClaquete linha={{ ...linha, semVersao, versoes: v.lista, de: v.de }} itens={apelido} />
      </button>
      <div className="pr-claquete-baixo">
        <Producao linha={linha} comPraca={comPraca} />
        <span className="pr-claquete-direita">
          {/* quem faz a arte: as bolinhas, que abrem o balão da pessoa */}
          {designers.length > 0 && <BolinhasQueAbrem designers={designers} />}
          {t && <VersoesDaClaquete versoes={t.versoes} rotulos={t.rotulos} estado={t.estado} faltam={t.faltam} producao={t.producao.id} dia={linha.dia} claquete={linha.texto} nome={semVersao} podeMarcar={podeMarcar} />}
        </span>
      </div>
      {noRascunho && <span className="pr-claquete-producao">no rascunho</span>}
      <ReaparicaoDaClaquete linha={linha} />
      <EtiquetaDaCampanha campanhas={resumoDaProducao(linha.producoes)?.campanhas} />
      {!!linha.infos?.length && <BalaoDeInfo textos={linha.infos} rotulo={semVersao} />}
      {menu && apelido && <MenuDeContexto x={menu.x} y={menu.y} rotulo={`A claquete ${semVersao}`} itens={apelido} fechar={() => setMenu(null)} />}
    </div>
  );
});
