import { CAMPOS_DA_PRODUCAO, type CampoDaProducao, type ProducaoDasPendencias } from '../modelo/pendencias';
import { BlocoDasMarcadas, type Marcacao } from './marcar';
import { BolinhaDeEstado } from './pecas';
import { CampoQueFalta, ColunasDaFalta, nomeDaProducao, type CadastrarNaFalta, type OpcoesDaFalta } from './ProducaoComFalta';

/* As Produções marcadas das Pendências (#599): com duas ou mais, elas saem da lista e se juntam no bloco (o
   `BlocoDasMarcadas`), com um seletor por falta, nas colunas da lista (só o do filtro ligado). Quem chama grava nas
   marcadas que têm a falta (`gravar`), num passo só. */

/** o `data-linha` do bloco: a recusa do passo e o foco ficam nele */
export const BLOCO_DAS_MARCADAS = 'marcadas';
const ROTULO = 'Produções marcadas';

/**
 * O bloco das Produções marcadas. `marca`: a marcação da lista (o `useMarcar`); `filtro`: a pílula ligada (só o seletor
 * dela); `repetidas`: as claquetes com o código do card ao lado; `gravar`: grava o valor nas marcadas que têm a falta;
 * `cadastrar`: o "Cadastrar «nome»" do seletor de atração; `recusa`: a resposta do servidor ao último passo.
 */
export function BlocoDasProducoes({ marca, filtro, repetidas, opcoes, gravar, cadastrar, recusa }: { marca: Marcacao<ProducaoDasPendencias>; filtro: string | null; repetidas: ReadonlySet<string>; opcoes: OpcoesDaFalta; gravar: (campo: CampoDaProducao, valor: string) => void; cadastrar?: CadastrarNaFalta; recusa?: string }) {
  const campos = CAMPOS_DA_PRODUCAO.filter((c) => (!filtro || c.id === filtro) && marca.marcadas.some((x) => x.faltas.includes(c.id))).map((c) => c.id);
  return (
    <BlocoDasMarcadas
      marca={marca}
      dados={{ 'data-linha': BLOCO_DAS_MARCADAS }}
      linha={(x) => nomeDaProducao(x, repetidas.has(x.claquete))}
      titulo={(n) => `${n} Produções marcadas`}
      rotulo={ROTULO}
      seletores={<ColunasDaFalta campos={campos} seletor={(c) => <CampoQueFalta campo={c} de={ROTULO} opcoes={opcoes[c]} escolher={(valor) => gravar(c, valor)} cadastrar={c === 'atracao' ? cadastrar : undefined} />} />}
      aviso={
        recusa && (
          <p className="pd-aviso" role="alert">
            <BolinhaDeEstado estado="falta" /> {recusa}
          </p>
        )
      }
    />
  );
}
