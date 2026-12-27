// @vitest-environment node
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { DatabaseSync, StatementSync } from 'node:sqlite';
import { describe, expect, it, vi } from 'vitest';
// @ts-expect-error módulo JS sem tipos
import { abrirBanco, criarApp } from '../servidor/app.mjs';
// @ts-expect-error módulo JS sem tipos
import { json } from '../servidor/http.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarLeituraGuardada, criarVersaoDoBanco } from '../servidor/leitura-guardada.mjs';
// @ts-expect-error módulo JS sem tipos
import { criarMudancas } from '../servidor/mudancas.mjs';

/* A leitura cara do banco guardada pela versão das mudanças: nunca mostra o que uma gravação já mudou. */

function montada() {
  const db = new DatabaseSync(':memory:');
  db.exec("CREATE TABLE producoes (id TEXT PRIMARY KEY, claquete TEXT); INSERT INTO producoes VALUES ('p1', 'Show 01/12')");
  const mudancas = criarMudancas(db);
  let lista = {};
  const guardada = criarLeituraGuardada(db, () => [lista]);
  let contas = 0;
  const ler = (): string => guardada.ler('p1', () => (contas++, (db.prepare("SELECT claquete FROM producoes WHERE id = 'p1'").get() as { claquete: string }).claquete));
  const mudar = (claquete: string) => db.prepare("UPDATE producoes SET claquete = ? WHERE id = 'p1'").run(claquete);
  return { db, guardada, mudancas, ler, mudar, contas: () => contas, trocarALista: () => (lista = {}) };
}

describe('a leitura guardada', () => {
  it('sem mudança, lê uma vez; a gravação aparece já na leitura seguinte', () => {
    const m = montada();
    m.guardada.ligar(m.mudancas.versao);
    expect([m.ler(), m.ler()]).toEqual(['Show 01/12', 'Show 01/12']);
    expect(m.contas()).toBe(1);
    m.mudar('Festa 02/12');
    expect(m.ler()).toBe('Festa 02/12');
    // o aviso às telas, que poda as marcas, não traz a leitura antiga de volta
    m.mudancas.novas();
    expect(m.ler()).toBe('Festa 02/12');
    expect(m.contas()).toBe(2);
  });

  it('a transação desfeita não deixa a leitura dela guardada', () => {
    const m = montada();
    m.guardada.ligar(m.mudancas.versao);
    m.ler();
    m.db.exec('BEGIN');
    m.mudar('Desfeita');
    expect(m.ler()).toBe('Desfeita');
    m.db.exec('ROLLBACK');
    expect(m.ler()).toBe('Show 01/12');
    m.mudar('Festa 02/12');
    expect(m.ler()).toBe('Festa 02/12');
  });

  it('o que não é do banco também conta; antes de ligar, nada fica guardado', () => {
    const m = montada();
    m.ler();
    m.ler();
    expect(m.contas()).toBe(2);
    m.guardada.ligar(m.mudancas.versao);
    m.ler();
    m.trocarALista();
    m.ler();
    expect(m.contas()).toBe(4);
  });
});

describe('as redes das pastas na resposta dos cadastros', () => {
  it('lidas uma vez; o caminho à mão do filme muda a resposta seguinte', async () => {
    const db = abrirBanco(':memory:');
    const app = criarApp({ db, env: {}, trello: {} });
    const servidor = createServer(app);
    await new Promise<void>((ok) => servidor.listen(0, ok));
    const redes = async () => {
      const r = await fetch(`http://localhost:${(servidor.address() as AddressInfo).port}/api/cadastros`, { headers: { 'cf-access-authenticated-user-email': 'ana@exemplo.com' } });
      return ((await r.json()) as { caminhosDeRede: string[] }).caminhosDeRede;
    };
    try {
      expect(await redes()).toEqual([]);
      db.prepare("INSERT INTO filmes_pastas (filme, titulo, em, projeto_a_mao) VALUES ('rec1', 'Ficção', '2026-12-01', ?)").run('\\\\srv-ficticio\\COFRE\\FICCAO');
      expect(await redes()).toEqual(['\\\\srv-ficticio\\cofre']);
      expect(await redes()).toEqual(['\\\\srv-ficticio\\cofre']);
      db.prepare("UPDATE filmes_pastas SET projeto_a_mao = ? WHERE filme = 'rec1'").run('\\\\outro-srv\\COFRE\\FICCAO');
      expect(await redes()).toEqual(['\\\\outro-srv\\cofre']);
    } finally {
      servidor.close();
    }
  });
  it('a leitura do banco que falha uma vez não fica guardada: o pedido seguinte lê de novo', async () => {
    const db = abrirBanco(':memory:');
    const servidor = createServer(criarApp({ db, env: {}, trello: {} }));
    await new Promise<void>((ok) => servidor.listen(0, ok));
    const redes = async () => {
      const r = await fetch(`http://localhost:${(servidor.address() as AddressInfo).port}/api/cadastros`, { headers: { 'cf-access-authenticated-user-email': 'ana@exemplo.com' } });
      return ((await r.json()) as { caminhosDeRede: string[] }).caminhosDeRede;
    };
    const all = StatementSync.prototype.all;
    let falhas = 0;
    try {
      await redes();
      db.prepare("INSERT INTO filmes_pastas (filme, titulo, em, projeto_a_mao) VALUES ('rec1', 'Ficção', '2026-12-01', ?)").run('\\\\srv-ficticio\\COFRE\\FICCAO');
      vi.spyOn(StatementSync.prototype, 'all').mockImplementation(function (this: StatementSync, ...a: Parameters<typeof all>) {
        if (!falhas && this.sourceSQL.includes('caminhos_a_mao IS NOT NULL')) {
          falhas++;
          throw new Error('disk I/O error');
        }
        return all.apply(this, a);
      });
      expect(await redes()).toEqual([]);
      expect(falhas).toBe(1);
      expect(await redes()).toEqual(['\\\\srv-ficticio\\cofre']);
    } finally {
      vi.restoreAllMocks();
      servidor.close();
    }
  });
  it('a versão do banco muda com a escrita em qualquer tabela', () => {
    const db = new DatabaseSync(':memory:');
    db.exec('CREATE TABLE solta (x)');
    const versao = criarVersaoDoBanco(db);
    const antes = versao();
    expect(versao()).toBe(antes);
    db.exec('INSERT INTO solta VALUES (1)');
    expect(versao()).not.toBe(antes);
  });
});

describe('o JSON da resposta', () => {
  it('o grande vai em gzip para o navegador que aceita, com o mesmo conteúdo; o pequeno e o de fora vão como estão', async () => {
    const grande = { texto: 'ação '.repeat(1000) };
    const servidor = createServer((req, res) => json(res, 200, req.url === '/pequeno' ? { ok: true } : grande, { gzip: req.url === '/api/padeiro/buscar' }));
    await new Promise<void>((ok) => servidor.listen(0, ok));
    const pedir = (caminho: string, aceita: string) => fetch(`http://localhost:${(servidor.address() as AddressInfo).port}${caminho}`, { headers: { 'accept-encoding': aceita } });
    try {
      const comprimido = await pedir('/grande', 'gzip, br');
      expect(comprimido.headers.get('content-encoding')).toBe('gzip');
      expect(comprimido.headers.get('cache-control')).toBe('no-store');
      expect(await comprimido.json()).toEqual(grande);
      const cru = await pedir('/grande', 'identity');
      expect(cru.headers.get('content-encoding')).toBeNull();
      expect(await cru.json()).toEqual(grande);
      expect((await pedir('/pequeno', 'gzip')).headers.get('content-encoding')).toBeNull();
      // o Padeiro e a API de fora: só a rota que já dava gzip
      for (const deFora of ['/api/padeiro/filmes', '/api/publico/escala-da-arte', '/api/trello/aviso']) {
        const r = await pedir(deFora, 'gzip');
        expect(r.headers.get('content-encoding'), deFora).toBeNull();
        expect(await r.json()).toEqual(grande);
      }
      expect((await pedir('/api/padeiro/buscar', 'gzip')).headers.get('content-encoding')).toBe('gzip');
    } finally {
      await new Promise((ok) => servidor.close(ok));
    }
  });
});
