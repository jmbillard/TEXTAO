import { apelidoDaProducao, apelidoDoRoteiro, versoesAMaoDaProducao, versoesAMaoDoRoteiro } from '../dados/apelidos';
import type { ReactNode } from 'react';
import type { ClaqueteParaEscolher } from '../modelo/pauta';
import type { CardDaProducao } from '../modelo/producoesPorPraca';
import { semPracaNoFim } from '../modelo/pracas';
import { naPauta, semAcento } from '../modelo/vocabularios';
import { nomeESeloNaTela, nomeSemOCodigoSolto, sufixoDasVersoes, versoesDaChamada, type VersoesDaChamada } from '../modelo/versoesDoRoteiro';
import type { Resumo } from '../dados/armazenamento';
import { DE_ONDE, SufixoDasVersoes } from './CodigoDasVersoes';
import './apelido.css';

/* O nome da claquete com as versões que ela sabe (#120, #152), nas fichas, nos cards e no editor. O apelido é um por
   claquete, com ou sem roteiro no PROMeiro, e vale só dentro dele: o Trello e o Teable continuam com a claquete
   original. As versões que valem (#334): as feitas à mão no apelido (ou o código digitado no apelido), senão as da
   planilha da edição, senão o código entre parênteses no nome da claquete, senão as das artes do roteiro. O apelido se dá no título do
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

/** As versões que a claquete de uma Produção sabe, nas listas "Para escalar" e "Em produção": as mesmas entradas do
    card, com o apelido e o feito à mão da Claquete dela.
    @param dia o dia das etiquetas quando a claquete não tem data; '' sem dia */
export function versoesDaClaqueteParaEscolher(c: ClaqueteParaEscolher, dia = ''): VersoesDaChamada {
  const comApelido = c.comApelido ?? c.producoes[0];
  return versoesDaChamada({ lidas: c.versoesLidas ?? [], claquete: semPracaNoFim(c.claquete), planilha: planilhaDaClaquete(c.claquete, c.planilha), apelido: apelidoDaProducao(comApelido), mao: versoesAMaoDaProducao(comApelido), dia });
}

/** O nome à vista é a claquete (na caixinha, vai na mono), e não o que entra no lugar dela: o apelido, o título do filme. */
export const ehAClaquete = (claquete: string | null | undefined, ...noLugar: (string | null | undefined)[]): boolean => !!claquete && !noLugar.some(Boolean);

/** O nome da claquete com o sufixo das versões que ela sabe (#152), colado no fim: o código uma vez só, no padrão, com a
    dica do significado e de onde veio. Com a opção desligada, só o nome. Depois, o selo da versão (#508): a letra e a
    versão do roteiro saem do texto do nome e vão só no selo.
    @param marca a letra e a versão guardadas no roteiro ('' na A V1; sem elas, vale a que o nome diz)
    @param comSelo sem ele, quem chama põe o selo (o título do card, que o leva no fim)
    @param naPauta nas listas da pauta, o código solto do nome ("28/12 AH") também dá lugar ao sufixo
    @param daProducao com `naPauta`, o nome é o da Produção: a letra sozinha no fim é a da chamada, e fica
    @param deQueTexto de onde veio o código que está escrito na própria claquete, no lugar de "da planilha da edição"
    @param comoNome quem desenha o texto do nome (a Agenda, em até três linhas) */
export function NomeDaClaquete({ nome, versoes, marca = '', comSelo = true, naPauta = false, daProducao = false, deQueTexto, comoNome }: { nome: string; versoes?: VersoesDaChamada; marca?: string; comSelo?: boolean; naPauta?: boolean; daProducao?: boolean; deQueTexto?: string; comoNome?: (nome: string) => ReactNode }) {
  const naTela = nomeESeloNaTela(naPauta ? nomeSemOCodigoSolto(nome, versoes?.lista ?? [], daProducao) : nome, marca);
  return (
    <>
      {comoNome ? comoNome(naTela.nome) : naTela.nome}
      <SufixoDaClaquete versoes={versoes} deQueTexto={deQueTexto} />
      {comSelo && <SeloDaVersao marca={naTela.selo} />}
    </>
  );
}

/** O que a busca da Pauta e do Montar lê de uma claquete, sem acento: o nome guardado e o que o `NomeDaClaquete` mostra, com
    o código das versões, também sem a praça no fim. */
export function claqueteParaBuscar(nome: string, versoes?: VersoesDaChamada, daProducao = false): string {
  const lista = versoes?.lista ?? [];
  const naTela = nomeESeloNaTela(nomeSemOCodigoSolto(nome, lista, daProducao));
  const comOCodigo = (n: string) => [n, sufixoDasVersoes(lista), naTela.selo].filter(Boolean).join(' ');
  return semAcento([nome, comOCodigo(naTela.nome), comOCodigo(semPracaNoFim(naTela.nome))].join('\n'));
}

/** O selo da versão (#508): a letra e a versão do roteiro no fim do título e da claquete ("B", "V2", "B V2"), em todo
    lugar onde eles aparecem; nada na A V1. Sempre aparece quando há o que dizer: a letra e a versão saem do texto do nome
    (`nomeESeloNaTela`). É outra coisa que o código das versões da chamada, que vem antes, e que o selo da faixa etária.
    @param marca a de `nomeESeloNaTela` ('' na A V1) */
export function SeloDaVersao({ marca, noTitulo = false }: { marca: string; /** a medida do título do card (#459: a pastilha depois do "(PAH)") */ noTitulo?: boolean }) {
  if (!marca) return null;
  const selo = (
    <span className={noTitulo ? 'selo-da-versao cu-versao pa-versao' : 'selo-da-versao no-nome'} title={`A versão do roteiro: ${marca} (a A e a V1 não aparecem)`}>
      {marca}
    </span>
  );
  // depois do nome, com o espaço do texto (o nome se lê "FESTA 12/12 V2" ao copiar); no título do card, colado (#459)
  return noTitulo ? selo : <> {selo}</>;
}

/** Só o sufixo das versões que a claquete sabe (#152), para o nome que a tela já escreve (com o marca-texto, a
    digitação): o código e a dica de onde veio. */
export function SufixoDaClaquete({ versoes, deQueTexto }: { versoes?: VersoesDaChamada; deQueTexto?: string }) {
  const de = versoes?.de === 'planilha' && deQueTexto ? deQueTexto : versoes?.de ? DE_ONDE[versoes.de] : undefined;
  return <SufixoDasVersoes versoes={versoes?.lista ?? []} de={de} />;
}
