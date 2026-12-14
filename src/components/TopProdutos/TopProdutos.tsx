import { brl } from "@/lib/util";
import styles from "./TopProdutos.module.css";

type Linha = { nome: string; quantidade: number; receita: number };

/** Ranking dos produtos que mais faturaram no período, em barras horizontais. */
export default function TopProdutos({ itens }: { itens: Linha[] }) {
  const max = Math.max(1, ...itens.map((i) => i.receita));
  if (!itens.length) return <p className={styles.vazio}>Sem vendas no período.</p>;
  return (
    <ol className={styles.lista}>
      {itens.map((i, k) => (
        <li key={i.nome} className={styles.linha}>
          <span className={styles.pos}>{k + 1}</span>
          <div className={styles.corpo}>
            <div className={styles.topo}>
              <span className={styles.nome}>{i.nome}</span>
              <b>{brl(i.receita)}</b>
            </div>
            <div className={styles.trilho}><span className={styles.barra} style={{ width: `${Math.max(4, (i.receita / max) * 100)}%` }} /></div>
            <small>{i.quantidade} {i.quantidade === 1 ? "unidade vendida" : "unidades vendidas"}</small>
          </div>
        </li>
      ))}
    </ol>
  );
}
