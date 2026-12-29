/*
 * O nome da atração nos cards. A Produção, o roteiro e outros registros guardam a atração pelo nome, como texto: quando
 * a ficha muda de nome (Configuração › Atrações) ou duas fichas se juntam (#117), todos eles passam para o nome novo,
 * numa escrita só do SQLite. Vale para os entregues e os arquivados também.
 *
 * Só troca o que é aquela atração, pela comparação do cadastro (`nomeComparavel`: sem caixa, acento e pontuação). Se
 * outra ficha tem o mesmo nome por essa comparação, só vale o nome escrito igual. O texto livre (a claquete, a
 * descrição, o texto do roteiro) e o que é histórico (as versões do roteiro, os eventos de antes) não mudam.
 *
 * O card que só mostra a atração pelo título do filme acompanha a ficha da categoria de filmes. Fora dela, o título
 * igual é coincidência, e o card fica como está.
 *
 * Cada troca da ficha guarda o que já tinha o nome novo antes dela (`atracoes_renomeadas`): renomear de volta não leva
 * esses registros junto. Todas as trocas ficam, na ordem, em `trocas_de_nome_da_atracao`: por elas o salvamento que saiu
 * da tela com um nome antigo não o traz de volta (`programaDoSalvamento`), e a versão restaurada vem com o nome de agora
 * (`programaDaVersao`).
 */
import { nomeComparavel } from '../src/modelo/ligarPeloNome.ts';
import { tudoOuNada } from './tudo-ou-nada.mjs';

/** Onde o nome da atração fica guardado: a leitura ({ id, nome }) e a gravação (nome, id). As regras do acervo passam
    pelo módulo delas, que resolve a regra repetida. */
const LUGARES = {
  producoes: ["SELECT id, atracao AS nome FROM producoes WHERE atracao <> ''", 'UPDATE producoes SET atracao = ? WHERE id = ?'],
  roteiros: ["SELECT id, json_extract(meta, '$.programa') AS nome FROM roteiros WHERE json_valid(meta)", "UPDATE roteiros SET meta = json_set(meta, '$.programa', ?) WHERE id = ?"],
  envios: ["SELECT roteiro_id AS id, atracao AS nome FROM envios WHERE atracao <> ''", 'UPDATE envios SET atracao = ? WHERE roteiro_id = ?'],
  importacoes: ['SELECT id, atracao AS nome FROM importacoes', 'UPDATE importacoes SET atracao = ? WHERE id = ?'],
  rascunhos: ["SELECT email AS id, json_extract(valor, '$.atracao') AS nome FROM rascunhos_do_pedido WHERE json_valid(valor)", "UPDATE rascunhos_do_pedido SET valor = json_set(valor, '$.atracao', ?) WHERE email = ?"],
  // a atração ligada pelas Pendências: o desfazer confere se a do card ainda é a da marca
  passos: ["SELECT id, marca AS nome FROM pendencias_passos_itens WHERE tipo = 'ligar-a-atracao'", 'UPDATE pendencias_passos_itens SET marca = ? WHERE id = ?'],
};

/** (texto) => é a atração `nome`? `outras`: os nomes das outras fichas. */
function ehAAtracao(nome, outras = []) {
  const chave = nomeComparavel(nome);
  const minusculo = String(nome).trim().toLowerCase();
  const igual = (v) => String(v ?? '').trim().toLowerCase() === minusculo;
  if (!chave || outras.some((o) => nomeComparavel(o) === chave && !igual(o))) return igual;
  return (v) => nomeComparavel(v ?? '') === chave;
}

/** A ficha é da categoria de filmes (FILME, Filmes, LANÇAMENTO DE FILME)? */
const ehDeFilmes = (categoria) => /\bFILMES?\b/.test(nomeComparavel(categoria));

/**
 * @param db o SQLite do PROMeiro, com as tabelas dos LUGARES já criadas
 * @param producoes as Produções (`comAAtracao`, `anotarNomeDaAtracao`)
 * @param regras as regras da atração (`lista`, `passar`, `voltar`)
 * @param documentos os documentos compartilhados dos roteiros: { aberto(id), programa(id) (o da folha aberta),
 *   mudarPrograma(id, ehDela, nome) }
 * @param temFicha (nome) => o cadastro tem agora uma ficha com esse nome, escrito igual
 */
export function criarNomeDaAtracao({ db, producoes, regras, documentos, temFicha }) {
  db.exec(`CREATE TABLE IF NOT EXISTS atracoes_renomeadas (
    id INTEGER PRIMARY KEY AUTOINCREMENT, ficha TEXT NOT NULL, de TEXT NOT NULL, para TEXT NOT NULL,
    volta TEXT NOT NULL, por TEXT NOT NULL, em TEXT NOT NULL
  )`);
  // tipo: 'renomeou'; 'juntou' (o nome final já era de outra ficha, ou passou a ser das duas); 'separou' (o desfazer da
  // junção, que tira a linha dela)
  if (!db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'trocas_de_nome_da_atracao'").get())
    db.exec(`CREATE TABLE trocas_de_nome_da_atracao (id INTEGER PRIMARY KEY AUTOINCREMENT, tipo TEXT NOT NULL, de TEXT NOT NULL, para TEXT NOT NULL, em TEXT NOT NULL);
      INSERT INTO trocas_de_nome_da_atracao (tipo, de, para, em) SELECT 'renomeou', de, para, em FROM atracoes_renomeadas ORDER BY id`);
  const lugares = Object.entries(LUGARES).map(([lugar, [ler, gravar]]) => ({ lugar, ler: db.prepare(ler), gravar: db.prepare(gravar) }));
  const q = {
    ultima: db.prepare('SELECT * FROM atracoes_renomeadas WHERE ficha = ? ORDER BY id DESC LIMIT 1'),
    guardar: db.prepare('INSERT INTO atracoes_renomeadas (ficha, de, para, volta, por, em) VALUES (?, ?, ?, ?, ?, ?)'),
    tirar: db.prepare('DELETE FROM atracoes_renomeadas WHERE id = ?'),
    escolher: db.prepare('UPDATE producoes SET atracao = ? WHERE id = ?'),
    soltar: db.prepare('UPDATE producoes SET atracao = NULL WHERE id = ? AND atracao = ?'),
    anotarTroca: db.prepare('INSERT INTO trocas_de_nome_da_atracao (tipo, de, para, em) VALUES (?, ?, ?, ?)'),
    trocas: db.prepare('SELECT tipo, de, para, em FROM trocas_de_nome_da_atracao ORDER BY id'),
    tirarJuncao: db.prepare("DELETE FROM trocas_de_nome_da_atracao WHERE id = (SELECT MAX(id) FROM trocas_de_nome_da_atracao WHERE tipo = 'juntou' AND de = ?)"),
    programa: db.prepare("SELECT json_extract(meta, '$.programa') AS nome FROM roteiros WHERE id = ?"),
  };
  const anotarTroca = (tipo, de, para) => q.anotarTroca.run(tipo, de, para, new Date().toISOString());
  /** Os nomes que a atração `nome` já teve, com os das fichas que se juntaram a ela. */
  function nomesDeAntes(nome) {
    const agora = new Set([nome]);
    const antes = [];
    for (const t of q.trocas.all().reverse()) {
      if (!agora.has(t.para)) continue;
      if (t.tipo === 'renomeou') agora.delete(t.para);
      agora.add(t.de);
      antes.push(t.de);
    }
    return antes;
  }

  /**
   * Troca o nome em todos os lugares (dentro da transação de quem chama).
   * @param outras os nomes das outras fichas
   * @param categoria a da ficha
   * @param so { lugar: [ids] }: só estes (o desfazer de uma junção)
   * @param leitura a da atração (servidor/atracao-da-producao.mjs, `comoAgora()`), tirada antes da transação
   * @param menos { lugar: [ids] }: estes ficam (o que já tinha o nome antes da ficha)
   * @returns { foram: { lugar: [ids], cards, filme }, jaTinham: { lugar: [ids] }, abertos: () => void } : `cards`, os que
   *   ganharam o evento; `filme`, os que mostravam a atração pelo título do filme e passaram a ter a escolhida;
   *   `abertos` acerta os roteiros abertos agora, e só roda com a transação fechada
   */
  function trocar({ de, para, outras = [], categoria = '', so = null, menos = null, quem, leitura }) {
    const ehDela = ehAAtracao(de, outras);
    const ehDoNovo = nomeComparavel(de) === nomeComparavel(para) ? () => false : ehAAtracao(para, outras);
    const fica = (lugar, id) => !!menos?.[lugar]?.includes(id);
    const vai = (lugar, id) => !fica(lugar, id) && (!so || !!so[lugar]?.includes(id));
    const acompanha = {
      escolhida: (c) => vai('producoes', c.id) || !!so?.filme.includes(c.id),
      roteiro: (c) => vai('roteiros', c.roteiro),
      filme: () => ehDeFilmes(categoria),
      claquete: (c) => vai('cards', c.id),
    };
    const cards = producoes.comAAtracao(ehDela, leitura).filter((c) => c.nome !== para && acompanha[c.vemDe](c));
    const foram = {};
    const jaTinham = {};
    for (const { lugar, ler, gravar } of lugares) {
      const linhas = ler.all();
      foram[lugar] = linhas.filter((l) => ehDela(l.nome) && l.nome !== para && vai(lugar, l.id)).map((l) => l.id);
      jaTinham[lugar] = linhas.filter((l) => ehDoNovo(l.nome)).map((l) => l.id);
      for (const id of foram[lugar]) gravar.run(para, id);
    }
    foram.filme = cards.filter((c) => c.vemDe === 'filme').map((c) => c.id);
    for (const id of foram.filme) q.escolher.run(para, id);
    foram.cards = cards.map((c) => c.id);
    for (const id of foram.cards) producoes.anotarNomeDaAtracao(id, de, para, quem);
    const abertos = foram.roteiros.filter((id) => documentos.aberto(id));
    for (const id of foram.roteiros) if (!abertos.includes(id)) documentos.mudarPrograma(id, ehDela, para);
    return { foram, jaTinham, abertos: () => abertos.forEach((id) => documentos.mudarPrograma(id, ehDela, para)) };
  }
  /** Os cards que mostravam a atração pelo título do filme voltam a não ter a escolhida. */
  const soltar = (ids, nome) => ids.forEach((id) => q.soltar.run(id, nome));

  return {
    /**
     * A ficha mudou de nome, na mesma transação da gravação dela. Voltar ao nome de antes desfaz a última troca.
     * @returns o que falta fazer depois de fechar a transação
     */
    renomear({ ficha, de, para, outras, categoria, quem, leitura }) {
      anotarTroca('renomeou', de, para);
      const ultima = q.ultima.get(ficha);
      if (ultima?.de === para && ultima.para === de) {
        const { jaTinham, filme, apagadas } = JSON.parse(ultima.volta);
        const r = trocar({ de, para, outras, categoria, menos: jaTinham, quem, leitura });
        soltar(filme, para);
        regras.passar(de, para, { menos: jaTinham.regras });
        regras.voltar({ apagadas }, para);
        q.tirar.run(ultima.id);
        return r.abertos;
      }
      const jaTinhamAsRegras = regras.lista(para).map((r) => r.id);
      const { foram, jaTinham, abertos } = trocar({ de, para, outras, categoria, quem, leitura });
      const { apagadas } = regras.passar(de, para);
      q.guardar.run(ficha, de, para, JSON.stringify({ jaTinham: { ...jaTinham, regras: jaTinhamAsRegras }, filme: foram.filme, apagadas }), quem.email, new Date().toISOString());
      return abertos;
    },
    /**
     * Juntar atrações (#117): o nome de cada ficha de `juntadas` ({ nome, categoria }) vira `para`. As regras ficam com
     * quem junta.
     * @param fichas os nomes de todas as fichas de antes da junção
     * @returns [{ de, foram }], o que `separar` desfaz
     */
    juntar({ juntadas, para, fichas, quem, leitura }) {
      const feitas = tudoOuNada(db, () => juntadas.filter((f) => f.nome !== para).map(({ nome: de, categoria }) => {
        anotarTroca('juntou', de, para);
        return { de, ...trocar({ de, para, outras: fichas.filter((n) => n !== de), categoria, quem, leitura }) };
      }));
      for (const f of feitas) f.abertos();
      return feitas.map(({ de, foram }) => ({ de, foram }));
    },
    /**
     * Desfaz o `juntar`: volta ao nome de antes só o que tinha passado e ainda está com o nome final.
     * @param leitura a da atração (servidor/atracao-da-producao.mjs), de antes de desfazer
     */
    separar({ trocas, de, quem, leitura }) {
      const feitas = tudoOuNada(db, () =>
        [...trocas].reverse().map((t) => {
          const r = trocar({ de, para: t.de, so: t.foram, quem, leitura });
          soltar(t.foram.filme, de);
          q.tirarJuncao.run(t.de);
          anotarTroca('separou', de, t.de);
          return r;
        }),
      );
      for (const f of feitas) f.abertos();
    },
    /**
     * O programa que o salvamento do roteiro `id` grava. A tela manda a meta inteira, e a que saiu antes da troca (ou de
     * uma aba sem a sala) ainda traz um nome antigo: vale o de agora, e a folha aberta que diz o antigo é acertada.
     * Escolher o nome antigo de propósito vale quando ele é de uma ficha e a folha aberta, que recebe a escolha antes do
     * salvamento, não diz o de agora.
     */
    programaDoSalvamento(id, programa) {
      const atual = q.programa.get(id)?.nome;
      if (!atual || !programa || programa === atual || !nomesDeAntes(atual).some((n) => ehAAtracao(n)(programa))) return programa;
      const naFolha = documentos.aberto(id) ? documentos.programa(id) : undefined;
      if (naFolha !== atual && temFicha(programa)) return programa;
      if (naFolha !== undefined && naFolha !== atual) documentos.mudarPrograma(id, ehAAtracao(programa), atual);
      return atual;
    },
    /**
     * O programa de uma versão guardada em `em`, com o nome que aquela atração tem agora: restaurar o texto não desfaz a
     * troca de nome, e a versão que era de outra atração volta com ela.
     */
    programaDaVersao(programa, em) {
      let nome = programa;
      for (const t of q.trocas.all()) {
        if (!nome || t.tipo === 'separou' || t.em < em) continue;
        if (nome === t.de || (ehAAtracao(t.de)(nome) && !temFicha(nome))) nome = t.para;
      }
      return nome;
    },
  };
}
