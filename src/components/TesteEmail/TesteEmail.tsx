"use client";

import { useState, useTransition } from "react";
import { testarEmailAction } from "@/app/admin/acoes";
import ui from "@/components/AdminUI/AdminUI.module.css";
import styles from "./TesteEmail.module.css";

/** Manda um e-mail de verdade para a loja, para o lojista ver chegar. Fora do "Salvar": não envia o formulário. */
export default function TesteEmail() {
  const [resposta, setResposta] = useState<{ ok?: string; erro?: string }>({});
  const [ocupado, iniciar] = useTransition();

  function testar() {
    setResposta({});
    iniciar(async () => {
      try { setResposta(await testarEmailAction()); } catch { setResposta({ erro: "Não deu para testar. Confira a internet e tente de novo." }); }
    });
  }

  return (
    <div className={styles.teste}>
      <button type="button" className={ui.botaoSec} onClick={testar} disabled={ocupado}>{ocupado ? "Enviando…" : "Enviar e-mail de teste"}</button>
      {resposta.ok && <p className={`${ui.aviso} ${ui.avisoOk}`} role="status">{resposta.ok}</p>}
      {resposta.erro && <p className={`${ui.aviso} ${ui.avisoErro}`} role="alert">{resposta.erro}</p>}
    </div>
  );
}
