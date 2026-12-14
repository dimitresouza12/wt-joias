"use client";

import { useActionState, useState } from "react";
import { cancelarConviteAction, convidarAction, removerAcessoAction } from "@/app/admin/acoes";
import ui from "@/components/AdminUI/AdminUI.module.css";
import styles from "./Acessos.module.css";

type Props = { acessos: { id: string; email: string; nome: string }[]; convites: { email: string }[]; euId: string };

/** Quem entra no painel: convidar (gera um link para a pessoa criar a senha), cancelar convite e remover acesso. */
export default function Acessos({ acessos, convites, euId }: Props) {
  const [estado, acao, enviando] = useActionState(convidarAction, null);
  const [copiado, setCopiado] = useState(false);
  const [email, setEmail] = useState("");

  return (
    <div className={styles.bloco}>
      <ul className={styles.lista}>
        {acessos.map((a) => (
          <li key={a.id} className={styles.item}>
            <span className={styles.quem}><strong>{a.nome}</strong>{a.email}</span>
            {a.id === euId ? <span className={ui.dica}>você</span> : (
              <form action={removerAcessoAction}>
                <input type="hidden" name="id" value={a.id} />
                <button type="submit" className={ui.botaoPerigo}>Remover</button>
              </form>
            )}
          </li>
        ))}
        {convites.map((c) => (
          <li key={c.email} className={styles.item}>
            <span className={styles.quem}><strong>Convite pendente</strong>{c.email}</span>
            <form action={cancelarConviteAction}>
              <input type="hidden" name="email" value={c.email} />
              <button type="submit" className={ui.botaoSec}>Cancelar</button>
            </form>
          </li>
        ))}
      </ul>

      <form action={(f) => { setCopiado(false); acao(f); }} className={styles.form}>
        <label className={ui.campo}>
          <span className={ui.rotulo}>E-mail de quem vai entrar</span>
          <input name="email" type="email" required autoComplete="off" className={ui.input} value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className={ui.campo}>
          <span className={ui.rotulo}>Sua senha, para confirmar</span>
          <input name="senha" type="password" required autoComplete="current-password" className={ui.input} />
        </label>
        {estado?.erro && <p className={styles.erro} role="alert">{estado.erro}</p>}
        <button type="submit" className={ui.botao} disabled={enviando}>{enviando ? "Gerando…" : "Gerar link de convite"}</button>
      </form>

      {estado?.link && (
        <div className={styles.link} role="status">
          <p className={ui.nota}>Envie este link para {estado.email}. Vale por 48 horas, funciona uma vez e não aparece de novo.</p>
          <input readOnly value={estado.link} className={ui.input} aria-label="Link de convite" onFocus={(e) => e.target.select()} />
          <button type="button" className={ui.botaoSec} onClick={() => navigator.clipboard?.writeText(estado.link!).then(() => setCopiado(true))}>
            {copiado ? "Copiado" : "Copiar link"}
          </button>
        </div>
      )}
    </div>
  );
}
