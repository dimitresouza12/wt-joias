import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./AdminUI.module.css";
import type { Status } from "@/lib/pedidos";

/** Peças básicas do painel. Todas são componentes de servidor (sem JavaScript no navegador). */

export function Pagina({ titulo, sub, acoes, ok, erro, children }: {
  titulo: string; sub?: string; acoes?: ReactNode; ok?: string; erro?: string; children: ReactNode;
}) {
  return (
    <div className={styles.pagina}>
      <header className={styles.cab}>
        <div>
          <h1 className={styles.titulo}>{titulo}</h1>
          {sub && <p className={styles.sub}>{sub}</p>}
        </div>
        {acoes && <div className={styles.acoesCab}>{acoes}</div>}
      </header>
      {ok && <p className={`${styles.aviso} ${styles.avisoOk}`} role="status">{ok}</p>}
      {erro && <p className={`${styles.aviso} ${styles.avisoErro}`} role="alert">{erro}</p>}
      {children}
    </div>
  );
}

export const Cartao = ({ titulo, children, destaque }: { titulo?: string; children: ReactNode; destaque?: boolean }) => (
  <section className={`${styles.cartao} ${destaque ? styles.cartaoDestaque : ""}`}>
    {titulo && <h2 className={styles.cartaoTitulo}>{titulo}</h2>}
    {children}
  </section>
);

/** Grupo de ajustes dentro de uma aba: título, explicação curta e as linhas (sem cartão em volta de cada grupo). */
export const Bloco = ({ titulo, desc, children }: { titulo: string; desc?: string; children: ReactNode }) => (
  <section className={styles.bloco}>
    <h3 className={styles.blocoTitulo}>{titulo}</h3>
    {desc && <p className={styles.blocoDesc}>{desc}</p>}
    <div className={styles.ajustes}>{children}</div>
  </section>
);

/** Uma linha de ajuste: o que é e a dica à esquerda, o controle à direita (empilha no celular). `grupo` vale para vários campos juntos. */
export const Ajuste = ({ rotulo, dica, grupo, children }: { rotulo: string; dica?: string; grupo?: boolean; children: ReactNode }) => {
  const texto = (
    <span className={styles.ajusteTexto}>
      <span className={styles.ajusteRotulo}>{rotulo}</span>
      {dica && <span className={styles.dica}>{dica}</span>}
    </span>
  );
  return grupo
    ? <div className={styles.ajuste} role="group" aria-label={rotulo}>{texto}<div className={styles.ajusteControle}>{children}</div></div>
    : <label className={styles.ajuste}>{texto}<span className={styles.ajusteControle}>{children}</span></label>;
};

/** Rodapé de listas longas: "Mostrando 1–25 de 101" e botões Anterior/Próxima (links, sem JavaScript). */
export function Paginacao({ pagina, total, porPagina, href }: { pagina: number; total: number; porPagina: number; href: (pagina: number) => string }) {
  const paginas = Math.max(1, Math.ceil(total / porPagina));
  if (total <= porPagina) return null;
  const de = (pagina - 1) * porPagina + 1;
  const ate = Math.min(total, pagina * porPagina);
  return (
    <nav className={styles.paginacao} aria-label="Paginação">
      <p className={styles.paginacaoInfo}>Mostrando {de}–{ate} de {total}</p>
      <div className={styles.paginacaoBotoes}>
        {pagina > 1
          ? <Link href={href(pagina - 1)} className={styles.botaoSec} rel="prev">← Anterior</Link>
          : <span className={`${styles.botaoSec} ${styles.paginaOff}`} aria-disabled="true">← Anterior</span>}
        <span className={styles.paginaAtual}>Página {pagina} de {paginas}</span>
        {pagina < paginas
          ? <Link href={href(pagina + 1)} className={styles.botaoSec} rel="next">Próxima →</Link>
          : <span className={`${styles.botaoSec} ${styles.paginaOff}`} aria-disabled="true">Próxima →</span>}
      </div>
    </nav>
  );
}

export const Campo = ({ rotulo, dica, children }: { rotulo: string; dica?: string; children: ReactNode }) => (
  <label className={styles.campo}>
    <span className={styles.rotulo}>{rotulo}</span>
    {children}
    {dica && <span className={styles.dica}>{dica}</span>}
  </label>
);

type Tom = "neutro" | "ouro" | "verde" | "azul" | "vermelho";
export const Selo = ({ tom = "neutro", children }: { tom?: Tom; children: ReactNode }) => (
  <span className={`${styles.selo} ${styles[`selo_${tom}`]}`}>{children}</span>
);

export const Vazio = ({ children }: { children: ReactNode }) => <p className={styles.vazio}>{children}</p>;

export const css = styles;

const PARTES_DATA = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "America/Fortaleza" });
/** Montada peça por peça: o servidor e o navegador separam data e hora de jeitos diferentes, e isso quebraria a hidratação. */
export const dataHora = (d: Date | string) => {
  const p = Object.fromEntries(PARTES_DATA.formatToParts(new Date(d)).map((x) => [x.type, x.value]));
  return `${p.day}/${p.month}, ${p.hour}:${p.minute}`;
};

export const tomStatus = (s: Status): "neutro" | "ouro" | "verde" | "azul" | "vermelho" =>
  s === "pagamento_informado" ? "ouro" : s === "pago" || s === "em_separacao" ? "azul" : s === "enviado" || s === "entregue" ? "verde" : s === "aguardando_pagamento" ? "neutro" : "vermelho";
