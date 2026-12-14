"use client";

import { useActionState, useState } from "react";
import { aceitarConviteAction } from "@/app/admin/acoes";
import ui from "@/components/AdminUI/AdminUI.module.css";
import styles from "./ConviteAceitar.module.css";

/** Primeira entrada de quem recebeu o convite: nome e senha próprios. */
export default function ConviteAceitar({ token, email }: { token: string; email: string }) {
  const [estado, acao, enviando] = useActionState(aceitarConviteAction, null);
  // Controlado: o React limpa campos não controlados depois de cada envio.
  const [nome, setNome] = useState("");

  return (
    <form action={acao} className={styles.form}>
      <input type="hidden" name="token" value={token} />
      <p className={ui.nota}>Seu acesso: <strong>{email}</strong></p>
      <label className={ui.campo}>
        <span className={ui.rotulo}>Seu nome</span>
        <input name="nome" required minLength={2} maxLength={60} autoComplete="name" className={ui.input} value={nome} onChange={(e) => setNome(e.target.value)} />
      </label>
      <label className={ui.campo}>
        <span className={ui.rotulo}>Crie uma senha</span>
        <input name="nova" type="password" required minLength={10} autoComplete="new-password" className={ui.input} />
        <span className={ui.dica}>Pelo menos 10 caracteres.</span>
      </label>
      <label className={ui.campo}>
        <span className={ui.rotulo}>Repita a senha</span>
        <input name="confirma" type="password" required minLength={10} autoComplete="new-password" className={ui.input} />
      </label>
      {estado?.erro && <p className={styles.erro} role="alert">{estado.erro}</p>}
      <button type="submit" className={ui.botao} disabled={enviando}>{enviando ? "Criando…" : "Criar minha conta"}</button>
    </form>
  );
}
