/* A API da escala da arte (#385): para o produtor do design ler e ajustar a escala da arte pelo lado dele, fora do login,
   como já puxa as Produções pela API das Produções (veja o README).
   - GET /api/publico/escala-da-arte?de=AAAA-MM-DD&ate=AAAA-MM-DD: os padrões (com a marca "bate ponto"), as exceções e a
     supervisão do plantão do período. Lê com o token da API das Produções (PRODUCOES_API_TOKEN) ou com o de escrita;
   - POST /excecoes, PUT e DELETE /excecoes/:id, PUT /supervisao, POST /supervisao/trocas e DELETE /supervisao/trocas/:id:
     só com o token de escrita (ESCALA_DA_ARTE_API_TOKEN). Não mexe em padrões, papéis nem permissões.
   Cada escrita vai ao histórico da Configuração com a origem "API" (no lugar do e-mail de quem mudou) ou, com o campo
   `por` (#396, o e-mail de uma pessoa do PROMeiro), "Nome (pela API)". As regras da
   escala são as da tela (src/modelo/escalaDaArte.ts e src/modelo/supervisaoDoPlantao.ts), pelas mesmas funções do
   servidor (app.mjs). Aqui ficam só o caminho, o token e o formato da leitura. */
import { tokenBearerConfere } from './foto-da-edicao.mjs';
import { ehFimDeSemana, supervisaoNoDia } from '../src/modelo/supervisaoDoPlantao.ts';
import { diaVizinho } from '../src/modelo/pauta.ts';

/** O endereço da API, embaixo de /api/publico/ (o Bypass do Access é só para `api/publico/escala-da-arte`). */
export const ROTA_DA_ESCALA_DA_ARTE = '/api/publico/escala-da-arte';
/** Quem mudou, na escrita pela API: vai no `por` da exceção, da troca e do histórico (o PROMeiro mostra "API"). */
export const ORIGEM_DA_API = 'API';
/** #396: a escrita pela API que diz quem está mudando (o campo `por`) guarda "<e-mail> (pela API)". */
const PELA_API = ' (pela API)';

/**
 * O `por` da escrita pela API (#396): o campo opcional `por` do corpo, o e-mail de quem está mudando. Sem ele, a origem
 * "API"; com o e-mail de uma pessoa do PROMeiro, "<e-mail> (pela API)"; o que não é, o erro (a resposta é 400).
 * @param corpo o corpo do pedido (ou null); pessoas os e-mails das pessoas do PROMeiro
 * @returns { por } ou { erro }
 */
export function porDoPedido(corpo, pessoas) {
  const cru = corpo && typeof corpo === 'object' ? corpo.por : undefined;
  if (cru === undefined || cru === null || cru === '') return { por: ORIGEM_DA_API };
  if (typeof cru !== 'string') return { erro: 'O `por` é o e-mail de quem está mudando.' };
  const email = cru.trim().toLowerCase();
  if (!email) return { por: ORIGEM_DA_API };
  if (!pessoas.some((p) => String(p).trim().toLowerCase() === email)) return { erro: `O \`por\` (${email.slice(0, 120)}) não é de uma pessoa do PROMeiro.` };
  return { por: `${email}${PELA_API}` };
}

/** A escrita veio pela API (com ou sem o `por`): ela confirma o plantão que toca (#389). */
export const ehDaApi = (por) => por === ORIGEM_DA_API || String(por ?? '').endsWith(PELA_API);

/** Quem mudou, como a tela mostra: "API", "Nome (pela API)" (#396) ou o nome de quem mudou pela tela. */
export function quemMudou(por, nomeDe) {
  const p = String(por ?? '');
  if (p === ORIGEM_DA_API) return ORIGEM_DA_API;
  if (p.endsWith(PELA_API)) return `${nomeDe(p.slice(0, -PELA_API.length))}${PELA_API}`;
  return nomeDe(p);
}

const ID = '([\\w-]{1,40})';
const CAMINHOS = [
  [new RegExp(`^${ROTA_DA_ESCALA_DA_ARTE}$`), () => ({ oque: 'escala' })],
  [new RegExp(`^${ROTA_DA_ESCALA_DA_ARTE}/excecoes(?:/${ID})?$`), (m) => ({ oque: 'excecoes', id: m[1] ?? null })],
  [new RegExp(`^${ROTA_DA_ESCALA_DA_ARTE}/supervisao$`), () => ({ oque: 'supervisao' })],
  [new RegExp(`^${ROTA_DA_ESCALA_DA_ARTE}/supervisao/trocas(?:/${ID})?$`), (m) => ({ oque: 'trocas', id: m[1] ?? null })],
];

/**
 * O caminho da API, exatamente como veio (o torto, com %2e%2e, barras repetidas, outra caixa ou a barra no fim, é null).
 * @returns { oque: 'escala' | 'excecoes' | 'supervisao' | 'trocas', id? } ou null
 */
export function caminhoDaApiDaEscala(cru) {
  const caminho = String(cru ?? '').split(/[?#]/)[0];
  for (const [re, como] of CAMINHOS) {
    const m = re.exec(caminho);
    if (m) return como(m);
  }
  return null;
}

/** Os métodos de cada caminho (com o id: a exceção ou a troca). */
const METODOS = { escala: ['GET'], excecoes: ['POST'], 'excecoes/id': ['PUT', 'DELETE'], supervisao: ['PUT'], trocas: ['POST'], 'trocas/id': ['DELETE'] };
export const metodosDe = ({ oque, id }) => METODOS[id ? `${oque}/id` : oque] ?? [];

/**
 * O que o token do pedido pode: 'escrever' (o de escrita, que também lê), 'ler' (o das Produções) ou null. Os tokens vazios
 * (sem a variável no Portainer) não valem.
 */
export function oQueOTokenPode(authorization, { leitura, escrita }) {
  const [l, e] = [String(leitura ?? '').trim(), String(escrita ?? '').trim()];
  if (e && tokenBearerConfere(authorization, e)) return 'escrever';
  if (l && tokenBearerConfere(authorization, l)) return 'ler';
  return null;
}

const comoTurno = (t) => ({ id: t.id, nome: t.nome, horario: t.horario });

/**
 * A escala da arte do período como a API devolve.
 * @param o.periodo { de, ate } (o de `periodoDoPedido`)
 * @param o.geradoEm a hora da resposta (já em São Paulo)
 * @param o.pessoas as pessoas da arte [{ email, nome }]
 * @param o.escala a escala do período ({ padroes, excecoes, semPonto, turnosDePlantao })
 * @param o.turnos os turnos da arte
 * @param o.supervisao a supervisão do período ({ rodizio, trocas }, com o sábado antes do domingo do começo)
 */
export function escalaDaApi({ periodo, geradoEm, pessoas, escala, turnos, supervisao }) {
  const semPonto = new Set((escala.semPonto ?? []).map((e) => String(e).toLowerCase()));
  const batePonto = (email) => !semPonto.has(String(email).toLowerCase());
  const dias = [];
  for (let d = periodo.de; d <= periodo.ate; d = diaVizinho(d, 1)) dias.push(d);
  const feriados = new Set(supervisao.trocas.map((t) => t.dia).filter((d) => !ehFimDeSemana(d)));
  return {
    periodo: { de: periodo.de, ate: periodo.ate },
    gerado_em: geradoEm,
    pessoas: pessoas.map((p) => ({ email: p.email, nome: p.nome, bate_ponto: batePonto(p.email) })),
    turnos: turnos.map(comoTurno),
    turnos_de_plantao: (escala.turnosDePlantao ?? []).map(comoTurno),
    padroes: escala.padroes.map((p) => ({ email: p.email, turno: p.turno ?? null, dias: p.dias, bate_ponto: batePonto(p.email) })),
    excecoes: escala.excecoes.map((x) => ({ id: x.id, email: x.email, tipo: x.tipo, de: x.de, ate: x.ate, turno: x.turno ?? null, horario: x.horario ?? null, observacao: x.observacao ?? '' })),
    supervisao: {
      rodizio: supervisao.rodizio,
      trocas: supervisao.trocas.filter((t) => t.dia >= periodo.de && t.dia <= periodo.ate),
      // quem supervisiona cada fim de semana e feriado do período (null sem ninguém)
      dias: dias
        .filter((d) => ehFimDeSemana(d) || feriados.has(d))
        .map((dia) => {
          const s = supervisaoNoDia(dia, supervisao);
          return { dia, email: s?.email ?? null, motivo: s?.motivo ?? null };
        }),
    },
  };
}
