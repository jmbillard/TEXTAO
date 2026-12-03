/* Os passos da aprovação na linha do tempo da Produção (#426): a aprovação que a fez nascer, o texto mudado depois de
   aprovado (volta para aprovação, e o card fica onde está) e a versão nova aprovada. Nomes fictícios. */
import { describe, expect, it } from 'vitest';
import { linhaDoTempoDoCard, type EventoDaLinha } from '../src/modelo/linhaDoTempo';

const ev = (campo: string, depois: string | null, quando: string): EventoDaLinha => ({ tipo: 'aprovacao', campo, antes: null, depois, quem: 'Lia Moraes', quando, origem: 'PROMeiro' });

describe('a aprovação na linha do tempo (#426)', () => {
  it('aprovou, mudou o texto e aprovou a versão nova, com quem fez', () => {
    const textos = linhaDoTempoDoCard([
      { tipo: 'criada', antes: null, depois: 'entrada', quem: 'Lia Moraes', quando: '2099-12-01T12:00:00.000Z', origem: 'PROMeiro' },
      ev('aprovou', null, '2099-12-01T12:00:00.001Z'),
      { ...ev('mudou', null, '2099-12-01T13:00:00.000Z'), quem: 'Marina Teles' },
      ev('reaprovou', 'V2', '2099-12-01T14:00:00.000Z'),
    ]).map((i) => i.texto);
    expect(textos).toEqual(expect.arrayContaining(['Lia Moraes aprovou o roteiro', 'Marina Teles mudou o texto aprovado: voltou para aprovação', 'Lia Moraes aprovou a versão nova (V2)']));
  });
});
