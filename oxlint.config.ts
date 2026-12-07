import nkzw from '@nkzw/oxlint-config';
import { defineConfig } from 'oxlint';

// Base que passa (#517): o preset @nkzw/oxlint-config, sem o with-sorting.
export default defineConfig({
  extends: [nkzw],
  env: nkzw.env,
  ignorePatterns: ['dist/', 'prototipos/', 'node_modules/', '.claude/', 'public/ocr/'],
  // 7 comentários eslint-disable que o oxlint dá como sem efeito; religar junto com o ticket do exhaustive-deps.
  options: { reportUnusedDisableDirectives: 'off' },
  overrides: [
    // O log do Portainer depende do console no servidor e nos scripts: aqui fica desligada de vez.
    { files: ['servidor/**', 'scripts/**'], rules: { 'no-console': 'off' } },
    // O preset liga esta regra num override de .ts/.tsx, que vence o `rules` da raiz; por isso ela é desligada aqui (4 achados, a religar).
    { files: ['**/*.ts', '**/*.tsx'], rules: { 'typescript/no-floating-promises': 'off' } },
  ],
  rules: {
    // Desligada de vez: o código usa `e instanceof Error` para montar as mensagens de erro.
    '@nkzw/no-instanceof': 'off',

    // -----------------------------------------------------------------------
    // A religar, uma por ticket. O número de cada linha é a contagem de achados
    // na base (#517); as listas vão das que mais pegam defeito para as que menos.
    // -----------------------------------------------------------------------

    // Pegam defeito real (religar primeiro)
    'react-hooks/exhaustive-deps': 'off', // 25
    // typescript/no-floating-promises (4): desligada no override acima
    'react/set-state-in-effect': 'off', // 89
    'typescript/await-thenable': 'off', // 9
    'typescript/return-await': 'off', // 1
    'promise/no-multiple-resolved': 'off', // 1
    'react/purity': 'off', // 9
    'react/immutability': 'off', // 11
    'react/refs': 'off', // 207
    'react/globals': 'off', // 2
    'react/preserve-manual-memoization': 'off', // 5
    'typescript/no-misused-spread': 'off', // 126
    'no-unsafe-optional-chaining': 'off', // 5
    'no-dupe-keys': 'off', // 2
    'typescript/no-unsafe-unary-minus': 'off', // 4
    'no-useless-assignment': 'off', // 21
    'no-unused-expressions': 'off', // 44
    'no-unused-vars': 'off', // 38
    'no-empty': 'off', // 4
    'preserve-caught-error': 'off', // 3
    'typescript/require-array-sort-compare': 'off', // 23
    '@nkzw/require-use-effect-arguments': 'off', // 6
    'react/button-has-type': 'off', // 94
    'react/no-children-prop': 'off', // 6
    'typescript/no-explicit-any': 'off', // 14
    'unicorn/no-array-fill-with-reference-type': 'off', // 1
    'no-control-regex': 'off', // 6
    'unicorn/no-useless-promise-resolve-reject': 'off', // 3
    'oxc/no-accumulating-spread': 'off', // 5
    // 682 achados fora de servidor/ e scripts/: 681 nos testes e2e e 1 em src/.
    'no-console': 'off', // 682

    // Robustez de tipos e de código (dão trabalho de revisão)
    'quality/no-unsafe-dictionary-type': 'off', // 404
    'quality/no-known-value-widening': 'off', // 358
    'quality/no-chained-type-assertions': 'off', // 74
    'quality/no-unknown-returns': 'off', // 73
    'quality/no-object-parameters': 'off', // 49
    'quality/no-conditional-empty-object-spread': 'off', // 530
    'quality/no-array-filter-map': 'off', // 291
    'typescript/no-require-imports': 'off', // 644
    'typescript/no-import-type-side-effects': 'off', // 4
    'import/no-namespace': 'off', // 28
    'unicorn/consistent-function-scoping': 'off', // 911
    'unicorn/prefer-top-level-await': 'off', // 100
    'react/no-unescaped-entities': 'off', // 6

    // Mecânicas e de estilo (autofix, sem risco)
    'prefer-const': 'off', // 9
    'unicorn/prefer-node-protocol': 'off', // 2
    'unicorn/prefer-import-meta-properties': 'off', // 4
    'unicorn/prefer-structured-clone': 'off', // 5
    'unicorn/prefer-set-size': 'off', // 1
    'unicorn/prefer-array-flat-map': 'off', // 3
    'unicorn/no-useless-spread': 'off', // 16
    'unicorn/no-hex-escape': 'off', // 8
    'unicorn/text-encoding-identifier-case': 'off', // 1
    'unicorn/prefer-dom-node-append': 'off', // 21
    'unicorn/prefer-single-call': 'off', // 34
    'unicorn/prefer-at': 'off', // 63
    'unicorn/prefer-number-properties': 'off', // 231
    'unicorn/catch-error-name': 'off', // 597
    'unicorn/prefer-string-replace-all': 'off', // 561
    'unicorn/prefer-string-raw': 'off', // 397
    'unicorn/numeric-separators-style': 'off', // 441
    'typescript/array-type': 'off', // 4430
    curly: 'off', // 9498
  },
});
