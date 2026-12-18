/* Peça nova: o miolo do menu do perfil enxuto. Fica o que se usa ali: quem é (o nome, o e-mail e o Sair na mesma
   linha), os papéis, o Tema (opcional, só o seletor, sem o título) e uma lista de caminhos: o Tour desta tela, as
   Preferências (a página nova da Configuração, de todo mundo), a Configuração e a Vitrine. O resto das escolhas foi
   para Configuração › Preferências. Por dentro, as peças reais: o `SeletorComIcones` do Tema, o `Icone` e as etiquetas
   do `perfil-areas`. */
import { useState } from 'react';
import { SeletorComIcones, type OpcaoDoSeletor } from '../../../src/ui/IconeDoSeletor';
import { Icone, type NomeIcone } from '../../../src/ui/icones';
import { aplicarTema, temaSalvo, type Tema } from '../../../src/ui/tema';
import { pecaNova } from '../../base/PecaNova';
import './menuDoPerfil.css';

const TEMAS: OpcaoDoSeletor<Tema>[] = [
  { id: 'sistema', nome: 'Sistema', icone: <Icone nome="tela" tam={16} /> },
  { id: 'claro', nome: 'Claro', icone: <Icone nome="sol" tam={16} /> },
  { id: 'escuro', nome: 'Escuro', icone: <Icone nome="lua" tam={16} /> },
];

interface Caminho {
  nome: string;
  icone: NomeIcone;
  ir: () => void;
}

function TemaNoMenu() {
  const [atual, setAtual] = useState<Tema>(temaSalvo);
  return (
    <div className="escolha-tema">
      <SeletorComIcones
        rotulo="Tema"
        dado="tema"
        opcoes={TEMAS}
        escolhida={atual}
        escolher={(t) => {
          aplicarTema(t);
          setAtual(t);
        }}
      />
    </div>
  );
}

export const MenuDoPerfil = pecaNova('MenuDoPerfil', function MenuDoPerfil({ nome, email, areas, papel, comTema, tour, preferencias, configuracao, vitrine, sair }: { nome: string; email: string; areas: string[]; papel: string; comTema: boolean; tour: () => void; preferencias: () => void; configuracao?: () => void; vitrine?: () => void; sair: () => void }) {
  const caminhos: Caminho[] = [
    { nome: 'Tour desta tela', icone: 'etapas', ir: tour },
    { nome: 'Preferências', icone: 'pessoa', ir: preferencias },
    ...(configuracao ? [{ nome: 'Configuração', icone: 'ajustes' as const, ir: configuracao }] : []),
    ...(vitrine ? [{ nome: 'Vitrine', icone: 'paginas' as const, ir: vitrine }] : []),
  ];
  return (
    <div className="pr-menu">
      <div className="pr-menu-quem">
        <div className="pr-menu-quem-texto">
          <strong>{nome}</strong>
          <span className="pr-menu-email">{email}</span>
        </div>
        <button type="button" className="botao-texto pr-menu-sair" onClick={sair}>
          Sair
        </button>
      </div>
      <span className="perfil-areas" aria-label="Suas áreas e o seu papel">
        {areas.map((a) => (
          <span key={a}>{a}</span>
        ))}
        <span className="adm">{papel}</span>
      </span>
      {comTema && <TemaNoMenu />}
      <ul className="pr-menu-caminhos">
        {caminhos.map((c) => (
          <li key={c.nome}>
            <button type="button" className="pr-menu-caminho" onClick={c.ir}>
              <Icone nome={c.icone} tam={16} />
              {c.nome}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
});
