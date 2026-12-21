"use client";

import { useActionState, useRef } from "react";
import { zerarEstoqueAction } from "@/app/admin/acoes";
import ui from "@/components/AdminUI/AdminUI.module.css";
import styles from "./ZerarEstoque.module.css";

/** "Zerar o estoque": põe todas as peças em zero de uma vez, para recomeçar a contagem. Pede a senha para não ser por engano. */
export default function ZerarEstoque({ unidades, itens }: { unidades: number; itens: number }) {
  const janela = useRef<HTMLDialogElement>(null);
  const [estado, zerar, zerando] = useActionState(zerarEstoqueAction, null);
  const resumo = `${unidades} ${unidades === 1 ? "peça" : "peças"} em ${itens} ${itens === 1 ? "tamanho ou modelo" : "tamanhos e modelos"}`;

  return (
    <section className={styles.zona} aria-labelledby="zerar-estoque-titulo">
      <div>
        <h2 id="zerar-estoque-titulo" className={styles.titulo}>Zerar o estoque</h2>
        <p className={styles.texto}>Hoje há {resumo}. Zerar põe todas em 0 de uma vez; preços, fotos e pedidos continuam.</p>
      </div>
      <button type="button" className={styles.abrir} onClick={() => janela.current?.showModal()}>Zerar todo o estoque</button>

      <dialog ref={janela} className={styles.janela} aria-labelledby="zerar-estoque-confirma">
        <form action={zerar} className={styles.form}>
          <h3 id="zerar-estoque-confirma" className={styles.titulo}>Zerar o estoque de tudo?</h3>
          <p className={styles.texto}>As {resumo} passam a 0 e a loja mostra tudo como esgotado até você informar as quantidades de novo. Não há como desfazer. Pedidos que ainda vão expirar ou ser cancelados devolvem suas peças ao estoque.</p>
          <label className={styles.campo}><span>Sua senha do painel</span>
            <input type="password" name="senha" required autoComplete="current-password" className={styles.input} />
          </label>
          {estado?.erro && <p className={styles.erro} role="alert">{estado.erro}</p>}
          <div className={styles.acoes}>
            <button type="button" className={ui.botaoSec} onClick={() => janela.current?.close()} disabled={zerando}>Cancelar</button>
            <button type="submit" className={styles.confirmar} disabled={zerando}>{zerando ? "Zerando…" : "Zerar tudo"}</button>
          </div>
        </form>
      </dialog>
    </section>
  );
}
