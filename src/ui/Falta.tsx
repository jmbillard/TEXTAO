import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { keysDoTexto, type Palpite } from '../modelo/faltasDasAtracoes';
import { EscolhaNoBalao, type OpcaoDaEscolha } from './BalaoDeEscolha';
import { Icone } from './icones';
import { BolinhaDeEstado } from './pecas';
import { Chips } from './pecasDosCadastros';
import './falta.css';

/* A falta (#600, a peça nova das Pendências): o buraco de uma propriedade, sempre no mesmo formato, uma linha com o
   rótulo (sans, --tinta2), a resposta no controle que a edita e as ações. Sem lápis nem frase do motivo. O palpite firme
   leva o check na mesma linha, para aceitar com um clique; o incerto, o "?" (com o porquê na dica) e nunca o check.

   - `FaltaDasKeys`: os chips das keys (a entrada de chips do app, `Chips`), já com o palpite. O clique no campo edita, a
     vírgula separa, o Enter no campo vazio guarda e o Esc volta ao palpite. A key que já é de outra atração volta do
     servidor como aviso na cor de falta, com "Usar mesmo assim".
   - `FaltaDaCategoria`: a pílula que abre o seletor (a `EscolhaNoBalao`, a folha no pé no celular), com a resposta
     sugerida no topo; escolher grava.
   - `FaltaGravada`: o valor gravado agora, com "corrigir", que desfaz e devolve o campo. */

/** O que a gravação respondeu: gravou, ou a conferência pede "Usar mesmo assim". */
export type Gravou = { conferir: string } | void;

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

/** O "?" do palpite incerto, com o porquê na dica. */
const Incerto = ({ aviso }: { aviso: string }) => (
  <span className="falta-incerto" title={aviso} aria-label={`Palpite incerto: ${aviso}`} role="img">
    ?
  </span>
);

/** O check que aceita o palpite firme. */
const Aceitar = ({ rotulo, aceitar, ocupado }: { rotulo: string; aceitar: () => void; ocupado: boolean }) => (
  <button type="button" className="botao-icone falta-aceitar" data-foco title="Aceitar a sugestão" aria-label={rotulo} disabled={ocupado} onClick={aceitar}>
    <Icone nome="certo" tam={16} />
  </button>
);

/**
 * As keys que faltam: os chips com o palpite. `gravar(keys, mesmoAssim)` vai ao servidor; a resposta com `conferir`
 * mostra o aviso e o "Usar mesmo assim". `inicial` (o "corrigir") começa o campo com o que foi gravado.
 */
export function FaltaDasKeys({ de, palpite, inicial, gravar }: { de: string; palpite?: Palpite; inicial?: string; gravar: (keys: string[], mesmoAssim: boolean) => Promise<Gravou> }) {
  const comeco = inicial ?? palpite?.valor ?? '';
  const [texto, setTexto] = useState(comeco);
  const [solto, setSolto] = useState(false);
  const [conferir, setConferir] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const indo = useRef(false);
  const keys = keysDoTexto(texto);
  const intacto = !!palpite && texto === palpite.valor && !solto;
  const firme = !!palpite && !palpite.aviso;
  const tentar = async (lista: string[], mesmoAssim = false) => {
    if (!lista.length || indo.current) return;
    indo.current = true;
    setOcupado(true);
    try {
      const r = await gravar(lista, mesmoAssim);
      setConferir(r?.conferir ?? '');
    } finally {
      indo.current = false;
      setOcupado(false);
    }
  };
  const mudar = (ks: string[]) => (setTexto(ks.join(', ')), setConferir(''));
  const tecla = (e: KeyboardEvent<HTMLSpanElement>) => {
    const campo = e.target as HTMLInputElement;
    if (e.key === 'Escape') return void (setTexto(comeco), setSolto(false), setConferir(''));
    // com texto, o Enter cria o chip (a `Chips`); no campo vazio, guarda. Um Enter vale por uma decisão só
    if (e.key === 'Enter' && !e.repeat && campo.value === '') void tentar(keys);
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
          (keys.length > 0 || solto) &&
          !(intacto && firme) && (
            <button type="button" className="botao falta-botao" disabled={ocupado || !keys.length} onClick={() => void tentar(keys)}>
              Guardar
            </button>
          )
        )
      }
    >
      <span className="falta-resposta">
        <span className="falta-campo" {...(firme && intacto ? {} : { 'data-foco': '' })} onKeyDown={tecla} onInput={(e) => setSolto((e.target as HTMLInputElement).value.trim() !== '')}>
          <Chips className="falta-chips" itens={keys} mudar={mudar} rotulo={nome} placeholder="key (várias com vírgula)" />
        </span>
        {intacto && palpite?.aviso && <Incerto aviso={palpite.aviso} />}
        {intacto && firme && <Aceitar rotulo={`Aceitar a sugestão: ${nome}`} ocupado={ocupado} aceitar={() => void tentar(keys)} />}
      </span>
    </Falta>
  );
}

/** A categoria que falta: a pílula que abre o seletor, com a sugerida no topo. Escolher grava. */
export function FaltaDaCategoria({ de, palpite, categorias, gravar }: { de: string; palpite?: Palpite; categorias: readonly string[]; gravar: (categoria: string) => Promise<Gravou> }) {
  const [ocupado, setOcupado] = useState(false);
  const firme = !!palpite && !palpite.aviso;
  const nomes = palpite && !categorias.includes(palpite.valor) ? [palpite.valor, ...categorias] : categorias;
  const opcoes: OpcaoDaEscolha[] = [...nomes].sort((x, y) => Number(y === palpite?.valor) - Number(x === palpite?.valor)).map((n) => ({ id: n, nome: n, ...(n === palpite?.valor ? { nota: 'sugerida' } : {}) }));
  const escolher = async (c: string) => {
    if (ocupado) return;
    setOcupado(true);
    try {
      await gravar(c);
    } finally {
      setOcupado(false);
    }
  };
  return (
    <Falta rotulo="categoria" campo="categoria">
      <span className="falta-resposta">
        <EscolhaNoBalao
          className="falta-escolha"
          valor={palpite?.valor ?? ''}
          opcoes={opcoes}
          escolher={(c) => void escolher(c)}
          rotulo={palpite ? `Trocar a categoria de ${de}` : `Escolher a categoria de ${de}`}
          titulo="Categoria"
          vazio="escolher a categoria"
          disabled={ocupado}
          alvoDeToque
          noPeNoCelular
          dados={firme ? undefined : { 'data-foco': '' }}
        />
        {palpite?.aviso && <Incerto aviso={palpite.aviso} />}
        {firme && <Aceitar rotulo={`Aceitar a sugestão: categoria de ${de}`} ocupado={ocupado} aceitar={() => void escolher(palpite.valor)} />}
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
