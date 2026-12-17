import Link from "next/link";
import type { ConfigPublica } from "@/lib/config";
import styles from "./Footer.module.css";

type Props = { vendedor?: Pick<ConfigPublica, "vendedor_nome" | "vendedor_documento" | "vendedor_endereco"> };

/** Rodapé com a identificação do vendedor (exigência do Decreto 7.962/2013) e as páginas de política. */
export default function Footer({ vendedor }: Props) {
  const ident = [vendedor?.vendedor_nome, vendedor?.vendedor_documento && `CPF/CNPJ ${vendedor.vendedor_documento}`, vendedor?.vendedor_endereco].filter(Boolean).join(" · ");
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <nav className={styles.links} aria-label="Políticas da loja">
          <Link href="/minhas-compras" className={styles.link}>Minhas compras</Link>
          <Link href="/trocas-e-devolucoes" className={styles.link}>Trocas e devoluções</Link>
          <Link href="/privacidade" className={styles.link}>Privacidade</Link>
          <Link href="/termos" className={styles.link}>Termos de compra</Link>
        </nav>
        {ident && <p className={styles.text}>{ident}</p>}
        <p className={styles.text}>
          © 2026 WT Joias. Todos os direitos reservados.
          <br />
          Desenvolvido por{" "}
          <a href="https://otimizai.net.br/" target="_blank" rel="noopener noreferrer" className={styles.link}>
            Otimiza Aí
          </a>
          .
        </p>
      </div>
    </footer>
  );
}
