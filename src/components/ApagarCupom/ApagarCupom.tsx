"use client";

import { apagarCupomAction } from "@/app/admin/acoes-cupons";
import ui from "@/components/AdminUI/AdminUI.module.css";
import styles from "./ApagarCupom.module.css";

export default function ApagarCupom({ id, codigo }: { id: string; codigo: string }) {
  return (
    <form action={apagarCupomAction} className={styles.form}
      onSubmit={(e) => { if (!confirm(`Apagar o cupom ${codigo}? Os pedidos que já usaram continuam com o desconto.`)) e.preventDefault(); }}>
      <input type="hidden" name="id" value={id} />
      <button type="submit" className={ui.botaoPerigo}>Apagar cupom</button>
    </form>
  );
}
