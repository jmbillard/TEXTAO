import { useLayoutEffect, type RefObject } from 'react';
import type { Meta, Roteiro } from '../modelo/tipos';
import { NOME_DA_APROVACAO, type EstadoDaAprovacao } from '../modelo/aprovacao';
import { letraEVersaoDoRoteiro, marcaDaLetraEVersao } from '../modelo/letraEVersao';
import type { ClaqueteExistente } from '../modelo/claqueteDoTitulo';
import { NomeDaClaquete } from './Apelido';
import { useClaqueteNoTitulo } from './ClaqueteNoTitulo';
import { SeletorComIcones } from './IconeDoSeletor';
import { Icone } from './icones';
import { SeletorDePraca } from './pecas';
import { atalho, quandoComecou } from './util';

/* A cabeça da folha de escrita (saiu da `TelaDeEscrita`, #460): a linha do estado (com a claquete, depois do Enviar) e,
   à direita dela, o seletor Texto | Colunas | Folha com o .docx; o título, que é a claquete, com o autocompletar dela
   (`useClaqueteNoTitulo`); e a linha de quem escreve com a praça. */

/** As opções do seletor da folha (#231): a não escolhida mostra só o ícone (o nome no title e no aria-label). */
const VER = [
  { id: 'texto', nome: 'Texto', icone: 'corrido', dica: 'O texto corrido' },
  { id: 'colunas', nome: 'Colunas', icone: 'colunas', dica: 'Vídeo | áudio, como roteiro de TV' },
  { id: 'folha', nome: 'Folha', icone: 'arquivo', dica: 'Só a folha, com a cara do .docx' },
] as const;

export type ExibicaoDaEscrita = (typeof VER)[number]['id'];

/** A praça na cabeça (#433, #435): `escolher` só enquanto ela pode mudar; `travada` diz por que não pode mais. */
export interface PracaNaCabeca {
  valor: string;
  atencao: boolean;
  escolher?: (praca: string) => void;
  travada?: string;
}

interface Props {
  meta: Meta;
  estadoDoEscrito: NonNullable<Roteiro['escrito']>;
  estadoDaAprovacao: EstadoDaAprovacao | null;
  /** o campo do título: o Mandar barrado (#435) leva o foco a ele */
  campoDoTitulo: RefObject<HTMLTextAreaElement | null>;
  tituloEditavel: boolean;
  pedeOTitulo: boolean;
  mudarTitulo: (titulo: string) => void;
  /** o Enter e a seta para baixo no fim do título levam ao texto */
  irParaOTexto: () => void;
  /** na Folha, a letra do título muda: a altura acompanha */
  naFolha: boolean;
  autor?: string;
  criadoEm?: string;
  /** sem ela (o envio, #197), a linha não tem a praça */
  praca?: PracaNaCabeca;
  vendo: ExibicaoDaEscrita;
  ver: (exibicao: ExibicaoDaEscrita) => void;
  baixarDocx: () => void;
  /** as claquetes que já existem, para o autocompletar do título */
  claquetes: readonly ClaqueteExistente[];
}

export function CabecaDaFolha({ meta, estadoDoEscrito, estadoDaAprovacao, campoDoTitulo, tituloEditavel, pedeOTitulo, mudarTitulo, irParaOTexto, naFolha, autor, criadoEm, praca, vendo, ver, baixarDocx, claquetes }: Props) {
  const claquete = useClaqueteNoTitulo(campoDoTitulo, claquetes, mudarTitulo);
  // o título cresce com o texto, sem barra de rolagem
  useLayoutEffect(() => {
    const t = campoDoTitulo.current;
    if (!t) return;
    t.style.height = 'auto';
    t.style.height = `${t.scrollHeight}px`;
  }, [campoDoTitulo, meta.titulo, naFolha]);

  return (
    <header className="folha-escrita-cabeca">
      <div className="folha-escrita-topo">
        <p className="folha-escrita-sobre">
          Roteiro <span aria-hidden="true">·</span> {estadoDaAprovacao && (estadoDoEscrito !== 'enviado' || estadoDaAprovacao !== 'aprovado') ? NOME_DA_APROVACAO[estadoDaAprovacao].toLowerCase() : estadoDoEscrito === 'enviado' ? <>enviado <span aria-hidden="true">·</span> <span className="folha-escrita-claquete"><NomeDaClaquete nome={meta.claquete} marca={marcaDaLetraEVersao(letraEVersaoDoRoteiro(meta))} /></span></> : 'sendo escrito'}
        </p>
        {/* ver (#193, #231): um seletor só, Texto | Colunas | Folha, e o .docx à parte, igual à Folha */}
        <div className="escrita-ver" role="toolbar" aria-label="Ver o roteiro">
          <SeletorComIcones
            className="escrita-ver-seletor"
            rotulo="Ver o roteiro como"
            dado="ver"
            opcoes={VER.map((o) => ({ id: o.id, nome: o.nome, icone: <Icone nome={o.icone} tam={14} traco={2} />, dica: o.id === 'folha' ? `${o.dica} (${atalho('Mod-Shift-l')})` : o.dica }))}
            escolhida={vendo}
            escolher={ver}
          />
          <button type="button" className="botao-texto escrita-ver-docx" onClick={baixarDocx}>
            <Icone nome="baixar" tam={14} traco={2} /> .docx
          </button>
        </div>
      </div>
      <textarea
        ref={campoDoTitulo}
        className="folha-escrita-titulo"
        rows={1}
        value={meta.titulo}
        placeholder="Claquete (ex.: NOVELA 11/4)"
        aria-label="Claquete (o título do roteiro)"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={!!claquete.elemento}
        data-atencao={pedeOTitulo ? '' : undefined}
        aria-invalid={pedeOTitulo || undefined}
        readOnly={!tituloEditavel}
        spellCheck={false}
        autoComplete="off"
        onChange={(e) => {
          const t = e.target.value.replace(/\n/g, ' ');
          mudarTitulo(t);
          claquete.aoDigitar(t);
        }}
        onBlur={claquete.fechar}
        onKeyDown={(e) => {
          if (claquete.aoTecla(e)) return;
          if (e.key === 'Enter' || (e.key === 'ArrowDown' && e.currentTarget.selectionStart === e.currentTarget.value.length)) {
            e.preventDefault();
            irParaOTexto();
          }
        }}
      />
      {claquete.elemento}
      <div className="folha-escrita-linha">
        <p className="folha-escrita-quem">
          {autor && <span>por {autor}</span>}
          {criadoEm && (
            <span>
              <span aria-hidden="true"> · </span>{quandoComecou(criadoEm)}
            </span>
          )}
        </p>
        {/* #433, #435: a praça, no dropdown padrão dela (o `SeletorDePraca`, o mesmo da claquete), até a aprovação */}
        {praca && <SeletorDePraca className="folha-escrita-praca" atencao={praca.atencao} valor={praca.valor} escolher={praca.escolher} travada={praca.travada} />}
      </div>
    </header>
  );
}
