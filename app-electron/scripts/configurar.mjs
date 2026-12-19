#!/usr/bin/env node
// Antes de gerar o executável: grava gerado/configuracao.json (fora do git) com o endereço do PROMeiro e o das
// atualizações, das variáveis PROMEIRO_URL e PROMEIRO_ATUALIZACOES. O endereço nunca entra no repositório.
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
const conf = { endereco: valido('PROMEIRO_URL'), atualizacoes: valido('PROMEIRO_ATUALIZACOES') };
if (!conf.endereco) console.warn('Aviso: sem PROMEIRO_URL. O app vai abrir a página "veio sem o endereço".');
if (!conf.atualizacoes) console.warn('Aviso: sem PROMEIRO_ATUALIZACOES. O app não vai procurar versão nova.');
mkdirSync(pasta, { recursive: true });
writeFileSync(join(pasta, 'configuracao.json'), `${JSON.stringify(conf, null, 2)}\n`);
console.log(`gerado/configuracao.json: endereço ${conf.endereco ? 'ok' : '(vazio)'}, atualizações ${conf.atualizacoes ? 'ok' : '(vazio)'}`);
