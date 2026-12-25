/* As respostas e os corpos dos pedidos da API: o JSON da resposta e o corpo JSON do pedido, com o limite de tamanho. */

import { gzip } from 'node:zlib';
import { tamanhoEscrito } from '../src/modelo/anexosDoCard.ts';

/** O limite padrão do corpo de um pedido (o roteiro inteiro). */
export const LIMITE_CORPO = 2 * 1024 * 1024;

/** Abaixo disso, comprimir não poupa pacote nenhum na rede. */
const VALE_COMPRIMIR = 2048;
const JSON_SEM_GUARDAR = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };
/** Quem não é o navegador (o Padeiro, a API de fora, o aviso do Trello): só recebe em gzip a rota que diz `gzip: true`. */
const DE_FORA = /^\/api\/(?:padeiro|publico|trello)\//;

/** O texto sem o nome da variável do servidor entre parênteses: "Portainer (TEAMS_PAUTA_URL)" vira "Portainer". */
export const semVariaveis = (texto) => (typeof texto === 'string' ? texto.replace(/ \([^()]*\b(?:TRELLO|TEABLE|TEAMS)_[^()]*\)/g, '') : texto);
/** O erro e os avisos da resposta para quem não administra (#643): sem os nomes de variável. */
const paraQuemNaoAdministra = (corpo) => ({
  ...corpo,
  ...(corpo.erro && { erro: semVariaveis(corpo.erro) }),
  ...(corpo.aviso && { aviso: semVariaveis(corpo.aviso) }),
  ...(Array.isArray(corpo.avisos) && { avisos: corpo.avisos.map(semVariaveis) }),
});

/** O JSON da resposta. O grande vai em gzip para o navegador que aceita (6 a 10 vezes menor), comprimido fora da linha
    do Node: os outros pedidos não esperam. Com `gzip: true`, vai em gzip em qualquer tamanho e para qualquer um que aceite. */
export const json = (res, status, corpo, { gzip: sempre = false } = {}) => {
  const texto = JSON.stringify(res.semVariaveis && (corpo?.erro || corpo?.aviso || corpo?.avisos) ? paraQuemNaoAdministra(corpo) : corpo);
  const comprimir = sempre || (texto?.length >= VALE_COMPRIMIR && !DE_FORA.test(res.req?.url ?? ''));
  if (!comprimir || !/\bgzip\b/i.test(String(res.req?.headers['accept-encoding'] ?? ''))) {
    res.writeHead(status, JSON_SEM_GUARDAR);
    return void res.end(texto);
  }
  res.writeHead(status, { ...JSON_SEM_GUARDAR, 'content-encoding': 'gzip', vary: 'accept-encoding' });
  gzip(texto, (erro, comprimido) => (erro ? res.destroy(erro) : res.end(comprimido)));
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
