/* As notas das alterações (#234): cada alteração pode ter uma nota, opcional, escrita no balão de comentário da escrita
   (o mesmo fio: quem escreveu, o papel, a hora e o texto; quem vem depois responde no mesmo fio). Fica só no PROMeiro
   (no SQLite, entra no backup): o checklist do Trello não tem onde guardar. A alteração é a do checklist, pela chave do
   nome (chaveDeArte, a mesma das marcas das artes). O SQL é portável. */
import { randomUUID } from 'node:crypto';
import { chaveDeArte } from '../src/modelo/diferencas.ts';

/** O tamanho máximo de uma nota. */
export const NOTA_MAXIMA = 2000;

/** @param db o SQLite do PROMeiro (a tabela `notas_das_alteracoes` é criada aqui) */
export function criarNotasDasAlteracoes(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS notas_das_alteracoes (
    id TEXT PRIMARY KEY,
    producao TEXT NOT NULL,
    arte TEXT NOT NULL,
    autor_email TEXT NOT NULL,
    autor_nome TEXT NOT NULL,
    papel TEXT NOT NULL,
    texto TEXT NOT NULL,
    em TEXT NOT NULL
  )`);
  db.exec('CREATE INDEX IF NOT EXISTS notas_das_alteracoes_producao ON notas_das_alteracoes (producao, em)');
  const q = {
    escrever: db.prepare('INSERT INTO notas_das_alteracoes (id, producao, arte, autor_email, autor_nome, papel, texto, em) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'),
    daProducao: db.prepare('SELECT * FROM notas_das_alteracoes WHERE producao = ? ORDER BY em, id'),
    renomear: db.prepare('UPDATE notas_das_alteracoes SET arte = ? WHERE producao = ? AND arte = ?'),
    daArte: db.prepare('SELECT id FROM notas_das_alteracoes WHERE producao = ? AND arte = ?'),
    mudarDeProducao: db.prepare('UPDATE notas_das_alteracoes SET producao = ? WHERE id = ?'),
  };
  return {
    /** Escreve uma nota na alteração (a primeira abre o fio; as outras respondem). */
    escrever({ producao, arte, autor, papel, texto }) {
      const em = new Date().toISOString();
      q.escrever.run(randomUUID(), producao, chaveDeArte(arte), String(autor.email).toLowerCase(), autor.nome, papel, texto, em);
    },
    /** A alteração editada na lista (#605): as notas dela passam para o texto novo. */
    renomear(producao, antes, depois) {
      q.renomear.run(chaveDeArte(depois), producao, chaveDeArte(antes));
    },
    /** Juntar cards (#495): as notas das alterações `artes` passam da Produção `de` para `para`. @returns os ids que passaram */
    passar(de, para, artes) {
      const ids = [...new Set(artes.map(chaveDeArte))].flatMap((arte) => q.daArte.all(de, arte).map((l) => l.id));
      for (const id of ids) q.mudarDeProducao.run(para, id);
      return ids;
    },
    /** O desfazer do `passar`: as notas `ids` voltam para a Produção `para`. */
    voltar(ids, para) {
      for (const id of ids) q.mudarDeProducao.run(para, id);
    },
    /** As notas da Produção, por alteração ({ chave: [comentário] }), no formato dos comentários da escrita. */
    daProducao(producao) {
      const saida = {};
      for (const l of q.daProducao.all(producao))
        (saida[l.arte] ??= []).push({ id: l.id, fio: null, autor: { email: l.autor_email, nome: l.autor_nome }, papel: l.papel, texto: l.texto, criadoEm: l.em, ancora: null, resolvido: null });
      return saida;
    },
  };
}
