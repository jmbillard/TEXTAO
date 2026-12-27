// Manutenção: aponta as Produções com a exibição gravada a mais de 9 meses da criação, a marca do ano errado na virada
// ("26/12" escrito em janeiro e gravado no dezembro seguinte). Só lê: abre o banco só para leitura e não corrige nada.
//   node --experimental-strip-types servidor/conferir-exibicoes.mjs
// O banco é o do servidor: $DADOS/roteirista.db (sem DADOS, a pasta dados/ do repositório).
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { FOLGA, diasEntre } from '../src/modelo/anoDaData.ts';
import { diaEmSaoPaulo } from '../src/modelo/saoPaulo.ts';

const diaDe = (gravado) => (/^\d{4}-\d{2}-\d{2}$/.test(gravado ?? '') ? gravado : gravado ? diaEmSaoPaulo(gravado) : '');

/**
 * As Produções (as arquivadas também) com a exibição delas, ou a do Roteiro ligado, longe da criação.
 * @returns [{ id, claquete, criada, exibicao, dias (negativos: antes da criação), de ('Produção' | 'Roteiro') }]
 */
export function exibicoesLonge(db) {
  // o banco de antes do apagar não tem a coluna, e aqui nada se migra
  const temApagada = !!db.prepare("SELECT 1 FROM pragma_table_info('producoes') WHERE name = 'apagada'").get();
  return db
    .prepare(
      `SELECT p.id, p.claquete, p.criada_em, p.exibicao_em, CASE WHEN json_valid(r.meta) THEN json_extract(r.meta, '$.dataExibicao') END AS do_roteiro
       FROM producoes p LEFT JOIN roteiros r ON r.id = p.roteiro_id ${temApagada ? 'WHERE p.apagada IS NULL' : ''} ORDER BY p.criada_em, p.id`,
    )
    .all()
    .flatMap((l) => {
      const criada = diaDe(l.criada_em);
      return [
        ['Produção', diaDe(l.exibicao_em)],
        ['Roteiro', diaDe(l.do_roteiro)],
      ]
        .map(([de, exibicao]) => ({ id: l.id, claquete: l.claquete, criada, exibicao, dias: diasEntre(criada, exibicao), de }))
        .filter((x) => x.dias > FOLGA.frente || x.dias < -FOLGA.atras);
    });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dados = process.env.DADOS ?? join(dirname(fileURLToPath(import.meta.url)), '..', 'dados');
  const db = new DatabaseSync(join(dados, 'roteirista.db'), { readOnly: true });
  try {
    const lista = exibicoesLonge(db);
    for (const x of lista) console.log(`${x.id}  ${x.claquete}  criada em ${x.criada}, exibição em ${x.exibicao} (${x.dias} dias, gravada: ${x.de})`);
    console.log(`${lista.length} com a exibição a mais de 9 meses da criação. Nada foi mudado.`);
  } finally {
    db.close();
  }
}
