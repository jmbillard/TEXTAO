// Para o servidor que o e2e sobe num processo à parte (`node --require`): o relógio dele anda a partir do meio-dia de
// hoje, como o do navegador (dia.cjs). Sem isso, de madrugada o servidor ainda está no dia da pauta de ontem.
const { hoje } = require('./dia.cjs');
const DeVerdade = Date;
const desvio = DeVerdade.parse(`${hoje}T12:00:00-03:00`) - DeVerdade.now();
globalThis.Date = class extends DeVerdade {
  constructor(...a) {
    if (a.length) super(...a);
    else super(DeVerdade.now() + desvio);
  }
  static now() {
    return DeVerdade.now() + desvio;
  }
};
