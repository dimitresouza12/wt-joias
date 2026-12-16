"use client";

import { useEffect, useState } from "react";
import styles from "./ContagemPix.module.css";

const dois = (n: number) => String(n).padStart(2, "0");

/** Relógio regressivo do QR Code. Ao zerar, avisa quem chamou (o servidor expira o pedido e devolve o estoque). */
export default function ContagemPix({ ate, onFim }: { ate: string; onFim: () => void }) {
  const [agora, setAgora] = useState(() => Date.now());
  const resta = Math.max(0, Math.floor((new Date(ate).getTime() - agora) / 1000));
  const acabou = resta === 0;

  useEffect(() => {
    const id = window.setInterval(() => setAgora(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  useEffect(() => { if (acabou) onFim(); }, [acabou, onFim]);

  const h = Math.floor(resta / 3600), m = Math.floor((resta % 3600) / 60), s = resta % 60;
  return (
    <p className={`${styles.contagem} ${resta < 600 ? styles.fim : ""}`} role="timer">
      {acabou ? "O prazo deste QR Code acabou." : <>Este QR Code vale por <b>{h > 0 ? `${h}:${dois(m)}` : m}:{dois(s)}</b></>}
    </p>
  );
}
