import { useEffect, useState, type CSSProperties } from 'react';
import { escolherMinhaCor, lembrarCodigoDasVersoes } from '../dados/armazenamento';
import { corDe, PALETA } from '../dados/cores';
import { useCodigoDasVersoes } from './CodigoDasVersoes';
import { avisarCursorMudou, CURSORES, Cursor, cursorNoMouse, escolherCursor, meuCursor, usarCursorNoMouse, usarVerPonteiros, verPonteiros } from './cursores';
import { useEnfeitesLigados, useTemaDaData } from './Enfeites';
import { EscolhaDoEstilo } from './EstiloVisual';
import { SeletorComIcones, type OpcaoDoSeletor } from './IconeDoSeletor';
import { Icone } from './icones';
import { Interruptor } from './pecas';
import { CabecaDaPagina, SecaoDaConfiguracao } from './pecasDaConfiguracao';
import { ligarEnfeites } from './regrasDosEnfeites';
import { aplicarTema, temaSalvo, type Tema } from './tema';
import { EscolhaDaTextura } from './TexturaDoPapel';
import './paginaDasPreferencias.css';

/* Configuração › Preferências: as escolhas de cada pessoa, que moravam no menu do perfil. Cada uma continua guardada
   onde sempre foi: o tema, os enfeites e o cursor neste navegador; a textura, o estilo e o código das versões nas
   preferências da pessoa, no servidor; a cor, no servidor (`/api/eu/cor`). */

/* #329: o Tema segue a regra do seletor com ícone: a tela (Sistema), o sol e a lua */
const TEMAS: OpcaoDoSeletor<Tema>[] = [
  { id: 'sistema', nome: 'Sistema', icone: <Icone nome="tela" tam={16} /> },
  { id: 'claro', nome: 'Claro', icone: <Icone nome="sol" tam={16} /> },
  { id: 'escuro', nome: 'Escuro', icone: <Icone nome="lua" tam={16} /> },
];

/** O Tema (sistema, claro, escuro), guardado neste navegador. `comRotulo`: com o título "Tema" (nas Preferências; no
    menu do perfil, sem). */
export function EscolhaDoTema({ comRotulo = false }: { comRotulo?: boolean }) {
  const [atual, setAtual] = useState<Tema>(temaSalvo);
  return (
    <div className="escolha-tema">
      {comRotulo && <div className="rotulo">Tema</div>}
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

/** "Mostrar o código das versões" (#152), lembrado no servidor, e os enfeites de fim de ano (#310), neste navegador, só
    quando a data tem tema. */
function NaTela() {
  const codigo = useCodigoDasVersoes();
  const data = useTemaDaData();
  const enfeites = useEnfeitesLigados();
  return (
    <SecaoDaConfiguracao id="cfg-na-tela" titulo="Na tela" icone="olho" ajuda="O que aparece a mais nas telas do PROMeiro.">
      <div className="preferencias-interruptores">
        <Interruptor className="preferencia-codigo-versoes" ligado={codigo} mudar={(v) => void lembrarCodigoDasVersoes(v)} descricao='O código no fim do nome, como "(AH)"'>
          Mostrar o código das versões
        </Interruptor>
        {data && (
          <Interruptor className="preferencia-enfeites" ligado={enfeites} mudar={ligarEnfeites}>
            Enfeites {data.tema === 'natal' ? 'de Natal' : 'de Ano Novo'}
          </Interruptor>
        )}
      </div>
    </SecaoDaConfiguracao>
  );
}

/** A cor de destaque (o grifo na claquete, a orelha, o "tá vendo", o cursor e a edição junto) e o desenho do ponteiro. A
    cor só com o e-mail, que é a quem ela pertence. */
function CorECursor({ email }: { email: string }) {
  const [cor, setCor] = useState(() => corDe(email));
  useEffect(() => setCor(corDe(email)), [email]);
  const [cursor, setCursor] = useState(() => meuCursor(email));
  useEffect(() => setCursor(meuCursor(email)), [email]);
  const [noMouse, setNoMouse] = useState(cursorNoMouse);
  const [ver, setVer] = useState(verPonteiros);
  const primeiroNome = (email.split('@')[0].split(/[._-]/)[0] || 'você').replace(/^./, (c) => c.toUpperCase());
  return (
    <SecaoDaConfiguracao id="cfg-cor-e-cursor" titulo="Sua cor e seu cursor" icone="pessoa" ajuda="Como os colegas veem você: a cor no grifo da claquete, na orelha e no ponteiro, e o desenho do ponteiro.">
      {email && (
        <div className="preferencias-bloco">
          <div className="rotulo">Cor de destaque</div>
          <div className="amostra-cor" style={{ '--cor': cor } as CSSProperties} aria-hidden="true">
            <b>FESTA 19/11</b>
            <span>{primeiroNome} tá vendo</span>
          </div>
          <div className="escolha-cor-grade" role="radiogroup" aria-label="Sua cor de destaque">
            {PALETA.map((p) => (
              <button
                key={p.cor}
                type="button"
                role="radio"
                aria-checked={cor === p.cor}
                title={p.nome}
                aria-label={p.nome}
                style={{ '--cor': p.cor } as CSSProperties}
                onClick={() => {
                  setCor(p.cor);
                  avisarCursorMudou();
                  void escolherMinhaCor(email, p.cor).catch(() => {});
                }}
              >
                <Icone nome="certo" tam={13} traco={3} />
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="preferencias-bloco">
        <div className="rotulo">Cursor, para os colegas</div>
        <div className="escolha-cursor-grade" role="radiogroup" aria-label="Seu cursor">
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

/** A página Preferências da Configuração: de todo mundo, cada um muda só as suas. */
export function PaginaDasPreferencias({ email }: { email: string }) {
  return (
    <>
      <CabecaDaPagina titulo="Preferências" quem="cada pessoa, as suas" />
      <div className="cfg-grade">
        <SecaoDaConfiguracao id="cfg-aparencia" className="preferencias-aparencia" titulo="Aparência" icone="sol" ajuda="O tema, o estilo e a textura do papel do PROMeiro.">
          <div className="preferencias-tema-e-estilo">
            <EscolhaDoTema comRotulo />
            <EscolhaDoEstilo />
          </div>
          <EscolhaDaTextura />
        </SecaoDaConfiguracao>
        <NaTela />
        <CorECursor email={email} />
      </div>
    </>
  );
}
