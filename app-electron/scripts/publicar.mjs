#!/usr/bin/env node
// Publica a versão do package.json nos Releases do TEXTAO (com o gh): o release app-v<versão>, com os executáveis que
// estiverem em dist/ e o atualizacao.json. Se o release já existe (o Mac entra depois, gerado no Mac), troca os arquivos
// de agora e junta o manifesto: o que já estava publicado para os outros sistemas continua nele.
// Uso: npm run gerar:win (ou :mac) e depois npm run publicar
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = 'jmbillard/TEXTAO';
const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(raiz, 'dist');
const { version } = JSON.parse(readFileSync(join(raiz, 'package.json'), 'utf8'));
const tag = `app-v${version}`;
const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });

const local = JSON.parse(readFileSync(join(dist, 'atualizacao.json'), 'utf8'));
if (local.versao !== version) throw new Error(`dist/atualizacao.json é da ${local.versao}, o package.json diz ${version}: gere de novo.`);

let existe = true;
try {
  gh('release', 'view', tag, '--repo', REPO, '--json', 'tagName');
} catch {
  existe = false;
}
let manifesto = local;
if (existe) {
  // o manifesto que já está no release: os sistemas que não foram gerados agora continuam
  const pasta = mkdtempSync(join(tmpdir(), 'promeiro-release-'));
  try {
    gh('release', 'download', tag, '--repo', REPO, '--pattern', 'atualizacao.json', '--dir', pasta);
    const publicado = JSON.parse(readFileSync(join(pasta, 'atualizacao.json'), 'utf8'));
    manifesto = { ...local, arquivos: { ...publicado.arquivos, ...local.arquivos } };
  } catch {
    // sem manifesto publicado: fica o de agora
  }
}
writeFileSync(join(dist, 'atualizacao.json'), `${JSON.stringify(manifesto, null, 2)}\n`);
const arquivos = [...new Set(Object.values(local.arquivos).map((a) => join(dist, a.nome)))].filter((f) => existsSync(f));
arquivos.push(join(dist, 'atualizacao.json'));
if (existe) {
  gh('release', 'upload', tag, ...arquivos, '--repo', REPO, '--clobber');
} else {
  const notas = `O PROMeiro no computador, versão ${version}. Baixe o arquivo do seu sistema: PROMeiro.exe (Windows), PROMeiro-mac-arm64.zip (Mac com chip Apple) ou PROMeiro-mac-x64.zip (Mac com Intel). Não precisa instalar.`;
  gh('release', 'create', tag, ...arquivos, '--repo', REPO, '--title', `PROMeiro ${version} (app de mesa)`, '--notes', notas, '--target', 'claude/app-electron-19-12');
}
console.log(`publicado: https://github.com/${REPO}/releases/tag/${tag} (${Object.keys(manifesto.arquivos).join(', ')})`);
