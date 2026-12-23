import Icone from "@/components/Icone/Icone";
import { brl } from "@/lib/util";
import styles from "./RoscaPagamento.module.css";

type Fatia = { metodo: "pix" | "cartao"; receita: number; pedidos: number };

// Cores pelas variáveis do tema: o cartão fica grafite no claro e azul-aço no escuro (para não sumir no preto).
const COR = { pix: "var(--gold-fill)", cartao: "var(--serie-2)" } as const;
const NOME = { pix: "Pix", cartao: "Cartão" } as const;

/** Rosca com a divisão do faturamento entre Pix e cartão. */
export default function RoscaPagamento({ fatias }: { fatias: Fatia[] }) {
  const total = fatias.reduce((s, f) => s + f.receita, 0);
  let acumulado = 0;
  return (
    <div className={styles.caixa}>
      <div className={styles.rosca}>
        <svg viewBox="0 0 42 42" className={styles.svg} role="img" aria-label="Divisão entre Pix e cartão">
          <circle className={styles.fundo} cx="21" cy="21" r="15.9155" />
          {total > 0 && fatias.map((f) => {
            const pct = (f.receita / total) * 100;
            const el = <circle key={f.metodo} cx="21" cy="21" r="15.9155" className={styles.fatia} style={{ stroke: COR[f.metodo] }} strokeDasharray={`${Math.max(0, pct - 0.8)} ${100 - Math.max(0, pct - 0.8)}`} strokeDashoffset={-acumulado} />;
            acumulado += pct;
            return el;
          })}
        </svg>
        <div className={styles.centro}><b>{fatias.reduce((s, f) => s + f.pedidos, 0)}</b><small>pedidos</small></div>
      </div>
      <ul className={styles.legenda}>
        {fatias.length === 0 && <li className={styles.vazio}>Sem vendas no período.</li>}
        {fatias.map((f) => (
          <li key={f.metodo}>
            <span className={styles.ponto} style={{ background: COR[f.metodo] }} />
            <Icone nome={f.metodo} tamanho={16} />
            <span className={styles.nome}>{NOME[f.metodo]}</span>
            <span className={styles.valor}>{total ? Math.round((f.receita / total) * 100) : 0}%</span>
            <small>{f.pedidos} {f.pedidos === 1 ? "pedido" : "pedidos"} · {brl(f.receita)}</small>
          </li>
        ))}
      </ul>
    </div>
  );
}
