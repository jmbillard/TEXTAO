import { useLayoutEffect, type RefObject } from 'react';
import type { Meta, Roteiro } from '../modelo/tipos';
import { NOME_DA_APROVACAO, type EstadoDaAprovacao } from '../modelo/aprovacao';
import { letraEVersaoDoRoteiro, marcaDaLetraEVersao } from '../modelo/letraEVersao';
import type { ClaqueteExistente } from '../modelo/claqueteDoTitulo';
import { NomeDaClaquete } from './Apelido';
import { useClaqueteNoTitulo } from './ClaqueteNoTitulo';
import { SeletorComIcones } from './IconeDoSeletor';
import { Icone } from './icones';
import { atalho } from './util';

/* A cabeça da folha de escrita (saiu da `TelaDeEscrita`, #460): a linha do estado (com a claquete, depois do Enviar) e,
   à direita dela, o seletor Texto | Colunas | Folha; o título, que é a claquete, com o autocompletar dela
   (`useClaqueteNoTitulo`). Quem escreve e a praça ficam na claquete, como no protótipo. */

/** As opções do seletor da folha (#231): a não escolhida mostra só o ícone (o nome no title e no aria-label). */
const VER = [
  { id: 'texto', nome: 'Texto', icone: 'corrido', dica: 'O texto corrido' },
  { id: 'colunas', nome: 'Colunas', icone: 'colunas', dica: 'Vídeo | áudio, como roteiro de TV' },
  { id: 'folha', nome: 'Folha', icone: 'arquivo', dica: 'Só a folha, com a cara do .docx' },
] as const;

export type ExibicaoDaEscrita = (typeof VER)[number]['id'];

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
  vendo: ExibicaoDaEscrita;
  ver: (exibicao: ExibicaoDaEscrita) => void;
  /** as claquetes que já existem, para o autocompletar do título */
  claquetes: readonly ClaqueteExistente[];
  /** o roteiro aberto: a claquete dele não conta como "já existe" */
  roteiro: string;
}

export function CabecaDaFolha({ meta, estadoDoEscrito, estadoDaAprovacao, campoDoTitulo, tituloEditavel, pedeOTitulo, mudarTitulo, irParaOTexto, naFolha, ultimoAprovado, vendo, ver, claquetes, roteiro }: Props) {
  const claquete = useClaqueteNoTitulo(campoDoTitulo, claquetes, roteiro, mudarTitulo);
  // o título cresce com o texto, sem barra de rolagem, e acompanha a largura da folha (o divisor da Decupagem a muda)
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
        {/* ver (#193, #231): um seletor só, Texto | Colunas | Folha (o .docx está no "···") */}
        <div className="escrita-ver" role="toolbar" aria-label="Ver o roteiro">
          <SeletorComIcones
            className="escrita-ver-seletor"
            rotulo="Ver o roteiro como"
            dado="ver"
            opcoes={VER.map((o) => ({ id: o.id, nome: o.nome, icone: <Icone nome={o.icone} tam={14} traco={2} />, dica: o.id === 'folha' ? `${o.dica} (${atalho('Mod-Shift-l')})` : o.dica }))}
            escolhida={vendo}
            escolher={ver}
          />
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
    </header>
  );
}
