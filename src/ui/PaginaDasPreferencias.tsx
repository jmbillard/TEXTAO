import { useState, type CSSProperties } from 'react';
import { escolherMinhaCor, lembrarCodigoDasVersoes } from '../dados/armazenamento';
import { corDe, PALETA } from '../dados/cores';
import { useCodigoDasVersoes } from './CodigoDasVersoes';
import { avisarCursorMudou, CURSORES, Cursor, cursorNoMouse, escolherCursor, meuCursor, usarCursorNoMouse, usarVerPonteiros, verPonteiros } from './cursores';
import { useEnfeitesLigados, useTemaDaData } from './Enfeites';
import { EscolhaDoEstilo } from './EstiloVisual';
import { EscolhaDoTema } from './EscolhaDoTema';
import { Icone } from './icones';
import { Interruptor } from './pecas';
import { CabecaDaPagina, SecaoDaConfiguracao } from './pecasDaConfiguracao';
import { ligarEnfeites } from './regrasDosEnfeites';
import { EscolhaDaTextura } from './TexturaDoPapel';
import './paginaDasPreferencias.css';

/* Configuração › Preferências: as escolhas de cada pessoa, que moravam no menu do perfil. Cada uma continua guardada
   onde sempre foi: o tema, os enfeites e o cursor neste navegador; a textura, o estilo e o código das versões nas
   preferências da pessoa, no servidor; a cor, no servidor (`/api/eu/cor`). */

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

/** O que a página faz com a cor escolhida: guarda (`escolherMinhaCor`) e avisa a falha. A Vitrine passa um que não
    grava, para a cor de quem olha não mudar. */
export type EscolherCor = (email: string, cor: string) => Promise<void>;

/** A cor de destaque (o grifo na claquete, a orelha, o "tá vendo", o cursor e a edição junto) e o desenho do ponteiro. A
    cor só com o e-mail, que é a quem ela pertence. Quem usa troca o `key` quando o e-mail muda. */
function CorECursor({ email, escolherCor, avisar }: { email: string; escolherCor: EscolherCor; avisar: (texto: string) => void }) {
  const [cor, setCor] = useState(() => corDe(email));
  const [cursor, setCursor] = useState(() => meuCursor(email));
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
                  const antes = cor;
                  setCor(p.cor);
                  avisarCursorMudou();
                  escolherCor(email, p.cor).catch(() => {
                    setCor(antes);
                    avisarCursorMudou();
                    avisar('Não consegui guardar a sua cor. Tente de novo.');
                  });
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

/** A página Preferências da Configuração: toda pessoa vê, e cada uma muda só as suas. */
export function PaginaDasPreferencias({ email, avisar, escolherCor = escolherMinhaCor }: { email: string; avisar: (texto: string) => void; escolherCor?: EscolherCor }) {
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
        <CorECursor key={email} email={email} escolherCor={escolherCor} avisar={avisar} />
      </div>
    </>
  );
}
