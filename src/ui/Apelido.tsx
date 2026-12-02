import { apelidoDaProducao, apelidoDoRoteiro, versoesAMaoDaProducao, versoesAMaoDoRoteiro } from '../dados/apelidos';
import type { CardDaProducao } from '../modelo/producoesPorPraca';
import { semPracaNoFim } from '../modelo/pracas';
import { naPauta } from '../modelo/vocabularios';
import { nomeNaTela, versoesDaChamada, type VersoesDaChamada } from '../modelo/versoesDoRoteiro';
import type { Resumo } from '../dados/armazenamento';
import { DE_ONDE, SufixoDasVersoes } from './CodigoDasVersoes';
import { marcaDepoisDoNome } from '../modelo/letraEVersao';
import './apelido.css';

/* O nome da claquete com as versões que ela sabe (#120, #152), nas fichas, nos cards e no editor. O apelido é um por
   claquete, com ou sem roteiro no PROMeiro, e vale só dentro dele: o Trello e o Teable continuam com a claquete
   original. As versões que valem (#334): as feitas à mão no apelido (ou o código digitado no apelido), senão as da
   planilha da edição, senão as das artes do roteiro. O nome da claquete não dá versão. O apelido se dá no título do
   card (o `TituloDoCard`). */

/** A claquete como a planilha da edição a escreve (#334): a que o servidor achou na pauta pela chave e, sem ela, a da
    pauta que o navegador conhece (o vocabulário). '' sem a linha na planilha. */
export const planilhaDaClaquete = (claquete: string, doServidor?: string): string => doServidor || (claquete ? naPauta(claquete).claquete : '');

/** As versões que a claquete do roteiro sabe, como a agenda mostra: as feitas à mão no apelido, as da planilha ou as
    lidas do roteiro, pela mesma regra do servidor (versoesDaChamada), na hora em que o apelido muda. */
export function versoesDoResumo(r: Pick<Resumo, 'id' | 'meta' | 'versoesLidas' | 'versoesDaChamada' | 'planilha'>): VersoesDaChamada {
  if (!r.versoesLidas && r.versoesDaChamada) return r.versoesDaChamada;
  const claquete = r.meta.claquete ?? '';
  return versoesDaChamada({ lidas: r.versoesLidas ?? [], claquete, planilha: planilhaDaClaquete(claquete, r.planilha), apelido: apelidoDoRoteiro(r.id), mao: versoesAMaoDoRoteiro(r.id), dia: r.meta.dataExibicao ?? '' });
}

/** As versões que a claquete da Produção sabe, como o card da tela de produções mostra (#121, #154): pela mesma regra do
    servidor, com as versões lidas do roteiro que vêm no card, na hora em que o apelido da claquete muda. */
export function versoesDoCard(c: Pick<CardDaProducao, 'id' | 'claquete' | 'exibe' | 'versoesLidas' | 'versoesDaChamada' | 'planilha'>): VersoesDaChamada | undefined {
  if (!c.versoesLidas) return c.versoesDaChamada;
  return versoesDaChamada({ lidas: c.versoesLidas, claquete: semPracaNoFim(c.claquete ?? ''), planilha: planilhaDaClaquete(c.claquete ?? '', c.planilha), apelido: apelidoDaProducao(c.id), mao: versoesAMaoDaProducao(c.id), dia: c.exibe ?? '' });
}

/** O nome da claquete com o sufixo das versões que ela sabe (#152), colado no fim: o código uma vez só, no padrão, com a
    dica do significado e de onde veio. Com a opção desligada, só o nome. */
export function NomeDaClaquete({ nome, versoes, marca = '' }: { nome: string; versoes?: VersoesDaChamada; marca?: string }) {
  return (
    <>
      {nomeNaTela(nome)}
      <SufixoDaClaquete versoes={versoes} />
      <MarcaDaLetraEVersao marca={marca} nome={nome} />
    </>
  );
}

/** A letra e a versão do roteiro depois do nome (#156, #166): só o que não é o início ("B", "V2", "B V2"; nada na A
    V1) e não de novo, se o nome já diz. É outra coisa que o código das versões da chamada, que vem antes.
    @param marca a de `marcaDaLetraEVersao` ('' na A V1) */
export function MarcaDaLetraEVersao({ marca, nome }: { marca: string; nome: string }) {
  const mostrar = marcaDepoisDoNome(marca, nome);
  if (!mostrar) return null;
  return (
    <span className="marca-letra-versao" title={`Letra e versão do roteiro: ${mostrar}`}>
      {' '}
      {mostrar}
    </span>
  );
}

/** Só o sufixo das versões que a claquete sabe (#152), para o nome que a tela já escreve (com o marca-texto, a
    digitação): o código e a dica de onde veio. */
export function SufixoDaClaquete({ versoes }: { versoes?: VersoesDaChamada }) {
  return <SufixoDasVersoes versoes={versoes?.lista ?? []} de={versoes?.de ? DE_ONDE[versoes.de] : undefined} />;
}
