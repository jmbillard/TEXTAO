// Os dois modos das baterias e2e (#553, a proposta em docs/testes/levantamento-e2e.md).
//
// - Conferência (o padrão): cada conferência roda uma vez, no claro, no estilo Clássico e no aparelho em que ela faz
//   sentido (os de `sempre`).
// - Visual (`E2E_MODO=visual`, ou `CAPTURAS=pasta`, que liga o visual): todas as combinações, o claro e o escuro, os
//   estilos e os aparelhos.
//
// A bateria não lê `CAPTURAS` nem `E2E_MODO`: pede as variantes e passa cada uma ao `abrirTela`.
//
//   for (const v of variantes({ temas: ['claro', 'escuro'], aparelhos: ['computador', 'celular'], estilos: ESTILOS, sempre: { aparelhos: ['celular'] } })) {
//     const tela = await abrirTela(navegador, servidor, 'hoje', { ...v, pessoa: TEO });
//   }
const ESTILOS = ['classico', 'gradientes', 'careta', 'retro', 'cyber'];

/** O modo desta rodada: 'visual' (E2E_MODO=visual ou CAPTURAS) ou 'conferencia'. */
function modo(ambiente = process.env) {
  const pedido = ambiente.E2E_MODO || '';
  if (pedido && pedido !== 'visual' && pedido !== 'conferencia') throw new Error(`E2E_MODO=${pedido}: use "visual" ou "conferencia".`);
  return pedido === 'visual' || (pedido !== 'conferencia' && ambiente.CAPTURAS) ? 'visual' : 'conferencia';
}

const visual = (ambiente = process.env) => modo(ambiente) === 'visual';

/**
 * As combinações de tema, aparelho e estilo que a bateria roda neste modo, na ordem estilo, tema, aparelho.
 * `temas`, `aparelhos` e `estilos` são o que o modo visual percorre. Na conferência, `sempre` diz o que fica:
 * `sempre.temas`, `sempre.aparelhos` e `sempre.estilos` (sem o que ficar dito: o claro, o Clássico e o primeiro aparelho).
 */
function variantes({ temas = ['claro'], aparelhos = ['computador'], estilos = ['classico'], sempre = {} } = {}, ambiente = process.env) {
  const ficam = (todos, dito, padrao) => (visual(ambiente) ? todos : (dito ?? [todos.includes(padrao) ? padrao : todos[0]]));
  const lista = [];
  for (const estilo of ficam(estilos, sempre.estilos, 'classico'))
    for (const tema of ficam(temas, sempre.temas, 'claro'))
      for (const aparelho of ficam(aparelhos, sempre.aparelhos, aparelhos[0])) lista.push({ tema, aparelho, estilo });
  return lista;
}

/**
 * Os temas de uma bateria que só repete o tema (sem aparelho nem estilo): `['claro']` na conferência, `['claro', 'escuro']`
 * no visual. `esquemasDaRodada` são os mesmos com o nome do Playwright (`colorScheme`): `['light']` ou `['light', 'dark']`.
 */
const temasDaRodada = (ambiente = process.env) => variantes({ temas: ['claro', 'escuro'] }, ambiente).map((v) => v.tema);
const esquemaDe = (tema) => (tema === 'escuro' ? 'dark' : 'light');
const esquemasDaRodada = (ambiente = process.env) => temasDaRodada(ambiente).map(esquemaDe);

/** Os pares `[esquema, nome]` da rodada, para o laço `for (const [tema, sufixo] of …)`: `[['light', 'claro']]` ou, no visual, também `['dark', 'escuro']`. */
const paresDaRodada = (ambiente = process.env) => temasDaRodada(ambiente).map((t) => [esquemaDe(t), t]);

module.exports = { variantes, temasDaRodada, esquemasDaRodada, esquemaDe, paresDaRodada, modo, visual, ESTILOS };
