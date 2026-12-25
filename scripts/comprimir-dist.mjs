// Depois da build: a cópia .br e .gz de cada arquivo de texto do dist/, que o servidor entrega pronta (servidor/app.mjs,
// `arquivo`). O gzip é para a rede local, em http, onde o navegador não aceita brotli. O brotli vai no 9: o 11 poupa mais
// uns 40 kB no início (de 540) e custa meio minuto de CPU a cada deploy, contra 3 s.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

const DIST = process.argv[2] ?? 'dist';
const MINIMO = 1024;

for (const a of readdirSync(DIST, { recursive: true }).filter((a) => /\.(html|js|mjs|css|svg|json|wasm)$/.test(a))) {
  const caminho = join(DIST, a);
  if (statSync(caminho).size < MINIMO) continue;
  const dados = readFileSync(caminho);
  writeFileSync(`${caminho}.br`, brotliCompressSync(dados, { params: { [constants.BROTLI_PARAM_QUALITY]: 9, [constants.BROTLI_PARAM_SIZE_HINT]: dados.length } }));
  writeFileSync(`${caminho}.gz`, gzipSync(dados, { level: 9 }));
}
