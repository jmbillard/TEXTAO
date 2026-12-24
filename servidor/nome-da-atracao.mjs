/*
 * O nome da atração nos cards. A Produção, o roteiro e outros registros guardam a atração pelo nome, como texto: quando
 * a ficha muda de nome (Configuração › Atrações) ou duas fichas se juntam (#117), todos eles passam para o nome novo,
 * numa escrita só do SQLite. Vale para os entregues e os arquivados também.
 *
 * Só troca o que é aquela atração, pela comparação do cadastro (`nomeComparavel`: sem caixa, acento e pontuação). Se
 * outra ficha tem o mesmo nome por essa comparação, só vale o nome escrito igual. O texto livre (a claquete, a
 * descrição, o texto do roteiro) e o que é histórico (as versões do roteiro, os eventos de antes) não mudam.
 *
 * Cada troca da ficha guarda o que já tinha o nome novo antes dela (`atracoes_renomeadas`): renomear de volta não leva
 * esses registros junto.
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

/**
 * @param db o SQLite do PROMeiro, com as tabelas dos LUGARES já criadas
 * @param producoes as Produções (`comAAtracao`, `anotarNomeDaAtracao`)
 * @param regras as regras da atração (`lista`, `passar`, `voltar`)
 * @param documentos os documentos compartilhados dos roteiros: { aberto(id), mudarPrograma(id, ehDela, nome) }
 */
export function criarNomeDaAtracao({ db, producoes, regras, documentos }) {
  db.exec(`CREATE TABLE IF NOT EXISTS atracoes_renomeadas (
    id INTEGER PRIMARY KEY AUTOINCREMENT, ficha TEXT NOT NULL, de TEXT NOT NULL, para TEXT NOT NULL,
    volta TEXT NOT NULL, por TEXT NOT NULL, em TEXT NOT NULL
  )`);
  const lugares = Object.entries(LUGARES).map(([lugar, [ler, gravar]]) => ({ lugar, ler: db.prepare(ler), gravar: db.prepare(gravar) }));
  const q = {
    ultima: db.prepare('SELECT * FROM atracoes_renomeadas WHERE ficha = ? ORDER BY id DESC LIMIT 1'),
    guardar: db.prepare('INSERT INTO atracoes_renomeadas (ficha, de, para, volta, por, em) VALUES (?, ?, ?, ?, ?, ?)'),
    tirar: db.prepare('DELETE FROM atracoes_renomeadas WHERE id = ?'),
    escolher: db.prepare('UPDATE producoes SET atracao = ? WHERE id = ?'),
    soltar: db.prepare('UPDATE producoes SET atracao = NULL WHERE id = ? AND atracao = ?'),
  };

  /**
   * Troca o nome em todos os lugares (dentro da transação de quem chama).
   * @param outras os nomes das outras fichas
   * @param so { lugar: [ids] }: só estes (o desfazer de uma junção)
   * @param menos { lugar: [ids] }: estes ficam (o que já tinha o nome antes da ficha)
   * @returns { foram: { lugar: [ids], cards, filme }, jaTinham: { lugar: [ids] }, abertos: () => void } : `cards`, os que
   *   ganharam o evento; `filme`, os que mostravam a atração pelo título do filme e passaram a ter a escolhida;
   *   `abertos` acerta os roteiros abertos agora, e só roda com a transação fechada
   */
  function trocar({ de, para, outras = [], so = null, menos = null, quem, atracaoDaClaquete = () => '' }) {
    const ehDela = ehAAtracao(de, outras);
    const ehDoNovo = nomeComparavel(de) === nomeComparavel(para) ? () => false : ehAAtracao(para, outras);
    const fica = (lugar, id) => !!menos?.[lugar]?.includes(id);
    const cards = so
      ? so.cards.map((id) => ({ id, peloFilme: false }))
      : producoes.comAAtracao(ehDela, atracaoDaClaquete).filter((c) => c.nome !== para && !fica('producoes', c.id) && !(c.peloRoteiro && fica('roteiros', c.peloRoteiro)));
    const foram = {};
    const jaTinham = {};
    for (const { lugar, ler, gravar } of lugares) {
      const linhas = ler.all();
      foram[lugar] = linhas.filter((l) => ehDela(l.nome) && l.nome !== para && !fica(lugar, l.id) && (!so || so[lugar]?.includes(l.id))).map((l) => l.id);
      jaTinham[lugar] = linhas.filter((l) => ehDoNovo(l.nome)).map((l) => l.id);
      for (const id of foram[lugar]) gravar.run(para, id);
    }
    foram.filme = cards.filter((c) => c.peloFilme).map((c) => c.id);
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
    renomear({ ficha, de, para, outras, quem, atracaoDaClaquete }) {
      const ultima = q.ultima.get(ficha);
      if (ultima?.de === para && ultima.para === de) {
        const { jaTinham, filme, apagadas } = JSON.parse(ultima.volta);
        const r = trocar({ de, para, outras, menos: jaTinham, quem, atracaoDaClaquete });
        soltar(filme, para);
        regras.passar(de, para, { menos: jaTinham.regras });
        regras.voltar({ apagadas }, para);
        q.tirar.run(ultima.id);
        return r.abertos;
      }
      const jaTinhamAsRegras = regras.lista(para).map((r) => r.id);
      const { foram, jaTinham, abertos } = trocar({ de, para, outras, quem, atracaoDaClaquete });
      const { apagadas } = regras.passar(de, para);
      q.guardar.run(ficha, de, para, JSON.stringify({ jaTinham: { ...jaTinham, regras: jaTinhamAsRegras }, filme: foram.filme, apagadas }), quem.email, new Date().toISOString());
      return abertos;
    },
    /**
     * Juntar atrações (#117): cada nome de `nomes` vira `para`. As regras ficam com quem junta.
     * @param fichas os nomes de todas as fichas de antes da junção
     * @returns [{ de, foram }], o que `separar` desfaz
     */
    juntar({ nomes, para, fichas, quem, atracaoDaClaquete }) {
      const feitas = tudoOuNada(db, () => nomes.filter((de) => de !== para).map((de) => ({ de, ...trocar({ de, para, outras: fichas.filter((n) => n !== de), quem, atracaoDaClaquete }) })));
      for (const f of feitas) f.abertos();
      return feitas.map(({ de, foram }) => ({ de, foram }));
    },
    /** Desfaz o `juntar`: volta ao nome de antes só o que tinha passado e ainda está com o nome final. */
    separar({ trocas, de, quem }) {
      const feitas = tudoOuNada(db, () =>
        [...trocas].reverse().map((t) => {
          const r = trocar({ de, para: t.de, so: t.foram, quem });
          soltar(t.foram.filme, t.de);
          return r;
        }),
      );
      for (const f of feitas) f.abertos();
    },
  };
}
