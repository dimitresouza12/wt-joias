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
 * Tema do painel do lojista: fundo "gelo" (cinza azulado muito claro), cartões brancos e o ouro da marca só nos destaques.
 * As variáveis são redefinidas só aqui dentro, então a loja continua champagne.
 */
export default function PainelTema({ children }: { children: React.ReactNode }) {
  return <div className={`${jakarta.variable} ${styles.tema}`}>{children}</div>;
}
