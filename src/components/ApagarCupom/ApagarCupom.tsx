"use client";

import { useState } from "react";
import { apagarCupomAction } from "@/app/admin/acoes-cupons";
import ui from "@/components/AdminUI/AdminUI.module.css";
import styles from "./ApagarCupom.module.css";

export default function ApagarCupom({ id, codigo, onApagado }: { id: string; codigo: string; onApagado: (mensagem: string) => void }) {
  const [apagando, setApagando] = useState(false);
  const [erro, setErro] = useState("");

  async function apagar() {
    if (!confirm(`Apagar o cupom ${codigo}? Os pedidos que já usaram continuam com o desconto.`)) return;
    setApagando(true);
    setErro("");
    try {
      await apagarCupomAction(id);
      onApagado(`Cupom ${codigo} apagado.`);
    } catch {
      setErro("Não consegui apagar. Tente de novo.");
      setApagando(false);
    }
  }

  return (
    <div className={styles.apagar}>
      <button type="button" className={ui.botaoPerigo} onClick={apagar} disabled={apagando}>{apagando ? "Apagando…" : "Apagar cupom"}</button>
      {erro && <p className={styles.erro} role="alert">{erro}</p>}
    </div>
  );
}
