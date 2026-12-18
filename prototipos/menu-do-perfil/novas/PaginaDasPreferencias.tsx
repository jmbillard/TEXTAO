/* Peça nova: Configuração › Preferências, a página das escolhas de cada pessoa que saíram do menu do perfil (o Tema, a
   Textura do papel, o Estilo, o código das versões, os enfeites, a cor de destaque e o cursor). De todo mundo: cada um
   muda só as suas. No desenho das outras páginas: a `CabecaDaPagina` e um `SecaoDaConfiguracao` por assunto. Aqui cabem
   a prévia da cor e os nomes dos cursores. Por dentro, as peças reais (`SeletorComIcones`, `EscolhaDaTextura`,
   `EscolhaDoEstilo`, `Interruptor`, `Cursor`) e as regras de hoje (a cor, o cursor, os enfeites, o código). */
import { useState, type CSSProperties } from 'react';
import { CabecaDaPagina, SecaoDaConfiguracao } from '../../../src/ui/pecasDaConfiguracao';
import { SeletorComIcones, type OpcaoDoSeletor } from '../../../src/ui/IconeDoSeletor';
import { Icone } from '../../../src/ui/icones';
import { Interruptor } from '../../../src/ui/pecas';
import { aplicarTema, temaSalvo, type Tema } from '../../../src/ui/tema';
import { EscolhaDaTextura } from '../../../src/ui/TexturaDoPapel';
import { EscolhaDoEstilo } from '../../../src/ui/EstiloVisual';
import { useEnfeitesLigados, useTemaDaData } from '../../../src/ui/Enfeites';
import { ligarEnfeites } from '../../../src/ui/regrasDosEnfeites';
import { avisarCursorMudou, CURSORES, Cursor, cursorNoMouse, escolherCursor, meuCursor, usarCursorNoMouse, usarVerPonteiros, verPonteiros } from '../../../src/ui/cursores';
import { pecaNova } from '../../base/PecaNova';
import './paginaDasPreferencias.css';

/* a paleta de hoje (src/dados/cores.ts), copiada: o protótipo só lê peças de src/ui */
const PALETA = [
  { cor: '#3a35e0', nome: 'Anil' },
  { cor: '#1f6fbf', nome: 'Azul' },
  { cor: '#0f6b63', nome: 'Petróleo' },
  { cor: '#2e7d32', nome: 'Verde' },
  { cor: '#a16207', nome: 'Mostarda' },
  { cor: '#b0175a', nome: 'Magenta' },
  { cor: '#6d28d9', nome: 'Roxo' },
  { cor: '#9f1239', nome: 'Vinho' },
];

const TEMAS: OpcaoDoSeletor<Tema>[] = [
  { id: 'sistema', nome: 'Sistema', icone: <Icone nome="tela" tam={16} /> },
  { id: 'claro', nome: 'Claro', icone: <Icone nome="sol" tam={16} /> },
  { id: 'escuro', nome: 'Escuro', icone: <Icone nome="lua" tam={16} /> },
];

function Aparencia() {
  const [tema, setTema] = useState<Tema>(temaSalvo);
  return (
    <SecaoDaConfiguracao id="cfg-aparencia" titulo="Aparência" icone="sol" ajuda="O tema, a textura do papel e o estilo valem para você, em qualquer aparelho.">
      <div className="escolha-tema">
        <div className="rotulo">Tema</div>
        <SeletorComIcones
          rotulo="Tema"
          dado="tema"
          opcoes={TEMAS}
          escolhida={tema}
          escolher={(t) => {
            aplicarTema(t);
            setTema(t);
          }}
        />
      </div>
      <EscolhaDaTextura />
      <EscolhaDoEstilo />
    </SecaoDaConfiguracao>
  );
}

function NaTela() {
  const [codigo, setCodigo] = useState(true);
  const data = useTemaDaData();
  const enfeites = useEnfeitesLigados();
  return (
    <SecaoDaConfiguracao id="cfg-na-tela" titulo="Na tela" icone="olho" ajuda="O que aparece a mais nas telas do PROMeiro.">
      <div className="pr-pref-interruptores">
        <Interruptor ligado={codigo} mudar={setCodigo} descricao='O código no fim do nome, como "(AH)"'>
          Mostrar o código das versões
        </Interruptor>
        {data && (
          <Interruptor ligado={enfeites} mudar={ligarEnfeites}>
            Enfeites {data.tema === 'natal' ? 'de Natal' : 'de Ano Novo'}
          </Interruptor>
        )}
      </div>
    </SecaoDaConfiguracao>
  );
}

function CorECursor({ email, nome }: { email: string; nome: string }) {
  const [cor, setCor] = useState(PALETA[0].cor);
  const [cursor, setCursor] = useState(() => meuCursor(email));
  const [noMouse, setNoMouse] = useState(cursorNoMouse);
  const [ver, setVer] = useState(verPonteiros);
  return (
    <SecaoDaConfiguracao id="cfg-cor-e-cursor" titulo="Sua cor e seu cursor" icone="pessoa" ajuda="Como os colegas veem você: a cor no grifo da claquete, na orelha e no ponteiro, e o desenho do ponteiro.">
      <div className="pr-pref-bloco">
        <div className="rotulo">Cor de destaque</div>
        <div className="amostra-cor" style={{ '--cor': cor } as CSSProperties} aria-hidden="true">
          <b>FESTA 19/11</b>
          <span>{nome} tá vendo</span>
        </div>
        <div className="escolha-cor-grade pr-pref-cores" role="radiogroup" aria-label="Sua cor de destaque">
          {PALETA.map((p) => (
            <button key={p.cor} type="button" role="radio" aria-checked={cor === p.cor} title={p.nome} aria-label={p.nome} style={{ '--cor': p.cor } as CSSProperties} onClick={() => setCor(p.cor)}>
              <Icone nome="certo" tam={13} traco={3} />
            </button>
          ))}
        </div>
      </div>
      <div className="pr-pref-bloco">
        <div className="rotulo">Cursor, para os colegas</div>
        <div className="pr-pref-cursores" role="radiogroup" aria-label="Seu cursor">
          {CURSORES.map((c) => (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={cursor === c.id}
              onClick={() => {
                escolherCursor(c.id);
                setCursor(c.id);
                avisarCursorMudou();
              }}
            >
              <Cursor id={c.id} cor={cor} tamanho={18} />
              <span>{c.nome}</span>
            </button>
          ))}
        </div>
        <label className="no-mouse">
          <input type="checkbox" checked={noMouse} onChange={(e) => { setNoMouse(e.target.checked); usarCursorNoMouse(e.target.checked); }} />
          <span>Usar também no meu mouse</span>
        </label>
        <label className="no-mouse">
          <input type="checkbox" checked={ver} onChange={(e) => { setVer(e.target.checked); usarVerPonteiros(e.target.checked); }} />
          <span>Ver os ponteiros dos colegas</span>
        </label>
      </div>
    </SecaoDaConfiguracao>
  );
}

export const PaginaDasPreferencias = pecaNova('PaginaDasPreferencias', function PaginaDasPreferencias({ email, nome }: { email: string; nome: string }) {
  return (
    <>
      <CabecaDaPagina titulo="Preferências" quem="cada pessoa, as suas" />
      <div className="cfg-grade">
        <Aparencia />
        <NaTela />
        <CorECursor email={email} nome={nome} />
      </div>
    </>
  );
});
