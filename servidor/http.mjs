/* As respostas e os corpos dos pedidos da API: o JSON da resposta e o corpo JSON do pedido, com o limite de tamanho. */

import { tamanhoEscrito } from '../src/modelo/anexosDoCard.ts';

/** O limite padrão do corpo de um pedido (o roteiro inteiro). */
export const LIMITE_CORPO = 2 * 1024 * 1024;

export const json = (res, status, corpo) => {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(corpo));
};

/** Corpo JSON. Grande demais: o resto é lido e descartado, sem derrubar a conexão, para a resposta 413 chegar. */
export const lerCorpo = (req, LIMITE = LIMITE_CORPO, oQue = 'Roteiro') =>
  new Promise((ok, erro) => {
    const grandeDemais = () => Object.assign(new Error(`${oQue} grande demais para guardar (até ${tamanhoEscrito(LIMITE)}).`), { status: 413 });
    if (Number(req.headers['content-length']) > LIMITE) {
      req.resume();
      return erro(grandeDemais());
    }
    const partes = [];
    let total = 0;
    req.on('data', (p) => {
      total += p.length;
      if (total <= LIMITE) partes.push(p);
    });
    req.on('end', () => {
      if (total > LIMITE) return erro(grandeDemais());
      try {
        ok(JSON.parse(Buffer.concat(partes).toString('utf8') || 'null'));
      } catch {
        erro(Object.assign(new Error('json inválido'), { status: 400 }));
      }
    });
    req.on('error', erro);
  });
