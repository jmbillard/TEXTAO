// A bateria em partes (#556): o que as baterias juntas (`card-texto`, `conversa`, `escrita`) têm em comum com as partes
// das Produções (#456). Cada bateria é um arquivo de entrada que chama `emPartes` e uma pasta com um arquivo por parte
// (o que antes era uma bateria `e2e:<nome>` inteira, com a montagem própria); cada parte exporta `rodar()`.
//   sem nada       cada parte num processo, com o seu servidor, o seu Vite e as suas portas, no máximo `PARALELO` ao
//                  mesmo tempo (o padrão é o número de processadores menos um), e no fim a tabela com o tempo e o ok de cada uma
//   PARTE=nome     só aquela parte, neste processo
// A parte em `sozinhas` mede tempo: roda antes das outras, sem ninguém ao lado.
// Quem repete uma falha usa o `PARTE=`; o `e2e:tudo` roda a bateria inteira, uma parte de cada vez (PARALELO=1).
const { cpus } = require('node:os');
const { orquestrar } = require('./orquestrador.cjs');

/**
 * @param {{ bateria: string, entrada: string, pasta: string, partes: string[], sozinhas?: string[] }} opcoes
 *   `entrada` é o arquivo que chamou (o `__filename` dele): as partes rodam como `node <entrada>` com o `PARTE=` na frente.
 */
function emPartes({ bateria, entrada, pasta, partes, sozinhas = [] }) {
  const { PARTE } = process.env;
  if (PARTE) {
    if (!partes.includes(PARTE)) {
      console.error(`PARTE=${PARTE}: não conheço. As partes de ${bateria}: ${partes.join(', ')}.`);
      process.exit(2);
    }
    require(`${pasta}/${PARTE}.cjs`).rodar().then(
      () => process.exit(0),
      (e) => {
        console.error(e);
        process.exit(1);
      },
    );
    return;
  }
  const limite = Math.max(1, Number(process.env.PARALELO) || cpus().length - 1);
  const rodar = (nomes, juntas) => (nomes.length ? orquestrar(nomes.map((parte) => ({ nome: parte, comando: process.execPath, args: [entrada], env: { PARTE: parte } })), { limite: juntas, rotulo: 'parte' }) : { ruins: [] });
  void (async () => {
    const antes = await rodar(partes.filter((p) => sozinhas.includes(p)), 1);
    const depois = await rodar(partes.filter((p) => !sozinhas.includes(p)), limite);
    const ruins = [...antes.ruins, ...depois.ruins];
    if (ruins.length) console.error(`\nFalharam: ${ruins.map((r) => r.nome).join(', ')}. Para repetir uma: PARTE=${ruins[0].nome}`);
    process.exit(ruins.length ? 1 : 0);
  })();
}

module.exports = { emPartes };
