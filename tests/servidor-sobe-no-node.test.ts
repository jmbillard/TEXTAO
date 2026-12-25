// @vitest-environment node
/* O servidor roda no Node puro, que não acha sozinho o './exportar' sem extensão de src/modelo: o gancho de
   servidor/artes.mjs é que completa o '.ts'. Um módulo do servidor que importe o src/modelo antes dele passa em todos os
   outros testes (o Vite acha o arquivo) e não sobe em produção. */
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { expect, it } from 'vitest';

it('o servidor carrega no Node, sem o Vite', () => {
  const r = spawnSync(process.execPath, ['--no-warnings', '--input-type=module', '-e', "await import('./servidor/app.mjs'); process.exit(0)"], { cwd: join(__dirname, '..'), encoding: 'utf8' });
  expect(r.status, r.stderr).toBe(0);
}, 60_000);
