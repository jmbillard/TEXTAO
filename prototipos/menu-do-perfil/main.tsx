/* Protótipo: o menu do perfil enxuto e a página nova Configuração › Preferências.
   Pergunta: "o menu do perfil fica pequeno se as escolhas de cada pessoa forem para uma página da Configuração?"
   A: o menu de hoje (o `Perfil` de verdade, sem servidor: sem os papéis, sem a Vitrine e sem o Tour desta tela; as
   capturas do menu de hoje do administrador vêm do app rodando). B e C: o menu novo, com e sem o
   Tema. D: o menu novo e a Configuração como uma Designer a vê. Dados fictícios.
   Montar: npm run prototipo -- menu-do-perfil */
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { IdDaPagina, PaginaDaConfiguracao } from '../../src/modelo/paginasDaConfiguracao';
import { ir, useMoldura } from '../base/moldura';
import { Perfil } from '../../src/ui/Biblioteca';
import { ColunaDaConfiguracao, type ResumoDaPagina } from '../../src/ui/ColunaDaConfiguracao';
import { DesenhosDeCursor } from '../../src/ui/cursores';
import { useTelaDeCelular } from '../../src/ui/faixa';
import { BotaoDeVoltar, MarcaDoTopo } from '../../src/ui/pecas';
import { MenuDoPerfil } from './novas/MenuDoPerfil';
import { PaginaDasPreferencias } from './novas/PaginaDasPreferencias';

const ANA = { nome: 'Ana Exemplo', email: 'ana.exemplo@exemplo.com' };
const nada = () => {};

const PREFERENCIAS = { id: 'preferencias', nome: 'Preferências', icone: 'pessoa', quem: 'cada pessoa, as suas', permissoes: [] } as unknown as PaginaDaConfiguracao;
const p = (id: string, nome: string, icone: string, noPe = false) => ({ id, nome, icone, quem: '', permissoes: [], noPe }) as unknown as PaginaDaConfiguracao;
const DO_ADMIN = [PREFERENCIAS, p('pessoas', 'Pessoas e papéis', 'pessoas'), p('atracoes', 'Atrações', 'atracao'), p('padeiros', 'Padeiros', 'chave'), p('edicao', 'Edição', 'edicao'), p('design', 'Design', 'arte'), p('filmes', 'Filmes', 'filme'), p('trello', 'Trello e praças', 'trello'), p('teams', 'Teams', 'fala'), p('sistema', 'Sistema', 'ajustes', true)];
const DA_DESIGNER = [PREFERENCIAS, p('atracoes', 'Atrações', 'atracao')];
const OK: ResumoDaPagina = { n: 0, cor: 'ok', destaque: '', partes: [] };
const RESUMOS = Object.fromEntries(DO_ADMIN.map((x) => [x.id, OK])) as Record<IdDaPagina, ResumoDaPagina>;

/** O menu de hoje: o `Perfil` de verdade, aberto ao chegar. */
function PerfilDeHoje({ aberto }: { aberto: boolean }) {
  useEffect(() => {
    if (aberto) requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('.perfil-botao[aria-expanded="false"]')?.click());
  }, []);
  return <Perfil identidade={{ ...ANA, origem: 'acesso' }} definirPerfil={nada} configuracao={nada} correcoes={nada} />;
}

/** O menu novo, aberto de começo (o avatar abre e fecha). */
function PerfilNovo({ comTema, designer, abertoDeComeco }: { comTema: boolean; designer: boolean; abertoDeComeco: boolean }) {
  const [aberto, setAberto] = useState(abertoDeComeco);
  return (
    <div className="perfil">
      <button className="perfil-botao" aria-haspopup="dialog" aria-expanded={aberto} title="Seu perfil" onClick={() => setAberto((v) => !v)}>
        <span className="perfil-avatar">AE</span>
        <span className="perfil-nome">{ANA.nome}</span>
      </button>
      {aberto && (
        <div className="perfil-painel" role="dialog" aria-label="Seu perfil">
          <div className="perfil-painel-rolar">
            <MenuDoPerfil
              nome={ANA.nome}
              email={ANA.email}
              areas={designer ? [] : ['Designer', 'Redator', 'Editor']}
              papel={designer ? 'Designer' : 'Administrador'}
              comTema={comTema}
              tour={nada}
              preferencias={() => ir('preferencias')}
              configuracao={() => ir('configuracao')}
              vitrine={designer ? undefined : nada}
              sair={nada}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function Topo({ alt, aberto = false }: { alt: string; aberto?: boolean }) {
  return (
    <header className="barra-topo">
      <MarcaDoTopo hoje={() => ir('menu')} />
      <span className="espaco" />
      {alt === 'A' ? <PerfilDeHoje aberto={aberto} /> : <PerfilNovo comTema={alt === 'B'} designer={alt === 'D'} abertoDeComeco={aberto} />}
    </header>
  );
}

function Configuracao({ naLista, designer }: { naLista: boolean; designer: boolean }) {
  const celular = useTelaDeCelular();
  const lista = celular && naLista;
  return (
    <div className="cfg-casca">
      {(!celular || lista) && <ColunaDaConfiguracao paginas={designer ? DA_DESIGNER : DO_ADMIN} aberta={'preferencias' as IdDaPagina} resumos={RESUMOS} irPara={() => ir('preferencias')} celular={celular} />}
      {!lista && (
        <main className="cfg" data-pagina="preferencias">
          {celular && <BotaoDeVoltar className="cfg-voltar" rotulo="Configuração" voltar={() => ir('configuracao')} />}
          <PaginaDasPreferencias email={ANA.email} nome="Ana" />
        </main>
      )}
    </div>
  );
}

function Prototipo() {
  const { tela, alt } = useMoldura();
  const celular = useTelaDeCelular();
  const a = alt ?? 'A';
  const naConfiguracao = tela === 'preferencias' || tela === 'configuracao';
  return (
    <>
      <DesenhosDeCursor />
      {!naConfiguracao ? (
        <div className="pagina">
          <Topo key={a} alt={a} aberto />
        </div>
      ) : celular ? (
        <div className="pagina configuracao no-celular">
          <Topo key={a} alt={a} />
          <div data-corpo><Configuracao naLista={tela === 'configuracao'} designer={a === 'D'} /></div>
        </div>
      ) : (
        <div className="pagina configuracao">
          <Topo key={a} alt={a} />
          <div data-corpo><Configuracao naLista={tela === 'configuracao'} designer={a === 'D'} /></div>
        </div>
      )}
    </>
  );
}

createRoot(document.getElementById('raiz')!).render(<Prototipo />);
