import { useState } from 'react';
import { desfazerPassoDasPendencias, ligarAtracaoPelasPendencias } from '../dados/armazenamento';
import type { ProducaoDasPendencias } from '../modelo/pendencias';
import { hojeEmBrasilia } from '../modelo/vocabularios';
import { useCadastroDeAtracao } from './cadastroDeAtracao';
import { CaixinhaDoDesfazer, type Desfazivel } from './desfazer';
import { Icone } from './icones';
import { BolinhaDeEstado, BotaoDoTrello } from './pecas';
import { SeletorDeAtracao, type OpcoesDoCadastro } from './pecasDosCadastros';
import { SeloDaPraca } from './SeloDaPraca';
import { dataCurta } from './util';

/* As Produções sem atração das Pendências (#597). Cada Produção é um cartão de uma linha no computador: a claquete, a
   praça, a entrega e o "Abrir no Trello" discreto, e o seletor do que falta numa coluna fixa (a atração na primeira). O
   seletor é o do card aberto (o mesmo botão, "ligar uma atração", e o `SeletorDeAtracao` com a busca, as sugeridas pela
   claquete e o "Cadastrar «nome»"); no celular, a folha no pé com a claquete no título. Escolher grava pela rota do card
   (pelas Pendências, que guardam o passo nos Resolvidos), sem confirmar. */

/** A entrega como a tela mostra: "entrega 18/12" (o dia de São Paulo); sem data, "sem prazo". */
const textoDaEntrega = (iso: string | null) => (iso ? `entrega ${dataCurta(hojeEmBrasilia(new Date(iso)))}` : 'sem prazo');

/** O seletor de atração da Produção: o botão do card aberto e o balão por cima, que fecha ao escolher. */
function SeletorDaAtracao({ claquete, atracoes, ligar, cadastrar }: { claquete: string; atracoes: string[]; ligar: (nome: string) => void; cadastrar?: (nome: string, opcoes: OpcoesDoCadastro) => Promise<unknown> }) {
  const [aberto, setAberto] = useState(false);
  const fechar = () => setAberto(false);
  return (
    <span className="cu-pessoa-lugar pd-seletor" data-campo="atracao">
      <button type="button" className="cu-valor vazio" aria-label={`Atração de ${claquete}`} aria-expanded={aberto} onClick={() => setAberto((a) => !a)}>
        <span>ligar uma atração</span>
        <Icone nome="baixo" tam={12} traco={2} />
      </button>
      <SeletorDeAtracao aberto={aberto} atracoes={atracoes} ligar={(nome) => (fechar(), ligar(nome))} cadastrar={cadastrar} fechar={fechar} claquete={claquete} tituloNoPe={claquete} />
    </span>
  );
}

/**
 * Uma Produção com falta, no cartão dela. `repetida`: outra Produção da lista tem a mesma claquete (o código do card vai
 * ao lado). `recusa`: a resposta do servidor ao último ligar.
 */
export function ProducaoComFalta({ producao: p, repetida = false, atracoes, ligar, cadastrar, recusa }: { producao: ProducaoDasPendencias; repetida?: boolean; atracoes: string[]; ligar: (nome: string) => void; cadastrar?: (nome: string, opcoes: OpcoesDoCadastro) => Promise<unknown>; recusa?: string }) {
  return (
    <div className="pd-linha pd-producao" data-linha={p.id}>
      <div className="pd-producao-quem">
        <span className="pd-producao-nome">
          <b>{p.claquete}</b>
          <SeloDaPraca praca={p.praca} />
          {repetida && p.codigo && <span className="pd-codigo">{p.codigo}</span>}
        </span>
        <span className="pd-producao-frase">
          {textoDaEntrega(p.entrega)}
          {p.url && <BotaoDoTrello href={p.url} pequeno />}
        </span>
      </div>
      <div className="pd-producao-seletores">
        <span className="pd-producao-coluna">{p.faltas.includes('atracao') && <SeletorDaAtracao claquete={p.claquete} atracoes={atracoes} ligar={ligar} cadastrar={cadastrar} />}</span>
      </div>
      {recusa && (
        <p className="pd-aviso" role="alert">
          <BolinhaDeEstado estado="falta" /> {recusa}
        </p>
      )}
    </div>
  );
}

/**
 * O ligar das Produções sem atração: a Produção sai da lista na hora (`ligando`, até a releitura), a caixinha oferece o
 * Desfazer (o passo dos Resolvidos) e a recusa do servidor volta ao cartão. O "Cadastrar «nome»" é o do card aberto: a
 * caixinha dele tira o cadastro e desliga a Produção.
 * @param reler relê as Pendências
 * @param depois o que vem depois de gravar (o foco no item seguinte)
 * @param avisar a recusa do cadastro da atração nova
 */
export function useLigarNasPendencias({ reler, depois, avisar }: { reler: () => Promise<unknown>; depois: (p: ProducaoDasPendencias) => void; avisar: (texto: string) => void }) {
  const [ligando, setLigando] = useState<ReadonlySet<string>>(new Set());
  const [recusas, setRecusas] = useState<Record<string, string>>({});
  const [caixinha, setCaixinha] = useState<Desfazivel | null>(null);
  const cadastro = useCadastroDeAtracao(avisar);
  const tirar = (id: string) => setLigando((s) => new Set([...s].filter((x) => x !== id)));

  /** Pede o desfazer do passo; recusado, o porquê fica no cartão que volta. */
  const desfazerOPasso = async (p: ProducaoDasPendencias, passo: string) => {
    try {
      await desfazerPassoDasPendencias(passo);
    } catch (e) {
      setRecusas((r) => ({ ...r, [p.id]: e instanceof Error ? e.message : 'O servidor não desfez.' }));
    }
    await reler();
  };

  /** Liga e devolve o passo (ou null, recusado). Com `caixinhaPropria`, abre a caixinha do Desfazer. */
  const gravar = async (p: ProducaoDasPendencias, nome: string, caixinhaPropria: boolean) => {
    setRecusas(({ [p.id]: _, ...outras }) => outras);
    setLigando((s) => new Set([...s, p.id]));
    depois(p);
    let passo: string | null = null;
    try {
      passo = (await ligarAtracaoPelasPendencias(p.id, nome)).passo;
    } catch (e) {
      setRecusas((r) => ({ ...r, [p.id]: e instanceof Error ? e.message : 'O servidor não ligou a atração.' }));
    }
    await reler();
    tirar(p.id);
    const feito = passo;
    if (feito && caixinhaPropria) {
      const id = Date.now();
      const fechar = () => setCaixinha((c) => (c?.id === id ? null : c));
      setCaixinha({
        id,
        texto: (
          <>
            <b>{p.claquete}</b> ligada a {nome}
          </>
        ),
        desfazer: () => {
          setCaixinha((c) => (c?.id === id ? { ...c, ocupado: true } : c));
          void desfazerOPasso(p, feito).finally(fechar);
        },
        fechar,
      });
    }
    return passo;
  };

  const ligar = (p: ProducaoDasPendencias, nome: string) => void gravar(p, nome, true);
  const cadastrar = cadastro.cadastrar && ((p: ProducaoDasPendencias) => (nome: string, opcoes: OpcoesDoCadastro) =>
    cadastro.cadastrar!(nome, {
      ...opcoes,
      ligar: async (cadastrada) => {
        const passo = await gravar(p, cadastrada, false);
        return passo ? () => void desfazerOPasso(p, passo) : undefined;
      },
    }));

  const caixinhas = (
    <>
      <CaixinhaDoDesfazer caixinha={caixinha} />
      <CaixinhaDoDesfazer caixinha={cadastro.caixinha} />
    </>
  );
  return { ligando, recusas, ligar, cadastrar, caixinhas };
}
