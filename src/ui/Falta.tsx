import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { PastaDaArea } from '../modelo/atracoesDaConfiguracao';
import { caminhoInteiro, fimDoCaminho, recusaDoCaminho } from '../modelo/caminhosDoCard';
import type { Palpite } from '../modelo/faltasDasAtracoes';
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
   - `FaltaDoCaminho` (#601): o projeto ou o output, no campo de caminho do app em linhas, com o palpite (a parte certa,
     até a pasta da categoria) e o "?" logo depois do texto; o check de gravar só aparece quando a pessoa completa. Sem
     parte certa, o campo vem vazio. Parado, mostra só o fim, com o caminho inteiro na dica; com o foco, o caminho
     inteiro. Sair do campo ou o Enter grava o caminho diferente da parte certa (também o devolvido pelo "corrigir",
     sem mudar nada); o Esc desiste e volta ao começo. O caminho que não é inteiro é recusado, com o aviso na cor de
     falta, só depois da tentativa. Sair enquanto outro caminho do cartão grava espera a vez e grava em seguida. A
     parte certa que chega depois (a categoria gravada no mesmo cartão) entra no campo que a pessoa não mexeu.
   - `FaltaDaCategoria`: o seletor da falta (o `SeletorDaFalta`, o mesmo das Produções: o valor e a lista do card
     aberto, a folha no pé no celular), com a sugerida no topo; escolher grava.
   - `FaltaGravada`: o valor gravado agora, com "corrigir", que desfaz e devolve o campo. */

/** O que a gravação respondeu: a conferência que pede "Usar mesmo assim", ou nada. */
export type Gravou = { conferir: string } | null;

/** A linha de uma falta: o rótulo, a resposta e as ações. */
export function Falta({ rotulo, campo, gravada, children, acoes, aviso }: { rotulo: string; campo: string; gravada?: boolean; children: ReactNode; acoes?: ReactNode; aviso?: string }) {
  return (
    <div className="falta-linha" data-campo={campo} data-gravada={gravada || undefined}>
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
 * O caminho que falta (o projeto ou o output), já no sistema de quem vê. `palpite`: a parte certa (o campo começa com
 * ela, com o "?"); `primeira`: a pasta com o nome da atração, no alto da lista; `inicial` (o "corrigir"): o que foi
 * gravado. `gravar(caminho)` vai ao servidor e diz se gravou; `ocupado`: outro passo do cartão está indo.
 */
export function FaltaDoCaminho({ de, campo, palpite, primeira, referencias, inicial, ocupado = false, gravar }: { de: string; campo: PastaDaArea; palpite?: Palpite<string>; primeira?: string; referencias: readonly string[]; inicial?: string; ocupado?: boolean; gravar: (caminho: string) => Promise<boolean> }) {
  const certo = palpite?.valor ?? '';
  const comeco = inicial ?? certo;
  const [texto, setTexto] = useState(comeco);
  const [recusa, setRecusa] = useState('');
  const [esperando, setEsperando] = useState(false);
  /** a pessoa mexeu no texto: o começo que muda depois não o atropela (#335) */
  const mexido = useRef(false);
  /** o caminho que foi ao servidor: o sair que vem depois do check não grava de novo (o "corrigir" muda o começo e
      libera) */
  const enviado = useRef<string | null>(null);
  useEffect(() => {
    enviado.current = null;
    if (!mexido.current) setTexto(comeco);
  }, [comeco]);
  const completo = !!texto.trim() && texto.trim() !== certo.trim();
  const nome = `${campo} de ${de}`;
  const enviar = async (caminho: string) => {
    enviado.current = caminho;
    if (!(await gravar(caminho))) enviado.current = null;
  };
  useEffect(() => {
    if (!esperando || ocupado) return;
    setEsperando(false);
    void enviar(texto.trim());
  });
  const tentar = () => {
    const caminho = texto.trim();
    if (!caminho || caminho === enviado.current) return;
    if (!caminhoInteiro(caminho)) return setRecusa(recusaDoCaminho(campo));
    setRecusa('');
    if (ocupado) return setEsperando(true);
    void enviar(caminho);
  };
  const mudar = (v: string) => {
    mexido.current = true;
    setTexto(v);
    setRecusa('');
    setEsperando(false);
  };
  const desistir = () => {
    mexido.current = false;
    setTexto(comeco);
    setRecusa('');
    setEsperando(false);
  };
  const sair = () => (completo ? tentar() : desistir());
  const marca: MarcaDoPalpiteProps | undefined = completo ? { aceitar: tentar, rotulo: `Gravar: ${nome}`, titulo: 'Gravar o caminho', ocupado: ocupado || esperando } : palpite?.aviso ? { aviso: palpite.aviso } : undefined;
  return (
    <Falta rotulo={campo} campo={campo} aviso={recusa}>
      <span className="falta-caminho" data-foco>
        <CampoDeCaminho emLinhas rotulo={nome} valor={texto} mudar={mudar} gravar={sair} desistir={desistir} parado={fimDoCaminho} referencias={referencias} primeiras={primeira ? [primeira] : undefined} sugerirNoFoco palpite={marca} />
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
