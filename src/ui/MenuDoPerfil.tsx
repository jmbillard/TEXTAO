import { useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { TourDestaTela } from '../tour/useTourDasTelas';
import { minhasAreasDeTrabalho, minhasPaginasDaConfiguracao, novidadesNoQuadro, papelDeQuemUsa, souAdministrador } from '../dados/armazenamento';
import { iniciais } from '../dados/cores';
import { sair, type Identidade } from '../dados/identidade';
import type { IdDaPagina } from '../modelo/paginasDaConfiguracao';
import type { Pessoa } from '../modelo/tipos';
import { AREAS } from '../modelo/areas';
import { hashDaVitrine, podeVerAVitrine } from '../modelo/vitrine';
import { Icone, type NomeIcone } from './icones';
import { EscolhaDoTema } from './PaginaDasPreferencias';
import { RecomecarADemo } from './RecomecarADemo';
import './menuDoPerfil.css';

/* O menu do perfil (o avatar da barra do topo), enxuto: quem é (o nome, o e-mail e o Sair na mesma linha), os papéis, o
   Tema e os caminhos (o Tour desta tela, as Preferências, a Configuração e a Vitrine). As outras escolhas de cada pessoa
   moram na Configuração › Preferências (`PaginaDasPreferencias`). */

/** Uma linha dos caminhos do menu: um botão (`ir`) ou um link (`href`). */
export interface CaminhoDoMenu {
  nome: string;
  icone: NomeIcone;
  ir?: () => void;
  href?: string;
  /** o `data-tour` da linha (o "Tour desta tela", #436) */
  tour?: string;
  /** a bolinha de novidade, com o que ela diz (as novidades nas Pessoas, #77) */
  ponto?: string;
}

/** O miolo do menu: sem `pessoa`, o `children` (o formulário de quem ainda não se identificou) no lugar dela. Na
    demonstração, o Sair desce para o `pe` (#577). */
export function MenuDoPerfil({ pessoa, sair, areas = [], papel, caminhos, aoIr, pe, children }: { pessoa?: { nome: string; email: string }; sair?: () => void; areas?: string[]; papel?: string; caminhos: CaminhoDoMenu[]; aoIr?: () => void; pe?: ReactNode; children?: ReactNode }) {
  return (
    <div className="menu-perfil">
      {pessoa ? (
        <div className="menu-perfil-quem">
          <div className="menu-perfil-quem-texto">
            <strong>{pessoa.nome}</strong>
            <span className="menu-perfil-email">{pessoa.email}</span>
          </div>
          {sair && (
            <button type="button" className="botao-texto perfil-sair" onClick={sair}>
              Sair
            </button>
          )}
        </div>
      ) : (
        children
      )}
      {(areas.length > 0 || papel) && (
        <span className="perfil-areas" aria-label="Suas áreas e o seu papel">
          {areas.map((a) => (
            <span key={a}>{a}</span>
          ))}
          {papel && <span className="adm">{papel}</span>}
        </span>
      )}
      <EscolhaDoTema />
      <ul className="menu-perfil-caminhos">
        {caminhos.map((c) => {
          const miolo = (
            <>
              <Icone nome={c.icone} tam={16} />
              {c.nome}
              {c.ponto && <i className="ponto tem perfil-ponto" role="img" aria-label={c.ponto} />}
            </>
          );
          const ir = () => {
            aoIr?.();
            c.ir?.();
          };
          return (
            <li key={c.nome}>
              {c.href ? (
                <a className="perfil-link" href={c.href} onClick={ir}>
                  {miolo}
                </a>
              ) : (
                <button type="button" className="perfil-link" data-tour={c.tour} onClick={ir}>
                  {miolo}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {pe}
    </div>
  );
}

/** As áreas de trabalho da pessoa (#105), em etiquetas, e o papel dela (#203). Com uma área só, só o papel. */
function areasEPapel(): { areas: string[]; papel?: string } {
  const minhas = minhasAreasDeTrabalho();
  const papel = papelDeQuemUsa();
  return {
    areas: minhas.length > 1 ? AREAS.filter((a) => minhas.includes(a.id)).map((a) => a.nome) : [],
    papel: papel ? (papel.id === 'convidado' ? 'Convidado · só vê' : papel.nome) : undefined,
  };
}

/** Quem está usando, no avatar da barra do topo. Com login na porta, só mostra; sem ele, deixa a pessoa se identificar.
    `configuracao` abre a Configuração (sem página, a primeira; com ela, as Preferências). */
export function Perfil({ identidade, definirPerfil, filmes, configuracao }: { identidade: Identidade | null; definirPerfil: (p: Pessoa) => void; filmes?: () => void; configuracao?: (pagina?: IdDaPagina) => void }) {
  const [aberto, setAberto] = useState(false);
  const tourDestaTela = useContext(TourDestaTela);
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const caixa = useRef<HTMLDivElement>(null);
  const vitrine = podeVerAVitrine({ admin: souAdministrador(), dev: import.meta.env.DEV });
  // a Configuração além das Preferências (que são de todo mundo)
  const temConfiguracao = !!configuracao && minhasPaginasDaConfiguracao().length > 1;
  // o pontinho: há novidade no quadro (quem entrou, quem saiu), só para administradores (#77)
  const novidade = temConfiguracao ? novidadesNoQuadro() : 0;
  useEffect(() => {
    setNome(identidade?.nome ?? '');
    setEmail(identidade?.email ?? '');
  }, [identidade]);
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => !caixa.current?.contains(e.target as Node) && setAberto(false);
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && setAberto(false);
    window.addEventListener('pointerdown', fora, true);
    window.addEventListener('keydown', tecla);
    return () => {
      window.removeEventListener('pointerdown', fora, true);
      window.removeEventListener('keydown', tecla);
    };
  }, [aberto]);

  const logada = identidade?.origem === 'acesso' || identidade?.origem === 'senha' || identidade?.origem === 'demo' ? identidade : null;
  const demo = logada?.origem === 'demo';
  const sairDoPerfil = logada ? () => void sair(logada.origem) : undefined;
  const caminhos: CaminhoDoMenu[] = [
    // #436: o "Tour desta tela" também aqui, o mesmo do "?" (que não aparece no celular)
    ...(tourDestaTela ? [{ nome: 'Tour desta tela', icone: 'etapas' as const, ir: tourDestaTela, tour: 'desta-tela' }] : []),
    ...(filmes ? [{ nome: 'Filmes', icone: 'filme' as const, ir: filmes }] : []),
    ...(configuracao ? [{ nome: 'Preferências', icone: 'pessoa' as const, ir: () => configuracao('preferencias') }] : []),
    ...(temConfiguracao ? [{ nome: 'Configuração', icone: 'ajustes' as const, ir: () => configuracao(), ponto: novidade ? 'há novidade nas Pessoas' : undefined }] : []),
    // #445: a Vitrine, o catálogo das peças com as variações: só o administrador (e no desenvolvimento)
    ...(vitrine ? [{ nome: 'Vitrine', icone: 'paginas' as const, href: hashDaVitrine() }] : []),
  ];

  return (
    <div className="perfil" ref={caixa}>
      <button
        className={`perfil-botao ${identidade ? '' : 'falta'} ${novidade ? 'com-novidade' : ''}`}
        aria-haspopup="dialog"
        aria-expanded={aberto}
        title="Seu perfil"
        aria-label={novidade ? `${identidade?.nome ?? 'Perfil'} · ${novidade === 1 ? 'uma novidade' : `${novidade} novidades`} nas Pessoas` : undefined}
        onClick={() => setAberto((v) => !v)}
      >
        {identidade ? (
          <>
            <span className="perfil-avatar">{iniciais(identidade.nome)}</span>
            <span className="perfil-nome">{identidade.nome}</span>
          </>
        ) : (
          'Quem é você?'
        )}
      </button>
      {aberto && (
        <div className="perfil-painel" role="dialog" aria-label="Seu perfil">
          {/* a área que rola fica dentro do raio do painel (#254) */}
          <div className="perfil-painel-rolar">
            <MenuDoPerfil
              pessoa={logada ?? undefined}
              sair={demo ? undefined : sairDoPerfil}
              {...(logada ? areasEPapel() : {})}
              caminhos={caminhos}
              aoIr={() => setAberto(false)}
              pe={
                demo && (
                  <div className="menu-perfil-pe">
                    {/* #586: o Recomeçar também aqui, só do administrador (no "ver como", não) */}
                    {souAdministrador() && <RecomecarADemo noMenu />}
                    {/* na demonstração (#577), o Sair desce para o fim do menu: trocar de pessoa é pela etiqueta do topo */}
                    <button type="button" className="botao-texto perfil-sair" onClick={sairDoPerfil}>
                      Sair
                    </button>
                  </div>
                )
              }
            >
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!nome.trim()) return;
                  definirPerfil({ nome, email });
                  setAberto(false);
                }}
              >
                <label htmlFor="perfil-nome">Seu nome</label>
                <input id="perfil-nome" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Como assina os roteiros" autoFocus autoComplete="name" />
                <label htmlFor="perfil-email">E-mail da empresa</label>
                <input id="perfil-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="opcional" autoComplete="email" />
                <p className="suave pequeno">Fica só neste navegador e assina os roteiros que você escrever.</p>
                <button className="botao primario" disabled={!nome.trim()}>
                  Salvar
                </button>
              </form>
            </MenuDoPerfil>
          </div>
        </div>
      )}
    </div>
  );
}
