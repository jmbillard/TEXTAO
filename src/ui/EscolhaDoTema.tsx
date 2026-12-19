import { SeletorComIcones, type OpcaoDoSeletor } from './IconeDoSeletor';
import { Icone } from './icones';
import { aplicarTema, useTema, type Tema } from './tema';

/* #329: o Tema segue a regra do seletor com ícone: a tela (Sistema), o sol e a lua */
const TEMAS: OpcaoDoSeletor<Tema>[] = [
  { id: 'sistema', nome: 'Sistema', icone: <Icone nome="tela" tam={16} /> },
  { id: 'claro', nome: 'Claro', icone: <Icone nome="sol" tam={16} /> },
  { id: 'escuro', nome: 'Escuro', icone: <Icone nome="lua" tam={16} /> },
];

/** O Tema (sistema, claro, escuro), guardado neste navegador, no menu do perfil e nas Preferências: os dois acompanham
    a mesma escolha. `comRotulo`: com o título "Tema" (nas Preferências; no menu do perfil, sem). `cheio`: na largura
    toda, com a escolhida esticando (no menu do perfil; nas Preferências, as opções ficam juntas à esquerda). */
export function EscolhaDoTema({ comRotulo = false, cheio = false }: { comRotulo?: boolean; cheio?: boolean }) {
  const atual = useTema();
  return (
    <div className="escolha-tema">
      {comRotulo && <div className="rotulo">Tema</div>}
      <SeletorComIcones rotulo="Tema" dado="tema" opcoes={TEMAS} escolhida={atual} escolher={aplicarTema} cheio={cheio} />
    </div>
  );
}
