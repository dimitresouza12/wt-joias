"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import Icone, { type NomeIcone } from "@/components/Icone/Icone";
import ui from "@/components/AdminUI/AdminUI.module.css";
import styles from "./ConfigPainel.module.css";

export type AbaConfig = { id: string; titulo: string; desc: string; icone: NomeIcone; resumo: string; alerta?: boolean; conteudo: ReactNode };

/**
 * Configurações em abas: uma frente de cada vez, em vez de uma página comprida. Todas as abas ficam dentro do mesmo
 * formulário (as que não estão à vista só ficam escondidas), então um único "Salvar" grava tudo. A aba aberta volta
 * no campo escondido `aba` para a página reabrir no mesmo lugar depois de salvar.
 */
export default function ConfigPainel({ abas, inicial }: { abas: AbaConfig[]; inicial: string }) {
  const [aba, setAba] = useState(abas.some((a) => a.id === inicial) ? inicial : abas[0].id);
  const botoes = useRef<(HTMLButtonElement | null)[]>([]);

  const teclas = (e: KeyboardEvent, i: number) => {
    const passo = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!passo) return;
    e.preventDefault();
    const n = (i + passo + abas.length) % abas.length;
    setAba(abas[n].id);
    botoes.current[n]?.focus();
  };

  return (
    <div className={styles.cfg}>
      <input type="hidden" name="aba" value={aba} />
      <div className={styles.trilho} role="tablist" aria-label="Seções das configurações" aria-orientation="vertical">
        {abas.map((a, i) => (
          <button
            key={a.id}
            ref={(el) => { botoes.current[i] = el; }}
            type="button"
            role="tab"
            id={`aba-${a.id}`}
            aria-selected={aba === a.id}
            aria-controls={`painel-${a.id}`}
            tabIndex={aba === a.id ? 0 : -1}
            className={`${styles.aba} ${aba === a.id ? styles.abaAtiva : ""}`}
            onClick={() => setAba(a.id)}
            onKeyDown={(e) => teclas(e, i)}
          >
            <Icone nome={a.icone} tamanho={20} />
            <span className={styles.abaTexto}>
              <b>{a.titulo}</b>
              <small className={a.alerta ? styles.alerta : ""}>{a.resumo}</small>
            </span>
          </button>
        ))}
      </div>

      <div className={styles.coluna}>
        <div className={styles.painel}>
          {abas.map((a) => (
            <div key={a.id} role="tabpanel" id={`painel-${a.id}`} aria-labelledby={`aba-${a.id}`} hidden={aba !== a.id}>
              <header className={styles.cab}>
                <h2>{a.titulo}</h2>
                <p>{a.desc}</p>
              </header>
              {a.conteudo}
            </div>
          ))}
        </div>
        <div className={styles.barra}>
          <button type="submit" className={`${ui.botao} ${styles.salvar}`}>Salvar configurações</button>
        </div>
      </div>
    </div>
  );
}
