/* A transcrição da mensagem de voz da conversa do card (#531, a spec #525). Depois que a voz sobe, o PROMeiro manda o
   áudio ao fluxo do n8n (o endereço está em N8N_VOZ_TRANSCREVER, como o N8N_FILMES_LER da prévia dos filmes) e grava o
   texto que volta junto do arquivo. O modelo e a chave ficam no n8n: ele troca de modelo sem mexer aqui.

   O pedido ao fluxo (POST, multipart/form-data): o campo `audio` (o arquivo, com o nome e o tipo) e os campos `nome`,
   `mime` e `duracao_ms`. A resposta: JSON `{ "texto": "…" }`. Qualquer outra coisa (erro, lixo, texto vazio, o n8n
   fora ou lento) deixa a voz sem transcrição, sem erro para ninguém: ela funciona como antes. Sem o fluxo configurado,
   nem chama. */
import { comAgenteDoN8n } from './cliente-n8n.mjs';
import { ehDemonstracao } from './demonstracao.mjs';

/** O fluxo tem esse tempo para devolver o texto (o áudio mais longo é de 5 minutos). */
const ESPERA_DO_FLUXO_MS = 120_000;
/** Extensões que o Whisper recusa ("Invalid file format"), trocadas pela irmã que ele aceita: o Chrome grava .weba. */
const EXTENSAO_QUE_O_WHISPER_ACEITA = { weba: 'webm', opus: 'ogg' };

/** O nome do arquivo que segue no `audio`, com a extensão que o Whisper lê; o campo `nome` leva o original. */
export function nomeParaOWhisper(nome) {
  return String(nome).replace(/\.(\w+)$/, (todo, ext) => (EXTENSAO_QUE_O_WHISPER_ACEITA[ext.toLowerCase()] ? `.${EXTENSAO_QUE_O_WHISPER_ACEITA[ext.toLowerCase()]}` : todo));
}

/** O texto guardado vai até aqui. */
const MAXIMO_DO_TEXTO = 20_000;

/**
 * @param env as variáveis da instância (a demonstração não chama o n8n)
 * @param conversa a conversa do card (guarda o texto e o "a caminho")
 * @param buscar o fetch do n8n; o teste troca pelo n8n falso
 */
export function criarTranscricaoDaVoz({ env, conversa, buscar = fetch, espera = ESPERA_DO_FLUXO_MS }) {
  const buscarNoN8n = comAgenteDoN8n(buscar);
  const endereco = () => (ehDemonstracao(env) ? '' : String(env?.N8N_VOZ_TRANSCREVER ?? '').trim());

  async function transcrever({ nome, mime, duracao, dados }) {
    const form = new FormData();
    form.append('audio', new Blob([dados], { type: mime }), nomeParaOWhisper(nome));
    form.append('nome', nome);
    form.append('mime', mime);
    form.append('duracao_ms', String(duracao));
    const r = await buscarNoN8n(endereco(), { method: 'POST', body: form, signal: AbortSignal.timeout(espera) });
    const corpo = await r.text();
    if (!r.ok) throw new Error(`o fluxo respondeu ${r.status}`);
    let texto;
    try {
      texto = JSON.parse(corpo)?.texto;
    } catch {
      throw new Error('o fluxo não devolveu JSON');
    }
    const limpo = typeof texto === 'string' ? texto.trim().slice(0, MAXIMO_DO_TEXTO) : '';
    if (!limpo) throw new Error('o fluxo não devolveu texto');
    return limpo;
  }

  return {
    /** Tem o fluxo configurado? */
    ligada: () => !!endereco(),
    /**
     * Manda a voz ao fluxo e grava o que volta (a mensagem mostra "a caminho" até lá). Sem esperar: o `aoTerminar` roda
     * quando o texto chegou ou o fluxo falhou, para a conversa ao vivo se reler. Nunca rejeita.
     */
    async pedir({ id, nome, mime, duracao, dados }, aoTerminar = () => {}) {
      conversa.transcrevendo(id);
      try {
        conversa.transcrita(id, await transcrever({ nome, mime, duracao, dados }));
      } catch (e) {
        conversa.semTranscricao(id);
        console.warn(`[conversa] sem transcrição de ${nome}: ${e instanceof Error ? e.message : String(e)}`);
      }
      aoTerminar();
    },
  };
}
