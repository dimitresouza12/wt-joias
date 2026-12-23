import { Plus_Jakarta_Sans } from "next/font/google";
import styles from "./PainelTema.module.css";

// Fonte dos títulos e números do painel: geométrica, firme e muito legível em tela pequena.
const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  weight: ["500", "600", "700", "800"],
  display: "swap",
});

/**
 * Tema do painel do lojista, em dois modos: claro (fundo "gelo", cartões brancos) e escuro (preto quente, texto champagne).
 * O ouro da marca fica nos destaques nos dois. As variáveis são redefinidas só aqui dentro, então a loja continua champagne.
 */
export default function PainelTema({ tema = "claro", children }: { tema?: "claro" | "escuro"; children: React.ReactNode }) {
  return <div className={`${jakarta.variable} ${styles.tema}`} data-tema={tema}>{children}</div>;
}
