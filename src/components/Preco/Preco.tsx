import { brl, descontoPct, parcelaSemJuros } from "@/lib/util";
import styles from "./Preco.module.css";

type Props = { centavos: number; original?: number | null; aPartirDe?: boolean; semJuros?: number; grande?: boolean };

/** Preço da loja: "de", "por", selo de desconto (só com promoção de verdade) e parcelas sem juros. */
export default function Preco({ centavos, original, aPartirDe, semJuros = 1, grande }: Props) {
  const parc = parcelaSemJuros(centavos, semJuros);
  return (
    <div className={`${styles.bloco} ${grande ? styles.grande : ""}`}>
      <p className={styles.linha}>
        {aPartirDe && <small>a partir de</small>}
        {original ? <s>{brl(original)}</s> : null}
        <b>{brl(centavos)}</b>
        {original ? <span className={styles.off}>{descontoPct(original, centavos)}% OFF</span> : null}
      </p>
      {parc && <p className={styles.parcela}>ou <b>{parc.n}x</b> de <b>{brl(parc.centavos)}</b> sem juros</p>}
    </div>
  );
}
