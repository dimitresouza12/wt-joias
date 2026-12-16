"use client";

import { useActionState, useRef } from "react";
import { apagarTodosProdutosAction } from "@/app/admin/acoes";
import ui from "@/components/AdminUI/AdminUI.module.css";
import styles from "./ApagarCatalogo.module.css";

/** "Começar do zero": apaga todos os produtos de uma vez. Pede a senha para ninguém fazer isso por engano. */
export default function ApagarCatalogo({ total }: { total: number }) {
  const janela = useRef<HTMLDialogElement>(null);
  const [estado, apagar, apagando] = useActionState(apagarTodosProdutosAction, null);
  const quantos = total === 1 ? "o único produto" : `os ${total} produtos`;

  return (
    <section className={styles.zona} aria-labelledby="zerar-titulo">
      <div>
        <h2 id="zerar-titulo" className={styles.titulo}>Começar do zero</h2>
        <p className={styles.texto}>Apaga {quantos} de uma vez. As categorias e os pedidos antigos continuam.</p>
      </div>
      <button type="button" className={styles.abrir} onClick={() => janela.current?.showModal()}>Apagar todos os produtos</button>

      <dialog ref={janela} className={styles.janela} aria-labelledby="zerar-confirma">
        <form action={apagar} className={styles.form}>
          <h3 id="zerar-confirma" className={styles.titulo}>Apagar {quantos}?</h3>
          <p className={styles.texto}>Fotos, preços e estoque se perdem e não há como desfazer. A loja fica sem peças até você cadastrar as novas.</p>
          <label className={styles.campo}><span>Sua senha do painel</span>
            <input type="password" name="senha" required autoComplete="current-password" className={styles.input} />
          </label>
          {estado?.erro && <p className={styles.erro} role="alert">{estado.erro}</p>}
          <div className={styles.acoes}>
            <button type="button" className={ui.botaoSec} onClick={() => janela.current?.close()} disabled={apagando}>Cancelar</button>
            <button type="submit" className={styles.confirmar} disabled={apagando}>{apagando ? "Apagando…" : "Apagar tudo"}</button>
          </div>
        </form>
      </dialog>
    </section>
  );
}
