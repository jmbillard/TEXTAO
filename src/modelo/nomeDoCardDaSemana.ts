/** O nome do card da semana da Sessão da Tarde (a regra do nó "Sessão da Tarde" do CARDS): "SESSÃO DA TARDE DD/MM A
    DD/MM - TÍTULOS", do primeiro ao último dia da semana com filme ("AAAA-MM-DD"); um dia só, sem o "A". O servidor dá
    esse nome ao card, e a criação dos cards na prévia o mostra antes de o card existir. */
export function nomeDoCardDaSemana(de: string, ate: string): string {
  const ddmm = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;
  return `SESSÃO DA TARDE ${ddmm(de)}${ate !== de ? ` A ${ddmm(ate)}` : ''} - TÍTULOS`;
}
