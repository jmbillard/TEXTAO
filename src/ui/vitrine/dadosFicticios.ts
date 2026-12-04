/* Os dados fictícios da Vitrine (#445), também a base dos protótipos (#446, `prototipos/`): nenhum nome real, os
   e-mails em `@exemplo.com`. */
import type { CardDaProducao } from '../../modelo/producoesPorPraca';
import type { PessoaDoCard } from '../pecasDoCard';

export const nada = () => {};
export const HOJE = '2026-12-04';
export const ANA: PessoaDoCard = { nome: 'Ana Exemplo', email: 'ana.exemplo@exemplo.com', papel: 'Designer' };
export const BETO: PessoaDoCard = { nome: 'Beto Fictício', email: 'beto.ficticio@exemplo.com', papel: 'Redator' };
export const CLARA: PessoaDoCard = { nome: 'Clara Modelo', email: 'clara.modelo@exemplo.com', papel: 'Editor' };
export const POSTER = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 90"><rect width="60" height="90" fill="#2b3a55"/><circle cx="30" cy="34" r="14" fill="#f2b33d"/><rect x="10" y="62" width="40" height="5" fill="#fff"/><rect x="16" y="71" width="28" height="4" fill="#fff" opacity=".6"/></svg>')}`;

export const card = (c: Partial<CardDaProducao>): CardDaProducao => ({
  id: 'vitrine-1',
  claquete: 'Show da Noite 05/12 SP',
  atracao: 'Show da Noite',
  praca: 'SP',
  etapa: 'produzindo',
  marcador: '',
  designers: [ANA.nome],
  artes: { aProduzir: 3, entregues: 1, lista: [{ nome: 'HOJE', feita: true }, { nome: 'AMANHÃ', feita: false }, { nome: 'DOMINGO', feita: false }] },
  alta: false,
  prazo: '2026-12-05T15:00:00-03:00',
  exibe: '2026-12-05',
  semCard: false,
  entregaEm: null,
  ...c,
});
