"use client";

import { brl, parsePromo, temValor } from "@/lib/util";
import styles from "./CampoPromo.module.css";

type Props = {
  value: string;               // "899,90" (preço final) ou "10%" (desconto)
  onChange: (v: string) => void;
  preco: string;               // preço normal da mesma linha, para mostrar quanto fica
  className: string;
  rotulo?: string;             // aria-label, quando não há <label> visível em volta
  name?: string;               // para formulários enviados direto ao servidor
  invalido?: boolean;
};

/** Promoção em reais ou em porcentagem: o botão ao lado do campo troca a unidade. */
export default function CampoPromo({ value, onChange, preco, className, rotulo, name, invalido }: Props) {
  const pct = value.includes("%");
  const numero = value.replace("%", "");
  const final = pct ? parsePromo(value, parseado(preco)) : null;

  // A raiz é div, e não span: os formulários estilizam "> span" como o título do campo.
  return (
    <div className={styles.raiz}>
      <span className={styles.linha}>
        <input className={`${className} ${styles.entrada}`} value={numero} inputMode="decimal" placeholder="—" autoComplete="off"
          aria-label={rotulo} aria-invalid={invalido}
          onChange={(e) => { const t = e.target.value; onChange(pct || t.includes("%") ? `${t.replace(/%/g, "")}%` : t); }} />
        <button type="button" className={styles.unidade} aria-pressed={pct} aria-label={pct ? "Promoção em porcentagem. Trocar para reais" : "Promoção em reais. Trocar para porcentagem"}
          onClick={(e) => { e.preventDefault(); onChange(pct ? "" : "%"); }}>
          {pct ? "%" : "R$"}
        </button>
      </span>
      {name && <input type="hidden" name={name} value={temValor(value) ? value : ""} />}
      {final != null && <small className={styles.fica}>fica {brl(final)}</small>}
    </div>
  );
}

const parseado = (preco: string) => parsePromo(preco, null);
