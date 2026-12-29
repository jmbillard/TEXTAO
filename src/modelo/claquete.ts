/* A Claquete com id (ADR 0015, #492): as regras de quem entra numa Claquete que já existe, sem banco. O servidor
   (servidor/claquetes.mjs) guarda as Claquetes e aplica estas regras; aqui ficam só as contas, para testar sozinhas.
   A praça é do roteiro e da Produção, não da Claquete: cada roteiro e cada card têm uma praça, e o que nasce sozinho
   segue a praça (a letra nova acha a anterior na mesma praça); associadas à mão (#494), as Produções de uma Claquete
   podem ser de praças diferentes (o card do filme e o da sessão que passa o filme). */
import { chaveDoNome, nomeESeloNaTela, nomeNaTela } from './versoesDoRoteiro.ts';
import { nomeComparavel } from './ligarPeloNome.ts';
import { lerDataDaClaquete } from './vocabularios.ts';
import { pracasRegistradas, semPracaNoFim, type Praca } from './pracas.ts';

/** Até quantos dias antes da letra nova a Claquete da letra anterior pode ter nascido. */
export const DIAS_DA_LETRA = 92;
const DIA_MS = 86_400_000;

/** A letra da chamada (B…Z) que vale: a guardada no roteiro; sem ela, a do fim do nome ("… B", "… B V2"); senão, a A. */
const LETRA = /^[B-Z]$/;

/**
 * O nome da claquete como a letra nova o procura: o nome no padrão (sem o código das versões, sem a praça no fim e sem
 * a versão do roteiro) e sem a letra da chamada no fim; e a letra ('A' sem letra).
 * @param letraGuardada a letra da meta do roteiro (#166), quando há
 */
export function nomeSemALetra(nome: string, letraGuardada?: string | null, pracas: readonly Praca[] = pracasRegistradas()): { chave: string; letra: string } {
  const k = chaveDoNome(String(nome ?? ''), pracas);
  const m = / ([B-Z])$/.exec(k);
  const chave = m ? k.slice(0, -2) : k;
  const letra = LETRA.test(letraGuardada ?? '') ? letraGuardada! : m ? m[1] : 'A';
  return { chave, letra };
}

/** A atração a escrever junto do nome do card ou do roteiro: '' quando o nome já a diz. Só conta como dito o que vem
    antes da data, como está (fora o código das versões); sem a data, o nome sem a praça do fim e sem a letra e a versão
    que o app reconhece. Na dúvida ("Plano B 28/12" não diz "Plano"), a atração aparece. */
export function atracaoAlemDoNome(atracao: string, nome: string): string {
  const data = lerDataDaClaquete(nome);
  const ditos = data ? [nomeNaTela(nome.slice(0, data.inicio))] : [nomeESeloNaTela(nome).nome, nomeESeloNaTela(semPracaNoFim(nome.trim())).nome];
  return ditos.some((d) => nomeComparavel(d) === nomeComparavel(atracao)) ? '' : atracao;
}

/** Uma Claquete guardada, como a regra da letra a vê. */
export interface ClaqueteParaALetra {
  id: string;
  /** o nome sem a letra (`nomeSemALetra`) de quando ela nasceu */
  chave: string;
  /** as praças dos roteiros e das Produções dela */
  pracas: readonly string[];
  /** quando ela nasceu (ISO) */
  criadaEm: string;
}

/**
 * A Claquete da letra anterior (ADR 0015): a letra nova (B, C…) entra na Claquete de mesmo nome sem a letra que tem
 * um roteiro ou uma Produção na mesma praça, a mais recente que nasceu até 92 dias antes. A A (sem letra) não procura: nasce numa Claquete nova.
 * @returns o id, ou null
 */
export function claqueteDaLetraAnterior(
  candidatas: readonly ClaqueteParaALetra[],
  nova: { chave: string; letra: string; praca: string; quando: string },
): string | null {
  if (nova.letra === 'A' || !nova.chave) return null;
  const ate = Date.parse(nova.quando);
  if (!Number.isFinite(ate)) return null;
  const desde = ate - DIAS_DA_LETRA * DIA_MS;
  const achada = candidatas
    .filter((c) => c.chave === nova.chave && c.pracas.includes(nova.praca))
    .filter((c) => {
      const t = Date.parse(c.criadaEm);
      return t >= desde && t <= ate;
    })
    .sort((a, b) => Date.parse(b.criadaEm) - Date.parse(a.criadaEm) || b.id.localeCompare(a.id))[0];
  return achada?.id ?? null;
}
