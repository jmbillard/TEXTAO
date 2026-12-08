import { useState } from 'react';
import { desfazerImportacao } from '../dados/armazenamento';
import { conflitosDasKeys } from '../modelo/atracoesDaConfiguracao';
import { avisoDaImportacaoDesfeita, FichaDaAtracao, podeNasAtracoes, removerComDesfazer, retomarComAviso, type EstadoDasAtracoes } from './AtracoesDaConfiguracao';
import { CardAberto } from './CardAberto';
import type { useDesfazerAdiado } from './desfazer';

/** A ficha da atração aberta fora da página (#510: o banco de atrações da Fila): a mesma ficha, no card aberto que
    cresce de onde a pessoa clicou, com as mesmas permissões (`podeNasAtracoes`); remover tem o desfazer, e o histórico
    das importações desfaz e retoma. Importar um CSV fica na Configuração › Atrações, onde a conferência toma a página. */
export function FichaDaAtracaoNoCard({ a, id, origem, celular, avisar, fechar, comDesfazer }: { a: EstadoDasAtracoes; id: string; origem: HTMLElement | null; celular: boolean; avisar: (t: string) => void; fechar: () => void; comDesfazer: ReturnType<typeof useDesfazerAdiado>['comDesfazer'] }) {
  const [releitura, setReleitura] = useState(0);
  const { dados } = a;
  const x = dados?.atracoes.find((y) => y.id === id) ?? null;
  if (!dados || !x) return null;
  const depois = () => {
    setReleitura((n) => n + 1);
    void a.carregarTotais();
  };
  return (
    <CardAberto origem={origem} titulo="cfg-ficha-atracao-titulo" fechar={fechar}>
      <FichaDaAtracao
        key={x.id}
        a={x}
        comOAcervo={false}
        dados={dados}
        pode={podeNasAtracoes(dados, celular)}
        celular={celular}
        avisar={avisar}
        releitura={releitura}
        recarregar={() => a.carregar(true)}
        carregarTotais={a.carregarTotais}
        conflitos={dados.conflitos ?? conflitosDasKeys(dados.atracoes)}
        remover={() => {
          fechar();
          removerComDesfazer(a, x, comDesfazer, avisar);
        }}
        desfazerImportacao={async (imp) => {
          try {
            avisar(avisoDaImportacaoDesfeita(x.nome, await desfazerImportacao(imp)));
          } catch (e) {
            avisar(e instanceof Error ? e.message : 'Não consegui desfazer a importação.');
          }
          depois();
        }}
        retomarImportacao={async (imp) => {
          await retomarComAviso(imp, x.nome, avisar);
          depois();
        }}
      />
    </CardAberto>
  );
}
