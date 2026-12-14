"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { trocarCapaAction } from "@/app/admin/acoes";
import Icone from "@/components/Icone/Icone";
import { enviarFoto } from "@/lib/imagem-cliente";
import styles from "./TrocarFoto.module.css";

type Props = { produtoId: string; nome: string; foto: string | null; tamanho?: number };

/** Miniatura do produto com botão de câmera: tira a foto (ou escolhe da galeria) e ela vira a capa na hora. */
export default function TrocarFoto({ produtoId, nome, foto, tamanho = 72 }: Props) {
  const router = useRouter();
  const [estado, setEstado] = useState<"ocioso" | "enviando" | "ok" | "erro">("ocioso");
  const [msg, setMsg] = useState("");
  const [, iniciar] = useTransition();

  async function trocar(arquivo: File | undefined) {
    if (!arquivo) return;
    setEstado("enviando");
    setMsg("Enviando foto…");
    try {
      const url = await enviarFoto(arquivo);
      const r = await trocarCapaAction(produtoId, url);
      if (!r.ok) throw new Error(r.erro ?? "Não foi possível trocar a foto.");
      setEstado("ok");
      setMsg("Foto trocada! Já está na loja.");
      iniciar(() => router.refresh());
    } catch (e) {
      setEstado("erro");
      setMsg(e instanceof Error ? e.message : "Falha ao enviar. Tente de novo.");
    }
  }

  return (
    <div className={styles.raiz}>
      <div className={styles.caixa} style={{ width: tamanho, height: tamanho }}>
        {foto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={foto} alt="" className={styles.img} />
        ) : (
          <span className={styles.vazio}>Sem foto</span>
        )}
        <label className={styles.botao} data-estado={estado}>
          <Icone nome="camera" tamanho={20} />
          <span className={styles.so}>Trocar foto de {nome}</span>
          <input type="file" accept="image/*" className={styles.arquivo} disabled={estado === "enviando"} onChange={(e) => { void trocar(e.target.files?.[0]); e.target.value = ""; }} data-teste="trocar-foto" />
        </label>
      </div>
      <p className={`${styles.msg} ${estado === "erro" ? styles.erro : ""}`} role={estado === "erro" ? "alert" : "status"} aria-live="polite">{msg}</p>
    </div>
  );
}
