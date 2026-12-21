/* Entrar na sala de um roteiro como o editor faz (o protocolo do y-websocket), para os testes do servidor com a sala
   aberta: o documento compartilhado recebe o que a sala manda e manda o que muda nele. */
import WebSocket from 'ws';
import * as Y from 'yjs';
import * as sinc from 'y-protocols/sync';
import * as cod from 'lib0/encoding';
import * as dec from 'lib0/decoding';

export async function entrarNaSala(base: string, id: string, email: string) {
  const doc = new Y.Doc();
  const ws = new WebSocket(base.replace('http', 'ws') + `/api/colab/${id}`, { headers: { 'cf-access-authenticated-user-email': email } });
  ws.binaryType = 'arraybuffer';
  ws.on('message', (dados: ArrayBuffer) => {
    const d = dec.createDecoder(new Uint8Array(dados));
    if (dec.readVarUint(d) !== 0) return;
    const e = cod.createEncoder();
    cod.writeVarUint(e, 0);
    sinc.readSyncMessage(d, e, doc, ws);
    if (cod.length(e) > 1) ws.send(cod.toUint8Array(e));
  });
  doc.on('update', (u: Uint8Array, origem: unknown) => {
    if (origem === ws || ws.readyState !== 1) return;
    const e = cod.createEncoder();
    cod.writeVarUint(e, 0);
    sinc.writeUpdate(e, u);
    ws.send(cod.toUint8Array(e));
  });
  await new Promise<void>((ok) => ws.on('open', () => ok()));
  // pede o que a sala já tem (o estado guardado chega a quem entra)
  const e = cod.createEncoder();
  cod.writeVarUint(e, 0);
  sinc.writeSyncStep1(e, doc);
  ws.send(cod.toUint8Array(e));
  return { doc, sair: () => ws.close() };
}
