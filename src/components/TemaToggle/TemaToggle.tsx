"use client";

import { useState } from "react";
import Icone from "@/components/Icone/Icone";
import styles from "./TemaToggle.module.css";

/** Botão do topo que alterna o painel entre o modo claro e o escuro. A escolha vai num cookie (1 ano) e vale na hora, sem recarregar. */
export default function TemaToggle({ inicial }: { inicial: "claro" | "escuro" }) {
  const [tema, setTema] = useState(inicial);
  const escuro = tema === "escuro";

  function alternar() {
    const novo = escuro ? "claro" : "escuro";
    setTema(novo);
    document.querySelector<HTMLElement>("[data-tema]")?.setAttribute("data-tema", novo);
    document.cookie = `wt_painel_tema=${novo}; path=/; max-age=31536000; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`;
  }

  return (
    <button type="button" className={styles.botao} onClick={alternar} aria-pressed={escuro} aria-label="Modo escuro" title={escuro ? "Voltar ao modo claro" : "Usar o modo escuro"}>
      <Icone nome={escuro ? "sol" : "lua"} tamanho={20} />
    </button>
  );
}
