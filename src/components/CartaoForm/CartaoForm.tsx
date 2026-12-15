"use client";

import { useRef, useState } from "react";
import CartaoCampos, { type CartaoHandle } from "@/components/CartaoCampos/CartaoCampos";
import { brl } from "@/lib/util";
import styles from "./CartaoForm.module.css";

/** Pagamento de um pedido que já existe (página do pedido): os campos do cartão e o botão de pagar. */
type Props = {
  codigo: string;
  totalCentavos: number;
  modo: "mp" | "sandbox";
  publicKey: string | null;
  parcelasMax: number;
  semJuros?: number;
  erroInicial?: string;
  onAprovado: () => void;
  onTrocarParaPix?: () => void;
};

export default function CartaoForm({ codigo, totalCentavos, modo, publicKey, parcelasMax, semJuros, erroInicial = "", onAprovado, onTrocarParaPix }: Props) {
  const campos = useRef<CartaoHandle>(null);
  const [pronto, setPronto] = useState(false);
  const [erro, setErro] = useState(erroInicial);
  const [enviando, setEnviando] = useState(false);

  async function pagar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    setEnviando(true);
    try {
      const t = await campos.current!.tokenizar();
      if ("erro" in t) return setErro(t.erro);
      const r = await fetch(`/api/pedidos/${codigo}/cartao`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(t) });
      const j = await r.json();
      if (!r.ok) return setErro(j.erro ?? "Não foi possível processar o cartão.");
      if (j.status === "aprovado" || j.status === "em_analise") return onAprovado(); // em análise: a página passa a mostrar "conferindo"
      setErro(j.mensagem);
    } catch {
      setErro("Sem conexão. Tente de novo.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={pagar} className={styles.form} noValidate>
      <CartaoCampos ref={campos} totalCentavos={totalCentavos} modo={modo} publicKey={publicKey} parcelasMax={parcelasMax} semJuros={semJuros} onPronto={setPronto} />
      {erro && <p className={styles.erro} role="alert">{erro}</p>}
      <button type="submit" className={styles.pagar} disabled={enviando || !pronto}>{enviando ? "Processando…" : !pronto ? "Carregando…" : `Pagar ${brl(totalCentavos)}`}</button>
      {onTrocarParaPix && <button type="button" className={styles.trocar} onClick={onTrocarParaPix}>Prefiro pagar no Pix</button>}
      <p className={styles.seguro}>Pagamento seguro. Os dados do cartão não passam pelo nosso servidor.</p>
    </form>
  );
}
