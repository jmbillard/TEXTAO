import { useLayoutEffect, type RefObject } from 'react';
import type { Meta, Roteiro } from '../modelo/tipos';
import { NOME_DA_APROVACAO, type EstadoDaAprovacao } from '../modelo/aprovacao';
import { letraEVersaoDoRoteiro, marcaDaLetraEVersao } from '../modelo/letraEVersao';
import type { ClaqueteExistente } from '../modelo/claqueteDoTitulo';
import { NomeDaClaquete } from './Apelido';
import { useClaqueteNoTitulo } from './ClaqueteNoTitulo';

/* A cabeça da folha de escrita (saiu da `TelaDeEscrita`, #460): a linha do estado (com a claquete, depois do Enviar) e
   o título, que é a claquete, com o autocompletar dela (`useClaqueteNoTitulo`). Quem escreve e a praça ficam na
   claquete, como no protótipo; o Texto · Colunas e o modo Folha ficam na Dock e no expandir da folha (#610). */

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
  /** a edição lê o último aprovado (#460): a cabeça diz "aprovado" */
  ultimoAprovado?: boolean;
  /** as claquetes que já existem, para o autocompletar do título */
  claquetes: readonly ClaqueteExistente[];
  /** o roteiro aberto: a claquete dele não conta como "já existe" */
  roteiro: string;
}

export function CabecaDaFolha({ meta, estadoDoEscrito, estadoDaAprovacao, campoDoTitulo, tituloEditavel, pedeOTitulo, mudarTitulo, irParaOTexto, naFolha, ultimoAprovado, claquetes, roteiro }: Props) {
  const claquete = useClaqueteNoTitulo(campoDoTitulo, claquetes, roteiro, mudarTitulo);
  // o título cresce com o texto, sem barra de rolagem, e acompanha a largura da folha
  useLayoutEffect(() => {
    const t = campoDoTitulo.current;
    if (!t) return;
    const crescer = () => {
      t.style.height = 'auto';
      t.style.height = `${t.scrollHeight}px`;
    };
    crescer();
    let largura = t.clientWidth;
    const olho = new ResizeObserver(() => {
      if (t.clientWidth === largura) return;
      largura = t.clientWidth;
      crescer();
    });
    olho.observe(t);
    return () => olho.disconnect();
  }, [campoDoTitulo, meta.titulo, naFolha]);

  return (
    <header className="folha-escrita-cabeca">
      <div className="folha-escrita-topo">
        <p className="folha-escrita-sobre">
          Roteiro <span aria-hidden="true">·</span> {ultimoAprovado ? 'aprovado' : estadoDaAprovacao && (estadoDoEscrito !== 'enviado' || estadoDaAprovacao !== 'aprovado') ? NOME_DA_APROVACAO[estadoDaAprovacao].toLowerCase() : estadoDoEscrito === 'enviado' ? <>enviado <span aria-hidden="true">·</span> <span className="folha-escrita-claquete"><NomeDaClaquete nome={meta.claquete} marca={marcaDaLetraEVersao(letraEVersaoDoRoteiro(meta))} /></span></> : 'sendo escrito'}
        </p>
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
      <p className="titulo-no-papel" aria-hidden="true">{meta.titulo}</p>
      {claquete.elemento}
    </header>
  );
}
