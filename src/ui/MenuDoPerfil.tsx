import { useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { TourDestaTela } from '../tour/useTourDasTelas';
import { minhasAreasDeTrabalho, minhasPaginasDaConfiguracao, novidadesNoQuadro, papelDeQuemUsa, souAdministrador } from '../dados/armazenamento';
import { iniciais } from '../dados/cores';
import { sair, type Identidade } from '../dados/identidade';
import type { IdDaPagina } from '../modelo/paginasDaConfiguracao';
import type { Pessoa } from '../modelo/tipos';
import { AREAS } from '../modelo/areas';
import { podeVerAVitrine } from '../modelo/vitrine';
import { useFecharFora } from './BalaoDeEscolha';
import { useQueSai } from './porCima';
import { caminhosDoMenu, type CaminhoDoMenu } from './caminhosDoMenu';
import { Icone } from './icones';
import { EscolhaDoTema } from './EscolhaDoTema';
import { RecomecarADemo } from './RecomecarADemo';
import { TextoDaBolinha } from './TextoDaBolinha';
import { useAbrirOsAtalhos } from './Atalhos';
import { useMedia } from './useMedia';
import { TELA_DE_CELULAR } from './util';
import './menuDoPerfil.css';

/* O menu do perfil (o avatar da barra do topo), enxuto: quem é (o nome, o e-mail e o Sair na mesma linha), os papéis, o
   Tema e os caminhos (`caminhosDoMenu`: o Tour desta tela, os Atalhos, os Filmes, a Configuração ou as Preferências e a Vitrine). As
   outras escolhas de cada pessoa moram na Configuração › Preferências (`PaginaDasPreferencias`). */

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
          {/* a área com o nome do papel (Editor, Redator) não se repete ao lado dele */}
          {areas.filter((a) => a !== papel).map((a) => (
            <span key={a}>{a}</span>
          ))}
          {papel && <span className="adm">{papel}</span>}
        </span>
      )}
      <EscolhaDoTema cheio />
      <ul className="menu-perfil-caminhos">
        {caminhos.map((c) => {
          const miolo = (
            <>
              <Icone nome={c.icone} tam={16} />
              {c.nome}
              {c.tecla && <kbd className="menu-atalho perfil-tecla">{c.tecla}</kbd>}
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
    `configuracao` abre a Configuração (sem página, a primeira; com ela, aquela página). */
export function Perfil({ identidade, definirPerfil, filmes, configuracao }: { identidade: Identidade | null; definirPerfil: (p: Pessoa) => void; filmes?: () => void; configuracao: (pagina?: IdDaPagina) => void }) {
  const [aberto, setAberto] = useState(false);
  const tourDestaTela = useContext(TourDestaTela);
  const abrirOsAtalhos = useAbrirOsAtalhos();
  // no celular não há teclado: a linha não aparece
  const noCelular = useMedia(TELA_DE_CELULAR);
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const caixa = useRef<HTMLDivElement>(null);
  // o pontinho: há novidade no quadro (quem entrou, quem saiu), só para administradores (#77)
  const novidade = novidadesNoQuadro();
  useEffect(() => {
    setNome(identidade?.nome ?? '');
    setEmail(identidade?.email ?? '');
  }, [identidade]);
  const fechar = useCallback(() => setAberto(false), []);
  const botao = useRef<HTMLButtonElement>(null);
  useFecharFora(caixa, aberto, fechar, { de: botao.current ?? undefined });
  const queSai = useQueSai<HTMLDivElement>();

  const logada = identidade?.origem === 'acesso' || identidade?.origem === 'senha' || identidade?.origem === 'demo' ? identidade : null;
  const demo = logada?.origem === 'demo';
  const sairDoPerfil = logada ? () => void sair(logada.origem) : undefined;
  const caminhos = caminhosDoMenu({
    tour: tourDestaTela ?? undefined,
    atalhos:
      abrirOsAtalhos && !noCelular
        ? () => {
            // o menu fecha com a linha: o cartão devolve o foco ao botão do perfil
            caixa.current?.querySelector<HTMLElement>('.perfil-botao')?.focus({ preventScroll: true });
            abrirOsAtalhos();
          }
        : undefined,
    filmes,
    configuracao,
    paginas: minhasPaginasDaConfiguracao(),
    novidade,
    vitrine: podeVerAVitrine({ admin: souAdministrador(), dev: import.meta.env.DEV }),
  });

  return (
    <div className="perfil" ref={caixa}>
      <button
        ref={botao}
        className={`perfil-botao ${identidade ? '' : 'falta'} ${novidade ? 'com-novidade' : ''}`}
        aria-haspopup="dialog"
        aria-expanded={aberto}
        title="Seu perfil"
        aria-label={novidade ? `${identidade?.nome ?? 'Perfil'} · ${novidade === 1 ? 'uma novidade' : `${novidade} novidades`} nas Pessoas` : undefined}
        onClick={() => setAberto((v) => !v)}
      >
        {identidade ? (
          <>
            <span className="perfil-avatar"><TextoDaBolinha texto={iniciais(identidade.nome)} /></span>
            <span className="perfil-nome">{identidade.nome}</span>
          </>
        ) : (
          'Quem é você?'
        )}
      </button>
      {aberto && (
        <div ref={queSai} className="perfil-painel" role="dialog" aria-label="Seu perfil">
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
