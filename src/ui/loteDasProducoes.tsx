import type { ReactNode } from 'react';
import { preencherNasPendencias } from '../dados/pendencias';
import { CAMPO_DA_PRODUCAO, CAMPOS_DA_PRODUCAO, doMesmoRoteiro, faltaResolvida, type CampoDaProducao, type ProducaoDasPendencias } from '../modelo/pendencias';
import { BlocoDasMarcadas, useMarcar } from './marcar';
import { BolinhaDeEstado } from './pecas';
import type { OpcoesDoCadastro } from './pecasDosCadastros';
import { nomeDaProducao, SeletorDaFalta, type CadastrarNaFalta, type OpcoesDaFalta } from './ProducaoComFalta';
import type { usePassoDasPendencias } from './passoDasPendencias';
import type { useCadastroDeAtracao } from './cadastroDeAtracao';

/* As Produções marcadas das Pendências (#599): a pessoa marca (o `useMarcar`), e com duas ou mais elas saem da lista e
   se juntam no bloco (o `BlocoDasMarcadas`), com um seletor por falta, nas colunas da lista (só o do filtro ligado). A
   escolha grava só nas marcadas que têm aquela falta, num passo só (um item por Produção; o redator, um por Roteiro), e
   elas saem com a vaga. A que ainda tem outra falta continua marcada; o Desfazer da caixinha devolve o grupo, marcado. */

/** a recusa do lote fica no bloco */
const BLOCO = 'marcadas';
const ROTULO = 'Produções marcadas';
const contar = (n: number) => `${n} ${n === 1 ? 'Produção' : 'Produções'}`;

/**
 * @param producoes as Produções à vista, na ordem da lista
 * @param todas as Produções que o servidor mandou (o redator vale para as do mesmo Roteiro, também fora da vista)
 * @param focar põe o foco no primeiro vivo entre os seletores, na ordem, quando ele aparecer
 */
export function useLoteDasProducoes({ producoes, todas, filtro, repetidas, opcoes, passo, cadastro, ler, focar }: { producoes: readonly ProducaoDasPendencias[]; todas: readonly ProducaoDasPendencias[]; filtro: string | null; repetidas: ReadonlySet<string>; opcoes: OpcoesDaFalta; passo: ReturnType<typeof usePassoDasPendencias>; cadastro: ReturnType<typeof useCadastroDeAtracao>; ler: () => Promise<unknown>; focar: (seletores: string[]) => void }) {
  const marca = useMarcar(producoes.map((x) => x.id));
  const marcadas = marca.marcadas.map((id) => producoes.find((x) => x.id === id)!);
  const emBloco = marcadas.length > 1;
  const campos = CAMPOS_DA_PRODUCAO.filter((c) => (!filtro || c.id === filtro) && marcadas.some((x) => x.faltas.includes(c.id))).map((c) => c.id);

  /** Grava o mesmo valor nas marcadas que têm a falta `campo`, num passo só. */
  const gravar = (campo: CampoDaProducao, valor: string, comCaixinha = true) => {
    const alvo = marcadas.filter((x) => x.faltas.includes(campo));
    const ids = alvo.map((x) => x.id);
    // o redator é do Roteiro: sai a falta de todas as Produções dele
    const comFalta = todas.filter((y) => y.faltas.includes(campo));
    const juntas = campo === 'redator' ? [...new Map(alvo.flatMap((x) => doMesmoRoteiro(comFalta, x)).map((y) => [y.id, y])).values()] : alvo;
    // a que não tem mais nada a resolver sai da lista e da marcação; o Desfazer a devolve marcada
    const saemDaLista = alvo.filter((x) => x.faltas.every((f) => f === campo)).map((x) => x.id);
    const ficam = producoes.filter((x) => !marca.marcadas.includes(x.id)).map((x) => `[data-linha="${x.id}"] .pd-seletor button`);
    return passo.dar({
      item: BLOCO,
      saem: juntas.map((y) => faltaResolvida(y.id, campo)),
      pedir: () => preencherNasPendencias(ids, campo, valor),
      frase: comCaixinha ? (
        <>
          <b>{contar(juntas.length)}</b>: {CAMPO_DA_PRODUCAO[campo].nome.toLowerCase()} {valor}
        </>
      ) : undefined,
      aceito: () => marca.tirar(saemDaLista),
      // o foco passa ao outro seletor do bloco, ou ao seletor da primeira Produção da lista, ou ao fim
      depois: () => focar([`[data-linha="${BLOCO}"] .pd-seletor:not([data-campo="${campo}"]) button`, ...ficam, '[data-fim] button', '[data-fim]']),
      desfeito: () => marca.juntar(ids),
    });
  };

  /** O "Cadastrar «nome»" do seletor de atração do bloco: cadastra e liga as marcadas sem atração. */
  const cadastrar: CadastrarNaFalta | undefined =
    cadastro.cadastrar &&
    ((nome: string, o: OpcoesDoCadastro) => {
      passo.semRecusa(BLOCO);
      return cadastro.cadastrar!(nome, { ...o, ligar: async (cadastrada) => ((await gravar('atracao', cadastrada, false)) ? () => void ler() : undefined) });
    });

  const seletores = (
    <div className="pd-producao-seletores">
      {CAMPOS_DA_PRODUCAO.map((c) => (
        <div key={c.id} className="pd-producao-coluna">
          {campos.includes(c.id) && <SeletorDaFalta campo={c.id} de={ROTULO} opcoes={opcoes[c.id]} escolher={(valor) => void gravar(c.id, valor)} cadastrar={c.id === 'atracao' ? cadastrar : undefined} />}
        </div>
      ))}
    </div>
  );
  const recusa = passo.recusas[BLOCO];
  const bloco: ReactNode = (
    <BlocoDasMarcadas
      itens={marcadas}
      chave={(x) => x.id}
      nome={(x) => x.claquete}
      linha={(x) => nomeDaProducao(x, repetidas.has(x.claquete))}
      titulo={(n) => `${contar(n)} marcadas`}
      rotulo={ROTULO}
      seletores={seletores}
      aviso={
        recusa && (
          <p className="pd-aviso" role="alert">
            <BolinhaDeEstado estado="falta" /> {recusa}
          </p>
        )
      }
      desmarcar={(x) => marca.alternar(x.id)}
      desmarcarTodas={marca.desmarcarTodas}
    />
  );

  return {
    bloco,
    emBloco,
    /** as Produções da lista: com o bloco, as marcadas saem dela */
    naLista: emBloco ? producoes.filter((x) => !marca.marcadas.includes(x.id)) : producoes,
    doItem: (x: ProducaoDasPendencias) => marca.doItem(x.id, x.claquete),
    desmarcarTodas: marca.desmarcarTodas,
  };
}
