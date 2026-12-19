import { useState } from 'react';
import { caminhoNaTela, comMontagem, montagemLimpa, type ArquivoDoRoteiro } from '../modelo/materialDoRoteiro';
import { CartaoQueRecolhe } from './ArtesQueRecolhem';
import { BotaoDeCopiar } from './CaminhosDaArte';
import { Icone } from './icones';
import { estadoDosArquivos } from '../modelo/estadoDasListas';
import './materialDoRoteiro.css';

/* O Material da edição (#460, a vista de quem monta a chamada): as pastas e os arquivos citados no roteiro, cada um com
   o caminho e o copiar; o clique leva ao trecho. Para a edição, o ponto de montagem do MC deste computador fica em cima
   da lista, e o copiar leva o caminho com ele na frente. O arquivo sem a pasta escrita ganha a pasta tirada do roteiro,
   "a confirmar", e o copiar avisa. */

/** O ponto de montagem do MC neste computador: na primeira vez, a pergunta; depois, a linha com o "trocar". */
export function PontoDeMontagem({ valor, guardar }: { valor: string; guardar: (montagem: string) => void }) {
  const [editando, setEditando] = useState(!valor);
  const [escrito, setEscrito] = useState(valor);
  if (valor && !editando)
    return (
      <p className="ponto-de-montagem">
        <span className="ponto-de-montagem-rotulo">Neste computador, o MC está em</span>
        <code className="ponto-de-montagem-valor">{valor}</code>
        <button
          type="button"
          className="botao-texto"
          onClick={() => {
            setEscrito(valor);
            setEditando(true);
          }}
        >
          trocar
        </button>
      </p>
    );
  return (
    <form
      className="ponto-de-montagem ponto-de-montagem-campo"
      onSubmit={(e) => {
        e.preventDefault();
        if (!escrito.trim()) return;
        guardar(montagemLimpa(escrito));
        setEditando(false);
      }}
    >
      <label>
        <span className="ponto-de-montagem-rotulo">Onde o MC está montado neste computador? Vale para todo roteiro, nesta ilha.</span>
        <input value={escrito} placeholder="/Volumes/PROMO_MC ou M:\" aria-label="O ponto de montagem do MC" spellCheck={false} autoComplete="off" onChange={(e) => setEscrito(e.target.value)} />
      </label>
      <button type="submit" className="botao" disabled={!escrito.trim()}>
        Guardar
      </button>
    </form>
  );
}

/** O caminho na tela com o lugar de quebrar depois de cada barra, para a linha não partir o nome da pasta. */
const CaminhoQueQuebra = ({ c }: { c: string }) => <>{caminhoNaTela(c).split(/(?<=[\\/])/).map((p, i) => (i ? [<wbr key={i} />, p] : p))}</>;

interface Props {
  arquivos: readonly ArquivoDoRoteiro[];
  /** a edição: "Material", com o ponto de montagem; sem ela, "Arquivos" (quem escreve) */
  edicao?: { montagem: string; guardarMontagem: (montagem: string) => void };
  recolhida: boolean;
  alternar: () => void;
  ir: (a: ArquivoDoRoteiro) => void;
  avisar: (texto: string) => void;
}

/** O cartão das pastas e dos arquivos do roteiro, na lateral (a cabeça dos cartões, a `CartaoQueRecolhe` em bloco). */
export function MaterialDoRoteiro({ arquivos, edicao, recolhida, alternar, ir, avisar }: Props) {
  const montagem = edicao?.montagem ?? '';
  // 19/12/2026: o subtítulo diz o que ainda pede algo (a confirmar, sem pasta, repetidos) ou em quantas pastas está o material
  const estado = estadoDosArquivos(arquivos);
  return (
    <CartaoQueRecolhe
      className="material-do-roteiro"
      n={arquivos.length}
      palavras={['arquivo', 'arquivos']}
      rotulo={edicao ? 'Material' : 'Arquivos'}
      bloco
      cabeca={{
        icone: 'pasta',
        seta: 'na-ponta',
        estado,
        ajuda: edicao
          ? 'As pastas e os arquivos citados no texto. O copiar leva o caminho com o ponto de montagem deste computador na frente.'
          : 'Os arquivos e as pastas citados no texto: o clique leva ao trecho, o ícone copia o caminho. O arquivo escrito sem a pasta ganha a pasta citada no roteiro (o "CAMINHO:"), a confirmar.',
      }}
      recolhida={recolhida}
      alternar={alternar}
    >
      {edicao && <PontoDeMontagem valor={montagem} guardar={edicao.guardarMontagem} />}
      {arquivos.length ? (
        <ul className="material-lista">
          {arquivos.map((a) => {
            const copiavel = comMontagem(a.caminho, montagem);
            const naFrente = copiavel !== a.caminho ? copiavel.slice(0, copiavel.length - a.caminho.length) : '';
            const pasta = a.caminho.slice(0, a.caminho.length - a.nome.length).replace(/[\\/\s]+$/, '');
            return (
              <li key={`${a.trecho}:${a.ini}`} className="material-item">
                <button type="button" className="material-ir" title={`Ir ao trecho: ${a.caminho}`} onClick={() => ir(a)}>
                  <Icone nome={a.semPasta || /\.\w{2,4}$/.test(a.nome) ? 'arquivo' : 'pasta'} tam={14} traco={1.9} />
                  <span className="material-nome">{a.nome}</span>
                  {pasta && (
                    <small className="material-caminho">
                      {naFrente && (
                        <span className="material-montagem">
                          {naFrente}
                          <wbr />
                        </span>
                      )}
                      <CaminhoQueQuebra c={pasta} />
                      {a.aConfirmar && <i className="material-a-confirmar">a confirmar</i>}
                    </small>
                  )}
                </button>
                <BotaoDeCopiar
                  texto={copiavel}
                  icone
                  descricao={`Copiar ${copiavel}`}
                  aoCopiar={(ok) => ok && avisar(a.aConfirmar ? `Copiado. A pasta de ${a.nome} está a confirmar: o redator tirou do roteiro.` : `Copiado: ${copiavel}`)}
                />
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="suave pequeno material-vazio">Os arquivos e os caminhos do texto aparecem aqui.</p>
      )}
    </CartaoQueRecolhe>
  );
}
