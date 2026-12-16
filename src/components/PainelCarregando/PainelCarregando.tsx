import styles from "./PainelCarregando.module.css";

/** Aparece na hora ao trocar de tela no painel, enquanto a página nova chega do servidor. */
export default function PainelCarregando() {
  return (
    <div className={styles.raiz} role="status" aria-live="polite" aria-busy="true">
      <span className={styles.so}>Carregando…</span>
      <div className={`${styles.bloco} ${styles.titulo}`} />
      <div className={`${styles.bloco} ${styles.sub}`} />
      <div className={styles.lista} aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => <div key={i} className={`${styles.bloco} ${styles.linha}`} />)}
      </div>
    </div>
  );
}
