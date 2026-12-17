import ui from "@/components/AdminUI/AdminUI.module.css";
import type { CupomDados } from "@/components/CupomForm/CupomForm";
import type { CupomLinha } from "@/components/CuponsPainel/CuponsPainel";
import styles from "./ListaCupons.module.css";

export default function ListaCupons({ cupons, onAbrir }: { cupons: CupomLinha[]; onAbrir: (cupom: CupomDados) => void }) {
  if (!cupons.length) return <p className={ui.vazio}>Nenhum cupom ainda. Crie o primeiro e mande o código para os clientes.</p>;
  return (
    <ul className={styles.lista} aria-label="Cupons">
      {cupons.map((c) => (
        <li key={c.dados.id}>
          <button type="button" className={styles.cupom} onClick={() => onAbrir(c.dados)} aria-haspopup="dialog">
            <span className={styles.topo}>
              <b>{c.dados.codigo}</b>
              <span className={`${ui.selo} ${c.situacao === "Ativo" ? ui.selo_verde : ui.selo_neutro}`}>{c.situacao}</span>
            </span>
            <span className={styles.desconto}>{c.desconto}</span>
            <small>{c.detalhes}</small>
          </button>
        </li>
      ))}
    </ul>
  );
}
