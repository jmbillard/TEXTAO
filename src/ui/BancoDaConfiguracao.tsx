import { useEffect, useState } from 'react';
import { lerTamanhosDoBanco, type BancoDaConfiguracao, type TamanhosDoBanco } from '../dados/armazenamento';
import { Icone } from './icones';
import { BolinhaDeEstado } from './pecas';
import './cartaoDoTeamsDaConfiguracao.css';

/* A seção "Banco e backup" da Configuração (#205): o tamanho do banco e o backup (quantos dias, no volume e fora da
   máquina), com o aviso quando o backup fica só no volume; no "ver tudo", o tamanho de cada tabela e de cada chave da
   cópia do Teable, para medir antes de cortar. Só consulta: o que muda é no Portainer (BACKUPS e BACKUP_FORA). As
   linhas de estado são as mesmas do Cartão do Teams. */

/** "1,2 MB", "830 kB". */
export function tamanho(bytes: number) {
  const [n, u] = bytes >= 1024 ** 3 ? [bytes / 1024 ** 3, 'GB'] : bytes >= 1024 ** 2 ? [bytes / 1024 ** 2, 'MB'] : [bytes / 1024, 'kB'];
  return `${n.toLocaleString('pt-BR', { maximumFractionDigits: n < 10 ? 1 : 0 })} ${u}`;
}
const diaCurto = (dia: string | null) => (dia ? `${dia.slice(8, 10)}/${dia.slice(5, 7)}` : '');
const dias = (n: number) => `${n} ${n === 1 ? 'dia' : 'dias'}`;

/** O resumo do topo da seção e a cor dele: falta o destino fora (ou ele não está em dia), ou tudo certo. */
export function resumoDoBanco(banco: BancoDaConfiguracao): { cor: 'ok' | 'tem' | 'falta'; texto: string } {
  const b = banco.backup;
  if (!b) return { cor: 'tem', texto: `${tamanho(banco.bytes)} · sem backup` };
  const texto = `${tamanho(banco.bytes)} · backup de ${dias(b.manter)}`;
  if (!b.fora) return { cor: 'tem', texto: `${texto} · só no volume` };
  return b.fora.emDia ? { cor: 'ok', texto: `${texto} · com cópia fora` } : { cor: 'falta', texto: `${texto} · a cópia fora não está em dia` };
}

export function EstadoDoBanco({ banco }: { banco: BancoDaConfiguracao }) {
  const b = banco.backup;
  // sem backup, o topo da seção já diz ("sem backup")
  if (!b) return null;
  return (
    <>
      <p className="cfg-teams-estado" role="status" data-backup="local">
        {b.local.quantos
          ? `No volume: ${b.local.quantos} ${b.local.quantos === 1 ? 'cópia' : 'cópias'} (${tamanho(b.local.bytes)}), a última de ${diaCurto(b.local.ultimo)}. Guarda ${dias(b.manter)}.`
          : `No volume: nenhuma cópia ainda. Guarda ${dias(b.manter)}.`}
      </p>
      {!b.fora ? (
        <p className="cfg-teams-estado falta" role="status" data-backup="fora">
          <Icone nome="atencao" tam={14} /> Sem BACKUP_FORA no Portainer: o backup fica só no volume do banco, e um disco perdido leva os dois.
        </p>
      ) : b.fora.emDia ? (
        <p className="cfg-teams-estado" role="status" data-backup="fora">
          <BolinhaDeEstado estado="ok" /> Fora da máquina: {b.fora.quantos} {b.fora.quantos === 1 ? 'cópia' : 'cópias'}, a última de {diaCurto(b.fora.ultimo)}.
        </p>
      ) : (
        // o topo da seção já diz que não está em dia: aqui, só o motivo
        (b.fora.erro || b.fora.ultimo) && (
          <p className="cfg-teams-estado falta" role="status" data-backup="fora">
            <Icone nome="atencao" tam={14} /> Fora da máquina: {b.fora.erro || `a última é de ${diaCurto(b.fora.ultimo)}`}.
          </p>
        )
      )}
    </>
  );
}

/** O "ver tudo": as tabelas e as chaves da cópia do Teable, lidas na hora (o dbstat percorre o banco inteiro). */
export function TamanhosDoBancoNaTela() {
  const [t, setT] = useState<TamanhosDoBanco | null>(null);
  const [falha, setFalha] = useState('');
  useEffect(() => {
    lerTamanhosDoBanco()
      .then(setT)
      .catch((e) => setFalha(e instanceof Error ? e.message : String(e)));
  }, []);
  if (falha) return <p className="cfg-falha">{falha}</p>;
  if (!t) return <p className="cfg-lendo">Medindo o banco…</p>;
  return (
    <div className="cfg-banco">
      <p className="cfg-teams-estado">
        {tamanho(t.bytes)} no arquivo{t.livres ? `, ${tamanho(t.livres)} livres para reuso` : ''}{t.wal ? ` · ${tamanho(t.wal)} no WAL` : ''}.
      </p>
      <ul className="cfg-teams cfg-banco-lista" aria-label="Tabelas do banco">
        {t.tabelas.map((x) => (
          <li key={x.nome} className="cfg-banco-linha">
            <code>{x.nome}</code>
            <span>{x.linhas.toLocaleString('pt-BR')} {x.linhas === 1 ? 'linha' : 'linhas'}</span>
            <strong>{tamanho(x.bytes)}</strong>
          </li>
        ))}
      </ul>
      {t.copia.length > 0 && (
        <ul className="cfg-teams cfg-banco-lista" aria-label="Cópia do Teable">
          {t.copia.map((x) => (
            <li key={x.chave} className="cfg-banco-linha">
              <code>{x.chave}</code>
              <span>cópia do Teable</span>
              <strong>{tamanho(x.bytes)}</strong>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
