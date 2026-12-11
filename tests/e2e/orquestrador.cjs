// O orquestrador comum dos e2e (#555): roda uma lista de itens, cada um num processo, no máximo `limite` ao mesmo
// tempo, e imprime no fim a tabela com o tempo, os "ok" e a falha de cada um. Quem usa: `producoes.e2e.cjs` e
// `hoje.e2e.cjs` (as partes) e `tudo.cjs` (as baterias do package.json). Conta como "ok" a linha que começa com `ok` e a
// de cada passo conferido (`✓`).
const { spawn } = require('node:child_process');

const segundos = (ms) => `${(ms / 1000).toFixed(1).replace('.', ',')} s`;

/** A linha que diz por que falhou: a primeira de erro na saída de erro, ou a última linha com texto. */
function linhaDoErro(saida, erro) {
  const util = (t) => t.split('\n').map((l) => l.trim()).filter(Boolean);
  const deErro = util(erro);
  return deErro.find((l) => /error|falh|expected|esperava|timeout/i.test(l)) ?? deErro.at(-1) ?? util(saida).at(-1) ?? '';
}

/**
 * @param {{ nome: string, comando: string, args?: string[], env?: object, shell?: boolean, antes?: () => void, depois?: () => void }[]} itens
 * @param {{ limite: number, eco?: boolean, rotulo?: string, sufixo?: string }} opcoes
 *   eco: repete cada linha das saídas com o `[nome]` na frente (senão só a linha de fim de cada item).
 * @returns {Promise<{ resultados: object[], ruins: object[] }>}
 */
async function orquestrar(itens, { limite, eco = true, rotulo = 'item', sufixo = '' }) {
  const inicio = Date.now();
  const resultados = [];
  const fila = [...itens];
  const filhos = new Set();
  const rodarUm = (item) =>
    new Promise((fim) => {
      const ini = Date.now();
      item.antes?.();
      const filho = spawn(item.comando, item.args ?? [], { env: { ...process.env, ...item.env }, shell: item.shell, stdio: ['ignore', 'pipe', 'pipe'] });
      filhos.add(filho);
      let oks = 0;
      let saida = '';
      let erro = '';
      const linhas = (fluxo, escrever, guardar) => {
        let resto = '';
        fluxo.on('data', (d) => {
          guardar(String(d));
          const partes = (resto + d).split('\n');
          resto = partes.pop();
          for (const l of partes) {
            if (/^(\[[^\]]+\] )?(ok\b|\s*[✓✔])/.test(l)) oks++;
            if (eco) escrever(`[${item.nome}] ${l}`);
          }
        });
        fluxo.on('end', () => resto && eco && escrever(`[${item.nome}] ${resto}`));
      };
      linhas(filho.stdout, console.log, (t) => { saida = (saida + t).slice(-20000); });
      linhas(filho.stderr, console.error, (t) => { erro = (erro + t).slice(-20000); });
      const terminar = (codigo) => {
        if (!filhos.delete(filho)) return;
        item.depois?.();
        const ms = Date.now() - ini;
        const resultado = { nome: item.nome, oks, codigo, ms, erro: codigo === 0 ? '' : linhaDoErro(saida, erro) };
        resultados.push(resultado);
        console.log(`[${item.nome}] ${codigo === 0 ? 'terminou' : `FALHOU (saída ${codigo})`} em ${segundos(ms)}, ${oks} ok`);
        fim();
      };
      filho.on('error', (e) => { erro += String(e); terminar(1); });
      filho.on('close', (codigo) => terminar(codigo ?? 1));
    });
  const trabalhador = async () => {
    for (let item = fila.shift(); item; item = fila.shift()) await rodarUm(item);
  };
  process.on('SIGINT', () => { for (const f of filhos) f.kill('SIGINT'); });
  const juntos = Math.min(limite, itens.length);
  await Promise.all(Array.from({ length: juntos }, trabalhador));
  const total = resultados.reduce((s, r) => s + r.oks, 0);
  const ruins = resultados.filter((r) => r.codigo !== 0);
  const largura = Math.max(16, ...resultados.map((r) => r.nome.length + 2));
  console.log(`\n${rotulo.padEnd(largura)}${'tempo'.padStart(10)}${'ok'.padStart(5)}`);
  for (const r of [...resultados].sort((a, b) => b.ms - a.ms)) {
    console.log(`${r.nome.padEnd(largura)}${segundos(r.ms).padStart(10)}${String(r.oks).padStart(5)}${r.codigo === 0 ? '' : `  FALHOU${r.erro ? `: ${r.erro.slice(0, 160)}` : ''}`}`);
  }
  console.log(`${'total'.padEnd(largura)}${segundos(Date.now() - inicio).padStart(10)}${String(total).padStart(5)}  (${juntos} ao mesmo tempo)${sufixo}`);
  return { resultados, ruins };
}

module.exports = { orquestrar, segundos };
