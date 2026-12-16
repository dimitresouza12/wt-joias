"use client";

import { useState } from "react";
import { Ajuste } from "@/components/AdminUI/AdminUI";
import ui from "@/components/AdminUI/AdminUI.module.css";
import { cpfValido } from "@/lib/util";
import styles from "./ChavePix.module.css";

/** Tipo e chave Pix. Mudou qualquer um dos dois, o campo da senha aparece e sem ele o formulário não salva. */
export default function ChavePix({ tipo, chave }: { tipo: string; chave: string }) {
  const [t, setT] = useState(tipo);
  const [c, setC] = useState(chave);
  // Um CPF marcado como telefone vira "+55…" no QR Code, e o dinheiro não chega.
  const pareceCpf = t === "telefone" && cpfValido(c);
  const mudou = c.trim() !== chave || (!!c.trim() && t !== tipo);

  return (
    <>
      <Ajuste rotulo="Tipo da chave">
        <select name="pix_tipo" value={t} onChange={(e) => setT(e.target.value)} className={ui.input}>
          <option value="telefone">Telefone</option><option value="cpf">CPF</option><option value="cnpj">CNPJ</option><option value="email">E-mail</option><option value="aleatoria">Aleatória</option>
        </select>
      </Ajuste>
      <Ajuste rotulo="Chave Pix" dica="A mesma cadastrada no banco, igual ao app."><input name="pix_chave" value={c} onChange={(e) => setC(e.target.value)} className={ui.input} autoComplete="off" /></Ajuste>
      {pareceCpf && <p className={`${ui.nota} ${ui.notaAlerta}`} role="alert">Esse número parece um CPF. Se for, mude o “Tipo da chave” para CPF, senão o Pix não chega.</p>}
      {mudou && (
        <div className={styles.senha}>
          <Ajuste rotulo="Confirme com a sua senha" dica="A mesma com que você entra no painel. Ela protege para onde vai o dinheiro.">
            {/* new-password: o navegador não preenche sozinho, a pessoa precisa digitar */}
            <input name="senha_confirma" type="password" autoComplete="new-password" required className={ui.input} />
          </Ajuste>
        </div>
      )}
    </>
  );
}
