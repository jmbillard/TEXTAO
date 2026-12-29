import { pedePermissao, type IdDaPagina, type PaginaDaConfiguracao } from '../modelo/paginasDaConfiguracao';
import { hashDaVitrine } from '../modelo/vitrine';
import type { NomeIcone } from './icones';

/** Uma linha dos caminhos do menu do perfil: um botão (`ir`) ou um link (`href`). */
export interface CaminhoDoMenu {
  nome: string;
  icone: NomeIcone;
  ir?: () => void;
  href?: string;
  /** o `data-tour` da linha (o "Tour desta tela", #436, e os Atalhos): o clique nela não encerra o tour da revisão, como nas outras linhas */
  tour?: string;
  /** a tecla que faz o mesmo, na ponta da linha */
  tecla?: string;
  /** a bolinha de novidade, com o que ela diz (as novidades nas Pessoas, #77) */
  ponto?: string;
}

/** Os caminhos do menu do perfil, na ordem: o Tour desta tela (#436, quando a tela tem tour), os
    Atalhos dela (#645, menos no celular), os Filmes (na barra do
    Redator e do Editor), a Configuração (quando a pessoa vê alguma página que pede permissão) ou, para quem não vê
    nenhuma, as Preferências (as duas abrem a mesma tela: nunca vão as duas linhas), e a Vitrine (#445, só o administrador e o desenvolvimento). Com novidade nas Pessoas (#77), a
    Configuração leva a bolinha e abre a página Pessoas; sem ela, a primeira página. */
export function caminhosDoMenu({ tour, atalhos, filmes, configuracao, paginas, novidade, vitrine }: { tour?: () => void; atalhos?: () => void; filmes?: () => void; configuracao: (pagina?: IdDaPagina) => void; paginas: readonly Pick<PaginaDaConfiguracao, 'permissoes'>[]; novidade: number; vitrine: boolean }): CaminhoDoMenu[] {
  const caminhos: CaminhoDoMenu[] = [];
  // #436: o "Tour desta tela" também aqui, o mesmo do cartão dos atalhos (que não abre no celular)
  if (tour) caminhos.push({ nome: 'Tour desta tela', icone: 'etapas', ir: tour, tour: 'desta-tela' });
  if (atalhos) caminhos.push({ nome: 'Atalhos', icone: 'teclado', ir: atalhos, tour: 'atalhos', tecla: '?' });
  if (filmes) caminhos.push({ nome: 'Filmes', icone: 'filme', ir: filmes });
  if (!paginas.some(pedePermissao)) caminhos.push({ nome: 'Preferências', icone: 'pessoa', ir: () => configuracao('preferencias') });
  else caminhos.push(novidade ? { nome: 'Configuração', icone: 'ajustes', ir: () => configuracao('pessoas'), ponto: 'há novidade nas Pessoas' } : { nome: 'Configuração', icone: 'ajustes', ir: () => configuracao() });
  if (vitrine) caminhos.push({ nome: 'Vitrine', icone: 'paginas', href: hashDaVitrine() });
  return caminhos;
}
