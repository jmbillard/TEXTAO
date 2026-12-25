import { createContext, useCallback, useContext, useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { armazenamento, mudarPrazoDaProducao, pode, souEu, type RespostaDoCardAberto } from '../dados/armazenamento';
import { BalaoDeEscolha, type OpcaoDoBalao } from './BalaoDeEscolha';
import type { Desfazivel } from './desfazer';
import type { CardDaProducao } from '../modelo/producoesPorPraca';
import { HORAS_DO_PRAZO, HORA_PADRAO, atrasou, diaComASemana, diaEHoraDoPrazo, diaEscrito, diasDoBalao, ehHora, ehPlantao, ehPrazo, hojeEmSaoPaulo, horaCurta, horaDigitada, mesPorExtenso, mesVizinho, prazoDe, prazoEscrito, semanasDoMes } from '../modelo/prazo';
import { Icone } from './icones';
import { textoDaExibicao } from './util';
import './prazoDaProducao.css';

/* O prazo da Produção (#222): o deadline de verdade, com dia e hora, separado da exibição. O mesmo no card da tela de
   Produções, no card da página da campanha e no card aberto: "prazo seg 30/11 · 15h", ou "sem prazo", discreto; a
   exibição vem à parte e menor ("exibe qua 2/12"). Quem tem a permissão do prazo (na praça da Produção) ou criou a
   Produção clica e abre o BalaoDeEscolha com as horas sugeridas (12h, 15h, 18h, 20h ou outra) e os próximos dias, e
   "Tirar o prazo" quando já tem. Muda na hora, vai ao servidor (o PROMeiro é o dono; o due do card no Trello recebe o
   mesmo dia e hora), e a
   CaixinhaDoDesfazer oferece voltar ao de antes. O "atrasou" vem só do prazo.
   #293: sem prazo, o prazo sugerido pela exibição (src/modelo/prazoSugerido.ts) fica no lugar do "definir o prazo",
   tracejado: um toque aceita (é o definir de sempre, com o desfazer e o due no Trello); o calendário ao lado abre o balão,
   com a sugestão no topo. O balão tem os dias seguidos (com o domingo; o sábado e o domingo com a marca "plantão") e,
   para os prazos longos, o calendário do mês. */

/** Quem está usando define o prazo desta Produção? A permissão do prazo na praça dela, ou ter criado a Produção. */
export const podeDefinirPrazo = (c: Pick<CardDaProducao, 'praca' | 'criadaPor'>) => armazenamento.tipo === 'servidor' && (pode('prazo', c.praca) || souEu(c.criadaPor));

/** Definir o prazo de um card (`null` tira), dado pela tela que mostra os cards; sem ele, o prazo só se mostra. */
export type DefinirPrazo = (c: CardDaProducao, prazo: string | null) => void;
/** O definir do prazo da tela, para os cards dela (o card da tela de Produções e o da página da campanha). */
export const PrazoNaTela = createContext<DefinirPrazo | null>(null);

/**
 * Definir o prazo: o card muda na hora (`mudou`), o servidor grava e, feito, a caixinha do desfazer oferece voltar ao de
 * antes; recusado, o card volta e `recusa` diz o motivo.
 * @param aoResponder o que mais a tela faz com a resposta (o card aberto relê a linha do tempo)
 */
export function useDefinirPrazo(mudou: (c: CardDaProducao) => void, aoResponder?: (r: RespostaDoCardAberto) => void) {
  const [aberta, setAberta] = useState<{ id: number; texto: ReactNode; antes: CardDaProducao; depois: CardDaProducao } | null>(null);
  const [recusa, setRecusa] = useState('');
  const quem = useRef({ mudou, aoResponder });
  quem.current = { mudou, aoResponder };
  const enviar = async (c: CardDaProducao, prazo: string | null, desfazendo: boolean) => {
    const naHora = { ...c, prazo };
    setRecusa('');
    quem.current.mudou(naHora);
    try {
      const r = await mudarPrazoDaProducao(c.id, prazo);
      const depois = r.producao ?? naHora;
      quem.current.mudou(depois);
      quem.current.aoResponder?.(r);
      // o prazo ficou no PROMeiro, mas o Trello recusou o due: o aviso de sempre
      if (r.aviso) setRecusa(r.aviso);
      const nome = c.claquete || 'a Produção';
      if (desfazendo) setAberta(null);
      else
        setAberta({
          id: Date.now(),
          antes: c,
          depois,
          texto: prazo ? (
            <>
              Prazo de <b className={c.claquete ? 'mono' : undefined}>{nome}</b>: {prazoEscrito(prazo, hojeEmSaoPaulo())}
            </>
          ) : (
            <>
              Tirou o prazo de <b className={c.claquete ? 'mono' : undefined}>{nome}</b>
            </>
          ),
        });
    } catch (e) {
      quem.current.mudou(c);
      setRecusa(`Não mudou o prazo de ${c.claquete || 'a Produção'}: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`);
    }
  };
  const enviarAgora = useRef(enviar);
  enviarAgora.current = enviar;
  // estável: os cards da tela o leem pelo contexto
  const definir = useCallback<DefinirPrazo>((c, prazo) => {
    if ((c.prazo ?? null) === prazo) return;
    void enviarAgora.current(c, prazo, false);
  }, []);
  const desfazivel: Desfazivel | null = aberta && {
    id: aberta.id,
    texto: aberta.texto,
    desfazer: () => void enviar(aberta.depois, aberta.antes.prazo ?? null, true),
    fechar: () => setAberta(null),
  };
  return { definir, desfazivel, recusa, limparRecusa: () => setRecusa('') };
}

/** O id da opção do prazo sugerido e o da que abre o calendário, na lista do balão (os outros são os dias). */
const SUGERIDO = 'sugerido';
const CALENDARIO = 'calendario';

/** O balão do prazo (o BalaoDeEscolha sem a busca): as horas sugeridas e a outra; o prazo sugerido (#293) no topo, com a
    marca; os próximos dias seguidos (com o domingo; o sábado e o domingo com a marca "plantão"; a data à direita só
    quando o nome é relativo, "hoje", "amanhã") e "outra data", que troca a lista pelo calendário do mês; no pé, "Tirar o
    prazo" e a exibição. Escolher o dia define e fecha; mudar a hora de um prazo que já existe muda na hora, com o balão
    aberto. */
export function BalaoDoPrazo({ c, ancora, hoje, definir, fechar, sugestao = null }: { c: CardDaProducao; ancora: DOMRect; hoje: string; definir: (prazo: string | null) => void; fechar: () => void; /** o prazo sugerido (#293), no topo da lista */ sugestao?: string | null }) {
  const atual = c.prazo && ehPrazo(c.prazo) ? diaEHoraDoPrazo(c.prazo) : null;
  const [hora, setHora] = useState(atual?.hora ?? HORA_PADRAO);
  const [livre, setLivre] = useState(hora);
  const dias = diasDoBalao(hoje);
  // o calendário (#293): aberto de começo no mês do prazo que passou dos dias da lista; pela "outra data", no mês do
  // último dia da lista
  const [mes, setMes] = useState<string | null>(atual && !dias.includes(atual.dia) ? atual.dia.slice(0, 7) : null);
  const opcoes: OpcaoDoBalao[] = [
    ...(sugestao && !atual ? [{ id: SUGERIDO, nome: prazoEscrito(sugestao, hoje), nota: '', desligada: false, marca: 'sugerido' }] : []),
    ...dias.map((d) => {
      const nome = diaEscrito(d, hoje);
      return { id: d, nome, nota: nome === diaComASemana(d) ? '' : diaComASemana(d), desligada: false, ...(ehPlantao(d) ? { marca: 'plantão' } : {}) };
    }),
    { id: CALENDARIO, nome: 'outra data', nota: '', desligada: false },
  ];
  const mudarHora = (h: string) => {
    if (!ehHora(h)) return;
    setHora(h);
    setLivre(h);
    if (atual && atual.hora !== h) definir(prazoDe(atual.dia, h));
  };
  const escolherDia = (dia: string) => {
    definir(prazoDe(dia, hora));
    fechar();
  };
  return (
    <BalaoDeEscolha
      className={`prazo-balao${mes ? ' no-calendario' : ''}`}
      titulo="Prazo"
      subtitulo={c.claquete}
      busca={false}
      emOrdem
      largura={Math.min(300, window.innerWidth - 24)}
      ancora={ancora}
      opcoes={opcoes}
      candidatos={[]}
      atuais={atual ? [atual.dia] : []}
      semLista={!!mes}
      escolher={(id) => {
        if (id === CALENDARIO) setMes(dias[dias.length - 1].slice(0, 7));
        else if (id === SUGERIDO && sugestao) {
          definir(sugestao);
          fechar();
        } else escolherDia(id);
      }}
      fechar={fechar}
      antes={
        <>
          <div className="prazo-horas">
            <span className="segmento" role="radiogroup" aria-label="Hora">
              {HORAS_DO_PRAZO.map((h) => (
                <button key={h} type="button" role="radio" aria-checked={hora === h} onClick={() => mudarHora(h)}>
                  {horaCurta(h)}
                </button>
              ))}
            </span>
            {/* a outra hora, em 24h no padrão do app ("15:00"): um campo de texto, sem o seletor do navegador, que segue o
                idioma do sistema ("03:00 PM") */}
            <input
              type="text"
              className="prazo-outra-hora"
              inputMode="numeric"
              maxLength={5}
              value={livre}
              placeholder="15:00"
              aria-label="Outra hora (24h)"
              onChange={(e) => {
                setLivre(e.target.value);
                // sem prazo ainda, a hora só vale para o dia que vier; com prazo, muda ao sair do campo (ou no Enter)
                const h = horaDigitada(e.target.value);
                if (!atual && h) setHora(h);
              }}
              onBlur={() => {
                const h = horaDigitada(livre);
                if (h) mudarHora(h);
                else setLivre(hora);
              }}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return;
                const h = horaDigitada(livre);
                if (h) mudarHora(h);
                else setLivre(hora);
              }}
            />
          </div>
          {mes && <CalendarioDoPrazo mes={mes} hoje={hoje} atual={atual?.dia ?? null} mudarMes={setMes} escolher={escolherDia} voltar={() => setMes(null)} />}
        </>
      }
      pe={
        <div className="prazo-pe">
          {atual && (
            <button
              type="button"
              className="botao-texto"
              onClick={() => {
                definir(null);
                fechar();
              }}
            >
              Tirar o prazo
            </button>
          )}
          <Exibe c={c} hoje={hoje} />
        </div>
      }
    />
  );
}

/** O calendário do mês do balão do prazo (#293, os prazos longos): as setas do mês, os dias de domingo a sábado (os de
    antes de hoje desligados; o sábado e o domingo, o plantão, na cor mais clara, com a dica), hoje sublinhado e o prazo
    atual marcado; "próximos dias" volta à lista. */
function CalendarioDoPrazo({ mes, hoje, atual, mudarMes, escolher, voltar }: { mes: string; hoje: string; atual: string | null; mudarMes: (m: string) => void; escolher: (dia: string) => void; voltar: () => void }) {
  const primeiro = hoje.slice(0, 7);
  return (
    <div className="prazo-calendario">
      <div className="prazo-calendario-topo">
        <button type="button" className="botao-icone" aria-label="Mês anterior" title="Mês anterior" disabled={mes <= primeiro} onClick={() => mudarMes(mesVizinho(mes, -1))}>
          <Icone nome="voltar" tam={14} traco={2.2} />
        </button>
        <span className="prazo-calendario-mes" aria-live="polite">
          {mesPorExtenso(mes)}
        </span>
        <button type="button" className="botao-icone" aria-label="Próximo mês" title="Próximo mês" onClick={() => mudarMes(mesVizinho(mes, 1))}>
          <Icone nome="direita" tam={14} traco={2.2} />
        </button>
      </div>
      <div className="prazo-calendario-grade" role="grid" aria-label={mesPorExtenso(mes)}>
        {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d, i) => (
          <span key={i} className="prazo-calendario-semana" aria-hidden>
            {d}
          </span>
        ))}
        {semanasDoMes(mes)
          .flat()
          .map((d, i) =>
            d ? (
              <button
                key={d}
                type="button"
                className={`prazo-calendario-dia${ehPlantao(d) ? ' plantao' : ''}${d === hoje ? ' hoje' : ''}`}
                aria-current={d === atual || undefined}
                aria-label={`${diaComASemana(d)}${ehPlantao(d) ? ', plantão' : ''}`}
                title={ehPlantao(d) ? 'plantão' : undefined}
                disabled={d < hoje}
                onClick={() => escolher(d)}
              >
                {Number(d.slice(8))}
              </button>
            ) : (
              <span key={`v${i}`} aria-hidden />
            ),
          )}
      </div>
      <button type="button" className="botao-texto prazo-calendario-voltar" onClick={voltar}>
        próximos dias
      </button>
    </div>
  );
}

/** A exibição, à parte do prazo e menor: "exibe qua 2/12". Nada sem ela, e nada na entregue. */
export function Exibe({ c, hoje }: { c: Pick<CardDaProducao, 'exibe' | 'etapa'> & Partial<Pick<CardDaProducao, 'claquete'>>; hoje: string }) {
  if (!c.exibe || c.etapa === 'entregue') return null;
  // o período da claquete (#342, #346): "vai ao ar sáb 26/12 a dom 10/1"
  const dia = (d: string) => diaEscrito(d, hoje);
  return (
    <span className="prazo-exibe" title="O dia em que vai ao ar (não é o prazo)">
      exibe <b>{textoDaExibicao(c.claquete, c.exibe, 'inteiro', dia)}</b>
    </span>
  );
}

/** O valor que acabou de mudar chega de leve (a troca dos campos do card aberto): só na mudança, não ao montar. */
function useTrocou(valor: string) {
  const antes = useRef(valor);
  const [trocou, setTrocou] = useState(false);
  useEffect(() => {
    if (antes.current === valor) return;
    antes.current = valor;
    setTrocou(true);
    const t = setTimeout(() => setTrocou(false), 450);
    return () => clearTimeout(t);
  }, [valor]);
  return trocou;
}

/**
 * O prazo no card: "prazo seg 30/11 · 15h" (em vermelho quando atrasou). Para quem define, é um botão que abre o balão.
 * #217: só aparece quando existe (sem prazo, nada: define-se no card aberto). A Entregue não mostra prazo.
 * #293: sem prazo, com a sugestão (`c.prazoSugerido`) e para quem define, a proposta tracejada no lugar do "definir o
 * prazo": um toque aceita; o calendário ao lado abre o balão, com a sugestão no topo.
 * @param definir o definir da tela; sem ele (ou sem a permissão), só se mostra
 * @param convidar sem prazo, quem define vê a sugestão ou "definir o prazo" (o cabeçalho do card aberto universal, #233)
 * @param sugerir sem prazo, quem define vê só a sugestão, sem o "definir o prazo" (o item dos Meus cards do Hoje, #293)
 * @param naFicha a linha PRAZO da ficha do card aberto (#441): o calendário no lugar da palavra "prazo", sempre à vista
 *   (também na Entregue), e "sem prazo" quando falta (para quem define, o botão que abre o balão); com a sugestão, o botão
 *   do balão é o texto "outro dia", nunca um segundo calendário
 */
export function PrazoDoCard({ c, hoje, definir, convidar = false, sugerir = false, livre = false, naFicha = false }: { c: CardDaProducao; hoje: string; definir?: DefinirPrazo | null; convidar?: boolean; sugerir?: boolean; /** o prazo de quem usa, sem a permissão (o rascunho do Pedido avulso, #211: quem pede é quem cria) */ livre?: boolean; naFicha?: boolean }) {
  const [ancora, setAncora] = useState<DOMRect | null>(null);
  const trocou = useTrocou(c.prazo ?? '');
  const podeMudar = !!definir && (livre || podeDefinirPrazo(c));
  const sugestao = !c.prazo && podeMudar && (convidar || sugerir) && c.prazoSugerido && ehPrazo(c.prazoSugerido) ? c.prazoSugerido : null;
  // com `convidar` (o card aberto universal, #233), quem define vê "definir o prazo" quando ainda não há
  if (!naFicha && (c.etapa === 'entregue' || (!c.prazo && !sugestao && !(convidar && podeMudar)))) return null;
  const balao = ancora && definir && <BalaoDoPrazo c={c} ancora={ancora} hoje={hoje} sugestao={sugestao} definir={(p) => definir(c, p)} fechar={() => setAncora(null)} />;
  const abrir = (e: MouseEvent<HTMLElement>) => {
    e.stopPropagation();
    const r = e.currentTarget.getBoundingClientRect();
    setAncora((a) => (a ? null : r));
  };
  if (sugestao && definir) {
    const escrito = prazoEscrito(sugestao, hoje);
    return (
      <>
        <span className="prazo-sugerido-lugar">
          <button
            type="button"
            className="prod-prazo sugerido"
            title="Sugerido pela exibição"
            aria-label={`Aceitar o prazo sugerido: ${escrito}`}
            onClick={(e) => {
              e.stopPropagation();
              definir(c, sugestao);
            }}
          >
            prazo <b>{escrito}</b>
          </button>
          {/* na ficha, o calendário já está no começo da linha (o rótulo): o botão diz o que faz, em texto */}
          {naFicha ? (
            <button type="button" className="botao-texto prazo-outro-texto" title="Escolher o prazo" aria-expanded={!!ancora} aria-haspopup="dialog" onClick={abrir}>
              outro dia
            </button>
          ) : (
            <button type="button" className="botao-icone prazo-outro" title="Escolher o prazo" aria-label="Escolher o prazo" aria-expanded={!!ancora} aria-haspopup="dialog" onClick={abrir}>
              <Icone nome="calendario" tam={13} />
            </button>
          )}
        </span>
        {balao}
      </>
    );
  }
  const classe = `prod-prazo${naFicha ? ' na-ficha' : ''}${atrasou(c) && c.etapa !== 'entregue' ? ' passou' : ''}${trocou ? ' trocou' : ''}${c.prazo ? '' : ' sem'}`;
  const texto = c.prazo ? (
    <>
      {naFicha ? <Icone nome="calendario" tam={14} traco={2} /> : 'prazo '}
      <b>{prazoEscrito(c.prazo, hoje)}</b>
    </>
  ) : naFicha ? (
    'sem prazo'
  ) : (
    'definir o prazo'
  );
  if (!podeMudar) return <span className={classe}>{texto}</span>;
  return (
    <>
      <button type="button" className={`${classe} definir`} aria-expanded={!!ancora} aria-haspopup="dialog" onClick={abrir}>
        {texto}
      </button>
      {balao}
    </>
  );
}

/** O prazo do card da tela de Produções e da página da campanha: o definir vem da tela (PrazoNaTela). */
export function PrazoDoCardNaTela({ c, hoje, sugerir = false }: { c: CardDaProducao; hoje: string; sugerir?: boolean }) {
  return <PrazoDoCard c={c} hoje={hoje} definir={useContext(PrazoNaTela)} sugerir={sugerir} />;
}

/** O card mostra o prazo dele (#293: ou a sugestão, com `sugerir`) para quem usa? A mesma conta do `PrazoDoCard`, para a
    tela não abrir a linha vazia. */
export function temPrazoAVista(c: CardDaProducao, sugerir: boolean) {
  if (c.etapa === 'entregue') return false;
  return !!c.prazo || (sugerir && !!c.prazoSugerido && podeDefinirPrazo(c));
}

