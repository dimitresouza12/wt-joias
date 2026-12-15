"use client";

import { useActionState, useState } from "react";
import { cancelarConviteAction, convidarAction, removerAcessoAction } from "@/app/admin/acoes";
import ui from "@/components/AdminUI/AdminUI.module.css";
import styles from "./Acessos.module.css";

type Props = { acessos: { id: string; email: string; nome: string }[]; convites: { email: string }[]; euId: string };

/**
 * Acessos ao painel. A conta principal (do desenvolvedor) supervisiona; o lojista recebe um link de uso único e cria a própria senha.
 * Duas colunas no computador (quem tem acesso | criar acesso), uma sobre a outra no celular.
 */
export default function Acessos({ acessos, convites, euId }: Props) {
  const [estado, acao, enviando] = useActionState(convidarAction, null);
  const [copiado, setCopiado] = useState(false);

  return (
    <div className={styles.pagina}>
      <section className={styles.coluna} aria-labelledby="quem-tem">
        <h2 id="quem-tem" className={styles.titulo}>Quem tem acesso</h2>
        <ul className={styles.lista}>
          {acessos.map((a, i) => (
            <li key={a.id} className={styles.item}>
              <span className={styles.quem}>
                <strong>{a.nome || a.email}</strong>
                <span>{a.email}</span>
                <small>{i === 0 ? "Administrador principal" : "Lojista"}{a.id === euId ? " · você" : ""}</small>
              </span>
              {a.id !== euId && (
                <form action={removerAcessoAction}>
                  <input type="hidden" name="id" value={a.id} />
                  <button type="submit" className={ui.botaoPerigo}>Remover</button>
                </form>
              )}
            </li>
          ))}
          {convites.map((c) => (
            <li key={c.email} className={styles.item}>
              <span className={styles.quem}>
                <strong>{c.email}</strong>
                <small>Convite enviado, ainda não aceito</small>
              </span>
              <form action={cancelarConviteAction}>
                <input type="hidden" name="email" value={c.email} />
                <button type="submit" className={ui.botaoSec}>Cancelar</button>
              </form>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.coluna} aria-labelledby="criar-acesso">
        <h2 id="criar-acesso" className={styles.titulo}>Criar acesso para o cliente</h2>
        <p className={styles.texto}>Informe o e-mail do lojista. Você recebe um link para mandar a ele: nele o próprio cliente escolhe nome e senha, então você nunca precisa saber a senha dele.</p>
        <form action={(f) => { setCopiado(false); acao(f); }} className={styles.form}>
          <label className={ui.campo}>
            <span className={ui.rotulo}>E-mail do cliente</span>
            <input name="email" type="email" required autoComplete="off" className={ui.input} />
          </label>
          <label className={ui.campo}>
            <span className={ui.rotulo}>Sua senha, para confirmar</span>
            <input name="senha" type="password" required autoComplete="current-password" className={ui.input} />
          </label>
          {estado?.erro && <p className={styles.erro} role="alert">{estado.erro}</p>}
          <button type="submit" className={ui.botao} disabled={enviando}>{enviando ? "Gerando…" : "Gerar link de acesso"}</button>
        </form>

        {estado?.link && (
          <div className={styles.link} role="status">
            <p className={ui.nota}>Envie este link para {estado.email}. Vale por 48 horas, funciona uma vez e não aparece de novo.</p>
            <input readOnly value={estado.link} className={ui.input} aria-label="Link de acesso" onFocus={(e) => e.target.select()} />
            <button type="button" className={ui.botaoSec} onClick={() => navigator.clipboard?.writeText(estado.link!).then(() => setCopiado(true))}>
              {copiado ? "Copiado" : "Copiar link"}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
