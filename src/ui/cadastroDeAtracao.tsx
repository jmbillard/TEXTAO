import { useState } from 'react';
import { atualizarVocabulario, cadastrar as gravarCadastro, pode, removerCadastro, temCadastros } from '../dados/armazenamento';
import type { Desfazivel } from './desfazer';
import { comoKey } from './pecasDosCadastros';

/** O que liga a atração recém-cadastrada onde ela foi pedida; devolve como voltar ao de antes (o desfazer). */
export type LigarACadastrada = (nome: string) => void | (() => void) | Promise<void | (() => void)>;

/** O cadastrar do seletor: o nome, se é outra que a parecida, a key (a da claquete), as keys e a categoria do
    miniformulário (#351) e o que liga a cadastrada. */
export type CadastrarAtracao = (nome: string, opcoes: { outra?: boolean; key?: string; keys?: string[]; categoria?: string; ligar: LigarACadastrada }) => Promise<void>;

/**
 * O "Cadastrar «nome»" do seletor de atração (#281), o mesmo no card aberto, no Pedido avulso e no ligar da revisão e
 * da fila: a atração nasce no Teable com a key (a da claquete, quando quem pede tem uma; senão, a do nome), com a mesma
 * regra da atração nova da Configuração (o nome que parece um cadastrado só vai com `outra`), e já fica ligada. #351:
 * com as keys e a categoria do miniformulário, quando vêm. A
 * caixinha do desfazer tira o cadastro (quem cadastrou desfaz o que acabou de cadastrar, sem a permissão de apagar) e
 * volta ao de antes. Sem a permissão "cadastrar" (ou sem o servidor), `cadastrar` é undefined: a lista não oferece.
 */
export function useCadastroDeAtracao(avisar: (texto: string) => void) {
  const [caixinha, setCaixinha] = useState<Desfazivel | null>(null);
  const fechar = () => setCaixinha(null);
  const cadastrar: CadastrarAtracao = async (nome, { outra = false, key = '', keys = [], categoria = '', ligar }) => {
    let feita: { id: string; nome: string };
    // #351: as keys do miniformulário; sem elas, a da claquete ou a do nome
    const asKeys = [...new Set(keys.map(comoKey).filter(Boolean))];
    try {
      feita = await gravarCadastro<{ id: string; nome: string }>('atracoes', { nome, keys: asKeys.length ? asKeys : [comoKey(key) || comoKey(nome)], categoria, acervo: 'proprio', campos: {}, ...(outra ? { outra: true } : {}) });
    } catch (e) {
      avisar(e instanceof Error ? e.message : 'Não consegui cadastrar.');
      throw e;
    }
    // a atração nova já vale em todas as listas desta tela (a claquete, a revisão, o vocabulário), sem recarregar
    await atualizarVocabulario();
    const voltar = await ligar(feita.nome);
    const id = Date.now();
    const desfazer = async () => {
      setCaixinha((c) => (c && c.id === id ? { ...c, ocupado: true } : c));
      try {
        await removerCadastro('atracoes', feita.id);
        await atualizarVocabulario();
        voltar?.();
        setCaixinha((c) => (c && c.id === id ? null : c));
      } catch (e) {
        avisar(e instanceof Error ? e.message : 'Não consegui desfazer o cadastro.');
        setCaixinha((c) => (c && c.id === id ? { ...c, ocupado: false } : c));
      }
    };
    setCaixinha({
      id,
      texto: (
        <>
          <b>{feita.nome}</b> cadastrada
        </>
      ),
      desfazer: () => void desfazer(),
      fechar: () => setCaixinha((c) => (c && c.id === id ? null : c)),
    });
  };
  return { cadastrar: temCadastros() && pode('cadastrar') ? cadastrar : undefined, caixinha, fechar };
}
