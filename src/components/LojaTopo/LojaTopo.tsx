import Image from "next/image";
import Link from "next/link";
import IconeWhats from "@/components/IconeWhats/IconeWhats";
import styles from "./LojaTopo.module.css";

/** Cabeçalho das páginas de compra (checkout e pedido): voltar à loja, logo no meio e o símbolo do WhatsApp. */
export default function LojaTopo({ whatsapp, voltar = "/#catalogo", voltarRotulo = "← Continuar comprando" }: { whatsapp: string; voltar?: string; voltarRotulo?: string }) {
  return (
    <header className={styles.topo}>
      <Link href={voltar} className={styles.voltar} aria-label={voltarRotulo.replace("← ", "")}>
        <span className={styles.longo}>{voltarRotulo}</span>
        <span className={styles.curto}>← Voltar</span>
      </Link>
      <Link href="/" className={styles.logo} aria-label="WT Joias, voltar ao início">
        <Image src="/logo.png" alt="WT Joias" width={56} height={56} priority />
      </Link>
      <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer" className={styles.whats} aria-label="Ajuda no WhatsApp">
        <IconeWhats tamanho={22} />
      </a>
    </header>
  );
}
