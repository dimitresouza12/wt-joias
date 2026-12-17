"use client";

import { useEffect, useRef, useState } from "react";
import { lerPedidoAction } from "@/app/admin/acoes-pedidos";
import { Selo, dataHora, tomStatus } from "@/components/AdminUI/AdminUI";
import ui from "@/components/AdminUI/AdminUI.module.css";
import Icone from "@/components/Icone/Icone";
import PedidoDetalhe from "@/components/PedidoDetalhe/PedidoDetalhe";
import type { PedidoDetalhado } from "@/lib/pedido-admin";
import type { Status } from "@/lib/pedidos";
import { brl } from "@/lib/util";
import styles from "./PedidosLista.module.css";

export type LinhaPedido = { id: string; numero: number; nome: string; entrega: string; metodo: string; total: number; status: Status; rotulo: string; criadoEm: string; conferir: boolean };

/** Lista de pedidos: tocar em qualquer parte de um pedido abre o cartão dele por cima da lista. */
export default function PedidosLista({ linhas }: { linhas: LinhaPedido[] }) {
  const janela = useRef<HTMLDialogElement>(null);
  const pedida = useRef("");
  const [aberta, setAberta] = useState<LinhaPedido | null>(null);
  const [pedido, setPedido] = useState<PedidoDetalhado | null>(null);
  const [erro, setErro] = useState("");

  useEffect(() => { if (aberta && !janela.current?.open) janela.current?.showModal(); }, [aberta]);

  async function abrir(l: LinhaPedido) {
    pedida.current = l.id;
    setAberta(l); setPedido(null); setErro("");
    try {
      const p = await lerPedidoAction(l.id);
      if (pedida.current !== l.id) return; // já abriu outro
      if (p) setPedido(p); else setErro("Pedido não encontrado.");
    } catch {
      if (pedida.current === l.id) setErro("Não deu para abrir o pedido. Confira a internet e tente de novo.");
    }
  }
  const fechar = () => janela.current?.close();

  return (<>
    <ul className={`${ui.lista} ${ui.soCelular}`} aria-label="Lista de pedidos">
      {linhas.map((p) => (
        <li key={p.id}>
          <button type="button" className={`${ui.cartaoLinha} ${styles.cartao}`} onClick={() => abrir(p)} aria-haspopup="dialog" aria-label={`Pedido ${p.numero}, ${p.nome}, ${brl(p.total)}, ${p.rotulo}`}>
            <span className={ui.cartaoTopo}><b className={ui.cartaoNumero}>#{p.numero}</b><Selo tom={tomStatus(p.status)}>{p.rotulo}</Selo></span>
            <span className={ui.cartaoCorpo}>
              <b className={ui.cartaoNome}>{p.nome}</b>
              <span className={ui.cartaoMeta}><span>{p.metodo === "pix" ? "Pix" : "Cartão"}</span><span>{p.entrega}</span><span>{dataHora(p.criadoEm)}</span></span>
            </span>
            <span className={ui.cartaoValor}>{brl(p.total)}</span>
          </button>
        </li>
      ))}
    </ul>
    <div className={`${ui.tabelaWrap} ${ui.soDesktop}`} tabIndex={0} role="region" aria-label="Tabela de pedidos (role para os lados)">
      <table className={ui.tabela}>
        <thead><tr><th>Pedido</th><th>Cliente</th><th>Entrega</th><th>Pagamento</th><th className={ui.num}>Total</th><th>Situação</th><th>Data</th><th><span className={styles.so}>Abrir</span></th></tr></thead>
        <tbody>
          {linhas.map((p) => (
            <tr key={p.id} className={styles.linha} onClick={() => abrir(p)}>
              <td><b>#{p.numero}</b></td>
              <td>{p.nome}</td>
              <td>{p.entrega}</td>
              <td>{p.metodo === "pix" ? "Pix" : "Cartão"}</td>
              <td className={ui.num}>{brl(p.total)}</td>
              <td><Selo tom={tomStatus(p.status)}>{p.rotulo}</Selo></td>
              <td>{dataHora(p.criadoEm)}</td>
              <td className={styles.acao}>
                <button type="button" className={p.conferir ? ui.botao : ui.botaoSec} onClick={(e) => { e.stopPropagation(); abrir(p); }} aria-haspopup="dialog" aria-label={`${p.conferir ? "Conferir" : "Abrir"} pedido ${p.numero}`}>{p.conferir ? "Conferir" : "Abrir"}</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>

    <dialog ref={janela} className={styles.janela} aria-labelledby="titulo-pedido" onClose={() => { pedida.current = ""; setAberta(null); setPedido(null); }}>
      {aberta && (
        <div className={styles.conteudo}>
          <header className={styles.cab}>
            <div>
              <h2 id="titulo-pedido" className={styles.titulo}>Pedido #{aberta.numero}</h2>
              <p className={styles.sub}>{pedido?.cliente.nome ?? aberta.nome} · {brl(aberta.total)} · {pedido?.rotulo ?? aberta.rotulo}</p>
            </div>
            <button type="button" className={styles.fechar} onClick={fechar} aria-label="Fechar"><Icone nome="fechar" tamanho={20} /></button>
          </header>
          <div className={styles.corpo}>
            {pedido ? <PedidoDetalhe key={pedido.id} inicial={pedido} /> : <p className={styles.espera} role="status">{erro || "Carregando…"}</p>}
          </div>
        </div>
      )}
    </dialog>
  </>);
}
