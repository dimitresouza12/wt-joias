import type { ReactNode } from "react";
import LojaTopo from "@/components/LojaTopo/LojaTopo";
import Footer from "@/components/Footer/Footer";
import { CONFIG_PADRAO, getConfig, publica } from "@/lib/config";
import styles from "./LegalPagina.module.css";

type Contexto = { whatsapp: string; vendedor: string };

/** Moldura das páginas de política (trocas, privacidade, termos). O texto vem de quem chama; a identificação do vendedor vem das configurações. */
export default async function LegalPagina({ titulo, atualizado, children }: { titulo: string; atualizado: string; children: (c: Contexto) => ReactNode }) {
  const cfg = await getConfig().catch(() => CONFIG_PADRAO);
  const vendedor = [cfg.vendedor_nome, cfg.vendedor_documento && `CPF/CNPJ ${cfg.vendedor_documento}`, cfg.vendedor_endereco].filter(Boolean).join(" · ");
  return (
    <>
      <LojaTopo whatsapp={cfg.whatsapp} voltar="/" voltarRotulo="← Voltar à loja" />
      <main className={styles.pagina}>
        <h1 className={styles.h1}>{titulo}</h1>
        <p className={styles.data}>Atualizado em {atualizado}</p>
        <div className={styles.texto}>{children({ whatsapp: cfg.whatsapp, vendedor })}</div>
      </main>
      <Footer vendedor={publica(cfg)} />
    </>
  );
}
