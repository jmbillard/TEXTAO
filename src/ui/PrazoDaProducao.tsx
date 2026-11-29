import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { armazenamento, mudarPrazoDaProducao, pode, souEu, type RespostaDoCardAberto } from '../dados/armazenamento';
import { BalaoDeEscolha, type OpcaoDoBalao } from './BalaoDeEscolha';
import type { Desfazivel } from './desfazer';
import type { CardDaProducao } from '../modelo/producoesPorPraca';
import { HORAS_DO_PRAZO, HORA_PADRAO, atrasou, diaComASemana, diaEHoraDoPrazo, diaEscrito, diasDoBalao, ehHora, ehPrazo, hojeEmSaoPaulo, horaCurta, horaDigitada, prazoDe, prazoEscrito } from '../modelo/prazo';
import './prazoDaProducao.css';

/* O prazo da Produção (#222): o deadline de verdade, com dia e hora, separado da exibição. O mesmo no card da tela de
   Produções, no card da página da campanha e no card aberto: "prazo seg 30/11 · 15h", ou "sem prazo", discreto; a
   exibição vem à parte e menor ("exibe qua 2/12"). Quem tem a permissão do prazo (na praça da Produção) ou criou a
   Produção clica e abre o BalaoDeEscolha com as horas sugeridas (12h, 15h, 18h, 20h ou outra) e os próximos dias, e
   "Tirar o prazo" quando já tem. Muda na hora, vai ao servidor (o PROMeiro é o dono; o due do card no Trello recebe o
   mesmo dia e hora), e a
   CaixinhaDoDesfazer oferece voltar ao de antes. O "atrasou" vem só do prazo. */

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
              Prazo de <b>{nome}</b>: {prazoEscrito(prazo, hojeEmSaoPaulo())}
            </>
          ) : (
            <>
              Tirou o prazo de <b>{nome}</b>
            </>
          ),
        });
    } catch (e) {
      quem.current.mudou(c);
      setRecusa(`Não mudou o prazo de ${c.claquete || 'a Produção'}: ${e instanceof Error ? e.message : 'o servidor não respondeu.'}`);
    }
  };
  const definir: DefinirPrazo = (c, prazo) => {
    if ((c.prazo ?? null) === prazo) return;
    void enviar(c, prazo, false);
  };
  const desfazivel: Desfazivel | null = aberta && {
    id: aberta.id,
    texto: aberta.texto,
    desfazer: () => void enviar(aberta.depois, aberta.antes.prazo ?? null, true),
    fechar: () => setAberta(null),
  };
  return { definir, desfazivel, recusa, limparRecusa: () => setRecusa('') };
}

/** O balão do prazo (o BalaoDeEscolha sem a busca): as horas sugeridas e a outra, os próximos dias (sem os domingos) e,
    no pé, "Tirar o prazo" (ou o aviso de que sem prazo o card não atrasa) e a exibição. Escolher o dia define e fecha;
    mudar a hora de um prazo que já existe muda na hora, com o balão aberto. */
export function BalaoDoPrazo({ c, ancora, hoje, definir, fechar }: { c: CardDaProducao; ancora: DOMRect; hoje: string; definir: (prazo: string | null) => void; fechar: () => void }) {
  const atual = c.prazo && ehPrazo(c.prazo) ? diaEHoraDoPrazo(c.prazo) : null;
  const [hora, setHora] = useState(atual?.hora ?? HORA_PADRAO);
  const [livre, setLivre] = useState(hora);
  const opcoes: OpcaoDoBalao[] = diasDoBalao(hoje).map((d) => ({ id: d, nome: diaEscrito(d, hoje), nota: diaComASemana(d), desligada: false }));
  const mudarHora = (h: string) => {
    if (!ehHora(h)) return;
    setHora(h);
    setLivre(h);
    if (atual && atual.hora !== h) definir(prazoDe(atual.dia, h));
  };
  return (
    <BalaoDeEscolha
      className="prazo-balao"
      titulo="Prazo"
      subtitulo={c.claquete}
      busca={false}
      emOrdem
      largura={300}
      ancora={ancora}
      opcoes={opcoes}
      candidatos={[]}
      atuais={atual ? [atual.dia] : []}
      escolher={(dia) => {
        definir(prazoDe(dia, hora));
        fechar();
      }}
      fechar={fechar}
      antes={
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
      }
      pe={
        <div className="prazo-pe">
          {atual ? (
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
          ) : (
            <span className="prazo-sem-aviso">Sem prazo, o card não atrasa.</span>
          )}
          <Exibe c={c} hoje={hoje} />
        </div>
      }
    />
  );
}

/** A exibição, à parte do prazo e menor: "exibe qua 2/12". Nada sem ela, e nada na entregue. */
export function Exibe({ c, hoje, vaiAoAr = false }: { c: Pick<CardDaProducao, 'exibe' | 'etapa'>; hoje: string; vaiAoAr?: boolean }) {
  if (!c.exibe || (c.etapa === 'entregue' && !vaiAoAr)) return null;
  return (
    <span className="prazo-exibe" title="O dia em que vai ao ar (não é o prazo)">
      {/* no cabeçalho do card aberto universal (#233), "vai ao ar", na linha da praça e do prazo */}
      {vaiAoAr ? 'vai ao ar' : 'exibe'} <b>{diaEscrito(c.exibe, hoje)}</b>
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
 * @param definir o definir da tela; sem ele (ou sem a permissão), só se mostra
 * @param convidar sem prazo, quem define vê "definir o prazo" (o cabeçalho do card aberto universal, #233)
 */
export function PrazoDoCard({ c, hoje, definir, convidar = false, livre = false }: { c: CardDaProducao; hoje: string; definir?: DefinirPrazo | null; convidar?: boolean; /** o prazo de quem usa, sem a permissão (o rascunho do Pedido avulso, #211: quem pede é quem cria) */ livre?: boolean }) {
  const [ancora, setAncora] = useState<DOMRect | null>(null);
  const trocou = useTrocou(c.prazo ?? '');
  const podeMudar = !!definir && (livre || podeDefinirPrazo(c));
  // com `convidar` (o card aberto universal, #233), quem define vê "definir o prazo" quando ainda não há
  if (c.etapa === 'entregue' || (!c.prazo && !(convidar && podeMudar))) return null;
  const classe = `prod-prazo${atrasou(c) ? ' passou' : ''}${trocou ? ' trocou' : ''}${c.prazo ? '' : ' sem'}`;
  const texto = c.prazo ? (
    <>
      prazo <b>{prazoEscrito(c.prazo, hoje)}</b>
    </>
  ) : (
    'definir o prazo'
  );
  if (!podeMudar) return <span className={classe}>{texto}</span>;
  return (
    <>
      <button
        type="button"
        className={`${classe} definir`}
        aria-expanded={!!ancora}
        aria-haspopup="dialog"
        title="Mudar o prazo"
        onClick={(e) => {
          e.stopPropagation();
          const r = e.currentTarget.getBoundingClientRect();
          setAncora((a) => (a ? null : r));
        }}
      >
        {texto}
      </button>
      {ancora && <BalaoDoPrazo c={c} ancora={ancora} hoje={hoje} definir={(p) => definir(c, p)} fechar={() => setAncora(null)} />}
    </>
  );
}

/** O prazo do card da tela de Produções e da página da campanha: o definir vem da tela (PrazoNaTela). */
export function PrazoDoCardNaTela({ c, hoje }: { c: CardDaProducao; hoje: string }) {
  return <PrazoDoCard c={c} hoje={hoje} definir={useContext(PrazoNaTela)} />;
}

