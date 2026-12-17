import { useRef, useState, type FocusEvent, type KeyboardEvent, type ReactNode } from 'react';
import { fimDoCaminho, temRaiz } from '../modelo/caminhoDasPendencias';
import type { CampoDoCaminho, Palpite } from '../modelo/faltasDasAtracoes';
import { CampoDeCaminho } from './CampoDeCaminho';
import { MarcaDoPalpite, type MarcaDoPalpiteProps } from './MarcaDoPalpite';
import { BolinhaDeEstado } from './pecas';
import { Chips, MenuLigar, SeletorFlutuante } from './pecasDosCadastros';
import { SeletorDaFalta } from './ValorDoSeletor';
import './falta.css';

/* A falta (#600, a peça nova das Pendências): o buraco de uma propriedade, sempre no mesmo formato, uma linha com o
   rótulo (sans, --tinta2), a resposta no controle que a edita e as ações. Sem lápis nem frase do motivo. O palpite firme
   leva o check na mesma linha, para aceitar com um clique; o incerto, o "?" (com o porquê na dica) e nunca o check: só
   se grava depois que a pessoa mexe (a `MarcaDoPalpite`). Quem chama diz se a falta está `ocupada` (o passo indo).

   - `FaltaDasKeys`: os chips das keys (a entrada de chips do app, `Chips`), já com o palpite. O clique no campo edita, a
     vírgula separa, o Enter no campo vazio guarda e o Esc volta ao palpite (e joga fora o que se digitava). As keys
     que já são de outra atração voltam de quem grava como aviso na cor de falta, com "Usar mesmo assim".
   - `FaltaDoCaminho` (#601): o projeto ou o output, no campo de caminho do app em linhas, com a parte certa (até a pasta
     da categoria) e o "?" logo depois do texto; o check de gravar só aparece quando a pessoa completa. Sem parte certa,
     o campo vem vazio. Parado, mostra só o fim, com o caminho inteiro na dica; com o foco, o caminho inteiro. Sair do
     campo ou o Enter grava o que a pessoa completou; o Esc desiste e volta à sugestão. O caminho sem raiz é recusado,
     com o aviso na cor de falta, só depois da tentativa.
   - `FaltaDaCategoria`: o seletor da falta (o `SeletorDaFalta`, o mesmo das Produções: o valor e a lista do card
     aberto, a folha no pé no celular), com a sugerida no topo; escolher grava.
   - `FaltaGravada`: o valor gravado agora, com "corrigir", que desfaz e devolve o campo. */

/** O que a gravação respondeu: a conferência que pede "Usar mesmo assim", ou nada. */
export type Gravou = { conferir: string } | null;

/** A linha de uma falta: o rótulo, a resposta e as ações. */
export function Falta({ rotulo, campo, gravada, children, acoes, aviso }: { rotulo: string; campo: string; gravada?: boolean; children: ReactNode; acoes?: ReactNode; aviso?: string }) {
  return (
    <div className="falta" data-campo={campo} data-gravada={gravada || undefined}>
      <span className="falta-rotulo">{rotulo}</span>
      <div className="falta-valor">
        {children}
        {aviso && (
          <span className="falta-aviso" role="alert">
            <BolinhaDeEstado estado="falta" /> {aviso}
          </span>
        )}
      </div>
      {acoes && <div className="falta-acoes">{acoes}</div>}
    </div>
  );
}

/**
 * As keys que faltam: os chips com o palpite. `gravar(keys, mesmoAssim)` vai ao servidor; a resposta com `conferir`
 * mostra o aviso e o "Usar mesmo assim". `inicial` (o "corrigir") começa o campo com o que foi gravado. O palpite incerto
 * só se guarda depois de uma edição.
 */
export function FaltaDasKeys({ de, palpite, inicial, ocupado = false, gravar }: { de: string; palpite?: Palpite<string[]>; inicial?: readonly string[]; ocupado?: boolean; gravar: (keys: string[], mesmoAssim: boolean) => Promise<Gravou> }) {
  const comeco = [...(inicial ?? palpite?.valor ?? [])];
  const [keys, setKeys] = useState<string[]>(comeco);
  const [editado, setEditado] = useState(false);
  const [conferir, setConferir] = useState('');
  // o palpite como veio, sem a pessoa ter mexido: o firme se aceita pelo check; o incerto não se guarda assim
  const doPalpite = !!palpite && !inicial && !editado;
  const firme = doPalpite && !palpite.aviso;
  const incerto = doPalpite && !!palpite.aviso;
  const tentar = async (lista: string[], mesmoAssim = false) => {
    if (!lista.length || ocupado) return;
    setConferir((await gravar(lista, mesmoAssim))?.conferir ?? '');
  };
  const mudar = (ks: string[]) => (setKeys(ks), setEditado(true), setConferir(''));
  const tecla = (e: KeyboardEvent<HTMLSpanElement>) => {
    const campo = e.target as HTMLInputElement;
    if (e.key === 'Escape') return void (setKeys(comeco), setEditado(false), setConferir(''));
    // com texto, o Enter cria o chip (a `Chips`); no campo vazio, guarda. Um Enter vale por uma decisão só
    if (e.key === 'Enter' && !e.repeat && campo.value === '' && !incerto) void tentar(keys);
  };
  const nome = `keys de ${de}`;
  return (
    <Falta
      rotulo="keys"
      campo="keys"
      aviso={conferir}
      acoes={
        conferir ? (
          <button type="button" className="botao falta-botao" disabled={ocupado} onClick={() => void tentar(keys, true)}>
            Usar mesmo assim
          </button>
        ) : (
          !doPalpite &&
          (keys.length > 0 || editado) && (
            <button type="button" className="botao falta-botao" disabled={ocupado || !keys.length} onClick={() => void tentar(keys)}>
              Guardar
            </button>
          )
        )
      }
    >
      <span className="falta-resposta">
        <span className="falta-campo" onKeyDown={tecla} onInput={() => setEditado(true)}>
          <Chips className="falta-chips" itens={keys} mudar={mudar} rotulo={nome} placeholder="key (várias com vírgula)" foco={!firme} />
        </span>
        {incerto && <MarcaDoPalpite aviso={palpite.aviso!} />}
        {firme && <MarcaDoPalpite rotulo={`Aceitar a sugestão: ${nome}`} ocupado={ocupado} aceitar={() => void tentar(keys)} />}
      </span>
    </Falta>
  );
}

/**
 * O caminho que falta (o projeto ou o output), já no sistema de quem vê. `certo`: a parte certa (o campo começa com
 * ela, com o "?"); `primeira`: a pasta com o nome da atração, no alto da lista; `inicial` (o "corrigir"): o que foi
 * gravado. `gravar(caminho)` vai ao servidor.
 */
export function FaltaDoCaminho({ de, campo, certo, primeira, referencias, inicial, ocupado = false, gravar }: { de: string; campo: CampoDoCaminho; certo?: string; primeira?: string; referencias: readonly string[]; inicial?: string; ocupado?: boolean; gravar: (caminho: string) => void }) {
  const comeco = inicial ?? certo ?? '';
  const [texto, setTexto] = useState(comeco);
  const [focado, setFocado] = useState(false);
  const [recusa, setRecusa] = useState('');
  /** o Esc: o sair do campo que vem com ele não grava */
  const desistiu = useRef(false);
  const completo = !!texto.trim() && texto.trim() !== (certo ?? '');
  const nome = `${campo} de ${de}`;
  const tentar = () => {
    const caminho = texto.trim();
    if (!caminho || ocupado) return;
    if (!temRaiz(caminho)) return setRecusa(`O ${campo} é o caminho inteiro, desde o servidor, o volume ou a letra do disco.`);
    setRecusa('');
    gravar(caminho);
  };
  const sair = (e: FocusEvent<HTMLSpanElement>) => {
    // o foco que vai para o check de dentro do campo não é sair: o clique nele grava
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setFocado(false);
    if (desistiu.current) return void (desistiu.current = false);
    if (!completo) return setTexto(comeco);
    if (texto.trim() !== comeco.trim()) tentar();
  };
  const tecla = (e: KeyboardEvent<HTMLSpanElement>) => {
    if (e.key !== 'Escape') return;
    // com a lista aberta, o Esc do campo fecha só a lista e não chega aqui
    desistiu.current = true;
    setTexto(comeco);
    setRecusa('');
    (e.target as HTMLElement).blur();
  };
  const marca: MarcaDoPalpiteProps | undefined = completo ? { aceitar: tentar, rotulo: `Gravar: ${nome}`, titulo: 'Gravar o caminho', ocupado } : certo ? { aviso: 'Complete o caminho' } : undefined;
  return (
    <Falta rotulo={campo} campo={campo} aviso={recusa}>
      <span className="falta-caminho" data-foco title={focado ? undefined : texto || undefined} onFocus={() => setFocado(true)} onBlur={sair} onKeyDown={tecla}>
        <CampoDeCaminho emLinhas rotulo={nome} valor={focado ? texto : fimDoCaminho(texto)} mudar={(v) => (setTexto(v), setRecusa(''))} referencias={referencias} primeiras={primeira ? [primeira] : undefined} sugerirNoFoco palpite={marca} />
      </span>
    </Falta>
  );
}

/** A categoria que falta: o seletor da falta, com a sugerida no topo. Escolher grava. */
export function FaltaDaCategoria({ de, palpite, categorias, ocupado = false, gravar }: { de: string; palpite?: Palpite<string>; categorias: readonly string[]; ocupado?: boolean; gravar: (categoria: string) => void }) {
  const firme = !!palpite && !palpite.aviso;
  const nomes = palpite ? [palpite.valor, ...categorias.filter((c) => c !== palpite.valor)] : [...categorias];
  return (
    <Falta rotulo="categoria" campo="categoria">
      <span className="falta-resposta">
        <SeletorDaFalta campo="categoria" rotulo={palpite ? `Trocar a categoria de ${de}` : `Escolher a categoria de ${de}`} valor={palpite?.valor} convite="escolher a categoria" ocupado={ocupado} foco={!firme}>
          {(aberto, fechar) => (
            <SeletorFlutuante aberto={aberto} tituloNoPe={de}>
              <MenuLigar atracoes={nomes} ligar={(c) => (fechar(), gravar(c))} fechar={fechar} dica="Buscar categoria" />
            </SeletorFlutuante>
          )}
        </SeletorDaFalta>
        {palpite && (firme ? <MarcaDoPalpite rotulo={`Aceitar a sugestão: categoria de ${de}`} ocupado={ocupado} aceitar={() => gravar(palpite.valor)} /> : <MarcaDoPalpite aviso={palpite.aviso!} />)}
      </span>
    </Falta>
  );
}

/** O valor gravado agora, com "corrigir": desfaz a gravação e devolve o campo. */
export function FaltaGravada({ rotulo, campo, children, corrigir, ocupado = false }: { rotulo: string; campo: string; children: ReactNode; corrigir: () => void; ocupado?: boolean }) {
  return (
    <Falta
      rotulo={rotulo}
      campo={campo}
      gravada
      acoes={
        <>
          <span className="falta-gravado">
            <BolinhaDeEstado estado="ok" /> gravado
          </span>
          <button type="button" className="botao-texto falta-corrigir" disabled={ocupado} onClick={corrigir}>
            corrigir
          </button>
        </>
      }
    >
      {children}
    </Falta>
  );
}
