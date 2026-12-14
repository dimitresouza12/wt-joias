"use client";

import { useActionState, useRef, useState } from "react";
import Image from "next/image";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { entrarAction } from "@/app/admin/acoes";
import Icone from "@/components/Icone/Icone";
import styles from "./AdminLogin.module.css";

/** Tela de entrada do painel: vitrine da marca de um lado, formulário do outro. */
export default function AdminLogin({ aviso }: { aviso?: string }) {
  const [estado, acao, enviando] = useActionState(entrarAction, null);
  // Controlado: o React limpa campos não controlados depois de cada envio, e o e-mail não deve sumir ao errar a senha.
  const [email, setEmail] = useState("");
  const [ver, setVer] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    gsap.fromTo("[data-entra]", { opacity: 0, y: 28 }, { opacity: 1, y: 0, duration: 0.8, stagger: 0.12, ease: "power3.out" });
  }, { scope: raiz });

  return (
    <div ref={raiz} className={styles.tela}>
      <aside className={styles.vitrine} aria-hidden="true">
        <Image src="/pingentes-m/pingente-m-01.jpeg" alt="" fill priority sizes="(max-width: 900px) 100vw, 55vw" className={styles.foto} />
        <div className={styles.veu} />
        <div className={styles.vitrineTexto}>
          <span className={styles.selo}>Banhado a ouro 18k</span>
          <p>Cada venda, cada peça, cada detalhe da sua joalheria em um só lugar.</p>
        </div>
      </aside>

      <main className={styles.lado}>
        <form action={acao} className={styles.caixa}>
          <Image src="/logo.png" alt="WT Joias" width={72} height={72} className={styles.logo} data-entra priority />
          <p className={styles.marca} data-entra>WT JOIAS · PAINEL</p>
          <h1 className={styles.titulo} data-entra>Bem-vindo de volta</h1>
          <p className={styles.sub} data-entra>Entre para acompanhar as vendas e cuidar da loja.</p>

          {aviso && <p className={styles.ok} role="status" data-entra>{aviso}</p>}
          {estado?.erro && <p className={styles.erro} role="alert">{estado.erro}</p>}

          <label className={styles.campo} data-entra>
            <span>E-mail</span>
            <input name="email" type="email" autoComplete="username" required className={styles.input} value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className={styles.campo} data-entra>
            <span>Senha</span>
            <div className={styles.senha}>
              <input name="senha" type={ver ? "text" : "password"} autoComplete="current-password" required className={styles.input} />
              <button type="button" className={styles.olho} onClick={() => setVer((v) => !v)} aria-label={ver ? "Esconder a senha" : "Mostrar a senha"} aria-pressed={ver}><Icone nome="olho" tamanho={18} /></button>
            </div>
          </label>
          <button type="submit" disabled={enviando} className={styles.botao} data-entra>{enviando ? "Entrando…" : "Entrar no painel"}</button>
          <p className={styles.nota} data-entra>Acesso restrito ao lojista. Esqueceu a senha? Fale com a Otimiza Aí.</p>
        </form>
      </main>
    </div>
  );
}
