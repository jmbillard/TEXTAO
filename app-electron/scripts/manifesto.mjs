#!/usr/bin/env node
// Depois de gerar os executáveis: escreve dist/atualizacao.json, o manifesto que o app lê para achar a versão nova,
// com o nome, o tamanho e o SHA-512 (base64) do arquivo de cada sistema. Sobe junto com os arquivos, no mesmo lugar.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(raiz, 'dist');
const { version } = JSON.parse(readFileSync(join(raiz, 'package.json'), 'utf8'));
const ARQUIVOS = {
  'win32-x64': 'PROMeiro.exe',
  'darwin-arm64': 'PROMeiro-mac-arm64.zip',
  'darwin-x64': 'PROMeiro-mac-x64.zip',
  'linux-x64': 'PROMeiro-linux-x86_64.AppImage',
};
const arquivos = {};
for (const [plataforma, nome] of Object.entries(ARQUIVOS)) {
  const caminho = join(dist, nome);
  if (!existsSync(caminho)) continue;
  const dados = readFileSync(caminho);
  arquivos[plataforma] = { nome, tamanho: statSync(caminho).size, sha512: createHash('sha512').update(dados).digest('base64') };
}
if (!Object.keys(arquivos).length) throw new Error('Nenhum executável em dist/: gere antes (npm run gerar).');
const manifesto = { versao: version, publicada: new Date().toISOString(), arquivos };
writeFileSync(join(dist, 'atualizacao.json'), `${JSON.stringify(manifesto, null, 2)}\n`);
console.log(`dist/atualizacao.json: ${version}, ${Object.keys(arquivos).join(', ')}`);
