#!/usr/bin/env node
// Antes de gerar o executável: grava gerado/configuracao.json (fora do git) com o endereço das atualizações
// (PROMEIRO_ATUALIZACOES; sem ela, o manifesto do release mais recente do TEXTAO). O endereço do PROMeiro não vai no
// executável: o redator informa no primeiro acesso. PROMEIRO_URL aqui é só para um executável de teste.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const pasta = join(dirname(fileURLToPath(import.meta.url)), '..', 'gerado');
const valido = (nome) => {
  const v = (process.env[nome] ?? '').trim();
  if (!v) return '';
  const u = new URL(v);
  const local = ['localhost', '127.0.0.1'].includes(u.hostname);
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && local)) throw new Error(`${nome} precisa ser https (ou http na própria máquina): ${v}`);
  return u.href;
};
// as atualizações moram nos Releases do TEXTAO (Jean, 19/12): o manifesto do release mais recente
const RELEASES = 'https://github.com/jmbillard/TEXTAO/releases/latest/download/atualizacao.json';
const conf = { endereco: valido('PROMEIRO_URL'), atualizacoes: valido('PROMEIRO_ATUALIZACOES') || RELEASES };
if (!conf.endereco) delete conf.endereco;
if (!conf.atualizacoes) console.warn('Aviso: sem PROMEIRO_ATUALIZACOES. O app não vai procurar versão nova.');
mkdirSync(pasta, { recursive: true });
writeFileSync(join(pasta, 'configuracao.json'), `${JSON.stringify(conf, null, 2)}\n`);
console.log(`gerado/configuracao.json: endereço ${conf.endereco ? 'de teste' : 'o redator informa no primeiro acesso'}, atualizações ${conf.atualizacoes ? 'ok' : '(vazio)'}`);
