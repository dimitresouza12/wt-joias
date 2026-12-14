import Image from "next/image";
import Link from "next/link";
import styles from "./LojaTopo.module.css";

/** Cabeçalho simples das páginas de compra (checkout e pedido): logo, voltar à loja e atalho de WhatsApp. */
export default function LojaTopo({ whatsapp, voltar = "/#catalogo", voltarRotulo = "← Continuar comprando" }: { whatsapp: string; voltar?: string; voltarRotulo?: string }) {
  return (
    <header className={styles.topo}>
      <Link href="/" className={styles.logo} aria-label="WT Joias, voltar ao início">
        <Image src="/logo.png" alt="WT Joias" width={52} height={52} priority />
      </Link>
      <Link href={voltar} className={styles.voltar}>{voltarRotulo}</Link>
      <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer" className={styles.whats}>Ajuda no WhatsApp</a>
    </header>
  );
}
