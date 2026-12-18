import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { lerListaDoPortainer, type ListaDoPortainer, type VariavelDoPortainer } from '../dados/armazenamento';
import { Icone, type NomeIcone } from './icones';
import { BolinhaDeEstado } from './pecas';
import { BuscaDaTela, useBuscaDaTela } from './BuscaDaTela';
import { CabecaDaPagina, SecaoDaConfiguracao, casaComABusca, plural } from './pecasDaConfiguracao';
import type { ResumoDaPagina } from './ColunaDaConfiguracao';

/* "Pode apagar do Portainer" (#79), uma página do Sistema (#330: dentro da Configuração, com o topo do app e a coluna
   marcando o Sistema): as variáveis que o Portainer ainda tem, em três grupos, cada um com uma linha curta. Pode
   apagar (o valor já está salvo na tela, ou o PROMeiro não lê mais), com "Copiar os nomes"; ainda não (sem valor
   salvo: continuam valendo), com o porquê de cada uma; e as que ficam (segredos e infraestrutura). Só aparecem as que
   o Portainer tem com valor. A lupa do topo busca pelo nome e pelo porquê. */

interface Props {
  avisar: (texto: string) => void;
}

/** A linha de resumo do Portainer: o que pode apagar em destaque, e o resto. */
export function resumoDoPortainer(lista: ListaDoPortainer | null, falha = ''): ResumoDaPagina {
  if (falha) return { n: 0, cor: 'falta', destaque: 'não consegui ler o Portainer', partes: [] };
  if (!lista) return { n: 0, cor: 'ok', destaque: '', partes: ['lendo…'] };
  const n = lista.podeApagar.length;
  return { n, cor: n ? 'tem' : 'ok', destaque: n ? plural(n, 'pode apagar', 'podem apagar') : '', partes: [plural(lista.aindaNao.length, 'ainda não', 'ainda não'), plural(lista.ficam.length, 'fica', 'ficam')] };
}

/** Copia o texto (a API da área de transferência, ou o jeito antigo onde ela não existe). */
async function copiar(texto: string) {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(texto);
  const area = document.createElement('textarea');
  area.value = texto;
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.append(area);
  area.select();
  const ok = document.execCommand('copy');
  area.remove();
  if (!ok) throw new Error('Não consegui copiar.');
}

export function PaginaDoPortainer({ avisar }: Props) {
  const [busca, setBusca] = useBuscaDaTela();
  const [lista, setLista] = useState<ListaDoPortainer | null>(null);
  const [falha, setFalha] = useState('');
  const carregar = useCallback(() => {
    setFalha('');
    lerListaDoPortainer()
      .then(setLista)
      .catch((e) => setFalha(e instanceof Error ? e.message : String(e)));
  }, []);
  useEffect(carregar, [carregar]);

  const copiarOsNomes = () => {
    if (!lista?.podeApagar.length) return;
    const n = lista.podeApagar.length;
    copiar(lista.podeApagar.map((v) => v.nome).join('\n'))
      .then(() => avisar(`${n} ${n === 1 ? 'nome copiado' : 'nomes copiados'}.`))
      .catch((e) => avisar(e instanceof Error ? e.message : String(e)));
  };

  const ve = (v: VariavelDoPortainer) => casaComABusca(busca, v.nome, v.porque);
  // com a busca, o grupo sem nenhuma diz o que se buscou
  const vazio = (texto: string) => (busca.trim() ? `nada com “${busca.trim()}”` : texto);

  return (
    <div className="cfg-portainer-pagina">
      <CabecaDaPagina titulo="Portainer" quem="só o admin" resumo={resumoDoPortainer(lista, falha)} />
      <BuscaDaTela valor={busca} mudar={setBusca} ativa dica="Buscar uma variável" rotulo="Buscar no Portainer" />
      {falha ? (
        <p className="cfg-falha" role="alert">
          {falha} <button className="botao-texto" onClick={carregar}>Tentar de novo</button>
        </p>
      ) : !lista ? (
        <p className="cfg-lendo">Lendo as variáveis…</p>
      ) : (
        <div className="cfg-grade cfg-port" aria-label="Variáveis do Portainer">
          <Grupo id="cfg-port-pode" titulo="Pode apagar" variaveis={lista.podeApagar.filter(ve)} linha="O valor já está salvo na tela, ou o PROMeiro não lê mais." vazio={vazio('Nada para apagar agora.')} classe="pode" icone="lixo" comPorque>
            {lista.podeApagar.length > 0 && (
              <button type="button" className="botao cfg-port-copiar" onClick={copiarOsNomes}>
                <Icone nome="copiar" tam={14} /> Copiar os nomes
              </button>
            )}
          </Grupo>
          <Grupo id="cfg-port-ainda" titulo="Ainda não" variaveis={lista.aindaNao.filter(ve)} linha="Sem valor salvo na tela: a do Portainer continua valendo." vazio={vazio('Nenhuma: tudo o que a tela guarda já está salvo.')} classe="nao-ainda" icone="relogio" comPorque />
          <Grupo id="cfg-port-ficam" titulo="Ficam" variaveis={lista.ficam.filter(ve)} linha="Segredos e infraestrutura: o lugar delas é o Portainer." vazio={vazio('Nenhuma.')} classe="fica" icone="cadeado" />
        </div>
      )}
    </div>
  );
}

/** Cada grupo do Portainer é um grupo da Configuração (F5): o ícone, o nome e a conta na cabeça, o porquê na linha de
    estado e a ação ("Copiar os nomes") na ponta. */
function Grupo({ id, titulo, variaveis, linha, vazio, classe, icone, comPorque = false, children }: { id: string; titulo: string; variaveis: VariavelDoPortainer[]; linha: string; vazio: string; classe: string; icone: NomeIcone; comPorque?: boolean; children?: ReactNode }) {
  return (
    <div className="cfg-port-grupo" data-grupo={classe}>
      <SecaoDaConfiguracao id={id} icone={icone} titulo={titulo} conta={{ n: variaveis.length, rotulo: plural(variaveis.length, 'variável', 'variáveis') }} ajuda={linha} cor={classe === 'pode' && variaveis.length ? 'tem' : 'ok'} resumo={variaveis.length ? linha : vazio} extra={children}>
      {variaveis.length > 0 &&
        (comPorque ? (
          // juntas pelo porquê: "sem valor salvo em Card", a reserva de quem não tem entrada…
          <ul className="cfg-port-lista">
            {[...new Set(variaveis.map((v) => v.porque))].map((porque) => (
              <li key={porque}>
                <small>{porque}</small>
                <span className="cfg-vars">
                  {variaveis
                    .filter((v) => v.porque === porque)
                    .map((v) => (
                      <code key={v.nome} className={classe}>
                        {v.nome}
                      </code>
                    ))}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="cfg-vars">
            {variaveis.map((v) => (
              <code key={v.nome} className={classe} title={v.porque}>
                {classe === 'pode' && <BolinhaDeEstado estado="ok" />}
                {v.porque === 'segredo' && <Icone nome="cadeado" tam={11} />}
                {v.nome}
              </code>
            ))}
          </div>
        ))}
      </SecaoDaConfiguracao>
    </div>
  );
}
