import Icone from "@/components/Icone/Icone";
import styles from "./KpiCard.module.css";

type Props = {
  rotulo: string;
  valor: string;
  /** Variação em % contra o período anterior. null = sem base de comparação ("novo"). undefined = não mostrar. */
  delta?: number | null;
  detalhe?: string;
  /** Mantidos por compatibilidade com as telas antigas: o indicador é só texto, sem ícone nem destaque. */
  icone?: string;
  destaque?: boolean;
};

/** Indicador do dashboard: rótulo, número e comparação com o período anterior. Só texto, sem enfeite. */
export default function KpiCard({ rotulo, valor, delta, detalhe }: Props) {
  const sobe = delta != null && delta > 0.05, desce = delta != null && delta < -0.05;
  return (
    <article className={styles.card}>
      <span className={styles.rotulo}>{rotulo}</span>
      <b className={styles.valor}>{valor}</b>
      <footer className={styles.rodape}>
        {delta !== undefined && (
          <span className={`${styles.delta} ${sobe ? styles.sobe : desce ? styles.desce : styles.estavel}`}>
            {sobe && <Icone nome="alta" tamanho={14} />}{desce && <Icone nome="baixa" tamanho={14} />}
            {delta === null ? "novo" : `${Math.abs(delta).toLocaleString("pt-BR", { maximumFractionDigits: 0 })}%`}
          </span>
        )}
        {detalhe && <span className={styles.detalhe}>{detalhe}</span>}
      </footer>
    </article>
  );
}
