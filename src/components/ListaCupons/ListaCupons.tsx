import Link from "next/link";
import ui from "@/components/AdminUI/AdminUI.module.css";
import styles from "./ListaCupons.module.css";

type Item = { id: string; codigo: string; desconto: string; detalhes: string; situacao: string };

export default function ListaCupons({ cupons }: { cupons: Item[] }) {
  if (!cupons.length) return <p className={ui.vazio}>Nenhum cupom ainda. Crie o primeiro e mande o código para os clientes.</p>;
  return (
    <ul className={styles.lista} aria-label="Cupons">
      {cupons.map((c) => (
        <li key={c.id}>
          <Link href={`/admin/cupons/${c.id}`} className={styles.cupom}>
            <span className={styles.topo}>
              <b>{c.codigo}</b>
              <span className={`${ui.selo} ${c.situacao === "Ativo" ? ui.selo_verde : ui.selo_neutro}`}>{c.situacao}</span>
            </span>
            <span className={styles.desconto}>{c.desconto}</span>
            <small>{c.detalhes}</small>
          </Link>
        </li>
      ))}
    </ul>
  );
}
